-- LabSto — Inventário do Laboratório
-- 02-regras-de-acesso.sql: quem pode ler e gravar o quê (Row Level Security do PostgreSQL)
--
-- É o equivalente, no banco relacional, ao arquivo de regras do Firestore (RNF13).
-- Aplica a matriz de permissões do PRD (docs/01-PRD.md#matriz-de-permissões):
--
--   Ação                                         Admin  Técnico  Estudante
--   Alterar perfil / desativar usuários           sim    não      não
--   Cadastrar / editar / excluir item             sim    sim      não     (funções em 03-funcoes.sql)
--   Cadastrar / editar / excluir locais           sim    sim      não
--   Registrar retirada / devolução / consumo      sim    sim      sim     (funções em 03-funcoes.sql)
--   Buscar, ver histórico                         sim    sim      sim
--
-- Princípios:
--   1. Visitante sem login (papel `anon`) não lê nem grava nada.
--   2. Conta desativada não lê nem grava nada (privado.perfil_atual() devolve nulo).
--   3. Itens, empréstimos e movimentações NÃO aceitam gravação direta: só pelas funções de
--      03-funcoes.sql, que conferem o perfil e sempre registram a movimentação. Assim o
--      histórico não tem como ser contornado.

-- ---------------------------------------------------------------------------
-- Privilégios: começa fechando tudo e libera só o necessário
-- ---------------------------------------------------------------------------

revoke all on table public.usuarios, public.locais, public.itens, public.emprestimos, public.movimentacoes
  from anon, authenticated;

grant select on table public.usuarios, public.locais, public.itens, public.emprestimos, public.movimentacoes
  to authenticated;

-- Colunas que o app pode alterar diretamente.
grant update (nome, dias_alerta_validade, notificacoes_ativas, perfil, ativo) on table public.usuarios to authenticated;
grant insert (sala, armario, prateleira) on table public.locais to authenticated;
grant update (sala, armario, prateleira, arquivado) on table public.locais to authenticated;

-- Funções internas: só a que as regras usam fica disponível para usuários logados.
revoke all on schema privado from public;
grant usage on schema privado to authenticated;
revoke execute on all functions in schema privado from public;
grant execute on function privado.perfil_atual() to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security: ativada em TODAS as tabelas
-- ---------------------------------------------------------------------------

alter table public.usuarios      enable row level security;
alter table public.locais        enable row level security;
alter table public.itens         enable row level security;
alter table public.emprestimos   enable row level security;
alter table public.movimentacoes enable row level security;

-- usuarios ------------------------------------------------------------------

-- Cada um sempre lê o próprio registro (é assim que o app descobre que a conta foi
-- desativada). Contas ativas leem os demais, para mostrar o nome do responsável em
-- empréstimos e no histórico. O e-mail não fica nesta tabela.
create policy "usuarios: leitura" on public.usuarios
  for select to authenticated
  using (id = (select auth.uid()) or (select privado.perfil_atual()) is not null);

-- Cada um altera o próprio nome e preferências; o Administrador altera perfil e ativação
-- dos outros. O gatilho usuarios_protecao (01-esquema.sql) separa o que cada um pode mudar.
create policy "usuarios: alteracao" on public.usuarios
  for update to authenticated
  using (
    (id = (select auth.uid()) and (select privado.perfil_atual()) is not null)
    or (select privado.perfil_atual()) = 'admin'
  )
  with check (
    (id = (select auth.uid()) and (select privado.perfil_atual()) is not null)
    or (select privado.perfil_atual()) = 'admin'
  );

-- Não há política de INSERT nem de DELETE: o registro nasce pelo gatilho do cadastro e
-- contas são desativadas, nunca apagadas.

-- locais --------------------------------------------------------------------

create policy "locais: leitura" on public.locais
  for select to authenticated
  using ((select privado.perfil_atual()) is not null);

create policy "locais: cadastro" on public.locais
  for insert to authenticated
  with check ((select privado.perfil_atual()) in ('admin', 'tecnico'));

create policy "locais: alteracao e exclusao" on public.locais
  for update to authenticated
  using ((select privado.perfil_atual()) in ('admin', 'tecnico'))
  with check ((select privado.perfil_atual()) in ('admin', 'tecnico'));

-- itens, emprestimos, movimentacoes: somente leitura direta ------------------

create policy "itens: leitura" on public.itens
  for select to authenticated
  using ((select privado.perfil_atual()) is not null);

create policy "emprestimos: leitura" on public.emprestimos
  for select to authenticated
  using ((select privado.perfil_atual()) is not null);

create policy "movimentacoes: leitura" on public.movimentacoes
  for select to authenticated
  using ((select privado.perfil_atual()) is not null);

-- ---------------------------------------------------------------------------
-- Visões usadas pela sincronização: já trazem os nomes por JOIN.
-- security_invoker = true faz a visão respeitar as regras acima (sem isso, uma visão
-- criada pelo dono do banco ignoraria a Row Level Security).
-- ---------------------------------------------------------------------------

create view public.itens_detalhados with (security_invoker = true) as
  select i.*, l.descricao as local_descricao
  from public.itens i
  join public.locais l on l.id = i.local_id;

create view public.emprestimos_detalhados with (security_invoker = true) as
  select e.*, i.nome as item_nome, i.unidade, u.nome as usuario_nome
  from public.emprestimos e
  join public.itens i on i.id = e.item_id
  join public.usuarios u on u.id = e.usuario_id;

create view public.movimentacoes_detalhadas with (security_invoker = true) as
  select m.*, u.nome as usuario_nome
  from public.movimentacoes m
  left join public.usuarios u on u.id = m.usuario_id;

revoke all on table public.itens_detalhados, public.emprestimos_detalhados, public.movimentacoes_detalhadas
  from anon, authenticated;
grant select on table public.itens_detalhados, public.emprestimos_detalhados, public.movimentacoes_detalhadas
  to authenticated;
