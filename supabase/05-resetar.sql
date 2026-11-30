-- LabSto — Inventário do Laboratório
-- 05-resetar.sql: apaga TODOS os dados do app e TODAS as contas, para recomeçar do zero.
--
-- ATENÇÃO: não tem volta. Use antes de uma demonstração ou para limpar os testes.
-- Executar no SQL Editor do Supabase. Depois, para ter dados de novo:
--   06-contas-de-teste.sql → 07-dados-de-exemplo.sql
--
-- Quem estiver com o app aberto num celular deve tocar em "Sair" e entrar de novo: a cópia
-- dos dados guardada no aparelho é apagada ao sair (ADR-002).
--
-- Por que funciona, se o histórico é imutável (RNF20)? O gatilho que protege o histórico
-- recusa UPDATE e DELETE linha a linha. TRUNCATE é um comando de manutenção do dono do banco:
-- o app e a API do Supabase não têm permissão para ele (02-regras-de-acesso.sql), só o painel.

begin;

-- 1. Dados do app: histórico, empréstimos, itens, locais e o contador de leituras da IA.
truncate table
  public.movimentacoes,
  public.emprestimos,
  public.itens,
  public.locais,
  public.extracoes_ia;

-- 2. Contas. Apagar do Supabase Auth apaga em cascata o registro em public.usuarios, as
--    sessões e as identidades. Para MANTER as contas e apagar só os dados, apague as duas
--    linhas abaixo antes de executar.
delete from auth.users;

commit;

-- Conferência: tudo deve dar 0.
select
  (select count(*) from public.locais)        as locais,
  (select count(*) from public.itens)         as itens,
  (select count(*) from public.emprestimos)   as emprestimos,
  (select count(*) from public.movimentacoes) as movimentacoes,
  (select count(*) from public.usuarios)      as usuarios,
  (select count(*) from auth.users)           as contas;
