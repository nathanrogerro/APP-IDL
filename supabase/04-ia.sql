-- LabSto — Inventário do Laboratório
-- 04-ia.sql: limite diário da leitura de rótulos pela IA (RNF31, ADR-006)
--
-- Executar no SQL Editor do Supabase depois de 01, 02 e 03.
-- A Edge Function `extrair-rotulo` (supabase/functions/extrair-rotulo/index.ts) chama
-- `registrar_extracao_ia()` com o token do próprio usuário antes de enviar a foto ao Gemini.

create table public.extracoes_ia (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.usuarios (id),
  data_hora   timestamptz not null default now()
);

create index extracoes_ia_usuario_data on public.extracoes_ia (usuario_id, data_hora);

-- Ninguém lê nem grava direto: só a função abaixo.
alter table public.extracoes_ia enable row level security;
revoke all on table public.extracoes_ia from anon, authenticated;

-- Confere o perfil (cadastrar itens é do Administrador e do Técnico), a conta ativa e o limite
-- de 30 leituras por usuário por dia, no horário de Brasília. Registra a leitura e devolve
-- quantas ainda restam hoje.
create function public.registrar_extracao_ia() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  limite constant integer := 30;
  usadas integer;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico']);

  select count(*) into usadas
  from public.extracoes_ia x
  where x.usuario_id = (select auth.uid())
    and (x.data_hora at time zone 'America/Sao_Paulo')::date = privado.hoje();

  if usadas >= limite then
    raise exception 'Limite de % leituras de rótulo por dia atingido. Preencha os campos manualmente.', limite
      using hint = 'limite';
  end if;

  insert into public.extracoes_ia (usuario_id) values ((select auth.uid()));
  return limite - usadas - 1;
end;
$$;

revoke execute on function public.registrar_extracao_ia() from public, anon;
grant execute on function public.registrar_extracao_ia() to authenticated;
