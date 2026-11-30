# LabSto — Entrega 3: plano de implementação

**Prazo:** 30/11, 23h59, pelo Moodle, mais a apresentação ao vivo em aula (10 minutos; qualquer integrante pode ser questionado sobre qualquer parte) · **Valor:** 50% · **Documento criado em:** 28/11 · **Atualizado em:** 29/11, à noite (situação final de cada exigência)

Este documento organiza a Entrega 3: o que o enunciado pede, como o LabSto atende cada exigência, o que muda no código, a ordem do trabalho, os testes antes da entrega e os riscos. Na mesma data, a equipe decidiu usar um **banco relacional** ([ADR-009](03-ADRs/ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), e este plano já considera essa decisão.

---

## Sumário

1. [O que o enunciado pede](#1-o-que-o-enunciado-pede)
2. [Arquitetura na Entrega 3](#2-arquitetura-na-entrega-3)
3. [O que muda no código](#3-o-que-muda-no-código)
4. [Pacotes novos](#4-pacotes-novos)
5. [Contas e configuração](#5-contas-e-configuração)
6. [Funcionalidade de IA](#6-funcionalidade-de-ia)
7. [Dados para a demonstração](#7-dados-para-a-demonstração)
8. [Ordem do trabalho](#8-ordem-do-trabalho)
9. [Testes antes da entrega](#9-testes-antes-da-entrega)
10. [Riscos e plano B](#10-riscos-e-plano-b)
11. [O que pode ser cortado](#11-o-que-pode-ser-cortado)
12. [Decisões pendentes da equipe](#12-decisões-pendentes-da-equipe)

---

## 1. O que o enunciado pede

| Exigência | Como o LabSto atende | Onde | Situação em 29/11 (noite) |
|---|---|---|---|
| Aplicação final totalmente funcional | Todas as telas da Entrega 2, agora com dados no servidor | `app/` | **Pronto**: todas as telas ligadas ao Supabase, testadas no celular |
| Conexão com o banco funcional, com configuração e variáveis de ambiente documentadas | PostgreSQL no Supabase; passo a passo e variáveis no README | `data/`, README, `.env.example` | **Pronto**: app ligado ao banco; `.env.example` e passo a passo no README |
| Autenticação funcionando, telas privadas protegidas | Supabase Auth; o porteiro de rotas da Entrega 2 continua o mesmo | `services/authService.js`, `context/AuthContext.js`, `app/(app)/_layout.js` | **Pronto**: login, cadastro, sessão persistente e saída testados no celular; recuperação de senha por código com o SMTP do Brevo, testada em 29/11 |
| Regras de acesso aos dados | Row Level Security em todas as tabelas + funções que conferem o perfil | [`supabase/02-regras-de-acesso.sql`](../supabase/02-regras-de-acesso.sql), [`03-funcoes.sql`](../supabase/03-funcoes.sql) | **Pronto**, 22 casos testados |
| Modelagem do banco (BD relacional) | Diagrama, tabelas, restrições, gatilhos e exemplo de dados | [Modelagem do banco de dados](05-Modelagem-do-banco-de-dados.md) | **Pronto** |
| IA integrada ao fluxo, utilizável quando a API falha ou responde fora do formato | Foto do rótulo → Gemini → formulário com sugestões; qualquer falha leva ao cadastro manual | [`supabase/functions/extrair-rotulo`](../supabase/functions/extrair-rotulo/index.ts), `services/iaService.js`, `app/(app)/item/foto.js` e `form.js` | **Pronto**: leitura do rótulo testada no celular em 29/11 |
| API externa com carregamento e erro (restrição mínima) | PubChem no detalhe do reagente | `services/pubchemService.js`, `components/DadosDoReagente.js`, `app/(app)/item/[id].js` | **Pronto** (29/11), 9 casos testados |
| Recurso nativo com permissão negada (restrição mínima) | Câmera e notificação local diária, ambas com a permissão negada tratada | `app/(app)/item/foto.js`, `app/(app)/(tabs)/perfil.js` | **Pronto** |
| Nenhuma chave de API no repositório (restrição mínima) | Chave do Gemini só nos Secrets das Edge Functions do Supabase; `.env` no `.gitignore` | [ADR-006](03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md) | **Pronto** |
| Tutorial de uso | Passo a passo em texto, com a tabela do que cada perfil pode fazer | [`docs/06-Tutorial-de-uso.md`](06-Tutorial-de-uso.md) | **Pronto** (29/11) |
| Diário de bordo cobrindo o semestre | Registros da Entrega 3 a partir do 16 | [Diário](Diário-de-bordo-de-uso-de-IA.md) | Registros 16 a 23 escritos; continuar até a entrega |
| Apresentação ao vivo | Roteiro detalhado do app e do back-end, com a demonstração e as perguntas prováveis | Roteiro em PDF (fora do repositório) | **Pronto** (29/11) |

---

## 2. Arquitetura na Entrega 3

As quatro camadas da [ADR-004](03-ADRs/ADR%20004%20—%20Arquitetura%20em%20camadas.md) continuam as mesmas. O que chega na Entrega 3 fica abaixo dos serviços e dos repositórios:

```
┌──────────────────────── CELULAR (Expo Go) ─────────────────────────┐
│  Telas (app/) → Hooks (hooks/) → Serviços (services/) → Repositórios (data/)
│                                     │            │            │
│                                     │            │     arquivo JSON local
│                                     │            │     (cache + sessão)
└─────────────────────────────────────┼────────────┼────────────┼────┘
                                      │            │            │ leitura: sincronização
                     foto do rótulo   │            │ PubChem    │ gravação: funções do banco
                     + token          ▼            ▼            ▼
                     Edge Function do Supabase  PubChem    Supabase
                       │ (extrair-rotulo)       (NIH)      ├─ Auth (login, sessão, e-mail)
                       │ confere perfil, conta e limite    └─ PostgREST + PostgreSQL
                       ▼                                     ├─ tabelas + restrições
                     Google Gemini                           ├─ Row Level Security
                                                             └─ funções (retirada, devolução…)
```

- **Leitura:** as telas continuam lendo o arquivo local; a sincronização incremental traz do Supabase só o que mudou ([ADR-003](03-ADRs/ADR%20003%20—%20Sincronização%20dos%20dados.md)).
- **Gravação:** vai primeiro ao Supabase (funções do banco ou tabela `locais`) e, depois da confirmação, o app sincroniza ([ADR-002](03-ADRs/ADR%20002%20—%20Persistencia%20local%20remota.md)).
- **Segurança:** o app só carrega a chave publicável do Supabase; quem decide o que cada perfil pode ler e gravar é o banco ([Modelagem](05-Modelagem-do-banco-de-dados.md#regras-de-acesso-row-level-security)).

---

## 3. O que muda no código

| Camada | Arquivo | Mudança |
|---|---|---|
| Repositórios | `data/supabase.js` (novo) | Cliente do Supabase com `persistSession`, `autoRefreshToken` e um **adaptador de sessão** que grava no arquivo local (o guia oficial usa o `expo-sqlite`, que não funciona no Expo Go 58 para Android) |
| | `data/sincronizacao.js` (novo) | Sincronização incremental por tabela, com `lastSyncAt` e margem de 2 minutos; converte `snake_case` → `camelCase` e calcula o `nomeBusca` |
| | `data/*Repository.js` | Funções de **leitura** continuam iguais (leem o cache). Funções de **gravação** passam a chamar o Supabase (`rpc('registrar_retirada', …)`, `from('locais').insert(…)`) |
| | `data/seed.js` | **Removido**: os dados de exemplo passam a ser criados no banco (seção 7) |
| | `data/iaRepository.js`, `pubchemRepository.js`, `arquivosRepository.js`, `notificacoesRepository.js` (novos) | **Pronto**: Edge Function da IA, PubChem com cache, PDF e compartilhamento, notificações locais |
| Serviços | `services/authService.js` | `signInWithPassword`, `signUp` (com o nome nos metadados), `signOut`, recuperação com código (`resetPasswordForEmail`, `verifyOtp`, `updateUser`); conferência de conta desativada; mensagens em português para os erros do Supabase |
| | `services/erros.js` | Converte o erro do banco em `ErroDeValidacao`, usando a dica `campo:<nome>` para destacar o campo |
| | `services/iaService.js` (novo) | **Pronto**: recorta e comprime a foto, chama a Edge Function, aplica tempo limite de 60 s e valida a resposta |
| | `services/pubchemService.js` (novo) | **Pronto**: consulta por CAS ou nome, com cache de 30 dias ([ADR-007](03-ADRs/ADR%20007%20—%20API%20externa.md)) |
| | `services/notificacoesService.js`, `relatorioService.js` (novos) | **Pronto** (29/11): notificação diária às 8h (RF20) e relatório na tela e em PDF (RF25) |
| Sessão | `context/AuthContext.js` | Escuta `onAuthStateChange`; ao entrar, sincroniza; ao sair, limpa o cache do aparelho |
| Telas | `app/(auth)/login.js` | Remove os botões "Contas de exemplo" |
| | `app/(auth)/recuperar-senha.js` | **Pronto** (29/11): dois passos, e-mail → código de 6 dígitos + nova senha; reenviar o código depois de 60 s; ao terminar, já entra no app |
| | `app/(app)/item/foto.js`, `form.js` | Envia a foto à IA e abre o formulário com os campos **destacados como sugestão** (RF09) |
| | `app/(app)/item/[id].js` | **Pronto**: seção "Dados do reagente" (PubChem) com carregamento e erro só na seção |
| | `app/(app)/relatorio.js` (nova) | **Pronto**: relatório do inventário na tela e em PDF |
| | `app/(app)/(tabs)/perfil.js` | Remove "Restaurar dados de exemplo"; mantém "Simular erro nas listagens" só em modo de desenvolvimento |
| Servidor | `supabase/functions/extrair-rotulo/index.ts` | **Pronto**: Edge Function em TypeScript que confere perfil, conta e limite, chama o Gemini e valida a resposta |
| Banco | `supabase/` | **Pronto** |

Todas as linhas desta tabela foram implementadas até 29/11. Pela arquitetura em camadas, os hooks e a maior parte das telas não mudaram.

---

## 4. Pacotes novos

| Pacote | Para quê | Risco no Expo Go 58 |
|---|---|---|
| `@supabase/supabase-js` | Banco, login e funções do banco | Baixo: é JavaScript puro |
| `react-native-url-polyfill` | Exigido pelo Supabase no React Native | Baixo: JavaScript puro |
| `expo-image-manipulator` | Comprimir a foto para ≤ 500 KB (RNF08) | Médio: tem módulo nativo. Não está entre os pacotes migrados para a nova API de módulos do Expo (a causa do erro do SQLite), mas precisa ser testado no celular no primeiro dia |
| `expo-notifications` | Notificação local diária (RF20) — **instalado em 29/11** | Médio: mesmo motivo. Notificação **local** funciona no Expo Go; push remoto não. Carregado só quando usado, dentro de `try/catch` |
| `expo-print` e `expo-sharing` | Gerar o PDF do relatório e abrir o menu de compartilhar (RF25) — **instalados em 29/11** | Médio: mesmo motivo. Carregados só quando usados, dentro de `try/catch` |

Os pacotes são instalados com `npx expo install`, que escolhe a versão compatível com o SDK 58. Cada pacote com módulo nativo é testado no celular **antes** de se construir a funcionalidade em cima dele, por causa do que aconteceu com o `expo-sqlite`.

---

## 5. Contas e configuração

Passos que exigem login em serviços externos e só a equipe pode fazer. O passo a passo do banco está no [README](../README.md#configuração-do-banco-de-dados-entrega-3).

| Serviço | O que fazer | Onde fica o resultado |
|---|---|---|
| **Supabase** | Criar o projeto; executar os arquivos SQL; desativar a confirmação de e-mail; validade do código de 1 h; modelo do e-mail com o código | URL e chave publicável no `.env` |
| **Brevo** | Criar conta gratuita, validar o remetente e gerar a chave SMTP; colar no Supabase (SMTP Settings) | Só no painel do Supabase |
| **Google AI Studio** | Gerar a chave do Gemini num projeto do Google **sem faturamento** e restrita à API do Gemini ([ADR-006](03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md)) | Só em Supabase → Edge Functions → Secrets |
| **Edge Function** | Executar `04-ia.sql`; criar a função `extrair-rotulo` pelo editor do painel e colar o código do repositório | Supabase |
| **Primeiro Administrador** | Cadastrar-se pelo app e rodar o `update` do README no SQL Editor | Banco |

Nenhuma dessas chaves é colada no código, no README ou numa conversa com a IA.

---

## 6. Funcionalidade de IA

O enunciado exige que a IA **continue utilizável quando a API falhar ou responder fora do formato esperado**. A regra do LabSto é simples: **toda falha leva ao formulário de cadastro manual, sem perder o que já foi feito**.

| Situação | O que o usuário vê |
|---|---|
| Resposta correta | Formulário com os campos preenchidos e destacados como sugestão; nada é salvo sem "Salvar" (RF09, RNF07) |
| A IA não leu um campo | O campo fica vazio e sinalizado; nunca inventado |
| Demora na resposta | Progresso com o botão "Cancelar e preencher manualmente" (RNF02) |
| Tempo limite de 60 s, sem internet ou erro 5xx | "Não foi possível ler o rótulo agora." → formulário manual |
| Resposta fora do formato (a função devolve 422) | "A leitura do rótulo não deu certo." → formulário manual |
| Limite diário de 30 leituras atingido (429) | "Limite de 30 leituras de rótulo por dia atingido. Preencha os campos manualmente." → formulário manual |
| Gemini sem cota ou fora do ar em todos os modelos (502) | "Não foi possível ler o rótulo agora." → formulário manual |
| Sessão expirada ou conta desativada (401) | "Sua sessão expirou. Entre novamente para usar a leitura do rótulo." → formulário manual |
| Perfil sem permissão (403) | "Seu perfil não pode usar a leitura do rótulo." (o Estudante nem vê a opção) |
| Câmera negada | Explicação, botão para abrir as configurações e cadastro manual (já pronto) |

Para a apresentação: fazer uma leitura de teste minutos antes e ter dois rótulos reais à mão.

---

## 7. Dados para a demonstração

**Feito em 29/11** com três scripts, executados no SQL Editor do Supabase ([README](../README.md#contas-de-teste-dados-de-exemplo-e-reset)):

1. [`05-resetar.sql`](../supabase/05-resetar.sql): apaga todos os dados e todas as contas.
2. [`06-contas-de-teste.sql`](../supabase/06-contas-de-teste.sql): cria as contas de teste de Administrador, Técnico e Estudante (e-mails `@labsto.dev`, senhas no README, para quem for avaliar).
3. [`07-dados-de-exemplo.sql`](../supabase/07-dados-de-exemplo.sql): 5 locais e 21 itens, com vencido, vencendo, abaixo do mínimo, empréstimo em dia, atrasado e devolvido, com datas calculadas a partir do dia da execução.

Os três foram testados em sequência num PostgreSQL com o esboço das tabelas do Supabase Auth. Antes da apresentação: `05` → `06` → `07`, e sair e entrar de novo no app.

---

## 8. Ordem do trabalho

A ordem segue as dependências: sem login não há dados do servidor, e sem dados não há IA nem PubChem para mostrar.

| Quando | Bloco | Entregável |
|---|---|---|
| **Sáb 28/11 (noite)** | Documentação e modelagem (este documento, ADRs, PRD, README, SQL testado) | **Pronto** |
| | Contas: Supabase (rodar o SQL), Brevo, AI Studio | Projeto no ar |
| **Dom 29/11 (manhã)** | `data/supabase.js` + adaptador de sessão; `authService` e `AuthContext`; telas de login, cadastro e recuperação | Login real com sessão persistente, testado no celular |
| **Dom 29/11 (tarde)** | Sincronização; gravações por funções do banco; erros do banco nos formulários | CRUD completo contra o Supabase |
| **Dom 29/11 (tarde e noite)** | Edge Function `extrair-rotulo` (**pronta**); `iaService`; foto → formulário com sugestões; todos os casos de falha da seção 6 | IA no fluxo |
| **Seg 30/11 (manhã)** | PubChem no detalhe; dados de demonstração; RF20 e RF25 se houver tempo | **Adiantado e pronto em 29/11** |
| **Seg 30/11 (tarde)** | Tutorial de uso; diário; revisão final do PRD e das ADRs; roteiro da apresentação | **Adiantado e pronto em 29/11** |
| **Seg 30/11 (até 20h)** | Testes da seção 9 em dois celulares e clone limpo; envio pelo Moodle com folga | Entrega |

Blocos que podem andar em paralelo, se a equipe dividir: IA, PubChem e tutorial não dependem uns dos outros.

---

## 9. Testes antes da entrega

Feitos no celular, com o Expo Go, e não só no navegador (foi o celular que encontrou o problema do SQLite).

**Clone limpo**
- [ ] `git clone`, `npm install`, `.env` copiado do `.env.example`, `npx expo start`: o app abre seguindo só o README.

**Autenticação e acesso**
- [x] Cadastro cria conta de Estudante e entra direto.
- [x] Senha errada mostra "E-mail ou senha inválidos".
- [x] Fechar e abrir o app mantém a sessão; sair leva ao login e limpa os dados do aparelho.
- [x] Recuperação: o código chega no e-mail e troca a senha (29/11).
- [ ] Conta desativada pelo Administrador não entra.
- [ ] Estudante não vê Usuários nem os botões de cadastro de itens e locais.

**Dados**
- [ ] Cadastro, edição e exclusão de local e de item gravam no Supabase e aparecem no outro celular ao puxar a lista (RNF05).
- [ ] Retirada, consumo e devolução atualizam saldo e histórico; saldo insuficiente aparece no campo.
- [ ] Item com empréstimo aberto e local com itens não podem ser excluídos.
- [ ] Sem internet: as listas continuam abrindo (cache) e as gravações mostram erro.

**IA, PubChem e permissões**
- [x] Foto de rótulo real preenche o formulário como sugestão.
- [ ] Com o servidor fora do ar (URL errada no `.env`), o cadastro manual continua.
- [x] Reagente com CAS mostra fórmula e pictogramas; sem internet, a seção mostra o erro e o resto do detalhe funciona.
- [ ] Relatório do inventário: o PDF abre no menu de compartilhar.
- [ ] Notificação diária: permissão pedida ao ligar; negada, aparece "Abrir configurações".
- [ ] Câmera negada leva ao cadastro manual.

**Regras do banco**
- [x] `node supabase/teste-regras.mjs`: 22 casos passando.
- [ ] Scripts `05` → `06` → `07` executados no Supabase e login com as três contas de teste.

---

## 10. Riscos e plano B

| Risco | Probabilidade | Plano B |
|---|---|---|
| Um pacote com módulo nativo não carrega no Expo Go 58 (como o `expo-sqlite`) | Média | Os módulos novos são carregados só quando usados, dentro de `try/catch`: se um falhar, a funcionalidade avisa e o resto do app continua. Compressão: reduzir a qualidade na própria câmera (`quality` do `expo-camera`) |
| E-mail de recuperação não chega (SMTP mal configurado ou caindo no spam) | Média | Testar no domingo; mostrar o e-mail do Brevo na apresentação; avisar na tela para olhar o spam |
| Projeto do Supabase pausado na hora da apresentação | Baixa | Abrir o painel no dia; o uso durante os testes já evita a pausa |
| Cota gratuita do Gemini esgotada ou modelo indisponível | Baixa | Limite de 30 por usuário por dia; o cadastro manual continua; a função tenta outros modelos quando o Google responde 404, e o Secret `GEMINI_MODEL` força um modelo |
| Rede da sala não conecta o celular ao computador | Média | `npx expo start --tunnel ngrok` ou roteador do celular (já documentado) |
| Prazo: implementação maior que o tempo | Alta | Seguir a ordem da seção 8, que garante primeiro as exigências obrigatórias; cortar o que está na seção 11 |

---

## 11. O que pode ser cortado

Se faltar tempo, nesta ordem, revisando o PRD (o enunciado pede revisar os documentos quando a implementação contraria o planejado):

1. ~~RF25 — Exportar CSV~~ — feito em 29/11, como relatório na tela e em PDF (decisão da equipe, revisão do PRD).
2. ~~RF20 — Notificação local diária~~ — feito em 29/11.
3. **RNF06 e RNF26** (medição com 20 rótulos e teste com 5 técnicos): ficam como metas não medidas, registradas na revisão de 29/11 do PRD.

Não podem ser cortados: login, regras de acesso, CRUD no Supabase, IA com plano de falha, PubChem, tutorial e diário.

---

## 12. Decisões pendentes da equipe

- [ ] Quem faz cada bloco da seção 8.
- [x] Testes automatizados (RNF27): **decidido em 29/11** revisar o RNF27 para o teste das regras no banco (`supabase/teste-regras.mjs`).
- [x] Contas de demonstração: as contas de teste `@labsto.dev` do script `06-contas-de-teste.sql` (senhas no README).
- [x] RF20 e RF25: **decidido em 29/11** fazer os dois; o RF25 passou de CSV para relatório na tela e em PDF.
