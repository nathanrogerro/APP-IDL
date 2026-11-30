-- LabSto — Inventário do Laboratório
-- 06-contas-de-teste.sql: cria as 3 contas de teste, uma de cada perfil (README, "Contas de teste").
--
--   Administrador  admin@labsto.dev      LabSto@Admin1
--   Técnico        tecnico@labsto.dev    LabSto@Tecnico1
--   Estudante      estudante@labsto.dev  LabSto@Estudante1
--
-- Executar no SQL Editor do Supabase, depois de 01 a 04 (e de 05-resetar.sql, se for o caso).
-- Pode ser executado de novo: conta que já existe tem a senha e o perfil restaurados.
--
-- São contas só para teste e demonstração, com e-mails que não existem: a recuperação de
-- senha não funciona para elas. As senhas estão no README de propósito, para quem for
-- avaliar o app; não use essas senhas em nenhuma conta real.
--
-- Como funciona: o app cria contas pelo Supabase Auth; aqui a conta é criada direto nas
-- tabelas do Auth (auth.users e auth.identities), já com o e-mail confirmado. O gatilho
-- `novo_usuario_do_auth` (01-esquema.sql) cria o registro em public.usuarios como Estudante,
-- e o script ajusta o perfil depois, como o painel faz com o primeiro Administrador (ADR-008).
-- Os campos de texto do Auth recebem '' e não nulo: com nulo, o login falha com
-- "Database error querying schema".

do $$
declare
  conta record;
  v_id uuid;
begin
  for conta in
    select * from (values
      ('admin@labsto.dev',     'LabSto@Admin1',     'Profa. Helena Martins', 'admin'),
      ('tecnico@labsto.dev',   'LabSto@Tecnico1',   'João Pereira',          'tecnico'),
      ('estudante@labsto.dev', 'LabSto@Estudante1', 'Ana Souza',             'estudante')
    ) as c (email, senha, nome, perfil)
  loop
    select id into v_id from auth.users where email = conta.email;

    if v_id is null then
      v_id := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change_token_current,
        email_change, phone_change, phone_change_token, reauthentication_token
      ) values (
        '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', conta.email,
        extensions.crypt(conta.senha, extensions.gen_salt('bf')), now(),
        '{"provider": "email", "providers": ["email"]}'::jsonb, jsonb_build_object('nome', conta.nome),
        now(), now(),
        '', '', '', '', '', '', '', ''
      );
      insert into auth.identities (
        id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), v_id, v_id::text, 'email',
        jsonb_build_object('sub', v_id::text, 'email', conta.email, 'email_verified', true, 'phone_verified', false),
        now(), now(), now()
      );
    else
      update auth.users
         set encrypted_password = extensions.crypt(conta.senha, extensions.gen_salt('bf')),
             email_confirmed_at = coalesce(email_confirmed_at, now()),
             updated_at = now()
       where id = v_id;
    end if;

    -- O gatilho criou o registro como Estudante; aqui ficam o nome, o perfil e a conta ativa.
    insert into public.usuarios (id, nome) values (v_id, conta.nome) on conflict (id) do nothing;
    update public.usuarios set nome = conta.nome, perfil = conta.perfil, ativo = true where id = v_id;
  end loop;
end;
$$;

-- Conferência: as 3 contas, com o perfil certo e ativas.
select a.email, u.nome, u.perfil, u.ativo
  from auth.users a join public.usuarios u on u.id = a.id
 where a.email like '%@labsto.dev'
 order by a.email;
