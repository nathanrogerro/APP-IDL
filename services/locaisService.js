import * as locaisRepo from '../data/locaisRepository';
import * as itensRepo from '../data/itensRepository';
import { descreverLocal, normalizarBusca, textoOuNulo } from '../utils/texto';
import { erroDeValidacao, lancarSeHouverErros, comMensagem } from './erros';
import { sincronizarDepoisDeGravar } from './sincronizacaoService';

// Locais de armazenamento: sala → armário → prateleira (RF12).
// As regras são conferidas com a cópia local; a gravação vai ao Supabase, que confere de
// novo (descrição única, local com itens não pode ser excluído, perfil de quem grava).

// Ordem alfabética ignorando acentos ("Ácidos" junto de "Armário", e não depois de "Sais").
export async function listar() {
  const locais = await locaisRepo.listar();
  return locais.sort((a, b) => normalizarBusca(a.descricao).localeCompare(normalizarBusca(b.descricao)));
}

function validar(form) {
  const campos = {};
  const sala = textoOuNulo(form.sala);
  const armario = textoOuNulo(form.armario);
  const prateleira = textoOuNulo(form.prateleira);
  if (!sala) campos.sala = 'Informe a sala.';
  if (prateleira && !armario) campos.armario = 'Informe o armário da prateleira.';
  lancarSeHouverErros(campos);
  return { sala, armario, prateleira, descricao: descreverLocal({ sala, armario, prateleira }) };
}

async function garantirDescricaoUnica(descricao, ignorarId = null) {
  const existente = await locaisRepo.buscarPorDescricao(descricao);
  if (existente && existente.id !== ignorarId) {
    throw erroDeValidacao('Já existe um local com essa descrição.', { sala: 'Já existe um local com essa descrição.' });
  }
}

export async function criar(form) {
  const dados = validar(form);
  await garantirDescricaoUnica(dados.descricao);
  const { id } = await comMensagem(locaisRepo.criar(dados));
  await sincronizarDepoisDeGravar();
  return (await locaisRepo.buscarPorId(id)) || { id, ...dados };
}

// Ao renomear, o banco atualiza os itens do local, e a sincronização traz a descrição nova.
export async function atualizar(id, form) {
  const local = await locaisRepo.buscarPorId(id);
  if (!local || local.arquivado) throw erroDeValidacao('Local não encontrado.');
  const dados = validar(form);
  await garantirDescricaoUnica(dados.descricao, id);
  await comMensagem(locaisRepo.atualizar(id, dados));
  await sincronizarDepoisDeGravar();
}

// Exclusão lógica, permitida só para locais vazios (RF12).
export async function excluir(id) {
  const total = await itensRepo.contarPorLocal(id);
  if (total > 0) {
    throw erroDeValidacao(
      `Não é possível excluir: ${total === 1 ? 'há 1 item' : `há ${total} itens`} neste local. Mova-os para outro local antes.`
    );
  }
  await comMensagem(locaisRepo.arquivar(id));
  await sincronizarDepoisDeGravar();
}
