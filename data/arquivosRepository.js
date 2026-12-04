import { Platform } from 'react-native';

// Geração e compartilhamento de arquivos no aparelho (RF25): PDF a partir de HTML
// (expo-print) e o menu de compartilhar do sistema (expo-sharing).
//
// Os módulos são carregados só quando usados e dentro de try/catch: se algum não existir na
// versão do Expo Go, o erro vira uma mensagem na tela, e o resto do app continua funcionando.

// O Metro só aceita require com o nome do pacote escrito por extenso, por isso uma função
// para cada módulo.
function carregarPrint() {
  try {
    return require('expo-print');
  } catch (erro) {
    console.warn('Módulo expo-print indisponível:', erro);
    return null;
  }
}

function carregarSharing() {
  try {
    return require('expo-sharing');
  } catch (erro) {
    console.warn('Módulo expo-sharing indisponível:', erro);
    return null;
  }
}

export class ErroDeArquivo extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroDeArquivo';
  }
}

// Gera o PDF e devolve o endereço do arquivo, já com o nome pedido (ex.: LabSto-inventario.pdf).
//
// No Expo Go, o expo-print grava o PDF numa pasta do próprio Expo Go que o app não tem
// permissão de ler ("Missing 'READ' permission"), e o menu de compartilhar recusa o arquivo.
// Por isso o PDF vem em base64 e é gravado de novo na pasta de cache do app, com o nome certo.
export async function gerarPdf(html, nomeDoArquivo) {
  const Print = carregarPrint();
  if (!Print) throw new ErroDeArquivo('Este aparelho não consegue gerar PDF.');
  // No navegador não há arquivo nem menu de compartilhar: abre a janela de impressão, onde
  // a pessoa escolhe "Salvar como PDF". Devolve null para avisar que não há arquivo.
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return null;
  }
  // A4 em pontos (72 por polegada): 595 x 842.
  const { uri, base64 } = await Print.printToFileAsync({ html, width: 595, height: 842, base64: true });
  if (!base64) return uri;
  return gravarNoCache(base64, nomeDoArquivo);
}

// Grava o PDF (base64) na pasta de cache do app. Tenta a API nova do expo-file-system e,
// se ela não existir, a antiga, como no banco local (data/armazenamento.js).
async function gravarNoCache(base64, nomeDoArquivo) {
  try {
    const { File, Paths } = require('expo-file-system');
    const arquivo = new File(Paths.cache, nomeDoArquivo);
    arquivo.create({ overwrite: true });
    await arquivo.write(base64, { encoding: 'base64' });
    return arquivo.uri;
  } catch (erro) {
    console.warn('API nova do expo-file-system falhou ao gravar o PDF; tentando a antiga.', erro);
  }
  try {
    const FileSystem = require('expo-file-system/legacy');
    const caminho = `${FileSystem.cacheDirectory}${nomeDoArquivo}`;
    await FileSystem.writeAsStringAsync(caminho, base64, { encoding: 'base64' });
    return caminho;
  } catch (erro) {
    console.warn('Não foi possível gravar o PDF:', erro);
    throw new ErroDeArquivo('Não foi possível salvar o PDF no aparelho.');
  }
}

// Abre o menu de compartilhar do aparelho (WhatsApp, e-mail, Drive...).
export async function compartilhar(uri, { mimeType = 'application/pdf', titulo } = {}) {
  const Sharing = carregarSharing();
  if (!Sharing || !(await Sharing.isAvailableAsync())) {
    throw new ErroDeArquivo('O compartilhamento não está disponível neste aparelho.');
  }
  await Sharing.shareAsync(uri, { mimeType, UTI: 'com.adobe.pdf', dialogTitle: titulo });
}
