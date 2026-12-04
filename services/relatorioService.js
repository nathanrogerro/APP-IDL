import * as itensService from './itensService';
import * as emprestimosRepo from '../data/emprestimosRepository';
import * as arquivosRepo from '../data/arquivosRepository';
import { TIPOS_ITEM, rotuloDe } from '../constants/rotulos';
import { agoraISO, diferencaEmDias, formatarDataHora, hojeISO, isoParaBr, plural } from '../utils/datas';
import { compararTexto, formatarQuantidade } from '../utils/texto';
import { erroDeValidacao } from './erros';
import { pode } from './permissoes';

// Relatório do inventário (RF25, US11): primeiro aparece na tela; depois o usuário gera o PDF
// e compartilha pelo menu do aparelho. Só Administrador e Técnico (matriz de permissões).
// Os dados vêm da cópia local, a mesma que as listas mostram.

// Situação de um item para o relatório, da mais grave para a mais leve.
export function situacaoDoItem(item) {
  const { status } = item;
  if (status.validade === 'vencido') {
    const dias = -status.diasParaVencer;
    return { texto: `Vencido há ${dias} ${plural(dias, 'dia', 'dias')}`, tom: 'perigo' };
  }
  if (status.validade === 'vencendo') {
    const dias = status.diasParaVencer;
    return { texto: dias === 0 ? 'Vence hoje' : `Vence em ${dias} ${plural(dias, 'dia', 'dias')}`, tom: 'alerta' };
  }
  if (status.semSaldo) return { texto: 'Sem saldo', tom: 'perigo' };
  if (status.abaixoMinimo) return { texto: 'Abaixo do mínimo', tom: 'alerta' };
  return { texto: 'Em dia', tom: 'ok' };
}

export async function montar(usuario) {
  if (!pode(usuario, 'exportar')) throw erroDeValidacao('Seu perfil não pode gerar o relatório do inventário.');
  const diasAlerta = usuario.diasAlertaValidade || 30;
  const hoje = hojeISO();
  const itens = await itensService.listar({ diasAlerta });
  const abertos = await emprestimosRepo.listarAbertos({ hoje });

  const porLocal = new Map();
  for (const item of itens) {
    const local = item.localDescricao || 'Sem local';
    if (!porLocal.has(local)) porLocal.set(local, []);
    porLocal.get(local).push({
      id: item.id,
      nome: item.nome,
      tipo: rotuloDe(TIPOS_ITEM, item.tipo),
      quantidade: formatarQuantidade(item.quantidade, item.unidade),
      emprestado: item.status.emprestado > 0 ? formatarQuantidade(item.status.emprestado, item.unidade) : null,
      validade: item.validade ? isoParaBr(item.validade) : '—',
      situacao: situacaoDoItem(item),
    });
  }
  const locais = [...porLocal.entries()]
    .sort(([a], [b]) => compararTexto(a, b))
    .map(([descricao, lista]) => ({ descricao, itens: lista }));

  const atrasados = abertos
    .filter((e) => e.dataPrevista < hoje)
    .map((e) => ({
      id: e.id,
      item: e.itemNome,
      usuario: e.usuarioNome,
      dataPrevista: isoParaBr(e.dataPrevista),
      diasDeAtraso: diferencaEmDias(e.dataPrevista, hoje),
    }));

  return {
    geradoEm: agoraISO(),
    geradoPor: usuario.nome,
    diasAlerta,
    totais: {
      itens: itens.length,
      vencidos: itens.filter((i) => i.status.validade === 'vencido').length,
      vencendo: itens.filter((i) => i.status.validade === 'vencendo').length,
      abaixoMinimo: itens.filter((i) => i.status.abaixoMinimo).length,
      emprestimosAbertos: abertos.length,
      atrasados: atrasados.length,
    },
    locais,
    atrasados,
  };
}

const CORES_DA_SITUACAO = { perigo: '#B91C1C', alerta: '#92400E', ok: '#166534' };

