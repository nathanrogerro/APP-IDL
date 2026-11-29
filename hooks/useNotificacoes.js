import { useEffect } from 'react';
import { Linking } from 'react-native';
import { useAuth } from '../context/AuthContext';
import * as notificacoesService from '../services/notificacoesService';
import { ouvirSincronizacao } from '../services/sincronizacaoService';
import { useAcao } from './useAcao';

// Mantém a agenda da notificação diária (RF20) em dia: ao abrir o app, quando a sincronização
// traz dados novos e quando o usuário muda a opção ou o prazo do alerta. Usado no layout das
// telas privadas, então só roda com alguém logado.
export function useAgendaDeNotificacoes() {
  const { usuario } = useAuth();
  const id = usuario ? usuario.id : null;
  const ativas = usuario ? usuario.notificacoesAtivas : false;
  const dias = usuario ? usuario.diasAlertaValidade : null;

  useEffect(() => {
    if (!id) return undefined;
    const atual = { id, notificacoesAtivas: ativas, diasAlertaValidade: dias };
    notificacoesService.reagendar(atual);
    return ouvirSincronizacao(() => notificacoesService.reagendar(atual));
  }, [id, ativas, dias]);
}

// Pedido de permissão ao ligar a opção no Perfil. Se o aparelho negar, `permissaoNegada`
// fica verdadeiro e a tela mostra o atalho para as configurações.
export function usePermissaoDeNotificacoes() {
  const acao = useAcao(notificacoesService.pedirPermissao);
  return { ...acao, abrirConfiguracoes: () => Linking.openSettings() };
}
