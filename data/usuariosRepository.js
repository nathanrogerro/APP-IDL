import { exigirSupabase, conferir } from './supabase';
import * as configuracoesRepo from './configuracoesRepository';

// Tabela `usuarios` no Supabase (ADR-001, ADR-009). O e-mail fica no Supabase Auth.
// No banco as colunas são snake_case; no app, camelCase.

const COLUNAS = 'id, nome, perfil, ativo, dias_alerta_validade, notificacoes_ativas, criado_em';
const CHAVE_CACHE = 'perfilDoUsuario';

function paraApp(linha, email = null) {
  if (!linha) return null;
  return {
    id: linha.id,
    nome: linha.nome,
    email: linha.email ?? email,
    perfil: linha.perfil,
    ativo: linha.ativo,
    diasAlertaValidade: linha.dias_alerta_validade,
    notificacoesAtivas: linha.notificacoes_ativas,
    criadoEm: linha.criado_em,
  };
}

const PARA_COLUNA = {
  nome: 'nome',
  perfil: 'perfil',
  ativo: 'ativo',
  diasAlertaValidade: 'dias_alerta_validade',
  notificacoesAtivas: 'notificacoes_ativas',
};

// Lista de contas com e-mail: só o Administrador (função listar_usuarios do banco).
export async function listar() {
  const linhas = conferir(await exigirSupabase().rpc('listar_usuarios'));
  return linhas.map((l) => paraApp(l));
}

export async function buscarPorId(id, email = null) {
  const linha = conferir(await exigirSupabase().from('usuarios').select(COLUNAS).eq('id', id).maybeSingle());
  return paraApp(linha, email);
}

// Grava só os campos conhecidos. As regras do banco decidem quem pode alterar o quê (ADR-008).
export async function atualizar(id, campos) {
  const linha = {};
  for (const [campo, coluna] of Object.entries(PARA_COLUNA)) {
    if (campos[campo] !== undefined) linha[coluna] = campos[campo];
  }
  if (!Object.keys(linha).length) return;
  const alteradas = conferir(await exigirSupabase().from('usuarios').update(linha).eq('id', id).select('id'));
  if (!alteradas.length) {
    throw new Error('Nenhum registro alterado: usuário inexistente ou sem permissão.');
  }
}

// Cópia do próprio perfil no aparelho, para o app abrir sem internet (ADR-002).
export async function guardarPerfilNoAparelho(usuario) {
  await configuracoesRepo.definir(CHAVE_CACHE, usuario);
}

export async function perfilGuardadoNoAparelho() {
  return configuracoesRepo.obter(CHAVE_CACHE);
}

export async function apagarPerfilDoAparelho() {
  await configuracoesRepo.remover(CHAVE_CACHE);
}
