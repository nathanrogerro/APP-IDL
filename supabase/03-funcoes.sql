-- LabSto — Inventário do Laboratório
-- 03-funcoes.sql: operações que gravam em mais de uma tabela (chamadas pelo app via RPC)
--
-- Cada função roda numa única transação: ou tudo é gravado, ou nada (US05).
-- Todas conferem o perfil de quem chama, validam os dados e registram a movimentação no
-- histórico. Como o app não tem permissão de gravar direto em itens, empréstimos e
-- movimentações (02-regras-de-acesso.sql), estas funções são o único caminho.
--
-- Os serviços do app (services/) validam os mesmos dados antes, para mostrar a mensagem
-- no campo certo sem esperar o servidor. As validações daqui são a garantia final.
-- Erros de validação trazem a dica `campo:<nome>` para o app destacar o campo.

-- ---------------------------------------------------------------------------
-- Funções auxiliares (esquema privado, não expostas pela API)
-- ---------------------------------------------------------------------------

-- Data de hoje no horário de Brasília (o servidor do Supabase usa UTC; às 22h de Brasília
-- já seria "amanhã" em UTC).
create function privado.hoje() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

create function privado.formatar_numero(valor numeric) returns text
language sql immutable set search_path = '' as $$
  select replace(trim_scale(valor)::text, '.', ',');
$$;

create function privado.texto(dados jsonb, chave text) returns text
language sql immutable set search_path = '' as $$
  select nullif(trim(dados ->> chave), '');
$$;

-- Devolve o perfil de quem chama, ou recusa se ele não estiver entre os permitidos.
create function privado.exigir_perfil(permitidos text[]) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  perfil text := privado.perfil_atual();
begin
  if perfil is null then
    raise exception 'Sessão expirada ou conta desativada. Entre novamente.';
  end if;
  if not perfil = any (permitidos) then
    raise exception 'Seu perfil não tem permissão para esta ação.';
  end if;
  return perfil;
end;
$$;

create function privado.exigir_local_ativo(id_local uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.locais l where l.id = id_local and not l.arquivado) then
    raise exception 'Escolha um local cadastrado.' using hint = 'campo:local_id';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Itens (RF07, RF11) — Administrador e Técnico
-- ---------------------------------------------------------------------------

create function public.cadastrar_item(dados jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  novo public.itens;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico']);
  perform privado.exigir_local_ativo((dados ->> 'local_id')::uuid);

  insert into public.itens (tipo, nome, concentracao, fabricante, lote, cas, observacoes, validade,
                            quantidade, unidade, estoque_minimo, local_id, origem, criado_por)
  values (dados ->> 'tipo',
          privado.texto(dados, 'nome'),
          privado.texto(dados, 'concentracao'),
          privado.texto(dados, 'fabricante'),
          privado.texto(dados, 'lote'),
          privado.texto(dados, 'cas'),
          privado.texto(dados, 'observacoes'),
          (privado.texto(dados, 'validade'))::date,
          (dados ->> 'quantidade')::numeric,
          privado.texto(dados, 'unidade'),
          (privado.texto(dados, 'estoque_minimo'))::numeric,
          (dados ->> 'local_id')::uuid,
          coalesce(privado.texto(dados, 'origem'), 'manual'),
          (select auth.uid()))
  returning * into novo;

  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao)
  values (novo.id, novo.nome, (select auth.uid()), 'cadastro', novo.quantidade,
          case when novo.origem = 'ia' then 'cadastro por foto do rótulo (sugestão da IA confirmada)'
               else 'cadastro manual' end);

  return novo.id;
end;
$$;

