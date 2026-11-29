import * as pubchemRepo from '../data/pubchemRepository';
import { ADVERTENCIAS_GHS, PICTOGRAMAS_GHS } from '../constants/rotulos';
import { normalizarBusca } from '../utils/texto';

// Dados do reagente na PubChem (RF26, US10, ADR-007).
// Regras:
//   - só para reagentes; busca pelo CAS e, sem CAS, pelo nome;
//   - resposta guardada no aparelho por 30 dias: abrir o mesmo reagente de novo não chama a API
//     e funciona sem internet;
//   - sem internet e com cache vencido, mostra o cache antigo avisando a data;
//   - falha da PubChem nunca bloqueia o detalhe do item (RNF32): o resultado volta como estado,
//     e a tela mostra a mensagem só na seção.

const VALIDADE_DO_CACHE_MS = 30 * 24 * 60 * 60 * 1000;

export const MENSAGENS = {
  naoEncontrado: 'Composto não encontrado na PubChem. Informe o número CAS para melhorar a busca.',
  naoEncontradoPeloCas: 'Composto não encontrado na PubChem. Confira o número CAS do item.',
  falha: 'Não foi possível consultar a PubChem.',
};

export function deveConsultar(item) {
  return !!item && item.tipo === 'reagente' && !!(item.cas || (item.nome && item.nome.trim()));
}

function termoDaBusca(item) {
  if (item.cas) return { termo: item.cas.trim(), chave: `cas:${item.cas.trim()}`, peloCas: true };
  const nome = item.nome.trim();
  return { termo: nome, chave: `nome:${normalizarBusca(nome)}`, peloCas: false };
}

function montarDados(propriedades, perigos) {
  return {
    ...propriedades,
    endereco: pubchemRepo.enderecoNaPubchem(propriedades.cid),
    advertencia: ADVERTENCIAS_GHS[perigos.advertencia] || null,
    pictogramas: perigos.pictogramas
      .filter((codigo) => PICTOGRAMAS_GHS[codigo])
      .map((codigo) => ({ codigo, ...PICTOGRAMAS_GHS[codigo] })),
  };
}

// Devolve um destes:
//   { situacao: 'ok', dados, guardadoEm, desatualizado }
//   { situacao: 'nao-encontrado', mensagem }
//   { situacao: 'falha', mensagem }
//   null (o item não é reagente; a seção não aparece)
// `forcar` ignora o cache válido (botão "Atualizar"); `signal` cancela quando a tela fecha.
export async function consultarReagente(item, { forcar = false, signal, agora = Date.now() } = {}) {
  if (!deveConsultar(item)) return null;
  const { termo, chave, peloCas } = termoDaBusca(item);

  const cache = await pubchemRepo.lerDoCache(chave);
  const idade = cache ? agora - new Date(cache.guardadoEm).getTime() : Infinity;
  if (cache && !forcar && idade < VALIDADE_DO_CACHE_MS) {
    return { situacao: 'ok', dados: cache.dados, guardadoEm: cache.guardadoEm, desatualizado: false };
  }

  try {
    const propriedades = await pubchemRepo.buscarPropriedades(termo, { signal });
    const perigos = await pubchemRepo.buscarPerigos(propriedades.cid, { signal });
    const dados = montarDados(propriedades, perigos);
    await pubchemRepo.guardarNoCache(chave, dados);
    return { situacao: 'ok', dados, guardadoEm: new Date(agora).toISOString(), desatualizado: false };
  } catch (erro) {
    if (signal && signal.aborted) throw erro;
    if (erro.status === 404) {
      return { situacao: 'nao-encontrado', mensagem: peloCas ? MENSAGENS.naoEncontradoPeloCas : MENSAGENS.naoEncontrado };
    }
    console.warn('PubChem falhou:', erro.message);
    if (cache) return { situacao: 'ok', dados: cache.dados, guardadoEm: cache.guardadoEm, desatualizado: true };
    return { situacao: 'falha', mensagem: MENSAGENS.falha };
  }
}
