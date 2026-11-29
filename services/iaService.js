import * as iaRepo from '../data/iaRepository';
import { erroDeValidacao } from './erros';

// Leitura do rótulo pela IA (RF08, RF09, ADR-006).
// Regra principal: qualquer falha leva ao cadastro manual, sem perder o que já foi feito.
// Os campos lidos são só SUGESTÕES: nada é salvo sem o usuário tocar em "Salvar" (RNF07).

const TEMPO_LIMITE_MS = 60_000; // RNF02
const CAMPOS = ['nome', 'concentracao', 'fabricante', 'lote', 'cas', 'validade'];

const MENSAGENS = {
  401: 'Sua sessão expirou. Entre novamente para usar a leitura do rótulo.',
  403: 'Seu perfil não pode usar a leitura do rótulo.',
  404: 'A leitura do rótulo não foi encontrada no servidor. Confira se a função extrair-rotulo foi publicada no Supabase.',
  422: 'A leitura do rótulo não deu certo.',
};
const MENSAGEM_PADRAO = 'Não foi possível ler o rótulo agora.';

// Confere de novo o formato que a função promete (defesa caso a resposta venha diferente).
function validarCampos(resposta) {
  const campos = resposta && resposta.campos;
  if (!campos || typeof campos !== 'object') return null;
  const limpos = {};
  for (const campo of CAMPOS) {
    const valor = campos[campo];
    limpos[campo] = typeof valor === 'string' && valor.trim() ? valor.trim() : null;
  }
  if (limpos.validade && !/^\d{4}-\d{2}-\d{2}$/.test(limpos.validade)) limpos.validade = null;
  return CAMPOS.some((campo) => limpos[campo]) ? limpos : null;
}

// Recorta a foto na área da moldura e reduz o tamanho (logo depois de fotografar).
// `enquadramento` = { tela: { width, height }, quadro: { x, y, width, height } }, medidos na tela.
export async function prepararFoto(foto, enquadramento) {
  return iaRepo.prepararImagem(foto, enquadramento);
}

// Com o código HTTP no modo de desenvolvimento, para facilitar o diagnóstico.
function comCodigo(mensagem, erro) {
  const desenvolvimento = typeof __DEV__ !== 'undefined' && __DEV__;
  if (!desenvolvimento || !erro) return mensagem;
  const detalhe = [erro.status ? `código ${erro.status}` : null, erro.detalhe].filter(Boolean).join(', ');
  return detalhe ? `${mensagem} (${detalhe})` : mensagem;
}

// `foto` é a preparada por prepararFoto ({ imagemBase64, mimeType }) ou a da câmera
// ({ uri, base64 }). `signal` permite cancelar pela tela.
// Devolve os campos; em caso de falha, lança ErroDeValidacao com a mensagem para o usuário
// (ou com `cancelado: true`, quando o próprio usuário cancelou).
export async function lerRotulo(foto, { signal } = {}) {
  let resposta;
  try {
    const imagem = foto.imagemBase64 ? foto : await iaRepo.prepararImagem(foto);
    resposta = await iaRepo.extrairRotulo(imagem, { signal, tempoLimiteMs: TEMPO_LIMITE_MS });
  } catch (erro) {
    if (signal && signal.aborted) {
      const cancelado = erroDeValidacao('Leitura cancelada.');
      cancelado.cancelado = true;
      throw cancelado;
    }
    console.warn('Leitura do rótulo falhou:', erro);
    const status = erro && erro.status;
    if (status === 429) throw erroDeValidacao(erro.message || 'Limite de leituras por hoje atingido.');
    throw erroDeValidacao(comCodigo(MENSAGENS[status] || MENSAGEM_PADRAO, erro));
  }

  const campos = validarCampos(resposta);
  if (!campos) throw erroDeValidacao(MENSAGENS[422]);
  return campos;
}
