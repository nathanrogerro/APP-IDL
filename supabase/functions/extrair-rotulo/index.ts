// LabSto — Edge Function `extrair-rotulo` (ADR-006)
//
// Recebe a foto do rótulo, pede ao Gemini os campos do reagente e devolve só o JSON validado.
// A chave do Gemini fica nos Secrets das Edge Functions do Supabase (GEMINI_API_KEY) e nunca
// sai do servidor.
//
// Publicação (README, "Configuração da IA"): Edge Functions → Deploy a new function → Via Editor,
// nome `extrair-rotulo`, colar este arquivo inteiro e clicar em Deploy. Este arquivo é a versão
// oficial: o editor do painel não guarda histórico, então toda mudança é feita aqui primeiro.
//
// Segurança, em camadas:
//   1. Sem token de usuário no cabeçalho Authorization → 401, sem chamar o banco nem o Gemini.
//   2. A função chama `registrar_extracao_ia()` com o token do próprio usuário: o banco confere o
//      token e recusa token inválido, Estudante, conta desativada e quem passou de 30 leituras no
//      dia (supabase/04-ia.sql). Por isso a opção "Verify JWT with legacy secret" do painel fica
//      DESLIGADA: ela só aceita tokens assinados com o segredo antigo e recusaria os do Supabase
//      Auth atual; a conferência é feita aqui, como o próprio painel recomenda.
//   3. A resposta do Gemini é validada; fora do formato → 422, e o app segue para o cadastro manual.
//
// Modelo do Gemini: o Secret GEMINI_MODEL, se existir; senão, a lista MODELOS abaixo, em ordem.
// Se um modelo não existir (404), estiver sem cota (429), sobrecarregado (5xx) ou demorar
// demais, a função tenta o próximo da lista, dentro de 50 s no total.
//
// Respostas:
//   200 { campos: { nome, concentracao, fabricante, lote, cas, validade } }  (campo ilegível = null)
//   400 pedido inválido · 401 sessão ou conta · 403 perfil · 422 leitura fora do formato
//   429 limite diário · 502 falha do Gemini · 500 configuração ausente
// Os erros trazem `detalhe` (sem dados sensíveis), que o app mostra no modo de desenvolvimento.

import { createClient } from 'npm:@supabase/supabase-js@2';

const CABECALHOS_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// O Google retira modelos com o tempo, e os mais antigos deixam de valer para chaves novas
// (o gemini-2.5-flash, por exemplo, responde 404 para projetos que nunca o usaram).
// `gemini-flash-latest` aponta sempre para o Flash mais recente; os Flash-Lite, mais rápidos,
// ficam de reserva.
const MODELOS = ['gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
// O app espera até 60 s (RNF02). A função usa no máximo 50 s com o Gemini, somando as
// tentativas, e cada tentativa tem no máximo 30 s.
const PRAZO_TOTAL_GEMINI_MS = 50_000;
const PRAZO_POR_TENTATIVA_MS = 30_000;
const PRAZO_MINIMO_MS = 5_000;
// Aparece nos Logs a cada chamada, para conferir que a versão publicada é a do repositório.
const VERSAO = '2026-11-29.3';
const TAMANHO_MAXIMO_BASE64 = 2_000_000; // ~1,5 MB de imagem; o app envia ≤ 500 KB (RNF08)
const TIPOS_DE_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
const CAMPOS = ['nome', 'concentracao', 'fabricante', 'lote', 'cas', 'validade'] as const;

const INSTRUCOES = `Você lê rótulos de reagentes químicos de laboratório.
Analise a foto e responda SOMENTE com um objeto JSON, sem texto antes ou depois, neste formato:
{"nome": string|null, "concentracao": string|null, "fabricante": string|null, "lote": string|null, "cas": string|null, "validade": string|null}

Regras:
- Copie os valores como estão no rótulo. Se um campo não estiver legível ou não existir, use null. Nunca invente.
- "nome": nome do produto (ex.: "Acetona PA", "Solução Tampão pH 7,00").
- "concentracao": pureza ou concentração (ex.: "99,5%", "0,05 M").
- "cas": número CAS no formato 67-64-1.
- "validade": data de validade no formato AAAA-MM-DD. Se o rótulo trouxer só mês e ano, use o último dia do mês.`;

type Campos = Record<(typeof CAMPOS)[number], string | null>;

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CABECALHOS_CORS, 'Content-Type': 'application/json' },
  });
}

