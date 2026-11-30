-- LabSto — Inventário do Laboratório
-- 07-dados-de-exemplo.sql: preenche o banco com locais, reagentes, vidrarias e equipamentos,
-- empréstimos e histórico, para testar e demonstrar o app.
--
-- Executar no SQL Editor do Supabase DEPOIS de 06-contas-de-teste.sql (o histórico e os
-- empréstimos usam as contas de teste). Só roda com o inventário vazio: para recomeçar,
-- execute antes 05-resetar.sql.
--
-- As datas são calculadas a partir de HOJE (horário de Brasília), para o Painel sempre ter:
--   - 1 reagente vencido (Metanol)
--   - 2 reagentes vencendo em até 30 dias (Etanol e Hidróxido de sódio)
--   - 2 itens abaixo do estoque mínimo (Ácido clorídrico e Bureta)
--   - 1 empréstimo em dia (Béquer) e 1 atrasado (pHmetro, que fica sem saldo)
--   - 1 empréstimo já devolvido (Micropipeta) e 1 consumo (Ácido clorídrico)
--   - 1 reagente sem CAS (Solução tampão), para mostrar a mensagem da PubChem pedindo o CAS
--
-- O app grava sempre pelas funções do banco (03-funcoes.sql); este script grava direto nas
-- tabelas, com os mesmos textos de histórico que as funções usam.

do $$
declare
  admin uuid;
  tecnico uuid;
  estudante uuid;
  hoje date := privado.hoje();
  inflamaveis uuid; acidos uuid; sais uuid; vidrarias uuid; equipamentos uuid;
  item record;
