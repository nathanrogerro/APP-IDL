// Notificações locais (RF20) com o expo-notifications. Notificação LOCAL funciona no Expo Go;
// push remoto não (PRD, revisão do RF20).
//
// O módulo é carregado só quando usado e dentro de try/catch: se não existir na versão do
// Expo Go, a notificação fica indisponível e o resto do app segue normal.

import { Platform } from 'react-native';

const CANAL = 'alertas-diarios';
let modulo;
let configurado = false;

function notificacoes() {
  if (modulo === undefined) {
    // No navegador não há notificação local agendada: a opção avisa que está indisponível.
    if (Platform.OS === 'web') {
      modulo = null;
      return modulo;
    }
    try {
      modulo = require('expo-notifications');
    } catch (erro) {
      console.warn('expo-notifications indisponível:', erro);
      modulo = null;
    }
  }
  return modulo;
}

// Se o módulo já foi carregado nesta sessão (para não carregá-lo à toa: no Expo Go, ele
// mostra um aviso amarelo ao ser carregado).
export function jaCarregado() {
  return !!modulo;
}

// Mostra a notificação mesmo com o app aberto e cria o canal do Android (obrigatório).
async function configurar(N) {
  if (configurado) return;
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  try {
    await N.setNotificationChannelAsync(CANAL, { name: 'Alertas diários', importance: N.AndroidImportance.DEFAULT });
  } catch {
    // iOS não tem canais
  }
  configurado = true;
}

function situacao(resposta) {
  if (resposta.granted) return 'concedida';
  return resposta.canAskAgain === false ? 'bloqueada' : 'negada';
}

// 'concedida' | 'negada' | 'bloqueada' (negada sem poder perguntar de novo) | 'indisponivel'
export async function permissao() {
  const N = notificacoes();
  if (!N) return 'indisponivel';
  return situacao(await N.getPermissionsAsync());
}

export async function pedirPermissao() {
  const N = notificacoes();
  if (!N) return 'indisponivel';
  await configurar(N);
  const atual = await N.getPermissionsAsync();
  if (atual.granted || atual.canAskAgain === false) return situacao(atual);
  return situacao(await N.requestPermissionsAsync());
}

export async function cancelarTodas() {
  const N = notificacoes();
  if (N) await N.cancelAllScheduledNotificationsAsync();
}

// Agenda uma notificação para cada { quando: Date, titulo, corpo }.
export async function agendar(lista) {
  const N = notificacoes();
  if (!N) return;
  await configurar(N);
  for (const { quando, titulo, corpo } of lista) {
    await N.scheduleNotificationAsync({
      content: { title: titulo, body: corpo, data: { tela: '/' } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: quando, channelId: CANAL },
    });
  }
}
