import * as configuracoesRepo from './configuracoesRepository';

// PubChem PUG REST (ADR-007): API pública do NIH, sem chave.
// Este arquivo só faz as chamadas HTTP e guarda o cache; as regras ficam em
// services/pubchemService.js.

const BASE = 'https://pubchem.ncbi.nlm.nih.gov/rest';
const CHAVE_CACHE = 'cachePubchem';
const TEMPO_LIMITE_MS = 10_000; // ADR-007: sem resposta em 10 s conta como falha

export class ErroPubchem extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.name = 'ErroPubchem';
    this.status = status; // 404 = não encontrado; 0 = sem conexão ou tempo esgotado
  }
}

// fetch com tempo limite e cancelamento pela tela (o AbortSignal.timeout não existe em todo
// motor JavaScript do React Native, então o tempo é controlado à mão).
async function buscarJson(caminho, signal) {
  const controle = new AbortController();
  const cancelar = () => controle.abort();
  const relogio = setTimeout(cancelar, TEMPO_LIMITE_MS);
  if (signal) {
    if (signal.aborted) controle.abort();
    else signal.addEventListener('abort', cancelar);
  }
  try {
    const resposta = await fetch(`${BASE}${caminho}`, { signal: controle.signal });
    if (!resposta.ok) throw new ErroPubchem(`PubChem respondeu ${resposta.status}`, resposta.status);
    return await resposta.json();
  } catch (erro) {
    if (erro instanceof ErroPubchem) throw erro;
    throw new ErroPubchem(controle.signal.aborted ? 'Tempo esgotado' : 'Sem conexão', 0);
  } finally {
    clearTimeout(relogio);
    if (signal) signal.removeEventListener('abort', cancelar);
  }
}

// Fórmula, massa molar e nome IUPAC. `termo` é o número CAS ou o nome do composto.
export async function buscarPropriedades(termo, { signal } = {}) {
  const json = await buscarJson(
    `/pug/compound/name/${encodeURIComponent(termo)}/property/MolecularFormula,MolecularWeight,IUPACName/JSON`,
    signal
  );
  const p = json && json.PropertyTable && json.PropertyTable.Properties && json.PropertyTable.Properties[0];
  if (!p || !p.CID) throw new ErroPubchem('Resposta sem composto', 404);
  return {
    cid: p.CID,
    formula: p.MolecularFormula || null,
    massaMolar: p.MolecularWeight != null ? Number(p.MolecularWeight) : null,
    nomeIupac: p.IUPACName || null,
  };
}

// Percorre o JSON da classificação GHS e junta os códigos dos pictogramas (as imagens vêm
// como .../GHS02.svg) e a palavra de advertência ("Danger" ou "Warning"). A estrutura da
// resposta é profunda e varia de composto para composto, por isso a busca é recursiva.
function extrairPerigos(json) {
  const pictogramas = new Set();
  let advertencia = null;
  const visitar = (no, nomeDaInformacao) => {
    if (!no || typeof no !== 'object') return;
    if (Array.isArray(no)) {
      no.forEach((filho) => visitar(filho, nomeDaInformacao));
      return;
    }
    if (typeof no.URL === 'string') {
      const codigo = no.URL.match(/(GHS0\d)\.svg$/i);
      if (codigo) pictogramas.add(codigo[1].toUpperCase());
    }
    const nome = typeof no.Name === 'string' ? no.Name : nomeDaInformacao;
    if (!advertencia && nome === 'Signal' && typeof no.String === 'string') {
      const palavra = no.String.trim();
      if (palavra === 'Danger' || palavra === 'Warning') advertencia = palavra;
    }
    Object.values(no).forEach((filho) => visitar(filho, nome));
  };
  visitar(json, null);
  return { pictogramas: [...pictogramas].sort(), advertencia };
}

// Classificação de perigo GHS. Composto sem classificação na PubChem → listas vazias.
export async function buscarPerigos(cid, { signal } = {}) {
  try {
    const json = await buscarJson(`/pug_view/data/compound/${cid}/JSON?heading=GHS+Classification`, signal);
    return extrairPerigos(json);
  } catch (erro) {
    if (erro.status === 404) return { pictogramas: [], advertencia: null };
    throw erro;
  }
}

export function enderecoNaPubchem(cid) {
  return `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`;
}

// Cache no arquivo local (lista `cachePubchem` em configurações). Não é sincronizado com o
// Supabase e não é apagado ao sair: são dados públicos, iguais para qualquer usuário.
export async function lerDoCache(chave) {
  const cache = (await configuracoesRepo.obter(CHAVE_CACHE)) || {};
  return cache[chave] || null;
}

export async function guardarNoCache(chave, dados) {
  const cache = (await configuracoesRepo.obter(CHAVE_CACHE)) || {};
  cache[chave] = { dados, guardadoEm: new Date().toISOString() };
  await configuracoesRepo.definir(CHAVE_CACHE, cache);
}
