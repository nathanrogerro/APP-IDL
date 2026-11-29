import * as autenticacaoRepo from '../data/autenticacaoRepository';
import * as usuariosRepo from '../data/usuariosRepository';
import { supabaseConfigurado } from '../data/supabase';
import { emailValido, senhaValida } from '../utils/validacao';
import { erroDeValidacao, lancarSeHouverErros, comMensagem, ehFalhaDeConexao } from './erros';
import { apagarCopiaLocal, prepararCopiaLocal } from './sincronizacaoService';
import { cancelarTodas as cancelarNotificacoes } from './notificacoesService';

// Sessão do usuário com o Supabase Auth (ADR-005, ADR-009).
// E-mail e senha ficam só no Supabase; o aparelho guarda apenas a sessão (tokens) e uma
// cópia do próprio perfil, para abrir sem internet (RNF10, RNF11).

const MENSAGEM_DESATIVADA = 'Conta desativada. Procure o responsável pelo laboratório.';
const MENSAGEM_SEM_CONFIGURACAO =
  'O app ainda não está ligado ao servidor: crie o arquivo .env a partir do .env.example (veja o README).';

function exigirConfiguracao() {
  if (!supabaseConfigurado) throw erroDeValidacao(MENSAGEM_SEM_CONFIGURACAO);
}

// Lê o registro do usuário logado na tabela `usuarios` e confere se a conta está ativa (US12).
async function carregarPerfil(sessao) {
  const usuario = await comMensagem(usuariosRepo.buscarPorId(sessao.user.id, sessao.user.email));
  if (!usuario || !usuario.ativo) {
    await encerrarSessao();
    throw erroDeValidacao(usuario ? MENSAGEM_DESATIVADA : 'Conta não encontrada. Tente se cadastrar novamente.');
  }
  await usuariosRepo.guardarPerfilNoAparelho(usuario);
  await prepararCopiaLocal(usuario.id);
  return usuario;
}

// Ao sair, apaga também a cópia dos dados do servidor guardada no aparelho (ADR-002) e
// cancela as notificações agendadas (RF20), que eram da conta que saiu.
async function encerrarSessao() {
  await autenticacaoRepo.sair();
  await cancelarNotificacoes();
  await usuariosRepo.apagarPerfilDoAparelho();
  await apagarCopiaLocal();
}

export async function entrar(email, senha) {
  const campos = {};
  if (!emailValido(email)) campos.email = 'Informe um e-mail válido.';
  if (!senha) campos.senha = 'Informe a senha.';
  lancarSeHouverErros(campos);
  exigirConfiguracao();

  // Mesma mensagem para e-mail ou senha errados, sem dizer qual dos dois (US01).
  const sessao = await comMensagem(autenticacaoRepo.entrar(email.trim().toLowerCase(), senha));
  return carregarPerfil(sessao);
}

export async function cadastrar({ nome, email, senha }) {
  const campos = {};
  if (!nome || nome.trim().length < 3) campos.nome = 'Informe seu nome completo.';
  if (!emailValido(email)) campos.email = 'Informe um e-mail válido.';
  if (!senhaValida(senha)) campos.senha = 'A senha precisa ter 8 caracteres, com pelo menos 1 letra e 1 número.';
  lancarSeHouverErros(campos);
  exigirConfiguracao();

  // Toda conta nova é Estudante: o próprio banco cria o registro com esse perfil (ADR-008).
  const sessao = await comMensagem(
    autenticacaoRepo.cadastrar({ nome: nome.trim(), email: email.trim().toLowerCase(), senha })
  );
  if (!sessao) {
    // Só acontece se a confirmação de e-mail estiver ligada no Supabase (README, passo 3).
    throw erroDeValidacao('Conta criada. Confirme o e-mail que você recebeu e depois entre.');
  }
  return carregarPerfil(sessao);
}

// Usuário com sessão aberta neste aparelho, ou null (ao abrir o app).
// Sem internet, usa a cópia do perfil guardada no aparelho. Conta desativada perde a sessão.
export async function usuarioDaSessao() {
  if (!supabaseConfigurado) return null;
  let sessao;
  try {
    sessao = await autenticacaoRepo.sessaoAtual();
  } catch (erro) {
    console.warn(erro);
    return null;
  }
  if (!sessao) return null;

  let usuario;
  try {
    usuario = await usuariosRepo.buscarPorId(sessao.user.id, sessao.user.email);
  } catch (erro) {
    if (ehFalhaDeConexao(erro)) {
      const guardado = await usuariosRepo.perfilGuardadoNoAparelho();
      if (guardado && guardado.id === sessao.user.id) return guardado;
    }
    console.warn(erro);
    return null;
  }
  if (!usuario || !usuario.ativo) {
    await encerrarSessao();
    return null;
  }
  await usuariosRepo.guardarPerfilNoAparelho(usuario);
  return usuario;
}

// Chama `callback` quando a sessão termina (saída nesta ou em outra parte do app).
// Devolve a função que cancela a escuta.
export function ouvirFimDaSessao(callback) {
  if (!supabaseConfigurado) return () => {};
  return autenticacaoRepo.aoMudarSessao((evento) => {
    if (evento === 'SIGNED_OUT') callback();
  });
}

export async function sair() {
  await encerrarSessao();
}

// Recuperação de senha (RF03), em dois passos:
//   1. enviarCodigoDeRecuperacao: o Supabase manda um código de 6 dígitos ao e-mail;
//   2. redefinirSenha: confere o código, grava a nova senha e já entra no app.
// Por código, e não por link, porque no Expo Go o endereço do app muda conforme a rede.
export async function enviarCodigoDeRecuperacao(email) {
  if (!emailValido(email)) {
    throw erroDeValidacao('Informe um e-mail válido.', { email: 'Informe um e-mail válido.' });
  }
  exigirConfiguracao();
  await comMensagem(autenticacaoRepo.enviarCodigoDeRecuperacao(email.trim().toLowerCase()));
}

export async function redefinirSenha({ email, codigo, senha, confirmacao }) {
  const campos = {};
  const codigoLimpo = (codigo || '').replace(/\s/g, '');
  if (!/^\d{6,8}$/.test(codigoLimpo)) campos.codigo = 'Informe o código de 6 dígitos do e-mail.';
  if (!senhaValida(senha)) campos.senha = 'A senha precisa ter 8 caracteres, com pelo menos 1 letra e 1 número.';
  else if (senha !== confirmacao) campos.confirmacao = 'As senhas não são iguais.';
  lancarSeHouverErros(campos);
  if (!emailValido(email)) throw erroDeValidacao('Informe um e-mail válido.');
  exigirConfiguracao();

  const sessao = await comMensagem(autenticacaoRepo.redefinirSenha(email.trim().toLowerCase(), codigoLimpo, senha));
  return carregarPerfil(sessao);
}
