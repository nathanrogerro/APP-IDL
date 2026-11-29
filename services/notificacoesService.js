import * as notificacoesRepo from '../data/notificacoesRepository';
import * as itensRepo from '../data/itensRepository';
import * as emprestimosRepo from '../data/emprestimosRepository';
import { hojeISO, plural, somarDias } from '../utils/datas';
import { erroDeValidacao } from './erros';

// Notificação local diária (RF20): às 8h, um resumo de itens vencidos, vencendo e devoluções
// atrasadas, se o usuário ativou a opção no Perfil e o aparelho permitiu notificações.
//
// Notificação local não roda código na hora de aparecer: o texto é montado quando é agendada.
// Por isso o app agenda os próximos 7 dias de uma vez, calculando o que estará vencido ou
// atrasado em cada dia, e refaz a agenda sempre que abre, sincroniza ou muda a preferência.
// Dias sem nada a avisar não recebem notificação.

export const DIAS_AGENDADOS = 7;
export const HORA_DO_AVISO = 8;

export const MENSAGENS = {
  negada: 'O aparelho não permitiu notificações para o Expo Go. Para receber o resumo diário, libere as notificações nas configurações do aparelho.',
  indisponivel: 'Notificações não estão disponíveis neste aparelho. Os alertas continuam no Painel.',
};

function quantos(n, singular, pluralTexto) {
  return `${n} ${plural(n, singular, pluralTexto)}`;
}

// Texto do aviso de um dia, ou null se não houver nada a avisar.
export function montarResumo({ vencidos, vencendo, atrasados, diasAlerta }) {
  const partes = [];
  if (vencidos) partes.push(quantos(vencidos, 'item vencido', 'itens vencidos'));
  if (vencendo) partes.push(`${quantos(vencendo, 'item vence', 'itens vencem')} em até ${diasAlerta} dias`);
  if (atrasados) partes.push(quantos(atrasados, 'devolução atrasada', 'devoluções atrasadas'));
  if (!partes.length) return null;
  const texto = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0];
  return `${texto[0].toUpperCase()}${texto.slice(1)}.`;
}

// Calcula, a partir da cópia local, o aviso de cada um dos próximos dias.
// `agora` permite testar sem depender do relógio.
export async function planejar({ diasAlerta = 30, agora = new Date() } = {}) {
  const hoje = hojeISO(agora);
  const itens = await itensRepo.listar({});
  const abertos = await emprestimosRepo.listarAbertos({ hoje });
  const comValidade = itens.filter((i) => i.validade);
  const planos = [];
  for (let d = 0; d <= DIAS_AGENDADOS; d++) {
    const dia = somarDias(hoje, d);
    const quando = new Date(`${dia}T${String(HORA_DO_AVISO).padStart(2, '0')}:00:00`);
    if (quando <= agora) continue; // hoje, se já passou das 8h
    if (planos.length === DIAS_AGENDADOS) break;
    const limite = somarDias(dia, diasAlerta);
    const corpo = montarResumo({
      vencidos: comValidade.filter((i) => i.validade < dia).length,
      vencendo: comValidade.filter((i) => i.validade >= dia && i.validade <= limite).length,
      atrasados: abertos.filter((e) => e.dataPrevista < dia).length,
      diasAlerta,
    });
    if (corpo) planos.push({ quando, titulo: 'LabSto: alertas do dia', corpo });
  }
  return planos;
}

// Refaz a agenda conforme a preferência do usuário. Nunca lança: notificação é um extra, e a
// falha dela não pode atrapalhar a abertura do app (os alertas continuam no Painel).
export async function reagendar(usuario) {
  try {
    if (!usuario || !usuario.notificacoesAtivas) {
      if (notificacoesRepo.jaCarregado()) await notificacoesRepo.cancelarTodas();
      return 0;
    }
    await notificacoesRepo.cancelarTodas();
    if ((await notificacoesRepo.permissao()) !== 'concedida') return 0;
    const planos = await planejar({ diasAlerta: usuario.diasAlertaValidade || 30 });
    await notificacoesRepo.agendar(planos);
    return planos.length;
  } catch (erro) {
    console.warn('Não foi possível agendar as notificações:', erro);
    return 0;
  }
}

// Ao ligar a opção no Perfil: pede a permissão do aparelho. Se for negada, lança um erro com
// `permissaoNegada`, para a tela oferecer o atalho às configurações (permissão negada tratada,
// como pede o enunciado para recursos nativos).
export async function pedirPermissao() {
  const situacao = await notificacoesRepo.pedirPermissao();
  if (situacao === 'concedida') return;
  const erro = erroDeValidacao(situacao === 'indisponivel' ? MENSAGENS.indisponivel : MENSAGENS.negada);
  erro.permissaoNegada = situacao !== 'indisponivel';
  throw erro;
}

export async function cancelarTodas() {
  try {
    await notificacoesRepo.cancelarTodas();
  } catch (erro) {
    console.warn(erro);
  }
}
