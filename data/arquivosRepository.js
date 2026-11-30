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
export async function gerarPdf(html, nomeDoArquivo) {
  const Print = carregarPrint();
  if (!Print) throw new ErroDeArquivo('Este aparelho não consegue gerar PDF.');
  // A4 em pontos (72 por polegada): 595 x 842.
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  return renomear(uri, nomeDoArquivo);
}

// O expo-print cria o arquivo com um nome aleatório; com o nome certo, quem recebe o PDF
// sabe do que se trata. Se não der para renomear, segue com o nome original.
// No SDK 58, `move` é assíncrono (devolve uma Promise): precisa de `await`, senão a falha
// escapa do try/catch e o compartilhamento recebe um arquivo que ainda não existe.
async function renomear(uri, nomeDoArquivo) {
  try {
    const { File, Paths } = require('expo-file-system');
    const origem = new File(uri);
    const destino = new File(Paths.cache, nomeDoArquivo);
    await origem.move(destino, { overwrite: true });
    return destino.exists ? destino.uri : origem.uri;
  } catch (erro) {
    console.warn('Não foi possível renomear o PDF; segue com o nome original.', erro);
    return uri;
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