function escapar(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// HTML do PDF: o mesmo conteúdo da tela, em tabelas, para A4.
export function gerarHtml(relatorio) {
  const { totais } = relatorio;
  const cartoes = [
    ['Itens', totais.itens],
    ['Vencidos', totais.vencidos],
    [`Vencendo (${relatorio.diasAlerta} dias)`, totais.vencendo],
    ['Abaixo do mínimo', totais.abaixoMinimo],
    ['Empréstimos abertos', totais.emprestimosAbertos],
    ['Devoluções atrasadas', totais.atrasados],
  ]
    .map(([rotulo, valor]) => `<div class="cartao"><b>${valor}</b><span>${escapar(rotulo)}</span></div>`)
    .join('');

  const secoesDeLocais = relatorio.locais
    .map(
      (local) => `
      <h3>${escapar(local.descricao)}</h3>
      <table>
        <thead><tr><th>Item</th><th>Tipo</th><th>Disponível</th><th>Validade</th><th>Situação</th></tr></thead>
        <tbody>
          ${local.itens
            .map(
              (i) => `<tr>
                <td>${escapar(i.nome)}</td>
                <td>${escapar(i.tipo)}</td>
                <td>${escapar(i.quantidade)}${i.emprestado ? `<br><small>+ ${escapar(i.emprestado)} emprestado</small>` : ''}</td>
                <td>${escapar(i.validade)}</td>
                <td style="color:${CORES_DA_SITUACAO[i.situacao.tom]};font-weight:bold">${escapar(i.situacao.texto)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    )
    .join('');

  const secaoAtrasados = relatorio.atrasados.length
    ? `<h2>Devoluções atrasadas</h2>
      <table>
        <thead><tr><th>Item</th><th>Retirado por</th><th>Devolução prevista</th><th>Atraso</th></tr></thead>
        <tbody>${relatorio.atrasados
          .map(
            (e) => `<tr><td>${escapar(e.item)}</td><td>${escapar(e.usuario)}</td><td>${escapar(e.dataPrevista)}</td>
              <td style="color:#B91C1C;font-weight:bold">${e.diasDeAtraso} ${plural(e.diasDeAtraso, 'dia', 'dias')}</td></tr>`
          )
          .join('')}</tbody>
      </table>`
    : '';

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<style>
  @page { margin: 28px; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #0F172A; font-size: 11px; }
  h1 { font-size: 20px; margin: 0; color: #0F766E; }
  h2 { font-size: 14px; margin: 18px 0 6px; }
  h3 { font-size: 12px; margin: 14px 0 4px; color: #115E59; }
  .sub { color: #475569; margin: 2px 0 12px; }
  .cartoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .cartao { border: 1px solid #E2E8F0; border-radius: 6px; padding: 6px 10px; min-width: 120px; }
  .cartao b { display: block; font-size: 16px; }
  .cartao span { color: #475569; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #F1F5F9; padding: 4px 6px; border-bottom: 1px solid #CBD5E1; }
  td { padding: 4px 6px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
  tr { page-break-inside: avoid; }
  small { color: #475569; }
  .rodape { margin-top: 16px; color: #64748B; font-size: 9px; }
</style></head>
<body>
  <h1>LabSto — Relatório do inventário</h1>
  <p class="sub">Gerado ${escapar(formatarDataHora(relatorio.geradoEm))} por ${escapar(relatorio.geradoPor)}</p>
  <div class="cartoes">${cartoes}</div>
  <h2>Itens por local</h2>
  ${secoesDeLocais || '<p>Nenhum item cadastrado.</p>'}
  ${secaoAtrasados}
  <p class="rodape">Dados da última sincronização do aparelho com o servidor. Validades consideradas "vencendo" com antecedência de ${relatorio.diasAlerta} dias.</p>
</body></html>`;
}

// Gera o PDF do relatório já exibido na tela e abre o menu de compartilhar.
export async function compartilharPdf(relatorio) {
  const nome = `LabSto-inventario-${hojeISO()}.pdf`;
  try {
    const uri = await arquivosRepo.gerarPdf(gerarHtml(relatorio), nome);
    // No navegador, gerarPdf já abriu a janela de impressão ("Salvar como PDF").
    if (uri) await arquivosRepo.compartilhar(uri, { titulo: 'Relatório do inventário' });
  } catch (erro) {
    console.warn(erro);
    throw erroDeValidacao(erro.name === 'ErroDeArquivo' ? erro.message : 'Não foi possível gerar o PDF. Tente novamente.');
  }
}
