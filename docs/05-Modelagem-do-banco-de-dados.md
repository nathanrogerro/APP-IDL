# LabSto — Modelagem do banco de dados

Modelagem do banco relacional do LabSto: **PostgreSQL** hospedado no **Supabase** ([ADR-009](03-ADRs/ADR%20009%20—%20Banco%20de%20dados%20relacional.md)). As decisões e alternativas estão na [ADR-001](03-ADRs/ADR%20001%20—%20Modelagem%20de%20dados.md); este documento é a referência completa das tabelas, regras e funções.

O SQL está na pasta [`supabase/`](../supabase/) e deve ser executado nesta ordem, no **SQL Editor** do painel do Supabase:

| Arquivo | Conteúdo |
|---|---|
| [`01-esquema.sql`](../supabase/01-esquema.sql) | Tabelas, restrições, índices e gatilhos |
| [`02-regras-de-acesso.sql`](../supabase/02-regras-de-acesso.sql) | Regras de acesso (Row Level Security) e visões. É o equivalente ao arquivo de regras do Firestore |
| [`03-funcoes.sql`](../supabase/03-funcoes.sql) | Funções chamadas pelo app para gravar (retirada, devolução, consumo, cadastro, edição e exclusão de itens) |
| [`04-ia.sql`](../supabase/04-ia.sql) | Limite diário da leitura de rótulos pela IA (RNF31, [ADR-006](03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md)) |
| [`05-resetar.sql`](../supabase/05-resetar.sql), [`06-contas-de-teste.sql`](../supabase/06-contas-de-teste.sql), [`07-dados-de-exemplo.sql`](../supabase/07-dados-de-exemplo.sql) | Manutenção e demonstração: apagar tudo, criar as contas de teste e preencher dados de exemplo ([README](../README.md#contas-de-teste-dados-de-exemplo-e-reset)) |
| [`teste-regras.mjs`](../supabase/teste-regras.mjs) | 22 casos de teste executados num PostgreSQL real (veja [Como foi testado](#como-foi-testado)) |

---

## Diagrama entidade-relacionamento

```mermaid
erDiagram
    AUTH_USERS ||--|| USUARIOS : "mesma conta"
    USUARIOS ||--o{ EMPRESTIMOS : "retira"
    USUARIOS ||--o{ MOVIMENTACOES : "realiza"
    USUARIOS ||--o{ ITENS : "cadastra"
    USUARIOS ||--o{ EXTRACOES_IA : "usa a IA"
    LOCAIS ||--o{ ITENS : "guarda"
    ITENS ||--o{ EMPRESTIMOS : "é emprestado em"
    ITENS ||--o{ MOVIMENTACOES : "tem histórico"

    AUTH_USERS {
        uuid id PK
        text email "único; gerenciado pelo Supabase Auth"
        text senha "somente o hash, no Supabase Auth"
    }
    USUARIOS {
        uuid id PK, FK "= auth.users.id"
        text nome
        text perfil "admin | tecnico | estudante"
        boolean ativo
        integer dias_alerta_validade "7 a 180"
        boolean notificacoes_ativas
        timestamptz criado_em
        timestamptz updated_at
    }
    LOCAIS {
        uuid id PK
        text sala
        text armario
        text prateleira
        text descricao "calculada pelo banco"
        boolean arquivado
        timestamptz criado_em
        timestamptz updated_at
    }
    ITENS {
        uuid id PK
        text tipo "reagente | vidraria | equipamento"
        text nome
        text concentracao
        text fabricante
        text lote
        text cas
        text observacoes
        date validade "obrigatória para reagente"
        numeric quantidade "saldo disponível, >= 0"
        text unidade
        numeric estoque_minimo
        uuid local_id FK
        text origem "manual | ia"
        boolean arquivado
        uuid criado_por FK
        timestamptz criado_em
        timestamptz updated_at
    }
    EMPRESTIMOS {
        uuid id PK
        uuid item_id FK
        uuid usuario_id FK
        numeric quantidade "> 0"
        text finalidade
        date data_retirada
        date data_prevista
        date data_devolucao "nula = aberto"
        uuid devolvido_por FK
        timestamptz criado_em
        timestamptz updated_at
    }
    MOVIMENTACOES {
        uuid id PK
        uuid item_id FK
        text item_nome "nome no momento da movimentação"
        uuid usuario_id FK
        text tipo "cadastro | edicao | retirada | devolucao | consumo | exclusao"
        numeric quantidade
        text observacao
        timestamptz data_hora
    }
    EXTRACOES_IA {
        bigint id PK
        uuid usuario_id FK
        timestamptz data_hora
    }
```

`AUTH_USERS` é a tabela `auth.users`, criada e mantida pelo **Supabase Auth**. O app nunca grava nela diretamente: o cadastro e o login passam pela biblioteca do Supabase, e a senha só existe como hash (RNF10).

---

## Tabelas

### `usuarios`

Um registro por conta. Criado **pelo banco**, por gatilho, quando alguém se cadastra no Supabase Auth.

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `uuid` | Chave primária e estrangeira para `auth.users(id)` |
| `nome` | `text` | Obrigatório, de 2 a 120 caracteres |
| `perfil` | `text` | `admin`, `tecnico` ou `estudante`; padrão `estudante` ([ADR-008](03-ADRs/ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md)) |
| `ativo` | `boolean` | Padrão `true`. Conta desativada não lê nem grava nada |
| `dias_alerta_validade` | `integer` | Padrão 30, entre 7 e 180 (RNF21) |
| `notificacoes_ativas` | `boolean` | Notificação local diária (RF20) |
| `criado_em`, `updated_at` | `timestamptz` | Horário do servidor |

O e-mail não é repetido aqui: ele fica só em `auth.users`.

### `locais`

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `uuid` | Gerado pelo banco |
| `sala` | `text` | Obrigatória |
| `armario`, `prateleira` | `text` | Opcionais |
| `descricao` | `text` | **Coluna calculada**: "Sala 2 › Armário 3 › Prateleira B". Única entre os locais ativos, sem diferenciar maiúsculas |
| `arquivado` | `boolean` | Exclusão lógica. Recusada se houver itens ativos no local (RF12) |
| `criado_em`, `updated_at` | `timestamptz` | |

### `itens`

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `uuid` | Gerado pelo banco |
| `tipo` | `text` | `reagente`, `vidraria` ou `equipamento` |
| `nome` | `text` | Obrigatório |
| `concentracao`, `fabricante`, `lote`, `observacoes` | `text` | Opcionais |
| `cas` | `text` | Opcional; formato `NNNNNNN-NN-N` (o dígito verificador é conferido no app) |
| `validade` | `date` | **Obrigatória para reagente** (restrição `reagente_tem_validade`) |
| `quantidade` | `numeric(12,3)` | **Saldo disponível**; nunca negativo (`CHECK`) |
| `unidade` | `text` | Obrigatória (frasco, litro, unidade...) |
| `estoque_minimo` | `numeric(12,3)` | Opcional; não negativo (RF21) |
| `local_id` | `uuid` | Chave estrangeira para `locais` |
| `origem` | `text` | `manual` ou `ia` (cadastro a partir da foto) |
| `arquivado` | `boolean` | Exclusão lógica (RF11) |
| `criado_por` | `uuid` | Chave estrangeira para `usuarios` |
| `criado_em`, `updated_at` | `timestamptz` | |

### `emprestimos`

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `uuid` | Gerado pelo banco |
| `item_id` | `uuid` | Chave estrangeira para `itens` |
| `usuario_id` | `uuid` | Quem retirou; chave estrangeira para `usuarios` |
| `quantidade` | `numeric(12,3)` | Maior que zero |
| `finalidade` | `text` | Obrigatória |
| `data_retirada`, `data_prevista` | `date` | A data prevista não pode ser anterior à retirada |
| `data_devolucao` | `date` | **Nula = empréstimo aberto** |
| `devolvido_por` | `uuid` | Quem registrou a devolução (pode ser outra pessoa) |
| `criado_em`, `updated_at` | `timestamptz` | |

### `movimentacoes`

Histórico de cada item. **Somente inclusão**: um gatilho recusa `UPDATE` e `DELETE`, até para o dono do banco (RNF20).

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `uuid` | Gerado pelo banco |
| `item_id` | `uuid` | Chave estrangeira para `itens` |
| `item_nome` | `text` | Nome do item **naquele momento** (cópia proposital, [ADR-001](03-ADRs/ADR%20001%20—%20Modelagem%20de%20dados.md), decisão 2) |
| `usuario_id` | `uuid` | Quem fez; chave estrangeira para `usuarios` |
| `tipo` | `text` | `cadastro`, `edicao`, `retirada`, `devolucao`, `consumo` ou `exclusao` |
| `quantidade` | `numeric(12,3)` | Quando se aplica |
| `observacao` | `text` | Ex.: "Aula prática · devolução prevista para 05/12/2026", "campos alterados: nome, quantidade" |
| `data_hora` | `timestamptz` | Horário do servidor |

### `extracoes_ia`

Uma linha por leitura de rótulo pedida à IA, usada só para o limite de 30 por usuário por dia (RNF31). O app não lê nem grava esta tabela: só a função `registrar_extracao_ia()`, chamada pela Edge Function `extrair-rotulo`.

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | `bigint` | Gerado pelo banco |
| `usuario_id` | `uuid` | Chave estrangeira para `usuarios` |
| `data_hora` | `timestamptz` | Horário do servidor; o dia é contado no horário de Brasília |

### Índices

| Índice | Para quê |
|---|---|
| `locais_descricao_ativa_unica` (único, parcial) | Impede dois locais ativos com a mesma descrição |
| `itens_local`, `emprestimos_item`, `emprestimos_usuario` | Consultas por chave estrangeira |
| `emprestimos_abertos` (parcial: `data_devolucao is null`) | Lista de empréstimos abertos e atrasados |
| `movimentacoes_item` (`item_id`, `data_hora desc`) | Histórico do item, do mais recente para o mais antigo |
| `*_updated_at`, `movimentacoes_data_hora` | Sincronização incremental ([ADR-003](03-ADRs/ADR%20003%20—%20Sincronização%20dos%20dados.md)) |

---

## Gatilhos

| Gatilho | Tabela | O que faz |
|---|---|---|
| `*_updated_at` | usuarios, locais, itens, emprestimos | Preenche `updated_at` com o horário do servidor a cada alteração |
| `movimentacoes_imutaveis` | movimentacoes | Recusa `UPDATE` e `DELETE`, linha a linha. O `TRUNCATE` do script de reset (`05-resetar.sql`), que só o dono do banco executa pelo painel, apaga a tabela inteira sem passar pelo gatilho; o app e a API não têm permissão para ele |
| `novo_usuario_do_auth` | auth.users | Cria o registro em `usuarios` como Estudante, com o nome informado no cadastro |
| `usuarios_protecao` | usuarios | Só o Administrador muda `perfil` e `ativo`, nunca os da própria conta; ninguém muda nome e preferências de outra pessoa |
| `locais_exclusao` | locais | Recusa excluir um local com itens ativos |
| `locais_descricao`, `itens_nome`, `usuarios_nome` | locais, itens, usuarios | Ao renomear, atualiza o `updated_at` dos itens ou empréstimos ligados, para o nome novo chegar aos outros aparelhos |

---

## Regras de acesso (Row Level Security)

A Row Level Security está **ativada em todas as tabelas**. O papel `anon` (visitante sem login) não tem nenhum privilégio. A função `privado.perfil_atual()` devolve o perfil de quem chama, ou nulo se a conta estiver desativada.

| Tabela | Ler | Inserir | Alterar | Apagar |
|---|---|---|---|---|
| `usuarios` | Contas ativas; cada um sempre lê o próprio registro | Ninguém (só o gatilho do cadastro) | O próprio usuário (nome e preferências); Administrador (perfil e ativo dos outros) | Ninguém |
| `locais` | Contas ativas | Admin e Técnico | Admin e Técnico (inclui excluir = arquivar) | Ninguém |
| `itens` | Contas ativas | Ninguém direto: só por `cadastrar_item` | Ninguém direto: só pelas funções | Ninguém |
| `emprestimos` | Contas ativas | Ninguém direto: só por `registrar_retirada` | Ninguém direto: só por `registrar_devolucao` | Ninguém |
| `movimentacoes` | Contas ativas | Ninguém direto: só pelas funções | Ninguém (gatilho) | Ninguém (gatilho) |

As visões `itens_detalhados`, `emprestimos_detalhados` e `movimentacoes_detalhadas` trazem os nomes por JOIN e foram criadas com `security_invoker = true`, para obedecer às mesmas regras das tabelas.

---

## Funções chamadas pelo app

Cada função roda numa única transação, confere o perfil de quem chama, valida os dados e registra a movimentação. Erros de validação trazem a dica `campo:<nome>`, que o app usa para destacar o campo do formulário.

| Função | Quem pode | O que faz |
|---|---|---|
| `cadastrar_item(dados)` | Admin, Técnico | Cria o item e a movimentação "cadastro" |
| `editar_item(item, dados)` | Admin, Técnico | Altera o item e registra quais campos mudaram |
| `excluir_item(item)` | Admin, Técnico | Arquiva o item; recusa se houver empréstimo aberto |
| `registrar_retirada(item, quantidade, finalidade, data_prevista)` | Todos | Baixa o saldo, cria o empréstimo e a movimentação; recusa saldo insuficiente e data no passado |
| `registrar_consumo(item, quantidade, finalidade)` | Todos | Baixa o saldo de um reagente, sem empréstimo |
| `registrar_devolucao(emprestimo)` | Todos | Encerra o empréstimo, devolve o saldo e devolve os dias de atraso |
| `listar_usuarios()` | Admin | Lista as contas com o e-mail (que fica em `auth.users`) |
| `registrar_extracao_ia()` | Admin, Técnico | Registra uma leitura de rótulo pela IA e recusa quem passou de 30 no dia (usada pela Edge Function) |

A baixa de saldo usa `UPDATE ... WHERE quantidade >= :pedida`: se duas pessoas retirarem o último frasco ao mesmo tempo, o banco trava a linha, a primeira consegue e a segunda recebe "Saldo insuficiente".

"Hoje" é calculado no horário de Brasília (`privado.hoje()`), porque o servidor do Supabase usa UTC.

---

## Exemplo de dados

Depois de cadastrar um local, um reagente e registrar uma retirada:

**`locais`**

| id | sala | armario | prateleira | descricao | arquivado |
|---|---|---|---|---|---|
| `c1e8…1a60` | Sala 2 | Armário de Inflamáveis | Prateleira B | Sala 2 › Armário de Inflamáveis › Prateleira B | false |

**`itens`** (colunas principais)

| id | tipo | nome | cas | validade | quantidade | unidade | local_id |
|---|---|---|---|---|---|---|---|
| `7f3c…2a17` | reagente | Acetona PA 99,5% | 67-64-1 | 2026-12-03 | 2 | frasco | `c1e8…1a60` |

**`emprestimos`**

| id | item_id | usuario_id | quantidade | finalidade | data_retirada | data_prevista | data_devolucao |
|---|---|---|---|---|---|---|---|
| `a91d…0c3e` | `7f3c…2a17` | `5b0c…5a6b` | 1 | Aula prática | 2026-11-28 | 2026-12-05 | *nulo* |

**`movimentacoes`**

| item_nome | usuario_id | tipo | quantidade | observacao | data_hora |
|---|---|---|---|---|---|
| Acetona PA 99,5% | `9e2f…77d1` | cadastro | 3 | cadastro por foto do rótulo (sugestão da IA confirmada) | 2026-11-28 14:15 |
| Acetona PA 99,5% | `5b0c…5a6b` | retirada | 1 | Aula prática · devolução prevista para 05/12/2026 | 2026-11-28 15:02 |

---

## Como foi testado

O arquivo [`supabase/teste-regras.mjs`](../supabase/teste-regras.mjs) executa os arquivos `01` a `04` num PostgreSQL real (PGlite, o PostgreSQL compilado para rodar dentro do Node), com um esboço do que o Supabase fornece (papéis `anon` e `authenticated`, tabela `auth.users` e função `auth.uid()`), e confere 22 casos, entre eles:

- cadastro sempre como Estudante; Estudante não consegue se promover; primeiro Administrador definido pelo painel;
- visitante sem login não lê nada; conta desativada não lê nem grava, mas vê o próprio registro;
- Estudante não cadastra item nem grava direto nas tabelas;
- saldo insuficiente, data no passado, consumo só de reagente, devolução duas vezes;
- exclusão de item com empréstimo aberto e de local com itens, ambas recusadas;
- histórico recusa alteração até para o dono do banco;
- edição registra os campos alterados; renomear atualiza os empréstimos ligados;
- leitura de rótulo pela IA: Estudante recusado e limite de 30 por dia.

Para rodar, a partir da raiz do projeto:

```bash
npm install --no-save @electric-sql/pglite
node supabase/teste-regras.mjs
```

O teste usa a versão do PostgreSQL embutida no PGlite. O projeto no Supabase precisa usar o PostgreSQL 15 ou mais recente (exigido por `security_invoker` nas visões e por `trim_scale`); projetos novos do Supabase já atendem.