// Chave publicável do projeto: a mesma que vai no app, não é segredo.
function chavePublicavel(req: Request): string {
  const doPedido = req.headers.get('apikey');
  if (doPedido) return doPedido;
  try {
    const chaves = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}');
    const primeira = Object.values(chaves)[0];
    if (typeof primeira === 'string') return primeira;
  } catch {
    // segue para a chave antiga
  }
  return Deno.env.get('SUPABASE_ANON_KEY') ?? '';
}

function dataValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

// Aceita só o formato combinado. Valores estranhos viram null (o campo fica vazio no app),
// e uma resposta sem nenhum campo legível conta como fora do formato.
export function validarCampos(bruto: unknown): Campos | null {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return null;
  const origem = bruto as Record<string, unknown>;
  const campos = {} as Campos;
  for (const campo of CAMPOS) {
    const valor = origem[campo];
    let texto = typeof valor === 'string' ? valor.trim().slice(0, 120) : null;
    if (texto === '' || texto?.toLowerCase() === 'null') texto = null;
    if (campo === 'cas' && texto && !/^\d{2,7}-\d{2}-\d$/.test(texto)) texto = null;
    if (campo === 'validade' && texto && !dataValida(texto)) texto = null;
    campos[campo] = texto;
  }
  return CAMPOS.some((campo) => campos[campo] !== null) ? campos : null;
}

// O modelo às vezes devolve o JSON dentro de ```json ... ```.
function extrairJson(texto: string): unknown {
  const limpo = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(limpo);
  } catch {
    return null;
  }
}

function modelosParaTentar(): string[] {
  const escolhido = Deno.env.get('GEMINI_MODEL')?.trim();
  return escolhido ? [escolhido, ...MODELOS.filter((m) => m !== escolhido)] : MODELOS;
}

// Formato da resposta imposto ao Gemini (além do pedido no texto das instruções).
const ESQUEMA = {
  type: 'OBJECT',
  properties: Object.fromEntries(CAMPOS.map((campo) => [campo, { type: 'STRING', nullable: true }])),
  required: [...CAMPOS],
};

// Configuração da geração:
// - temperatura no padrão (1,0): nos modelos Gemini 3, o Google avisa que temperatura abaixo de
//   1,0 pode fazer o modelo entrar em repetição e não terminar (foi o que causou tempo esgotado);
// - raciocínio no nível "low": ler um rótulo não exige raciocínio longo, e a resposta sai rápido;
// - JSON com o esquema acima.
// Se o modelo recusar algum desses campos (400), a função tenta de novo só com o JSON.
function configuracao(completa: boolean) {
  return completa
    ? { responseMimeType: 'application/json', responseSchema: ESQUEMA, thinkingConfig: { thinkingLevel: 'low' } }
    : { responseMimeType: 'application/json' };
}

type Tentativa = { texto: string } | { status: number; motivo: string };

async function chamarModelo(
  modelo: string,
  imagemBase64: string,
  mimeType: string,
  prazoMs: number,
  completa = true
): Promise<Tentativa> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;
  const inicio = Date.now();
  const segundos = () => ((Date.now() - inicio) / 1000).toFixed(1);
  console.log(`Gemini: tentando ${modelo} (prazo ${Math.round(prazoMs / 1000)} s${completa ? '' : ', só JSON'})`);
  try {
    const resposta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: INSTRUCOES }, { inlineData: { mimeType, data: imagemBase64 } }] }],
        generationConfig: configuracao(completa),
      }),
      signal: AbortSignal.timeout(prazoMs),
    });
    if (!resposta.ok) {
      console.error(`Gemini respondeu ${resposta.status} em ${segundos()} s (${modelo}):`, (await resposta.text()).slice(0, 500));
      if (resposta.status === 400 && completa) {
        return chamarModelo(modelo, imagemBase64, mimeType, prazoMs, false);
      }
      return { status: resposta.status, motivo: String(resposta.status) };
    }
    // O prazo vale também para a leitura do corpo da resposta.
    const dados = await resposta.json();
    const candidato = dados?.candidates?.[0];
    const uso = dados?.usageMetadata ?? {};
    console.log(
      `Gemini respondeu em ${segundos()} s (${dados?.modelVersion ?? modelo}, fim: ${candidato?.finishReason}, ` +
        `tokens: entrada ${uso.promptTokenCount}, raciocínio ${uso.thoughtsTokenCount ?? 0}, resposta ${uso.candidatesTokenCount})`
    );
    const partes = candidato?.content?.parts ?? [];
    // Partes marcadas como `thought` são o raciocínio do modelo, não a resposta.
    return {
      texto: partes
        .filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text?: string }) => p.text ?? '')
        .join(''),
    };
  } catch (erro) {
    const tempo = erro instanceof DOMException && erro.name === 'TimeoutError';
    console.error(`Falha ao chamar o Gemini depois de ${segundos()} s (${modelo}):`, erro);
    return { status: 0, motivo: tempo ? `tempo esgotado em ${Math.round(prazoMs / 1000)} s` : 'sem resposta' };
  }
}

