import { getDb } from './db';
import { exigirSupabase, conferir } from './supabase';

// Coleção `emprestimos` (ADR-001). `dataDevolucao` nula = empréstimo aberto.

function copiar(emprestimo) {
  return emprestimo ? { ...emprestimo } : null;
}

function compararCampo(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// Empréstimos abertos, atrasados primeiro.
//   usuarioId: só os de um usuário ("Meus")
//   somenteAtrasados: só os com data prevista anterior a `hoje`
export async function listarAbertos({ hoje, usuarioId, somenteAtrasados, itemId } = {}) {
  const db = await getDb();
  const atrasado = (e) => e.dataPrevista < hoje;
  return db.emprestimos
    .filter(
      (e) =>
        !e.dataDevolucao &&
        (!usuarioId || e.usuarioId === usuarioId) &&
        (!itemId || e.itemId === itemId) &&
        (!somenteAtrasados || atrasado(e))
    )
    .sort(
      (a, b) =>
        Number(atrasado(b)) - Number(atrasado(a)) ||
        compararCampo(a.dataPrevista, b.dataPrevista) ||
        compararCampo(a.dataRetirada, b.dataRetirada)
    )
    .map(copiar);
}

export async function buscarPorId(id) {
  const db = await getDb();
  return copiar(db.emprestimos.find((e) => e.id === id));
}

export async function contarAbertosDoItem(itemId) {
  const db = await getDb();
  return db.emprestimos.filter((e) => e.itemId === itemId && !e.dataDevolucao).length;
}

// Totais do Painel (RF17, RF24).
export async function resumo({ hoje }) {
  const db = await getDb();
  const abertos = db.emprestimos.filter((e) => !e.dataDevolucao);
  return {
    emprestimosAbertos: abertos.length,
    atrasados: abertos.filter((e) => e.dataPrevista < hoje).length,
  };
}

// Gravações: funções do banco (supabase/03-funcoes.sql), cada uma numa única transação.

// Baixa o saldo, cria o empréstimo e registra o histórico. Devolve o id do empréstimo.
export async function registrarRetirada({ itemId, quantidade, finalidade, dataPrevista }) {
  return conferir(
    await exigirSupabase().rpc('registrar_retirada', {
      item: itemId,
      quantidade,
      finalidade,
      data_prevista: dataPrevista,
    })
  );
}

// Encerra o empréstimo e devolve o saldo. Devolve os dias de atraso.
export async function registrarDevolucao(id) {
  return conferir(await exigirSupabase().rpc('registrar_devolucao', { emprestimo: id }));
}
