import { exigirSupabase, ErroDoServidor } from './supabase';

// Leitura do rótulo pela IA (RF08, ADR-006): prepara a foto e chama a Edge Function
// `extrair-rotulo` do Supabase. A chave do Gemini fica só no Supabase; o app manda a foto e
// o token do usuário (o cliente do Supabase inclui o token sozinho).

const LARGURA_MAXIMA = 1280;
const QUALIDADE = 0.6;

// Reduz a foto para JPEG de até 1280 px de largura (fica bem abaixo de 500 KB, RNF08) e
// devolve em base64. O módulo é carregado dentro de try/catch: se não existir no Expo Go,
// a foto segue como veio da câmera (já tirada com qualidade reduzida).
export async function prepararImagem(foto) {
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    const contexto = ImageManipulator.manipulate(foto.uri);
    if (foto.width && foto.width > LARGURA_MAXIMA) contexto.resize({ width: LARGURA_MAXIMA });
    const imagem = await contexto.renderAsync();
    const salva = await imagem.saveAsync({ compress: QUALIDADE, format: SaveFormat.JPEG, base64: true });
    if (salva.base64) return { imagemBase64: salva.base64, mimeType: 'image/jpeg' };
  } catch (erro) {
    console.warn('Não foi possível reduzir a foto; enviando a original.', erro);
  }
  if (!foto.base64) throw new Error('Foto sem conteúdo para enviar.');
  return { imagemBase64: foto.base64, mimeType: 'image/jpeg' };
}

// Devolve os campos lidos ou lança ErroDoServidor com o `status` HTTP da função
// (0 = sem conexão ou cancelado).
export async function extrairRotulo(imagem, { signal, tempoLimiteMs } = {}) {
  const { data, error } = await exigirSupabase().functions.invoke('extrair-rotulo', {
    body: imagem,
    signal,
    timeout: tempoLimiteMs,
  });
  if (!error) return data;

  const resposta = error.context;
  if (resposta && typeof resposta.status === 'number') {
    let mensagem = null;
    try {
      mensagem = (await resposta.json()).erro;
    } catch {
      // corpo vazio ou não JSON
    }
    throw new ErroDoServidor({ message: mensagem || error.message, code: 'ia', status: resposta.status });
  }
  throw new ErroDoServidor({ message: error.message, code: 'ia', status: 0 });
}
