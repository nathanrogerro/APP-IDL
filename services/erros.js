// Erros de regra de negócio, com mensagem pronta para o usuário (ADR-004, "Tratamento de erros").
//
// `campos` indica a qual campo do formulário cada mensagem pertence, para a tela poder
// destacar o campo certo. Ex.: { quantidade: 'Saldo insuficiente. Disponível: 3 frascos.' }

export function erroDeValidacao(mensagem, campos = null) {
  const erro = new Error(mensagem);
  erro.name = 'ErroDeValidacao';
  erro.campos = campos;
  return erro;
}

export function ehErroDeValidacao(erro) {
  return !!erro && erro.name === 'ErroDeValidacao';
}

// Junta vários erros de campo em um só (formulários validam todos os campos de uma vez).
export function lancarSeHouverErros(campos) {
  const chaves = Object.keys(campos);
  if (chaves.length) {
    throw erroDeValidacao(campos[chaves[0]], campos);
  }
}

// Mensagem a exibir para qualquer erro: regra de negócio mostra o próprio texto;
// erro técnico (banco, código) mostra uma mensagem genérica.
export function mensagemDoErro(erro, padrao = 'Não foi possível concluir a operação. Tente novamente.') {
  if (ehErroDeValidacao(erro)) return erro.message;
  if (erro && erro.name === 'ErroSimulado') return erro.message;
  return padrao;
}

// ---------------------------------------------------------------------------
// Erros do servidor (Supabase) → mensagens para o usuário
// ---------------------------------------------------------------------------

const MENSAGEM_SEM_CONEXAO = 'Sem conexão com o servidor. Verifique a internet e tente novamente.';

// Códigos do Supabase Auth: https://supabase.com/docs/guides/auth/debugging/error-codes
const MENSAGENS_DO_LOGIN = {
  invalid_credentials: { mensagem: 'E-mail ou senha inválidos.' },
  user_already_exists: { mensagem: 'E-mail já em uso.', campo: 'email' },
  email_exists: { mensagem: 'E-mail já em uso.', campo: 'email' },
  email_address_invalid: { mensagem: 'Informe um e-mail válido.', campo: 'email' },
  weak_password: { mensagem: 'A senha precisa ter 8 caracteres, com pelo menos 1 letra e 1 número.', campo: 'senha' },
  same_password: { mensagem: 'A nova senha precisa ser diferente da atual.', campo: 'senha' },
  otp_expired: { mensagem: 'Código inválido ou expirado. Peça um novo código.', campo: 'codigo' },
  email_not_confirmed: { mensagem: 'Confirme o seu e-mail antes de entrar.' },
  over_request_rate_limit: { mensagem: 'Muitas tentativas. Tente novamente mais tarde.' },
  over_email_send_rate_limit: { mensagem: 'Muitos e-mails enviados. Tente novamente mais tarde.' },
};

export function ehFalhaDeConexao(erro) {
  if (!erro) return false;
  const texto = String(erro.message || '');
  return (
    erro.status === 0 ||
    erro.codigo === 'AuthRetryableFetchError' ||
    /Network request failed|Failed to fetch|fetch failed/i.test(texto)
  );
}

// Converte o erro do servidor em ErroDeValidacao quando há uma mensagem para o usuário.
// Os erros levantados pelas funções do banco (supabase/03-funcoes.sql) já vêm em português,
// com a dica `campo:<nome>` indicando o campo do formulário.
export function traduzirErroDoServidor(erro) {
  if (!erro || ehErroDeValidacao(erro)) return erro;
  if (ehFalhaDeConexao(erro)) return erroDeValidacao(MENSAGEM_SEM_CONEXAO);
  if (erro.name !== 'ErroDoServidor') return erro;

  const doLogin = MENSAGENS_DO_LOGIN[erro.codigo];
  if (doLogin) {
    return erroDeValidacao(doLogin.mensagem, doLogin.campo ? { [doLogin.campo]: doLogin.mensagem } : null);
  }
  if (erro.codigo === 'P0001') {
    const campo = erro.dica && erro.dica.startsWith('campo:') ? erro.dica.slice('campo:'.length) : null;
    return erroDeValidacao(erro.message, campo ? { [campo]: erro.message } : null);
  }
  if (erro.codigo === '42501') {
    return erroDeValidacao('Seu perfil não tem permissão para esta ação.');
  }
  return erro;
}

// Executa uma chamada ao servidor e converte o erro dela em mensagem para o usuário.
export async function comMensagem(promessa) {
  try {
    return await promessa;
  } catch (erro) {
    throw traduzirErroDoServidor(erro);
  }
}
