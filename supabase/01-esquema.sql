-- LabSto — Inventário do Laboratório
-- 01-esquema.sql: tabelas, restrições, índices e gatilhos (PostgreSQL / Supabase)
--
-- Ordem de execução no SQL Editor do Supabase: 01-esquema.sql → 02-regras-de-acesso.sql → 03-funcoes.sql
-- → 04-ia.sql. Opcionais: 06-contas-de-teste.sql e 07-dados-de-exemplo.sql (05-resetar.sql apaga tudo).
-- Modelagem explicada em docs/05-Modelagem-do-banco-de-dados.md e na ADR-001.
--
-- O esquema `auth` (tabela auth.users e função auth.uid()) é criado pelo próprio Supabase.

-- Funções internas ficam no esquema `privado`, que não é exposto pela API do Supabase.
create schema if not exists privado;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

-- Um registro por conta do Supabase Auth. E-mail e senha ficam só em auth.users (RNF10).
create table public.usuarios (
  id                    uuid primary key references auth.users (id) on delete cascade,
  nome                  text not null check (length(trim(nome)) between 2 and 120),
  perfil                text not null default 'estudante'
                          check (perfil in ('admin', 'tecnico', 'estudante')),
  ativo                 boolean not null default true,
  dias_alerta_validade  integer not null default 30 check (dias_alerta_validade between 7 and 180),
  notificacoes_ativas   boolean not null default false,
  criado_em             timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Sala → armário → prateleira. A descrição é calculada pelo próprio banco.
create table public.locais (
  id          uuid primary key default gen_random_uuid(),
  sala        text not null check (length(trim(sala)) > 0),
  armario     text,
  prateleira  text,
  descricao   text generated always as (
                sala
                || coalesce(' › ' || nullif(armario, ''), '')
                || coalesce(' › ' || nullif(prateleira, ''), '')
              ) stored,
  arquivado   boolean not null default false,
  criado_em   timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Dois locais ativos não podem ter a mesma descrição (ignorando maiúsculas).
create unique index locais_descricao_ativa_unica on public.locais (lower(descricao)) where not arquivado;

create table public.itens (
  id              uuid primary key default gen_random_uuid(),
  tipo            text not null check (tipo in ('reagente', 'vidraria', 'equipamento')),
  nome            text not null check (length(trim(nome)) > 0),
  concentracao    text,
  fabricante      text,
  lote            text,
  cas             text check (cas ~ '^[0-9]{2,7}-[0-9]{2}-[0-9]$'),
  observacoes     text,
  validade        date,
  quantidade      numeric(12, 3) not null check (quantidade >= 0),  -- saldo disponível (ADR-001)
  unidade         text not null check (length(trim(unidade)) > 0),
  estoque_minimo  numeric(12, 3) check (estoque_minimo >= 0),
  local_id        uuid not null references public.locais (id),
  origem          text not null default 'manual' check (origem in ('manual', 'ia')),
  arquivado       boolean not null default false,
  criado_por      uuid references public.usuarios (id),
  criado_em       timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint reagente_tem_validade check (tipo <> 'reagente' or validade is not null)
);

create index itens_local on public.itens (local_id) where not arquivado;
create index itens_updated_at on public.itens (updated_at);

create table public.emprestimos (
  id              uuid primary key default gen_random_uuid(),
  item_id         uuid not null references public.itens (id),
  usuario_id      uuid not null references public.usuarios (id),
  quantidade      numeric(12, 3) not null check (quantidade > 0),
  finalidade      text not null check (length(trim(finalidade)) > 0),
  data_retirada   date not null,
  data_prevista   date not null,
  data_devolucao  date,                                   -- nulo = empréstimo aberto
  devolvido_por   uuid references public.usuarios (id),
  criado_em       timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint prevista_depois_da_retirada check (data_prevista >= data_retirada),
  constraint devolucao_depois_da_retirada check (data_devolucao is null or data_devolucao >= data_retirada)
);

create index emprestimos_abertos on public.emprestimos (data_prevista) where data_devolucao is null;
create index emprestimos_item on public.emprestimos (item_id);
create index emprestimos_usuario on public.emprestimos (usuario_id);
create index emprestimos_updated_at on public.emprestimos (updated_at);

-- Histórico: somente inclusão (RNF20).
-- `item_nome` guarda o nome do item NAQUELE momento: o histórico registra como o item se
-- chamava quando a movimentação aconteceu, mesmo que ele seja renomeado depois.
create table public.movimentacoes (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.itens (id),
  item_nome   text not null,
  usuario_id  uuid references public.usuarios (id),
  tipo        text not null
                check (tipo in ('cadastro', 'edicao', 'retirada', 'devolucao', 'consumo', 'exclusao')),
  quantidade  numeric(12, 3),
  observacao  text,
  data_hora   timestamptz not null default now()
);

create index movimentacoes_item on public.movimentacoes (item_id, data_hora desc);
create index movimentacoes_data_hora on public.movimentacoes (data_hora);

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------

-- `updated_at` sempre com o relógio do servidor, nunca o do celular (ADR-003).
create function privado.tocar_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger usuarios_updated_at before update on public.usuarios
  for each row execute function privado.tocar_updated_at();
create trigger locais_updated_at before update on public.locais
  for each row execute function privado.tocar_updated_at();
create trigger itens_updated_at before update on public.itens
  for each row execute function privado.tocar_updated_at();
create trigger emprestimos_updated_at before update on public.emprestimos
  for each row execute function privado.tocar_updated_at();

-- Histórico imutável: recusa qualquer alteração ou exclusão, venha de onde vier (RNF20).
create function privado.recusar_alteracao_do_historico() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'O histórico de movimentações não pode ser alterado nem apagado.';
end;
$$;

create trigger movimentacoes_imutaveis before update or delete on public.movimentacoes
  for each row execute function privado.recusar_alteracao_do_historico();

-- Conta nova no Supabase Auth → registro em `usuarios`, SEMPRE como Estudante (ADR-008).
-- O nome vem dos metadados enviados pelo app no cadastro.
create function privado.criar_usuario_do_cadastro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usuarios (id, nome)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger novo_usuario_do_auth after insert on auth.users
  for each row execute function privado.criar_usuario_do_cadastro();

-- Perfil atual de quem está chamando (nulo se não estiver logado ou estiver desativado).
create function privado.perfil_atual() returns text
language sql stable security definer set search_path = '' as $$
  select u.perfil from public.usuarios u where u.id = (select auth.uid()) and u.ativo;
$$;

-- Só o Administrador altera perfil e ativação, e nunca os da própria conta (ADR-008).
-- Nome e preferências, só o próprio usuário altera.
-- Comandos executados pelo painel do Supabase (sem usuário logado) são permitidos:
-- é assim que o primeiro Administrador é definido.
create function privado.proteger_perfil_e_ativacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id then
    raise exception 'O identificador do usuário não pode ser alterado.';
  end if;
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.id <> (select auth.uid()) and (
       new.nome is distinct from old.nome
       or new.dias_alerta_validade is distinct from old.dias_alerta_validade
       or new.notificacoes_ativas is distinct from old.notificacoes_ativas) then
    raise exception 'Nome e preferências só podem ser alterados pelo próprio usuário.';
  end if;
  if new.perfil is distinct from old.perfil or new.ativo is distinct from old.ativo then
    if privado.perfil_atual() is distinct from 'admin' then
      raise exception 'Somente o Administrador pode alterar perfis e ativar ou desativar contas.';
    end if;
    if new.id = (select auth.uid()) then
      raise exception 'Você não pode alterar o próprio perfil nem desativar a própria conta.';
    end if;
  end if;
  return new;
end;
$$;

create trigger usuarios_protecao before update on public.usuarios
  for each row execute function privado.proteger_perfil_e_ativacao();

-- Um local só pode ser excluído se não tiver itens ativos (RF12).
create function privado.validar_exclusao_de_local() returns trigger
language plpgsql set search_path = '' as $$
declare
  total integer;
begin
  if new.arquivado and not old.arquivado then
    select count(*) into total from public.itens i where i.local_id = new.id and not i.arquivado;
    if total > 0 then
      raise exception 'Não é possível excluir: há % neste local. Mova ou exclua os itens antes.',
        case when total = 1 then '1 item' else total || ' itens' end;
    end if;
  end if;
  return new;
end;
$$;

create trigger locais_exclusao before update on public.locais
  for each row execute function privado.validar_exclusao_de_local();

-- Renomear um local "toca" os itens dele, para que a sincronização incremental leve a
-- descrição nova aos outros aparelhos (ADR-003).
create function privado.propagar_descricao_do_local() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.descricao is distinct from old.descricao then
    update public.itens set updated_at = now() where local_id = new.id;
  end if;
  return new;
end;
$$;

create trigger locais_descricao after update on public.locais
  for each row execute function privado.propagar_descricao_do_local();

-- Renomear um item ou um usuário "toca" os empréstimos ligados a ele, pelo mesmo motivo:
-- a lista de empréstimos do aparelho mostra esses nomes (ADR-003).
create function privado.propagar_nome_do_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nome is distinct from old.nome then
    update public.emprestimos set updated_at = now() where item_id = new.id;
  end if;
  return new;
end;
$$;

create trigger itens_nome after update on public.itens
  for each row execute function privado.propagar_nome_do_item();

create function privado.propagar_nome_do_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nome is distinct from old.nome then
    update public.emprestimos set updated_at = now() where usuario_id = new.id;
  end if;
  return new;
end;
$$;

create trigger usuarios_nome after update on public.usuarios
  for each row execute function privado.propagar_nome_do_usuario();
