import * as itensRepo from '../data/itensRepository';
import * as emprestimosRepo from '../data/emprestimosRepository';
import { hojeISO, diferencaEmDias, brParaIso } from '../utils/datas';
import { lerNumero, textoOuNulo, formatarQuantidade } from '../utils/texto';
import { erroDeValidacao, lancarSeHouverErros, comMensagem } from './erros';
import { sincronizarDepoisDeGravar } from './sincronizacaoService';

// Retirada (empréstimo), consumo e devolução (RF14, RF15, RF16, RF17; US05 e US06).
// As regras são conferidas aqui, com a cópia local, para mostrar a mensagem no campo certo.
// A gravação é feita por uma função do banco, que grava o saldo, o empréstimo e o histórico
// NA MESMA TRANSAÇÃO e confere tudo de novo no servidor (supabase/03-funcoes.sql).

function situacao(emprestimo, hoje) {
  const diasRestantes = diferencaEmDias(hoje, emprestimo.dataPrevista);
  return {
    ...emprestimo,
    atrasado: diasRestantes < 0,
    diasDeAtraso: diasRestantes < 0 ? -diasRestantes : 0,
    diasRestantes,
  };
}

// filtro: 'abertos' | 'atrasados' | 'meus'
export async function listar({ filtro = 'abertos', usuarioId = null } = {}) {
  const hoje = hojeISO();
  const lista = await emprestimosRepo.listarAbertos({
    hoje,
    usuarioId: filtro === 'meus' ? usuarioId : null,
    somenteAtrasados: filtro === 'atrasados',
  });
  return lista.map((e) => situacao(e, hoje));
}

export async function listarDoItem(itemId) {
  const hoje = hojeISO();
  const lista = await emprestimosRepo.listarAbertos({ hoje, itemId });
  return lista.map((e) => situacao(e, hoje));
}

async function itemDisponivel(itemId) {
  const item = await itensRepo.buscarPorId(itemId);
  if (!item || item.arquivado) throw erroDeValidacao('Item não encontrado. Ele pode ter sido excluído.');
  return item;
}

function lerQuantidade(valor) {
  const quantidade = typeof valor === 'number' ? valor : lerNumero(valor);
  if (Number.isNaN(quantidade) || quantidade <= 0) return null;
  return quantidade;
}

function erroDeSaldo(item) {
  const mensagem = `Saldo insuficiente. Disponível: ${formatarQuantidade(item.quantidade, item.unidade)}.`;
  return erroDeValidacao(mensagem, { quantidade: mensagem });
}

// Retirada com devolução prevista (RF14, US05).
export async function registrarRetirada({ itemId, quantidade, finalidade, dataPrevista }) {
  const campos = {};
  const qtd = lerQuantidade(quantidade);
  if (qtd === null) campos.quantidade = 'Informe uma quantidade maior que zero.';

  const prevista = brParaIso(dataPrevista);
  if (!prevista) campos.dataPrevista = 'Informe a data prevista de devolução (DD/MM/AAAA).';
  else if (prevista < hojeISO()) campos.dataPrevista = 'A data prevista de devolução não pode estar no passado.';

  if (!textoOuNulo(finalidade)) campos.finalidade = 'Escolha a finalidade.';
  lancarSeHouverErros(campos);

  const item = await itemDisponivel(itemId);
  if (qtd > item.quantidade) throw erroDeSaldo(item);

  const id = await comMensagem(
    emprestimosRepo.registrarRetirada({ itemId: item.id, quantidade: qtd, finalidade, dataPrevista: prevista })
  );
  await sincronizarDepoisDeGravar();
  return (await emprestimosRepo.buscarPorId(id)) || { id };
}

// Consumo de reagente: baixa sem devolução e sem empréstimo (RF16).
export async function registrarConsumo({ itemId, quantidade, finalidade }) {
  const qtd = lerQuantidade(quantidade);
  if (qtd === null) {
    throw erroDeValidacao('Informe uma quantidade maior que zero.', {
      quantidade: 'Informe uma quantidade maior que zero.',
    });
  }

  const item = await itemDisponivel(itemId);
  if (item.tipo !== 'reagente') throw erroDeValidacao('O consumo só pode ser registrado para reagentes.');
  if (qtd > item.quantidade) throw erroDeSaldo(item);

  await comMensagem(itensRepo.registrarConsumo(item.id, qtd, textoOuNulo(finalidade)));
  await sincronizarDepoisDeGravar();
}

// Devolução (RF15, US06): encerra o empréstimo, devolve a quantidade ao saldo e registra
// no histórico se houve atraso (e quem retirou, se for outra pessoa).
export async function registrarDevolucao(emprestimoId) {
  const emprestimo = await emprestimosRepo.buscarPorId(emprestimoId);
  if (!emprestimo) throw erroDeValidacao('Empréstimo não encontrado.');
  if (emprestimo.dataDevolucao) throw erroDeValidacao('Este empréstimo já foi devolvido.');

  const atraso = await comMensagem(emprestimosRepo.registrarDevolucao(emprestimo.id));
  await sincronizarDepoisDeGravar();
  return { atraso };
}
