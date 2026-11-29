import { useCallback, useEffect, useRef, useState } from 'react';
import * as pubchemService from '../services/pubchemService';

// Seção "Dados do reagente" do detalhe do item (ADR-007): carrega da PubChem ou do cache e
// controla os estados só desta seção, sem atrasar o resto da tela.
// Consulta de novo quando o CAS, o nome ou o tipo do item mudam (ex.: depois de editar).
export function useDadosDoReagente(item) {
  const [estado, setEstado] = useState({ carregando: false, resultado: null });
  const controle = useRef(null);
  const ativo = pubchemService.deveConsultar(item);
  const tipo = item ? item.tipo : null;
  const cas = item ? item.cas : null;
  const nome = item ? item.nome : null;

  const consultar = useCallback(
    async (forcar = false) => {
      if (controle.current) controle.current.abort();
      if (!pubchemService.deveConsultar({ tipo, cas, nome })) {
        setEstado({ carregando: false, resultado: null });
        return;
      }
      const atual = new AbortController();
      controle.current = atual;
      setEstado((anterior) => ({ carregando: true, resultado: forcar ? anterior.resultado : null }));
      try {
        const resultado = await pubchemService.consultarReagente({ tipo, cas, nome }, { forcar, signal: atual.signal });
        if (!atual.signal.aborted) setEstado({ carregando: false, resultado });
      } catch (erro) {
        if (!atual.signal.aborted) {
          console.warn(erro);
          setEstado({ carregando: false, resultado: { situacao: 'falha', mensagem: pubchemService.MENSAGENS.falha } });
        }
      }
    },
    [tipo, cas, nome]
  );

  useEffect(() => {
    consultar();
  }, [consultar]);

  useEffect(() => () => controle.current && controle.current.abort(), []);

  return {
    ativo,
    carregando: estado.carregando,
    resultado: estado.resultado,
    tentarNovamente: () => consultar(false),
    atualizar: () => consultar(true),
  };
}
