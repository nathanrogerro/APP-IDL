// Converte o quadro de enquadramento desenhado na tela em um recorte da foto (RF08).
//
// A pré-visualização da câmera ocupa a tela inteira no modo "cobrir": a imagem é ampliada até
// preencher a tela, e o que sobra nas bordas fica de fora. Por isso o quadro da tela
// corresponde a uma região proporcionalmente maior da foto, deslocada pelo corte das bordas.
// A margem deixa uma folga em volta do quadro, para não cortar o rótulo se ele passar um
// pouco da moldura.
export function calcularRecorte({ fotoLargura, fotoAltura, telaLargura, telaAltura, quadro, margem = 0.08 }) {
  if (!fotoLargura || !fotoAltura || !telaLargura || !telaAltura || !quadro) return null;

  const escala = Math.max(telaLargura / fotoLargura, telaAltura / fotoAltura);
  const sobraX = (fotoLargura * escala - telaLargura) / 2;
  const sobraY = (fotoAltura * escala - telaAltura) / 2;

  const folgaX = quadro.width * margem;
  const folgaY = quadro.height * margem;
  const esquerda = (quadro.x - folgaX + sobraX) / escala;
  const topo = (quadro.y - folgaY + sobraY) / escala;
  const direita = (quadro.x + quadro.width + folgaX + sobraX) / escala;
  const baixo = (quadro.y + quadro.height + folgaY + sobraY) / escala;

  const originX = Math.max(0, Math.floor(esquerda));
  const originY = Math.max(0, Math.floor(topo));
  const width = Math.min(fotoLargura, Math.ceil(direita)) - originX;
  const height = Math.min(fotoAltura, Math.ceil(baixo)) - originY;
  if (width < 50 || height < 50) return null;
  return { originX, originY, width, height };
}
