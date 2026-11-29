import { useCallback, useEffect, useRef, useState } from 'react';
import * as iaService from '../services/iaService';

// Leitura do rótulo pela IA para a tela de foto (RF08, RNF02): controla o "lendo..." e
// permite cancelar. `ler` devolve { campos } ou { erro, cancelado }.
export function useLeituraDoRotulo() {
  const [lendo, setLendo] = useState(false);
  const controle = useRef(null);

  // Se a tela fechar no meio da leitura, cancela o pedido.
  useEffect(() => () => controle.current && controle.current.abort(), []);

  const ler = useCallback(async (foto) => {
    controle.current = new AbortController();
    setLendo(true);
    try {
      const campos = await iaService.lerRotulo(foto, { signal: controle.current.signal });
      return { campos };
    } catch (erro) {
      return { erro: erro.message, cancelado: !!erro.cancelado };
    } finally {
      controle.current = null;
      setLendo(false);
    }
  }, []);

  // Recorta a foto na moldura logo depois de fotografar; se falhar, segue com a foto inteira.
  const preparar = useCallback(async (foto, enquadramento) => {
    try {
      return await iaService.prepararFoto(foto, enquadramento);
    } catch (erro) {
      console.warn(erro);
      return foto;
    }
  }, []);

  const cancelar = useCallback(() => {
    if (controle.current) controle.current.abort();
  }, []);

  return { ler, preparar, cancelar, lendo };
}