-- Recebe o formulário completo e registra no histórico quais campos mudaram.
create function public.editar_item(item uuid, dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  antes public.itens;
  depois public.itens;
  campos text[] := '{}';
begin
  perform privado.exigir_perfil(array['admin', 'tecnico']);

  select * into antes from public.itens i where i.id = item and not i.arquivado for update;
  if not found then
    raise exception 'Item não encontrado. Ele pode ter sido excluído.';
  end if;
  if (dados ->> 'local_id')::uuid is distinct from antes.local_id then
    perform privado.exigir_local_ativo((dados ->> 'local_id')::uuid);
  end if;

  update public.itens i set
    tipo = dados ->> 'tipo',
    nome = privado.texto(dados, 'nome'),
    concentracao = privado.texto(dados, 'concentracao'),
    fabricante = privado.texto(dados, 'fabricante'),
    lote = privado.texto(dados, 'lote'),
    cas = privado.texto(dados, 'cas'),
    observacoes = privado.texto(dados, 'observacoes'),
    validade = (privado.texto(dados, 'validade'))::date,
    quantidade = (dados ->> 'quantidade')::numeric,
    unidade = privado.texto(dados, 'unidade'),
    estoque_minimo = (privado.texto(dados, 'estoque_minimo'))::numeric,
    local_id = (dados ->> 'local_id')::uuid
  where i.id = item
  returning * into depois;

  if depois.tipo is distinct from antes.tipo then campos := campos || 'tipo'::text; end if;
  if depois.nome is distinct from antes.nome then campos := campos || 'nome'::text; end if;
  if depois.quantidade is distinct from antes.quantidade then
    campos := campos || format('quantidade (%s → %s)',
      privado.formatar_numero(antes.quantidade), privado.formatar_numero(depois.quantidade));
  end if;
  if depois.unidade is distinct from antes.unidade then campos := campos || 'unidade'::text; end if;
  if depois.local_id is distinct from antes.local_id then campos := campos || 'local'::text; end if;
  if depois.validade is distinct from antes.validade then campos := campos || 'validade'::text; end if;
  if depois.estoque_minimo is distinct from antes.estoque_minimo then campos := campos || 'estoque mínimo'::text; end if;
  if depois.fabricante is distinct from antes.fabricante then campos := campos || 'fabricante'::text; end if;
  if depois.concentracao is distinct from antes.concentracao then campos := campos || 'concentração'::text; end if;
  if depois.lote is distinct from antes.lote then campos := campos || 'lote'::text; end if;
  if depois.cas is distinct from antes.cas then campos := campos || 'número CAS'::text; end if;
  if depois.observacoes is distinct from antes.observacoes then campos := campos || 'observações'::text; end if;

  if cardinality(campos) > 0 then
    insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, observacao)
    values (item, depois.nome, (select auth.uid()), 'edicao', 'campos alterados: ' || array_to_string(campos, ', '));
  end if;
end;
$$;

-- Exclusão lógica: o item some das listas, mas o histórico continua (RF11, ADR-001).
create function public.excluir_item(item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  alvo public.itens;
  abertos integer;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico']);

  select * into alvo from public.itens i where i.id = item and not i.arquivado for update;
  if not found then
    raise exception 'Item não encontrado. Ele pode ter sido excluído.';
  end if;

  select count(*) into abertos from public.emprestimos e where e.item_id = item and e.data_devolucao is null;
  if abertos > 0 then
    raise exception 'Não é possível excluir: %. Registre a devolução antes.',
      case when abertos = 1 then 'há 1 empréstimo deste item em aberto'
           else format('há %s empréstimos deste item em aberto', abertos) end;
  end if;

  update public.itens i set arquivado = true where i.id = item;

  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, observacao)
  values (item, alvo.nome, (select auth.uid()), 'exclusao', 'item excluído; o histórico foi mantido');
end;
$$;

-- ---------------------------------------------------------------------------
-- Retirada, consumo e devolução (RF14, RF15, RF16) — todos os perfis
-- ---------------------------------------------------------------------------

-- Baixa o saldo só se houver quantidade suficiente NO MOMENTO da gravação: duas retiradas
-- simultâneas do último frasco não deixam o saldo negativo (a linha fica travada pelo UPDATE).
create function privado.baixar_saldo(item uuid, quantidade numeric) returns public.itens
language plpgsql security definer set search_path = '' as $$
declare
  resultado public.itens;
begin
  if quantidade is null or quantidade <= 0 then
    raise exception 'Informe uma quantidade maior que zero.' using hint = 'campo:quantidade';
  end if;

  update public.itens i set quantidade = i.quantidade - baixar_saldo.quantidade
  where i.id = item and not i.arquivado and i.quantidade >= baixar_saldo.quantidade
  returning * into resultado;

  if not found then
    select * into resultado from public.itens i where i.id = item and not i.arquivado;
    if not found then
      raise exception 'Item não encontrado. Ele pode ter sido excluído.';
    end if;
    raise exception 'Saldo insuficiente. Disponível: % %.',
      privado.formatar_numero(resultado.quantidade), resultado.unidade
      using hint = 'campo:quantidade';
  end if;
  return resultado;
end;
$$;

