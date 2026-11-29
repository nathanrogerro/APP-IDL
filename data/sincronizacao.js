import { exigirSupabase, conferir } from './supabase';
import { apagarColecoes, gravarLinhas } from './db';
import * as configuracoesRepo from './configuracoesRepository';
import { normalizarBusca } from '../utils/texto';

// Sincronização incremental Supabase → arquivo local (ADR-003).
//
// Para cada tabela, busca só as linhas alteradas desde o último `updated_at` recebido
// (ou `data_hora`, no histórico), com 2 minutos de margem para não perder gravações que
// estavam em andamento. As linhas chegam pelas visões do banco, já com os nomes por JOIN.

const MARGEM_MS = 2 * 60 * 1000;
const PAGINA = 1000;

const TABELAS = [
  { colecao: 'locais', origem: 'locais', coluna: 'updated_at', converter: paraLocal },
  { colecao: 'itens', origem: 'itens_detalhados', coluna: 'updated_at', converter: paraItem },
  { colecao: 'emprestimos', origem: 'emprestimos_detalhados', coluna: 'updated_at', converter: paraEmprestimo },
  { colecao: 'movimentacoes', origem: 'movimentacoes_detalhadas', coluna: 'data_hora', converter: paraMovimentacao },
];

function chaveDoMarcador(colecao) {
  return `ultimaSincronizacao:${colecao}`;
}

function numero(valor) {
  return valor === null || valor === undefined ? null : Number(valor);
}

function paraLocal(l) {
  return {
    id: l.id,
    sala: l.sala,
    armario: l.armario,
    prateleira: l.prateleira,
    descricao: l.descricao,
    arquivado: l.arquivado,
    updatedAt: l.updated_at,
  };
}

function paraItem(i) {
  return {
    id: i.id,
    tipo: i.tipo,
    nome: i.nome,
    nomeBusca: normalizarBusca(i.nome),
    concentracao: i.concentracao,
    fabricante: i.fabricante,
    lote: i.lote,
    cas: i.cas,
    observacoes: i.observacoes,
    validade: i.validade,
    quantidade: numero(i.quantidade),
    unidade: i.unidade,
    estoqueMinimo: numero(i.estoque_minimo),
    localId: i.local_id,
    localDescricao: i.local_descricao,
    origem: i.origem,
    arquivado: i.arquivado,
    criadoPor: i.criado_por,
    criadoEm: i.criado_em,
    updatedAt: i.updated_at,
  };
}

function paraEmprestimo(e) {
  return {
    id: e.id,
    itemId: e.item_id,
    itemNome: e.item_nome,
    usuarioId: e.usuario_id,
    usuarioNome: e.usuario_nome,
    quantidade: numero(e.quantidade),
    finalidade: e.finalidade,
    dataRetirada: e.data_retirada,
    dataPrevista: e.data_prevista,
    dataDevolucao: e.data_devolucao,
    updatedAt: e.updated_at,
  };
}

function paraMovimentacao(m) {
  return {
    id: m.id,
    itemId: m.item_id,
    itemNome: m.item_nome,
    tipo: m.tipo,
    quantidade: numero(m.quantidade),
    usuarioId: m.usuario_id,
    usuarioNome: m.usuario_nome,
    observacao: m.observacao,
    dataHora: m.data_hora,
  };
}

async function sincronizarTabela({ colecao, origem, coluna, converter }) {
  const marcador = await configuracoesRepo.obter(chaveDoMarcador(colecao));
  const desde = marcador ? new Date(Date.parse(marcador) - MARGEM_MS).toISOString() : null;
  let maisRecente = marcador;

  for (let inicio = 0; ; inicio += PAGINA) {
    let consulta = exigirSupabase().from(origem).select('*');
    if (desde) consulta = consulta.gte(coluna, desde);
    const linhas = conferir(await consulta.order(coluna).order('id').range(inicio, inicio + PAGINA - 1));

    if (linhas.length) {
      await gravarLinhas(colecao, linhas.map(converter));
      for (const linha of linhas) {
        if (!maisRecente || Date.parse(linha[coluna]) > Date.parse(maisRecente)) maisRecente = linha[coluna];
      }
    }
    if (linhas.length < PAGINA) break;
  }

  // Só avança o marcador depois que a tabela inteira foi gravada no aparelho: se a
  // sincronização cair no meio, a próxima tentativa repete a busca (ADR-003).
  if (maisRecente && maisRecente !== marcador) {
    await configuracoesRepo.definir(chaveDoMarcador(colecao), maisRecente);
  }
}

let emAndamento = null;
let repetir = false;

// Sincroniza todas as tabelas. Se for chamada durante uma sincronização (por exemplo, logo
// depois de uma gravação), a sincronização em andamento roda mais uma vez ao terminar,
// para não perder a gravação recém-feita.
export function sincronizar() {
  if (emAndamento) {
    repetir = true;
    return emAndamento;
  }
  emAndamento = (async () => {
    do {
      repetir = false;
      for (const tabela of TABELAS) await sincronizarTabela(tabela);
    } while (repetir);
  })().finally(() => {
    emAndamento = null;
  });
  return emAndamento;
}

const CHAVE_DONO = 'donoDaCopiaLocal';

// Apaga a cópia local (ao sair da conta ou entrar com outra conta neste aparelho).
export async function apagarCopiaLocal() {
  await apagarColecoes();
  for (const { colecao } of TABELAS) await configuracoesRepo.remover(chaveDoMarcador(colecao));
  await configuracoesRepo.remover(CHAVE_DONO);
}

// Garante que a cópia local pertence a quem acabou de entrar: se for outra conta, apaga
// a cópia anterior antes da primeira sincronização.
export async function prepararCopiaLocal(usuarioId) {
  const dono = await configuracoesRepo.obter(CHAVE_DONO);
  if (dono !== usuarioId) {
    await apagarCopiaLocal();
    await configuracoesRepo.definir(CHAVE_DONO, usuarioId);
  }
}
