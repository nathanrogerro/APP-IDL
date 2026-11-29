# ADR 009 — Banco de dados relacional (PostgreSQL no Supabase)

**Status:** Aceita · **Data:** 28/11 · **Substitui:** a escolha do Firebase (Firestore e Firebase Authentication) feita nas ADR-001, 002, 003, 005, 006 e 008, revisadas na mesma data

## Resumo

No contexto de um app de inventário cujos dados são naturalmente relacionados (item pertence a um local, empréstimo liga item e usuário, histórico aponta para item e usuário), diante da necessidade de garantir a integridade desses dados no servidor e não só no código do app, decidimos por usar um **banco relacional PostgreSQL hospedado no Supabase, com o Supabase Auth para login e regras de acesso por linha (Row Level Security)**, para alcançar chaves estrangeiras, restrições, transações e regras de permissão garantidas pelo próprio banco, aceitando reescrever a modelagem e as ADRs que dependiam do Firebase a dois dias da entrega final.

## Contexto

- O enunciado aceita banco relacional e, nesse caso, pede a **modelagem do banco** no lugar do arquivo JSON com a estrutura do NoSQL. As regras de acesso podem ser "o arquivo de regras do Firestore, ou o equivalente no back-end escolhido".
- O modelo do LabSto é relacional por natureza. No Firestore, a [ADR-001](ADR%20001%20—%20Modelagem%20de%20dados.md) precisava copiar nomes entre coleções (desnormalização), porque o Firestore não faz JOIN, e deixava para o código do app garantir regras como "saldo nunca negativo" e "e-mail único".
- A equipe já tinha implementado essas regras no app (serviços e repositórios). Num banco relacional, as mesmas regras passam a valer também no servidor, mesmo que alguém chame a API sem passar pelo app.
- A implementação do Firebase ainda não tinha começado (a Entrega 2 usava só o banco local), então a troca não descarta código.
- Restrições que continuam valendo: plano gratuito, app rodando no **Expo Go** e nenhuma chave secreta no app ou no repositório.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | **Manter o Firebase** (Firestore + Firebase Authentication) | Era a decisão anterior e a recomendação da IA pelo prazo. A equipe preferiu o modelo relacional: integridade garantida pelo banco, consultas com JOIN e uma modelagem mais fácil de defender |
| B | **Servidor próprio** (Node + PostgreSQL no Render) | O grupo teria de programar login, sessão, recuperação de senha e controle de acesso. O enunciado permite, mas "por conta e risco do grupo", sem suporte da disciplina |
| C | **PostgreSQL gerenciado sem camada de API** (por exemplo, Neon) | O app não pode falar direto com o banco: continuaria faltando um servidor para expor os dados e controlar o acesso |
| **D** | **Supabase**: PostgreSQL + Supabase Auth + API gerada a partir das tabelas + Row Level Security | **Escolhida** — é o caminho relacional mais próximo do Firebase: tem plano gratuito, biblioteca JavaScript que roda no Expo Go e regras de acesso dentro do banco |

## Solução

| Parte | Com Firebase (antes) | Com Supabase (agora) |
|---|---|---|
| Banco remoto | Firestore (coleções e documentos) | **PostgreSQL** (tabelas com chaves estrangeiras e restrições) |
| Login e sessão | Firebase Authentication | **Supabase Auth** (e-mail e senha) |
| Regras de acesso | `firestore.rules` | **Row Level Security** em [`supabase/02-regras-de-acesso.sql`](../../supabase/02-regras-de-acesso.sql) |
| Operações com várias gravações | Transação do Firestore feita pelo app | **Funções do banco** chamadas pelo app (RPC), em [`supabase/03-funcoes.sql`](../../supabase/03-funcoes.sql) |
| Histórico imutável | Security Rules bloqueando `update` e `delete` | Gatilho que recusa `UPDATE` e `DELETE`, até para o dono do banco |
| Banco local | Arquivo JSON no aparelho | Sem mudança: arquivo JSON como cache ([ADR-002](ADR%20002%20—%20Persistencia%20local%20remota.md)) |
| Servidor da IA | Render, conferindo o token do Firebase | **Edge Function do Supabase**, com a chave do Gemini nos Secrets do projeto (revisão de 29/11, [ADR-006](ADR%20006%20—%20Integração%20com%20a%20IA.md)) |

