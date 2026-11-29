import { getDb } from './db';
import { exigirSupabase, conferir } from './supabase';

// Coleção `itens` (ADR-001).
// `quantidade` é o SALDO DISPONÍVEL (decisão 4 da ADR-001). A quantidade emprestada é
// calculada a partir dos empréstimos abertos, e o status (vencido, vencendo...) é calculado
// no serviço, nunca gravado (decisão 7).

function arredondar(valor) {
  return Math.round(valor * 1000) / 1000;
}

// Soma das quantidades em empréstimos abertos, por item.
function emprestadoPorItem(db) {
  const totais = new Map();
  for (const e of db.emprestimos) {
    if (!e.dataDevolucao) totais.set(e.itemId, (totais.get(e.itemId) || 0) + e.quantidade);
  }
  return totais;
}

function comEmprestado(item, totais) {
  return { ...item, emprestado: arredondar(totais.get(item.id) || 0) };
}

function vencendo(item, hoje, limiteVencendo) {
  return !!item.validade && item.validade >= hoje && item.validade <= limiteVencendo;
}

function vencido(item, hoje) {
  return !!item.validade && item.validade < hoje;
}

function abaixoDoMinimo(item) {
  return item.estoqueMinimo !== null && item.estoqueMinimo !== undefined && item.quantidade < item.estoqueMinimo;
}

function compararCampo(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Busca com filtros combináveis (RF22). Todos os filtros são opcionais.
//   termo: parte do nome, já normalizada (minúsculas, sem acento)
//   tipo, localId: filtros exatos
//   filtro: 'vencendo' | 'vencidos' | 'abaixo-minimo' (parâmetro vindo do Painel)
export async function listar({ termo, tipo, localId, filtro, hoje, limiteVencendo } = {}) {
  const db = await getDb();
  const lista = db.itens.filter((i) => {
    if (i.arquivado) return false;
    if (termo && !i.nomeBusca.includes(termo)) return false;
    if (tipo && i.tipo !== tipo) return false;
    if (localId && i.localId !== localId) return false;
    if (filtro === 'vencendo') return vencendo(i, hoje, limiteVencendo);
    if (filtro === 'vencidos') return vencido(i, hoje);
    if (filtro === 'abaixo-minimo') return abaixoDoMinimo(i);
    return true;
  });

  const porValidade = filtro === 'vencendo' || filtro === 'vencidos';
  lista.sort(
    (a, b) => (porValidade ? compararCampo(a.validade, b.validade) : 0) || compararCampo(a.nomeBusca, b.nomeBusca)
  );

  const totais = emprestadoPorItem(db);
  return lista.map((i) => comEmprestado(i, totais));
}

export async function buscarPorId(id) {
  const db = await getDb();
  const item = db.itens.find((i) => i.id === id);
  return item ? comEmprestado(item, emprestadoPorItem(db)) : null;
}

// Itens ativos com o mesmo nome (normalizado). A comparação do fabricante é feita no serviço.
export async function listarPorNomeBusca(nomeBusca) {
  const db = await getDb();
  return db.itens.filter((i) => !i.arquivado && i.nomeBusca === nomeBusca).map((i) => ({ ...i }));
}

export async function contarPorLocal(localId) {
  const db = await getDb();
  return db.itens.filter((i) => i.localId === localId && !i.arquivado).length;
}

// Totais do Painel (RF24).
export async function resumo({ hoje, limiteVencendo }) {
  const db = await getDb();
  const ativos = db.itens.filter((i) => !i.arquivado);
  return {
    totalItens: ativos.length,
    vencendo: ativos.filter((i) => vencendo(i, hoje, limiteVencendo)).length,
    vencidos: ativos.filter((i) => vencido(i, hoje)).length,
    abaixoMinimo: ativos.filter(abaixoDoMinimo).length,
  };
}

// ---------------------------------------------------------------------------
// Gravações: funções do banco (supabase/03-funcoes.sql). Cada uma grava o item e a
// movimentação numa única transação; o app não grava direto na tabela (ADR-001).
// ---------------------------------------------------------------------------

function paraBanco(dados) {
  return {
    tipo: dados.tipo,
    nome: dados.nome,
    concentracao: dados.concentracao ?? null,
    fabricante: dados.fabricante ?? null,
    lote: dados.lote ?? null,
    cas: dados.cas ?? null,
    observacoes: dados.observacoes ?? null,
    validade: dados.validade ?? null,
    quantidade: dados.quantidade,
    unidade: dados.unidade,
    estoque_minimo: dados.estoqueMinimo ?? null,
    local_id: dados.localId,
    origem: dados.origem || 'manual',
  };
}

// Devolve o id do item criado.
export async function cadastrar(dados) {
  return conferir(await exigirSupabase().rpc('cadastrar_item', { dados: paraBanco(dados) }));
}

export async function editar(id, dados) {
  conferir(await exigirSupabase().rpc('editar_item', { item: id, dados: paraBanco(dados) }));
}

export async function excluir(id) {
  conferir(await exigirSupabase().rpc('excluir_item', { item: id }));
}

export async function registrarConsumo(id, quantidade, finalidade) {
  conferir(await exigirSupabase().rpc('registrar_consumo', { item: id, quantidade, finalidade: finalidade ?? null }));
}