begin
  select id into admin from auth.users where email = 'admin@labsto.dev';
  select id into tecnico from auth.users where email = 'tecnico@labsto.dev';
  select id into estudante from auth.users where email = 'estudante@labsto.dev';
  if admin is null or tecnico is null or estudante is null then
    raise exception 'Contas de teste não encontradas. Execute antes o 06-contas-de-teste.sql.';
  end if;
  if exists (select 1 from public.itens) then
    raise exception 'O inventário já tem itens. Para recomeçar, execute antes o 05-resetar.sql.';
  end if;

  -- Locais -----------------------------------------------------------------
  insert into public.locais (sala, armario, prateleira) values ('Sala 1', 'Armário de Inflamáveis', 'Prateleira A')
    returning id into inflamaveis;
  insert into public.locais (sala, armario, prateleira) values ('Sala 1', 'Armário de Ácidos e Bases', 'Prateleira B')
    returning id into acidos;
  insert into public.locais (sala, armario, prateleira) values ('Sala 1', 'Armário de Sais', 'Prateleira C')
    returning id into sais;
  insert into public.locais (sala, armario, prateleira) values ('Sala 2', 'Armário de Vidrarias', 'Prateleira 1')
    returning id into vidrarias;
  insert into public.locais (sala, armario) values ('Sala 2', 'Bancada de Equipamentos')
    returning id into equipamentos;

  -- Itens -------------------------------------------------------------------
  -- `inicial` é a quantidade do cadastro; `quantidade` é o saldo de hoje, depois das
  -- retiradas e do consumo registrados mais abaixo.
  create temporary table exemplo (
    nome text, tipo text, concentracao text, fabricante text, lote text, cas text,
    validade date, inicial numeric, quantidade numeric, unidade text, estoque_minimo numeric,
    local_id uuid, origem text, observacoes text
  ) on commit drop;

  insert into exemplo values
    -- Reagentes
    ('Acetona PA', 'reagente', '99,5%', 'Synth', 'ACT2291', '67-64-1', hoje + 400, 5, 5, 'frasco', 2, inflamaveis, 'ia', null),
    ('Etanol absoluto PA', 'reagente', '99,8%', 'Dinâmica', 'ETA1187', '64-17-5', hoje + 12, 4, 4, 'frasco', 2, inflamaveis, 'manual', null),
    ('Metanol PA', 'reagente', '99,8%', 'Neon', 'MET0453', '67-56-1', hoje - 10, 2, 2, 'frasco', null, inflamaveis, 'manual', 'Vencido: separar para descarte.'),
    ('Ácido clorídrico PA', 'reagente', '37%', 'Synth', 'HCL5520', '7647-01-0', hoje + 300, 2, 1, 'frasco', 2, acidos, 'manual', 'Manusear na capela.'),
    ('Ácido sulfúrico PA', 'reagente', '98%', 'Synth', 'H2S0981', '7664-93-9', hoje + 250, 3, 3, 'frasco', 1, acidos, 'manual', 'Manusear na capela.'),
    ('Hidróxido de sódio em lentilhas', 'reagente', '98%', 'Dinâmica', 'NAOH774', '1310-73-2', hoje + 25, 6, 6, 'frasco', 2, acidos, 'manual', null),
    ('Cloreto de sódio PA', 'reagente', '99%', 'Synth', 'NACL332', '7647-14-5', hoje + 900, 15, 15, 'frasco', 3, sais, 'manual', null),
    ('Sulfato de cobre II pentaidratado', 'reagente', '98%', 'Neon', 'CUSO118', '7758-99-8', hoje + 500, 2, 2, 'frasco', null, sais, 'manual', null),
    ('Fenolftaleína', 'reagente', '1% em etanol', 'Dinâmica', 'FEN221', '77-09-8', hoje + 45, 3, 3, 'frasco', null, sais, 'manual', 'Indicador ácido-base.'),
    ('Solução tampão pH 7,00', 'reagente', null, 'Synth', 'TAM700', null, hoje + 60, 2, 2, 'frasco', null, sais, 'manual', 'Sem número CAS: a PubChem pede o CAS.'),
    -- Vidrarias
    ('Béquer 250 mL', 'vidraria', null, 'Laborglas', null, null, null, 12, 10, 'unidade', 4, vidrarias, 'manual', null),
    ('Erlenmeyer 125 mL', 'vidraria', null, 'Laborglas', null, null, null, 12, 12, 'unidade', null, vidrarias, 'manual', null),
    ('Proveta graduada 100 mL', 'vidraria', null, 'Vidrolabor', null, null, null, 6, 6, 'unidade', 2, vidrarias, 'manual', null),
    ('Pipeta volumétrica 10 mL', 'vidraria', null, 'Vidrolabor', null, null, null, 8, 8, 'unidade', null, vidrarias, 'manual', null),
    ('Balão volumétrico 100 mL', 'vidraria', null, 'Laborglas', null, null, null, 5, 5, 'unidade', null, vidrarias, 'manual', null),
    ('Bureta 50 mL', 'vidraria', null, 'Vidrolabor', null, null, null, 2, 2, 'unidade', 3, vidrarias, 'manual', 'Uma bureta quebrou; repor.'),
    -- Equipamentos
    ('Balança analítica 0,0001 g', 'equipamento', null, 'Shimadzu', null, null, null, 1, 1, 'unidade', null, equipamentos, 'manual', 'Não retirar da bancada.'),
    ('pHmetro de bancada', 'equipamento', null, 'Hanna', null, null, null, 1, 0, 'unidade', null, equipamentos, 'manual', null),
    ('Agitador magnético com aquecimento', 'equipamento', null, 'Fisatom', null, null, null, 3, 3, 'unidade', null, equipamentos, 'manual', null),
    ('Micropipeta 100–1000 µL', 'equipamento', null, 'Eppendorf', null, null, null, 2, 2, 'unidade', null, equipamentos, 'manual', null),
    ('Estufa de secagem', 'equipamento', null, 'Solab', null, null, null, 1, 1, 'unidade', null, equipamentos, 'manual', null);

  for item in select * from exemplo loop
    with novo as (
      insert into public.itens (tipo, nome, concentracao, fabricante, lote, cas, observacoes, validade,
                                quantidade, unidade, estoque_minimo, local_id, origem, criado_por, criado_em)
      values (item.tipo, item.nome, item.concentracao, item.fabricante, item.lote, item.cas, item.observacoes,
              item.validade, item.quantidade, item.unidade, item.estoque_minimo, item.local_id, item.origem,
              admin, ((hoje - 20) + time '09:00') at time zone 'America/Sao_Paulo')
      returning id
    )
    insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
    select novo.id, item.nome, admin, 'cadastro', item.inicial,
           case when item.origem = 'ia' then 'cadastro por foto do rótulo (sugestão da IA confirmada)'
                else 'cadastro manual' end,
           ((hoje - 20) + time '09:00') at time zone 'America/Sao_Paulo'
      from novo;
  end loop;

  -- Empréstimos, consumo e devolução -----------------------------------------
  -- Béquer: 2 com a Estudante, devolução em 5 dias (em dia).
  insert into public.emprestimos (item_id, usuario_id, quantidade, finalidade, data_retirada, data_prevista)
  select id, estudante, 2, 'Aula prática', hoje - 2, hoje + 5 from public.itens where nome = 'Béquer 250 mL';
  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
  select id, nome, estudante, 'retirada', 2,
         format('Aula prática · devolução prevista para %s', to_char(hoje + 5, 'DD/MM/YYYY')),
         ((hoje - 2) + time '14:10') at time zone 'America/Sao_Paulo'
    from public.itens where nome = 'Béquer 250 mL';

  -- pHmetro: com a Estudante, devolução prevista há 3 dias (atrasado).
  insert into public.emprestimos (item_id, usuario_id, quantidade, finalidade, data_retirada, data_prevista)
  select id, estudante, 1, 'Pesquisa IC', hoje - 10, hoje - 3 from public.itens where nome = 'pHmetro de bancada';
  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
  select id, nome, estudante, 'retirada', 1,
         format('Pesquisa IC · devolução prevista para %s', to_char(hoje - 3, 'DD/MM/YYYY')),
         ((hoje - 10) + time '10:30') at time zone 'America/Sao_Paulo'
    from public.itens where nome = 'pHmetro de bancada';

  -- Micropipeta: retirada pelo Técnico e devolvida antes do prazo.
  insert into public.emprestimos (item_id, usuario_id, quantidade, finalidade, data_retirada, data_prevista,
                                  data_devolucao, devolvido_por)
  select id, tecnico, 1, 'Análise de rotina', hoje - 8, hoje - 4, hoje - 5, tecnico
    from public.itens where nome = 'Micropipeta 100–1000 µL';
  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
  select id, nome, tecnico, 'retirada', 1,
         format('Análise de rotina · devolução prevista para %s', to_char(hoje - 4, 'DD/MM/YYYY')),
         ((hoje - 8) + time '08:45') at time zone 'America/Sao_Paulo'
    from public.itens where nome = 'Micropipeta 100–1000 µL';
  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
  select id, nome, tecnico, 'devolucao', 1, 'devolvido no prazo',
         ((hoje - 5) + time '16:20') at time zone 'America/Sao_Paulo'
    from public.itens where nome = 'Micropipeta 100–1000 µL';

  -- Ácido clorídrico: 1 frasco consumido pelo Técnico (por isso ficou abaixo do mínimo).
  insert into public.movimentacoes (item_id, item_nome, usuario_id, tipo, quantidade, observacao, data_hora)
  select id, nome, tecnico, 'consumo', 1, 'Aula prática',
         ((hoje - 6) + time '15:00') at time zone 'America/Sao_Paulo'
    from public.itens where nome = 'Ácido clorídrico PA';
end;
$$;

-- Conferência: totais por tipo e o que o Painel deve mostrar.
select tipo, count(*) as itens from public.itens group by tipo order by tipo;
select
  (select count(*) from public.itens where validade < privado.hoje()) as vencidos,
  (select count(*) from public.itens where validade between privado.hoje() and privado.hoje() + 30) as vencendo_30_dias,
  (select count(*) from public.itens where quantidade < estoque_minimo) as abaixo_do_minimo,
  (select count(*) from public.emprestimos where data_devolucao is null) as emprestimos_abertos,
  (select count(*) from public.emprestimos where data_devolucao is null and data_prevista < privado.hoje()) as atrasados;