create function public.registrar_retirada(item uuid, quantidade numeric, finalidade text, data_prevista date)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  baixado public.itens;
  novo_id uuid;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico', 'estudante']);

  if nullif(trim(finalidade), '') is null then
    raise exception 'Escolha a finalidade.' using hint = 'campo:finalidade';
  end if;
  if data_prevista is null or data_prevista < privado.hoje() then
    raise exception 'A data prevista de devolução não pode estar no passado.' using hint = 'campo:dataPrevista';
  end if;

  baixado := privado.baixar_saldo(item, quantidade);

  insert into public.emprestimos (item_id, usuario_id, quantidade, finalidade, data_retirada, data_prevista)
  values (item, (select auth.uid()), quantidade, trim(finalidade), privado.hoje(), data_prevista)
  returning id into novo_id;

  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao)
  values (item, baixado.nome, (select auth.uid()), 'retirada', quantidade,
          format('%s · devolução prevista para %s', trim(finalidade), to_char(data_prevista, 'DD/MM/YYYY')));

  return novo_id;
end;
$$;

create function public.registrar_consumo(item uuid, quantidade numeric, finalidade text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  baixado public.itens;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico', 'estudante']);

  if not exists (select 1 from public.itens i where i.id = item and i.tipo = 'reagente') then
    raise exception 'O consumo só pode ser registrado para reagentes.';
  end if;

  baixado := privado.baixar_saldo(item, quantidade);

  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao)
  values (item, baixado.nome, (select auth.uid()), 'consumo', quantidade, nullif(trim(finalidade), ''));
end;
$$;

-- Devolve a quantidade ao saldo e encerra o empréstimo. Devolve os dias de atraso.
create function public.registrar_devolucao(emprestimo uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  e public.emprestimos;
  devolvido public.itens;
  atraso integer;
  observacao text;
begin
  perform privado.exigir_perfil(array['admin', 'tecnico', 'estudante']);

  select * into e from public.emprestimos x where x.id = emprestimo for update;
  if not found then
    raise exception 'Empréstimo não encontrado.';
  end if;
  if e.data_devolucao is not null then
    raise exception 'Este empréstimo já foi devolvido.';
  end if;

  atraso := greatest(0, privado.hoje() - e.data_prevista);

  update public.emprestimos x set data_devolucao = privado.hoje(), devolvido_por = (select auth.uid())
  where x.id = emprestimo;

  update public.itens i set quantidade = i.quantidade + e.quantidade
  where i.id = e.item_id and not i.arquivado
  returning * into devolvido;
  if not found then
    raise exception 'O item deste empréstimo não está mais no inventário.';
  end if;

  observacao := case
    when atraso = 0 then 'devolvido no prazo'
    when atraso = 1 then 'devolvido com atraso de 1 dia'
    else format('devolvido com atraso de %s dias', atraso) end;
  if e.usuario_id <> (select auth.uid()) then
    observacao := observacao || ' · retirado por ' ||
      (select u.nome from public.usuarios u where u.id = e.usuario_id);
  end if;

  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao)
  values (e.item_id, devolvido.nome, (select auth.uid()), 'devolucao', e.quantidade, observacao);

  return atraso;
end;
$$;

-- ---------------------------------------------------------------------------
-- Usuários (RF05) — somente Administrador
-- ---------------------------------------------------------------------------

-- Lista as contas com o e-mail, que fica só em auth.users (o Supabase Auth guarda o e-mail
-- e a senha; a tabela usuarios guarda o resto).
create function public.listar_usuarios()
returns table (id uuid, nome text, email text, perfil text, ativo boolean, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_perfil(array['admin']);
  return query
    select u.id, u.nome, a.email::text, u.perfil, u.ativo, u.criado_em
    from public.usuarios u
    join auth.users a on a.id = u.id
    order by lower(u.nome);
end;
$$;

-- ---------------------------------------------------------------------------
-- Quem pode chamar as funções
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema privado from public;
grant execute on function privado.perfil_atual() to authenticated;

revoke execute on function
  public.cadastrar_item(jsonb),
  public.editar_item(uuid, jsonb),
  public.excluir_item(uuid),
  public.registrar_retirada(uuid, numeric, text, date),
  public.registrar_consumo(uuid, numeric, text),
  public.registrar_devolucao(uuid),
  public.listar_usuarios()
from public, anon;

grant execute on function
  public.cadastrar_item(jsonb),
  public.editar_item(uuid, jsonb),
  public.excluir_item(uuid),
  public.registrar_retirada(uuid, numeric, text, date),
  public.registrar_consumo(uuid, numeric, text),
  public.registrar_devolucao(uuid),
  public.listar_usuarios()
to authenticated;
