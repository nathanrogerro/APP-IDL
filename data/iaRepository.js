import { exigirSupabase, ErroDoServidor } from './supabase';
import { calcularRecorte } from '../utils/recorte';

// Leitura do rótulo pela IA (RF08, ADR-006): prepara a foto e chama a Edge Function
// `extrair-rotulo` do Supabase. A chave do Gemini fica só no Supabase; o app manda a foto e
// o token do usuário (o cliente do Supabase inclui o token sozinho).

const LADO_MAXIMO = 1600;
const QUALIDADE = 0.75;

// Prepara a foto para a IA:
//   1. recorta só a área da moldura que aparecia na tela (com uma folga), para o rótulo
//      ocupar a imagem inteira e as letras ficarem legíveis;
//   2. reduz para JPEG com o lado maior de até 1600 px (≤ 500 KB, RNF08).
// Devolve { uri, imagemBase64, mimeType, recortada }. A `uri` é a da imagem recortada, que a
// tela mostra para o usuário conferir antes de enviar.
// O módulo de imagem é carregado dentro de try/catch: se não existir no Expo Go, a foto
// segue inteira, como veio da câmera.
export async function prepararImagem(foto, enquadramento = null) {
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    // Primeira passada: aplica a orientação da foto, para as medidas ficarem como na tela.
    const original = await ImageManipulator.manipulate(foto.uri).renderAsync();
    const recorte = enquadramento
      ? calcularRecorte({
          fotoLargura: original.width,
          fotoAltura: original.height,
          telaLargura: enquadramento.tela.width,
          telaAltura: enquadramento.tela.height,
          quadro: enquadramento.quadro,
          margem: 0.12,
        })
      : null;

    const contexto = ImageManipulator.manipulate(original);
    if (recorte) contexto.crop(recorte);
    // Lado maior com no máximo 1600 px (RNF08), mantendo a proporção.
    const largura = recorte ? recorte.width : original.width;
    const altura = recorte ? recorte.height : original.height;
    if (Math.max(largura, altura) > LADO_MAXIMO) {
      contexto.resize(largura >= altura ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO });
    }
    const imagem = await contexto.renderAsync();
    const salva = await imagem.saveAsync({ compress: QUALIDADE, format: SaveFormat.JPEG, base64: true });
    if (salva.base64) {
      return { uri: salva.uri, imagemBase64: salva.base64, mimeType: 'image/jpeg', recortada: !!recorte };
    }
  } catch (erro) {
    console.warn('Não foi possível recortar a foto; enviando a original.', erro);
  }
  if (!foto.base64) throw new Error('Foto sem conteúdo para enviar.');
  return { uri: foto.uri, imagemBase64: foto.base64, mimeType: 'image/jpeg', recortada: false };
}

// Devolve os campos lidos ou lança ErroDoServidor com o `status` HTTP da função
// (0 = sem conexão ou cancelado).
export async function extrairRotulo(imagem, { signal, tempoLimiteMs } = {}) {
  const { data, error } = await exigirSupabase().functions.invoke('extrair-rotulo', {
    body: { imagemBase64: imagem.imagemBase64, mimeType: imagem.mimeType },
    signal,
    timeout: tempoLimiteMs,
  });
  if (!error) return data;

  const resposta = error.context;
  if (resposta && typeof resposta.status === 'number') {
    let corpo = {};
    try {
      corpo = (await resposta.json()) || {};
    } catch {
      // corpo vazio ou não JSON
    }
    const falha = new ErroDoServidor({ message: corpo.erro || error.message, code: 'ia', status: resposta.status });
    // Sem `erro` no corpo, a resposta não veio da função (ex.: 404 do Supabase quando a função
    // não existe com o nome `extrair-rotulo`); a mensagem dele vira o detalhe.
    falha.detalhe = corpo.detalhe || (!corpo.erro && (corpo.message || corpo.msg)) || null;
    throw falha;
  }
  throw new ErroDoServidor({ message: error.message, code: 'ia', status: 0 });
}