// Erros em que vale tentar o próximo modelo: modelo inexistente (404), cota daquele modelo (429),
// Google sobrecarregado (5xx) e tempo esgotado (0). Chave inválida (400/401/403) encerra.
function tentarOutroModelo(status: number): boolean {
  return status === 0 || status === 404 || status === 429 || status >= 500;
}

// Tenta os modelos em ordem, dentro do prazo total.
async function chamarGemini(
  imagemBase64: string,
  mimeType: string
): Promise<{ texto: string; modelo: string } | { falha: string; detalhe: string }> {
  const inicio = Date.now();
  const falhas: string[] = [];
  let soCota = true;
  for (const modelo of modelosParaTentar()) {
    const restante = PRAZO_TOTAL_GEMINI_MS - (Date.now() - inicio);
    if (restante < PRAZO_MINIMO_MS) break;
    const resultado = await chamarModelo(modelo, imagemBase64, mimeType, Math.min(PRAZO_POR_TENTATIVA_MS, restante));
    if ('texto' in resultado) return { ...resultado, modelo };
    falhas.push(`${modelo}: ${resultado.motivo}`);
    if (resultado.status !== 429) soCota = false;
    if (!tentarOutroModelo(resultado.status)) break;
  }
  return { falha: soCota && falhas.length ? 'cota' : 'erro', detalhe: `Gemini — ${falhas.join('; ') || 'sem tempo'}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CABECALHOS_CORS });
  if (req.method !== 'POST') return responder(405, { erro: 'Use POST.' });
  console.log(`extrair-rotulo versão ${VERSAO}`);
  if (!Deno.env.get('GEMINI_API_KEY')) {
    return responder(500, { erro: 'A chave do Gemini não foi configurada nos Secrets das Edge Functions.' });
  }

  let pedido: { imagemBase64?: unknown; mimeType?: unknown };
  try {
    pedido = await req.json();
  } catch {
    return responder(400, { erro: 'Pedido inválido.' });
  }
  const { imagemBase64, mimeType } = pedido;
  if (typeof imagemBase64 !== 'string' || !imagemBase64 || typeof mimeType !== 'string' || !TIPOS_DE_IMAGEM.includes(mimeType)) {
    return responder(400, { erro: 'Envie a foto em base64 (JPEG, PNG ou WebP).' });
  }
  if (imagemBase64.length > TAMANHO_MAXIMO_BASE64) {
    return responder(400, { erro: 'Foto grande demais.' });
  }

  // Cliente com o token do próprio usuário: as regras do banco valem para ele.
  const autorizacao = req.headers.get('Authorization') ?? '';
  if (!/^Bearer\s+\S+/i.test(autorizacao)) {
    return responder(401, { erro: 'Sessão expirada. Entre novamente.', detalhe: 'sem token' });
  }
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', chavePublicavel(req), {
    global: { headers: { Authorization: autorizacao } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: recusa } = await supabase.rpc('registrar_extracao_ia');
  if (recusa) {
    if (recusa.hint === 'limite') return responder(429, { erro: recusa.message });
    if (recusa.message?.includes('permissão')) return responder(403, { erro: recusa.message });
    console.error('Banco recusou a leitura:', recusa.code, recusa.message);
    const mensagem = recusa.code === 'P0001' ? recusa.message : 'Sessão expirada. Entre novamente.';
    return responder(401, { erro: mensagem, detalhe: recusa.code || 'token recusado' });
  }

  const resultado = await chamarGemini(imagemBase64, mimeType);
  if ('falha' in resultado) {
    return responder(502, {
      erro: resultado.falha === 'cota' ? 'A IA atingiu o limite de uso no momento.' : 'A IA não respondeu.',
      detalhe: resultado.detalhe,
    });
  }

  const campos = validarCampos(extrairJson(resultado.texto));
  if (!campos) {
    console.error('Resposta fora do formato:', resultado.texto.slice(0, 500));
    return responder(422, { erro: 'A leitura do rótulo não deu certo.', detalhe: 'resposta fora do formato' });
  }
  return responder(200, { campos, modelo: resultado.modelo });
});
