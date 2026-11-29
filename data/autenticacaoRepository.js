import { exigirSupabase, ErroDoServidor } from './supabase';

// Acesso ao Supabase Auth (ADR-005). E-mail e senha ficam só no Supabase (RNF10).
// As mensagens para o usuário são montadas em services/authService.js.

function falhaDeAutenticacao(error) {
  return new ErroDoServidor({ message: error.message, code: error.code || error.name, status: error.status });
}

export async function entrar(email, senha) {
  const { data, error } = await exigirSupabase().auth.signInWithPassword({ email, password: senha });
  if (error) throw falhaDeAutenticacao(error);
  return data.session;
}

// O nome vai nos metadados da conta; o banco cria o registro em `usuarios` a partir dele,
// sempre como Estudante (ADR-008).
export async function cadastrar({ nome, email, senha }) {
  const { data, error } = await exigirSupabase().auth.signUp({
    email,
    password: senha,
    options: { data: { nome } },
  });
  if (error) throw falhaDeAutenticacao(error);
  return data.session;
}

// Encerra a sessão no servidor; sem internet, encerra pelo menos no aparelho.
export async function sair() {
  const cliente = exigirSupabase();
  const { error } = await cliente.auth.signOut();
  if (error) await cliente.auth.signOut({ scope: 'local' });
}

// Sessão guardada no aparelho (funciona sem internet).
export async function sessaoAtual() {
  const { data, error } = await exigirSupabase().auth.getSession();
  if (error) throw falhaDeAutenticacao(error);
  return data.session;
}

// Avisa quando a sessão termina por fora do app (token expirado e não renovado, por exemplo).
export function aoMudarSessao(callback) {
  const { data } = exigirSupabase().auth.onAuthStateChange((evento, sessao) => callback(evento, sessao));
  return () => data.subscription.unsubscribe();
}

// Recuperação de senha por código enviado ao e-mail (RF03, ADR-005).
// O e-mail usa o modelo "Reset Password" do Supabase com {{ .Token }} (README). O Supabase
// responde do mesmo jeito para e-mails com e sem conta, para não revelar quem é cadastrado.
export async function enviarCodigoDeRecuperacao(email) {
  const { error } = await exigirSupabase().auth.resetPasswordForEmail(email);
  if (error) throw falhaDeAutenticacao(error);
}

// Confere o código e troca a senha. O código vale uma vez: conferido, ele abre uma sessão.
// Se a troca falhar depois disso (ex.: senha igual à anterior), a sessão continua aberta e a
// próxima tentativa troca a senha sem pedir o código de novo.
// Devolve a sessão, já com a nova senha.
export async function redefinirSenha(email, codigo, novaSenha) {
  const cliente = exigirSupabase();
  const { data: atual } = await cliente.auth.getSession();
  let sessao = atual && atual.session;
  if (!sessao || (sessao.user.email || '').toLowerCase() !== email) {
    const verificacao = await cliente.auth.verifyOtp({ email, token: codigo, type: 'recovery' });
    if (verificacao.error) throw falhaDeAutenticacao(verificacao.error);
    sessao = verificacao.data.session;
  }
  const troca = await cliente.auth.updateUser({ password: novaSenha });
  if (troca.error) throw falhaDeAutenticacao(troca.error);
  return sessao;
}