A modelagem completa (tabelas, diagrama, restrições, gatilhos, regras e funções) está em [Modelagem do banco de dados](../05-Modelagem-do-banco-de-dados.md). O SQL foi executado e testado num PostgreSQL real com 22 casos ([`supabase/teste-regras.mjs`](../../supabase/teste-regras.mjs)).

### Pontos de atenção levantados na pesquisa

1. **E-mails de autenticação.** O serviço de e-mail padrão do Supabase só entrega para endereços da equipe do projeto e tem limite de 2 mensagens por hora ([documentação](https://supabase.com/docs/guides/auth/auth-smtp)). Por isso:
   - a **confirmação de e-mail no cadastro fica desativada**: a conta funciona logo após o cadastro, como na Entrega 2;
   - a **recuperação de senha** usa um servidor de e-mail próprio (SMTP) gratuito, o **Brevo**, que envia até 300 e-mails por dia no plano gratuito.
2. **Sessão no Expo Go.** O guia oficial do Supabase para Expo guarda a sessão com o `expo-sqlite`, que não carrega no Expo Go 58 para Android ([ADR-002](ADR%20002%20—%20Persistencia%20local%20remota.md)). O LabSto passa ao Supabase um adaptador próprio que grava a sessão no mesmo arquivo do banco local (`expo-file-system`).
3. **Pausa por inatividade.** O plano gratuito pausa projetos com pouca atividade no banco por 7 dias ([documentação](https://supabase.com/docs/guides/platform/free-project-pausing)). O projeto é reativado pelo painel, com os dados preservados. Antes de cada apresentação, a equipe confere se o projeto está ativo.
4. **Fuso horário.** O servidor do Supabase usa UTC. As funções calculam "hoje" no horário de Brasília (`privado.hoje()`); sem isso, uma retirada feita às 22h teria a data do dia seguinte.

## Consequências

- **Ganho:** Integridade garantida pelo banco: chave estrangeira, e-mail único (no Supabase Auth), saldo nunca negativo, validade obrigatória para reagente e histórico imutável valem mesmo para quem chamar a API sem o app.
- **Ganho:** Sem cópias de nomes entre tabelas: os nomes vêm por JOIN, em visões. A única cópia que ficou é proposital: o nome do item no histórico, que registra como ele se chamava no momento da movimentação.
- **Ganho:** O app não grava direto em itens, empréstimos e movimentações; só as funções do banco gravam, e elas sempre registram o histórico. A regra não tem como ser contornada.
- **Ganho:** Pela [arquitetura em camadas](ADR%20004%20—%20Arquitetura%20em%20camadas.md), a troca do back-end fica em `data/`, `services/authService.js` e no `AuthContext`; as telas não mudam.
- **Custo:** Seis ADRs, o PRD e o README foram revisados a dois dias da entrega.
- **Custo:** Parte das regras existe em dois lugares: nos serviços do app (para mostrar a mensagem no campo certo sem esperar o servidor) e nas funções do banco (garantia final). Uma mudança de regra precisa ser feita nos dois.
- **Custo:** Mais configuração manual no painel do Supabase (desativar confirmação de e-mail, SMTP do Brevo, validade do código de recuperação), documentada no README.
- **Custo:** Com a confirmação de e-mail desativada, alguém pode criar uma conta com o e-mail de outra pessoa. O risco é baixo, porque toda conta nova é Estudante ([ADR-008](ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md)), mas fica registrado.
- **Custo:** Banco, login e a função da IA dependem do mesmo fornecedor (Supabase), com a pausa por inatividade do plano gratuito.
