// Testa o esquema, as regras de acesso e as funções do LabSto num PostgreSQL real (PGlite,
// o PostgreSQL compilado para rodar dentro do Node), com um esboço mínimo do que o Supabase
// fornece: os papéis anon e authenticated, a tabela auth.users e a função auth.uid().
//
// Como rodar, a partir da raiz do projeto:
//   npm install --no-save @electric-sql/pglite
//   node supabase/teste-regras.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const DIR = path.dirname(fileURLToPath(import.meta.url)) + path.sep;
const db = new PGlite();
let ok = 0, falhas = 0;
async function caso(nome, fn) {
  try { await fn(); ok++; console.log('  ok  ', nome); }
  catch (e) { falhas++; console.log('  FALHOU', nome, '\n        ', e.message); }
  finally { await db.exec('reset role'); }
}
async function como(uid) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid || '']);
  await db.exec(uid === null ? 'set role anon' : 'set role authenticated');
}
async function comoPainel() { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', false)"); }
async function falha(promessa, trecho) {
  try { await promessa; } catch (e) {
    if (trecho && !e.message.includes(trecho)) throw new Error(`erro inesperado: ${e.message}`);
    return e;
  }
  throw new Error(`deveria falhar (${trecho})`);
}
const q = async (sql, p) => (await db.query(sql, p)).rows;

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
for (const f of ['01-esquema.sql', '02-regras-de-acesso.sql', '03-funcoes.sql', '04-ia.sql']) await db.exec(readFileSync(DIR + f, 'utf8'));
console.log('esquema criado');

const ids = {};
for (const [k, email, nome] of [['admin','admin@labsto.dev','Profa. Helena'],['tec','tecnico@labsto.dev','João Técnico'],['est','estudante@labsto.dev','Ana Souza'],['est2','bruno@labsto.dev','Bruno Lima']]) {
  ids[k] = (await q("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, { nome }]))[0].id;
}

await caso('cadastro cria usuário sempre como Estudante (ADR-008)', async () => {
  const r = await q('select perfil, nome from public.usuarios order by nome');
  assert.equal(r.length, 4); assert.ok(r.every((u) => u.perfil === 'estudante'));
});
await caso('visitante sem login não lê nada', async () => {
  await como(null); await falha(q('select * from public.itens'), 'permission denied');
  await falha(q('select * from public.usuarios'), 'permission denied');
});
await caso('estudante não consegue se promover', async () => {
  await como(ids.est); await falha(q("update public.usuarios set perfil='admin' where id=$1", [ids.est]), 'Somente o Administrador');
});
await caso('primeiro Administrador definido pelo painel (sem usuário logado)', async () => {
  await comoPainel(); await q("update public.usuarios set perfil='admin' where id=$1", [ids.admin]);
  assert.equal((await q('select perfil from public.usuarios where id=$1', [ids.admin]))[0].perfil, 'admin');
});
await caso('Administrador promove técnico; não altera o próprio perfil nem o nome dos outros', async () => {
  await como(ids.admin);
  await q("update public.usuarios set perfil='tecnico' where id=$1", [ids.tec]);
  await falha(q("update public.usuarios set perfil='estudante' where id=$1", [ids.admin]), 'próprio perfil');
  await falha(q("update public.usuarios set nome='X' where id=$1", [ids.est]), 'próprio usuário');
});
await caso('usuário altera o próprio nome e preferências', async () => {
  await como(ids.est); await q("update public.usuarios set dias_alerta_validade=45, nome='Ana S.' where id=$1", [ids.est]);
  await falha(q("update public.usuarios set dias_alerta_validade=5 where id=$1", [ids.est]), 'check');
});
let local, local2;
await caso('locais: estudante não cria; técnico cria; descrição calculada; duplicada recusada', async () => {
  await como(ids.est); await falha(q("insert into public.locais (sala) values ('Sala 1')"), 'row-level security');
  await como(ids.tec);
  local = (await q("insert into public.locais (sala, armario, prateleira) values ('Sala 2','Armário 3','Prateleira B') returning id, descricao"))[0];
  assert.equal(local.descricao, 'Sala 2 › Armário 3 › Prateleira B');
  local2 = (await q("insert into public.locais (sala) values ('Sala 5') returning id"))[0];
  await falha(q("insert into public.locais (sala, armario, prateleira) values ('sala 2','armário 3','prateleira b')"), 'locais_descricao_ativa_unica');
});
let acetona, bequer;
await caso('itens: estudante não cadastra nem grava direto; técnico cadastra com histórico', async () => {
  await como(ids.est);
  await falha(q("select public.cadastrar_item($1)", [{ tipo: 'vidraria', nome: 'X', quantidade: 1, unidade: 'un', local_id: local.id }]), 'não tem permissão');
  await falha(q("insert into public.itens (tipo,nome,quantidade,unidade,local_id) values ('vidraria','X',1,'un',$1)", [local.id]), 'permission denied');
  await como(ids.tec);
  acetona = (await q("select public.cadastrar_item($1) as id", [{ tipo: 'reagente', nome: 'Acetona PA', cas: '67-64-1', validade: '2027-03-01', quantidade: 3, unidade: 'frasco', local_id: local.id, origem: 'ia' }]))[0].id;
  bequer = (await q("select public.cadastrar_item($1) as id", [{ tipo: 'vidraria', nome: 'Béquer 250 mL', quantidade: 10, unidade: 'unidade', local_id: local.id }]))[0].id;
  const m = await q("select tipo, observacao from public.movimentacoes where item_id=$1", [acetona]);
  assert.equal(m[0].tipo, 'cadastro'); assert.match(m[0].observacao, /IA/);
  await falha(q("select public.cadastrar_item($1)", [{ tipo: 'reagente', nome: 'Sem validade', quantidade: 1, unidade: 'frasco', local_id: local.id }]), 'reagente_tem_validade');
  await falha(q("update public.itens set quantidade = 99 where id=$1", [acetona]), 'permission denied');
});
let emp;
await caso('retirada: saldo insuficiente, data no passado e retirada válida', async () => {
  await como(ids.est);
  const e = await falha(q("select public.registrar_retirada($1, 11, 'Aula prática', '2099-01-01')", [bequer]), 'Saldo insuficiente. Disponível: 10 unidade');
  assert.equal(e.hint, 'campo:quantidade');
  await falha(q("select public.registrar_retirada($1, 1, 'Aula prática', '2000-01-01')", [bequer]), 'passado');
  await falha(q("select public.registrar_retirada($1, 1, '  ', '2099-01-01')", [bequer]), 'finalidade');
  emp = (await q("select public.registrar_retirada($1, 2, 'Aula prática', '2099-01-01') as id", [bequer]))[0].id;
  assert.equal(Number((await q('select quantidade from public.itens where id=$1', [bequer]))[0].quantidade), 8);
  const m = await q("select observacao from public.movimentacoes where item_id=$1 and tipo='retirada'", [bequer]);
  assert.equal(m[0].observacao, 'Aula prática · devolução prevista para 01/01/2099');
});
await caso('consumo só para reagentes', async () => {
  await como(ids.est);
  await falha(q("select public.registrar_consumo($1, 1, 'x')", [bequer]), 'só pode ser registrado para reagentes');
  await q("select public.registrar_consumo($1, 0.5, 'Titulação')", [acetona]);
  assert.equal(Number((await q('select quantidade from public.itens where id=$1', [acetona]))[0].quantidade), 2.5);
});
await caso('exclusão bloqueada com empréstimo aberto; devolução por outra pessoa; devolver duas vezes', async () => {
  await como(ids.tec);
  await falha(q('select public.excluir_item($1)', [bequer]), 'há 1 empréstimo deste item em aberto');
  const atraso = (await q('select public.registrar_devolucao($1) as a', [emp]))[0].a;
  assert.equal(atraso, 0);
  const m = await q("select observacao from public.movimentacoes where item_id=$1 and tipo='devolucao'", [bequer]);
  assert.equal(m[0].observacao, 'devolvido no prazo · retirado por Ana S.');
  assert.equal(Number((await q('select quantidade from public.itens where id=$1', [bequer]))[0].quantidade), 10);
  await falha(q('select public.registrar_devolucao($1)', [emp]), 'já foi devolvido');
});
await caso('devolução atrasada calcula os dias', async () => {
  await comoPainel();
  const id = (await q("insert into public.emprestimos (item_id, usuario_id, quantidade, finalidade, data_retirada, data_prevista) values ($1,$2,1,'Pesquisa IC', privado.hoje()-10, privado.hoje()-3) returning id", [bequer, ids.est]))[0].id;
  await q('update public.itens set quantidade = quantidade - 1 where id=$1', [bequer]);
  await como(ids.est);
  assert.equal((await q('select public.registrar_devolucao($1) as a', [id]))[0].a, 3);
  const m = await q("select observacao from public.movimentacoes where tipo='devolucao' order by data_hora desc limit 1");
  assert.equal(m[0].observacao, 'devolvido com atraso de 3 dias');
});
await caso('edição registra os campos alterados', async () => {
  await como(ids.tec);
  await q('select public.editar_item($1, $2)', [bequer, { tipo: 'vidraria', nome: 'Béquer 250 mL Pyrex', quantidade: 12, unidade: 'unidade', local_id: local2.id }]);
  const m = await q("select observacao, item_nome from public.movimentacoes where item_id=$1 and tipo='edicao'", [bequer]);
  assert.equal(m[0].observacao, 'campos alterados: nome, quantidade (10 → 12), local');
  assert.equal(m[0].item_nome, 'Béquer 250 mL Pyrex');
});
await caso('histórico imutável, até para o dono do banco (RNF20)', async () => {
  await comoPainel();
  await falha(q("update public.movimentacoes set observacao='x'"), 'não pode ser alterado');
  await falha(q('delete from public.movimentacoes'), 'não pode ser alterado');
  await como(ids.admin); await falha(q("update public.movimentacoes set observacao='x'"), 'permission denied');
});
await caso('local com itens não pode ser excluído; renomear toca os itens', async () => {
  await como(ids.tec);
  await falha(q('update public.locais set arquivado=true where id=$1', [local2.id]), 'há 1 item neste local');
  const antes = (await q('select updated_at from public.itens where id=$1', [bequer]))[0].updated_at;
  await new Promise((r) => setTimeout(r, 15));
  await db.exec('reset role'); await db.exec('begin'); await db.exec('commit'); await como(ids.tec);
  await q("update public.locais set sala='Sala 5A' where id=$1", [local2.id]);
  const depois = (await q('select updated_at, local_descricao from public.itens_detalhados where id=$1', [bequer]))[0];
  assert.ok(depois.updated_at > antes); assert.equal(depois.local_descricao, 'Sala 5A');
});
await caso('renomear item ou usuário toca os empréstimos ligados a ele', async () => {
  await como(ids.est); const id = (await q("select public.registrar_retirada($1, 1, 'Aula', '2099-01-01') as id", [bequer]))[0].id;
  const t0 = (await q('select updated_at from public.emprestimos where id=$1', [id]))[0].updated_at;
  await new Promise((r) => setTimeout(r, 15));
  await q("update public.usuarios set nome='Ana Souza' where id=$1", [ids.est]);
  const t1 = (await q('select updated_at, usuario_nome from public.emprestimos_detalhados where id=$1', [id]))[0];
  assert.ok(t1.updated_at > t0); assert.equal(t1.usuario_nome, 'Ana Souza');
  await como(ids.tec); await q('select public.registrar_devolucao($1)', [id]);
});
await caso('excluir item sem empréstimos: some da lista, histórico fica', async () => {
  await como(ids.tec);
  await q('select public.excluir_item($1)', [acetona]);
  assert.equal((await q('select arquivado from public.itens where id=$1', [acetona]))[0].arquivado, true);
  assert.ok((await q("select 1 from public.movimentacoes where item_id=$1 and tipo='exclusao'", [acetona])).length === 1);
});
await caso('visões trazem os nomes e respeitam as regras', async () => {
  await como(ids.est2);
  const r = await q('select item_nome, usuario_nome from public.emprestimos_detalhados');
  assert.ok(r.length >= 1 && r[0].usuario_nome);
  await como(null); await falha(q('select * from public.emprestimos_detalhados'), 'permission denied');
});
await caso('listar_usuarios: só Administrador, com e-mail', async () => {
  await como(ids.tec); await falha(q('select * from public.listar_usuarios()'), 'não tem permissão');
  await como(ids.admin); const r = await q('select * from public.listar_usuarios()');
  assert.equal(r.length, 4); assert.ok(r.some((u) => u.email === 'bruno@labsto.dev'));
});
await caso('IA: estudante não usa; técnico tem 30 leituras por dia', async () => {
  await como(ids.est); await falha(q('select public.registrar_extracao_ia()'), 'não tem permissão');
  await como(ids.tec);
  assert.equal((await q('select public.registrar_extracao_ia() as r'))[0].r, 29);
  for (let i = 0; i < 29; i++) await q('select public.registrar_extracao_ia()');
  const e = await falha(q('select public.registrar_extracao_ia()'), 'Limite de 30 leituras');
  assert.equal(e.hint, 'limite');
  await falha(q('select * from public.extracoes_ia'), 'permission denied');
});
await caso('conta desativada não lê nem grava, mas vê o próprio registro', async () => {
  await como(ids.admin); await q('update public.usuarios set ativo=false where id=$1', [ids.est2]);
  await como(ids.est2);
  assert.equal((await q('select * from public.itens')).length, 0);
  const proprio = await q('select ativo from public.usuarios');
  assert.equal(proprio.length, 1); assert.equal(proprio[0].ativo, false);
  await falha(q("select public.registrar_retirada($1, 1, 'Aula', '2099-01-01')", [bequer]), 'conta desativada');
});
await caso('funções internas não podem ser chamadas pelo app', async () => {
  await como(ids.admin); await falha(q('select privado.baixar_saldo($1, 1)', [bequer]), 'permission denied');
});
console.log(`\n${ok} casos ok, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
