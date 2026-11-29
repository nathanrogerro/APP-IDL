import { getDb } from './db';
import { exigirSupabase, conferir } from './supabase';
import { compararTexto } from '../utils/texto';

// Tabela `locais` (ADR-001): sala → armário → prateleira. Exclusão lógica (`arquivado`).
// Leituras: cópia local (ADR-002). Gravações: Supabase; a sincronização traz o resultado.

function copiar(local) {
  return local ? { ...local } : null;
}

// Lista os locais ativos, com a quantidade de itens ativos em cada um.
export async function listar() {
  const db = await getDb();
  return db.locais
    .filter((l) => !l.arquivado)
    .map((l) => ({
      ...l,
      totalItens: db.itens.filter((i) => i.localId === l.id && !i.arquivado).length,
    }))
    .sort((a, b) => compararTexto(a.descricao, b.descricao));
}

export async function buscarPorId(id) {
  const db = await getDb();
  return copiar(db.locais.find((l) => l.id === id));
}

export async function buscarPorDescricao(descricao) {
  const db = await getDb();
  const procurada = descricao.toLowerCase();
  return copiar(db.locais.find((l) => !l.arquivado && l.descricao.toLowerCase() === procurada));
}

// Gravações no Supabase. A descrição é calculada pelo banco, e as regras do banco recusam
// quem não for Administrador ou Técnico.
export async function criar({ sala, armario, prateleira }) {
  return conferir(
    await exigirSupabase().from('locais').insert({ sala, armario, prateleira }).select('id').single()
  );
}

async function alterar(id, campos) {
  const alteradas = conferir(await exigirSupabase().from('locais').update(campos).eq('id', id).select('id'));
  if (!alteradas.length) throw new Error('Local não encontrado ou sem permissão para alterá-lo.');
}

export async function atualizar(id, { sala, armario, prateleira }) {
  await alterar(id, { sala, armario, prateleira });
}

export async function arquivar(id) {
  await alterar(id, { arquivado: true });
}
