import { useAuth } from '../context/AuthContext';
import * as relatorioService from '../services/relatorioService';
import { useDados } from './useDados';
import { useAcao } from './useAcao';

// Relatório do inventário (RF25): conteúdo para a tela e a ação de compartilhar em PDF.
export function useRelatorio() {
  const { usuario } = useAuth();
  const relatorio = useDados(() => relatorioService.montar(usuario), [usuario.diasAlertaValidade, usuario.perfil]);
  const compartilhar = useAcao(relatorioService.compartilharPdf);
  return { ...relatorio, compartilhar };
}
