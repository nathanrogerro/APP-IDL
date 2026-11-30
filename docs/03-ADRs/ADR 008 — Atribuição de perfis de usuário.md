# ADR 008 — Atribuição de perfis de usuário

**Status:** Aceita · **Data:** 30/10 · **Revisada:** 28/11 (regras garantidas pelo banco relacional, [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md))

## Resumo

No contexto de um app com três perfis de acesso (Administrador, Técnico e Estudante), diante do risco de qualquer pessoa se cadastrar como Administrador, decidimos que **toda conta nova é criada como Estudante e somente um Administrador pode alterar perfis**, para alcançar um controle de acesso que não depende da boa-fé de quem se cadastra, aceitando que o Administrador precisa promover manualmente cada técnico.

## Contexto

- O protótipo da Entrega 1 permitia **escolher o perfil no formulário de cadastro**. Com isso, qualquer pessoa poderia se cadastrar como Administrador e gerenciar usuários e itens.
- A versão anterior do PRD previa um fluxo de **aprovação de novas contas** (RF05), que exigiria uma tela e um estado "aguardando aprovação" a mais.
- O laboratório tem poucos técnicos e professores e muitos estudantes.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | **Escolher o perfil no cadastro** (como no protótipo) | Falha de segurança: qualquer um vira Administrador |
| B | **Código de convite** por perfil | Exige gerar, distribuir e trocar códigos; complexidade desproporcional |
| C | **Aprovação de toda conta nova** pelo Administrador | Os estudantes ficariam bloqueados até a aprovação; mais uma tela e mais um estado |
| **D** | **Cadastro sempre como Estudante + promoção pelo Administrador** | **Escolhida** |

## Solução

1. O formulário de cadastro **não tem** campo de perfil. O registro em `usuarios` é criado **pelo próprio banco**, por um gatilho na tabela de contas do Supabase Auth, sempre com `perfil = 'estudante'` e `ativo = true`. O app não tem permissão de inserir em `usuarios`, então não há como criar a conta com outro perfil.
2. O Administrador acessa a tela **Usuários** (a partir do Perfil) e pode alterar o perfil e desativar contas (RF05).
3. O **primeiro Administrador** é definido manualmente no **SQL Editor** do painel do Supabase, com um comando `update` (documentado no README). As contas de teste (Administrador, Técnico e Estudante) são criadas pelo script `supabase/06-contas-de-teste.sql`, pelo mesmo caminho. Comandos do painel não têm usuário logado, e é só nesse caso que o gatilho de proteção permite mudar um perfil sem ser Administrador.
4. Um usuário com `ativo: false` é desconectado ao entrar e vê "Conta desativada. Procure o responsável pelo laboratório." (US12).
5. **Regras do banco** ([`supabase/01-esquema.sql`](../../supabase/01-esquema.sql) e [`02-regras-de-acesso.sql`](../../supabase/02-regras-de-acesso.sql)) garantem a regra também no servidor, e não só na interface:
   - o registro nasce sempre como Estudante (gatilho do cadastro);
   - um usuário pode alterar o próprio nome e as preferências, mas **não** `perfil` nem `ativo`;
   - somente o Administrador altera `perfil` e `ativo` de outros usuários, e nunca os da própria conta (evita que o laboratório fique sem Administrador por engano);
   - ninguém altera o nome ou as preferências de outra pessoa;
   - uma conta desativada não lê nem grava nenhum dado do inventário.

## Consequências

- **Ganho:** Ninguém se torna Administrador ou Técnico sem a ação de um Administrador.
- **Ganho:** Estudantes, que são a maioria, usam o app imediatamente após o cadastro.
- **Ganho:** A regra vale no servidor (gatilhos e regras de acesso do banco), não apenas escondendo botões. Os casos acima foram testados num PostgreSQL real ([`supabase/teste-regras.mjs`](../../supabase/teste-regras.mjs)).
- **Custo:** O Administrador precisa promover cada técnico manualmente.
- **Custo:** A criação do primeiro Administrador é um passo manual no painel do Supabase.
- **Custo:** No banco, a mudança de perfil vale na hora; na tela, vale quando o app da pessoa recarregar o registro dela (ao entrar ou ao abrir o app).
