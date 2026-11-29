import { useCallback, useEffect, useState } from 'react';
import * as bancoService from '../services/bancoService';
import { definirErroSimulado, erroSimuladoAtivo } from '../utils/simulacao';

// Prepara o banco local antes de mostrar qualquer tela (usado no layout raiz).
export function usePrepararBanco() {
  const [estado, setEstado] = useState({ pronto: false, erro: null });

  const preparar = useCallback(async () => {
    setEstado({ pronto: false, erro: null });
    try {
      await bancoService.preparar();
      setEstado({ pronto: true, erro: null });
    } catch (erro) {
      console.warn(erro);
      setEstado({ pronto: false, erro: 'Não foi possível abrir o banco de dados do aparelho.' });
    }
  }, []);

  useEffect(() => {
    preparar();
  }, [preparar]);

  return { ...estado, tentarNovamente: preparar };
}

// Ferramenta de demonstração da tela Perfil (modo de desenvolvimento).
export function useFerramentasDeDemonstracao() {
  const [erroSimulado, setErroSimulado] = useState(erroSimuladoAtivo());

  const alternarErroSimulado = useCallback((ativo) => {
    definirErroSimulado(ativo);
    setErroSimulado(ativo);
  }, []);

  return { erroSimulado, alternarErroSimulado };
}
