# 🧪 LabSto — Inventário do Laboratório

Aplicativo mobile para controle de inventário de reagentes, vidraria e equipamentos de laboratório, com **cadastro assistido por IA a partir da foto do rótulo**, controle de validade, empréstimos e histórico de movimentação.

## 🖥️ Protótipo

- [Protótipo das telas](docs/02-labsto_mobile_app_prototype.html)


---

## ▶️ Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) **22.13 ou superior** (LTS 22 ou 24; `node -v` para conferir). O Expo SDK 58 não funciona com o Node 20.
- [Git](https://git-scm.com/)
- Aplicativo **Expo Go** atualizado no celular ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) · [iOS](https://apps.apple.com/app/expo-go/id982107779)). O projeto usa o **Expo SDK 58**.
- Celular e computador **na mesma rede Wi-Fi** (ou use o modo túnel, abaixo)

### Passo a passo

```bash
git clone https://github.com/nathanrogerro/APP-IDL.git
cd APP-IDL
npm install
```

Crie o arquivo `.env` a partir do `.env.example` e preencha o endereço e a chave publicável do Supabase (veja [Variáveis de ambiente](#variáveis-de-ambiente) e [Configuração do banco de dados](#configuração-do-banco-de-dados-entrega-3)). Depois:

```bash
npx expo start
```

Ao atualizar o projeto (`git pull`), rode `npm install` de novo e, na primeira vez, `npx expo start --clear`.

1. Um **QR code** aparece no terminal.
2. **Android:** abra o Expo Go e toque em "Scan QR code". **iOS:** abra a câmera do iPhone e aponte para o QR code.
3. O app abre no celular na tela de login. Depois de entrar, ele baixa do Supabase os locais, itens, empréstimos e o histórico, e guarda uma cópia no aparelho.

**O QR code não conecta?** (comum em redes da universidade, que isolam os aparelhos) Pare o servidor com `Ctrl+C` e rode:

```bash
npx expo start --tunnel ngrok
```

Esse modo não exige conta. O pacote `@expo/ngrok`, necessário para o túnel, já vem nas dependências do projeto (`npm install`). Sem o `ngrok`, o `--tunnel` usa o túnel do próprio Expo, que exige login (`npx expo login`) numa conta Expo gratuita.

Outra opção, sem túnel: ligue o roteador (hotspot) do celular, conecte o computador a essa rede e use o `npx expo start` normal.

**Rodar no navegador do computador** (para mostrar o app sem celular):

```bash
EXPO_NO_TYPESCRIPT_SETUP=1 npx expo start --web
```

O app abre em `http://localhost:8081`. Na versão web, os dados do aparelho ficam no armazenamento do navegador; a câmera usa a webcam (o navegador pede permissão); o relatório abre a janela de impressão, onde se escolhe "Salvar como PDF"; e a notificação diária não está disponível. A plataforma principal do projeto continua sendo o Expo Go no celular.

O `EXPO_NO_TYPESCRIPT_SETUP=1` evita que o Expo ofereça instalar o TypeScript: o único arquivo TypeScript do projeto é a função da IA, que roda no Supabase.

### Contas de acesso

**Contas de teste**, uma de cada perfil, criadas pelo script [`supabase/06-contas-de-teste.sql`](supabase/06-contas-de-teste.sql):

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@labsto.dev` | `abc12345` |
| Técnico | `tecnico@labsto.dev` | `abc12345` |
| Estudante | `estudante@labsto.dev` | `abc12345` |

São contas só para teste e avaliação, com e-mails que não existem (a recuperação de senha não funciona para elas). Os dados de exemplo usam essas contas no histórico e nos empréstimos. Para testar a recuperação de senha, crie uma conta com um e-mail seu.

Também é possível criar uma conta pela tela **Criar conta** do app (nome, e-mail e senha com 8 caracteres, pelo menos 1 letra e 1 número). Toda conta nova entra como **Estudante** ([ADR-008](docs/03-ADRs/ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md)); o primeiro Administrador é definido pelo SQL Editor do Supabase (veja [Configuração do banco de dados](#configuração-do-banco-de-dados-entrega-3)), e os demais perfis pela tela Usuários. Cada perfil vê o que a [matriz de permissões](docs/01-PRD.md#matriz-de-permissões) permite.

### Dados e sincronização

Os dados ficam no Supabase. O app guarda uma cópia no aparelho, que permite buscar e consultar sem internet, e a atualiza ao entrar, ao abrir o app, ao **puxar a lista para baixo** e depois de cada gravação ([ADR-003](docs/03-ADRs/ADR%20003%20—%20Sincronização%20dos%20dados.md)). Ao sair da conta, a cópia é apagada do aparelho.

Para mostrar o estado de erro das listagens, ative **Perfil → Simular erro nas listagens**: as listas passam a exibir a mensagem de erro com o botão "Tentar novamente". A opção aparece só no Expo Go (modo de desenvolvimento).

### Variáveis de ambiente

Copie o arquivo `.env.example` para `.env` e preencha os valores. O arquivo `.env` está no `.gitignore` e **nunca** é versionado.

| Variável | Onde | Para quê |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | App (`.env`) | Endereço do projeto no Supabase (Project Settings → API) |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | App (`.env`) | Chave publicável do Supabase. **Não é segredo**: o acesso aos dados é controlado pelas regras do banco. A chave **secreta** do Supabase nunca vai para o app |
| `GEMINI_API_KEY` | **Somente** em Supabase → Edge Functions → Secrets | Chave do Gemini. Nunca fica no app nem no repositório ([ADR-006](docs/03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md)) |
| `GEMINI_MODEL` (opcional) | Supabase → Edge Functions → Secrets | Força um modelo do Gemini na leitura do rótulo; sem ela, a função tenta `gemini-flash-latest` e, se o Google responder 404, os modelos seguintes da lista do código |

### Configuração do banco de dados (Entrega 3)

O banco é um **PostgreSQL no Supabase** ([ADR-009](docs/03-ADRs/ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), no plano gratuito. A modelagem completa está em [Modelagem do banco de dados](docs/05-Modelagem-do-banco-de-dados.md).

1. Crie um projeto em [supabase.com](https://supabase.com) (plano gratuito).
2. No **SQL Editor**, execute, nesta ordem, os arquivos da pasta [`supabase/`](supabase/): `01-esquema.sql`, `02-regras-de-acesso.sql`, `03-funcoes.sql` e `04-ia.sql`. Para ter contas de teste e dados de exemplo, execute também `06-contas-de-teste.sql` e `07-dados-de-exemplo.sql` (veja [Contas de teste, dados de exemplo e reset](#contas-de-teste-dados-de-exemplo-e-reset)).
3. Em **Authentication → Sign In / Providers → Email**:
   - desative **Confirm email** (a conta funciona logo após o cadastro);
   - em **Email OTP Expiration**, use `3600` segundos (código de recuperação válido por 1 hora, RNF14).
4. **E-mail da recuperação de senha (SMTP).** Sem um SMTP próprio, o Supabase só envia e-mails para os membros da equipe do projeto, e no máximo 2 por hora. O projeto usa o plano gratuito do [Brevo](https://www.brevo.com) (até 300 e-mails por dia):
   - no Brevo, em **Senders, Domains & Dedicated IPs → Senders**, cadastre e confirme o e-mail que vai aparecer como remetente;
   - em **SMTP & API → SMTP**, gere uma **SMTP key** e anote o **Login** mostrado na página;
   - no Supabase, em **Authentication → Emails → SMTP Settings**, ative **Enable custom SMTP** e preencha: remetente = o e-mail confirmado no Brevo, nome = `LabSto`, host = `smtp-relay.brevo.com`, porta = `587`, usuário = o Login do Brevo, senha = a SMTP key. A SMTP key fica só no painel do Supabase, nunca no repositório.
5. Em **Authentication → Emails → Templates → Reset Password**, troque o link pelo código. Assunto: `Código para redefinir a senha do LabSto`. Corpo:

   ```html
   <h2>Redefinir a senha do LabSto</h2>
   <p>Seu código é <strong style="font-size:22px">{{ .Token }}</strong></p>
   <p>Digite o código no app, na tela "Recuperar senha". Ele vale por 1 hora.</p>
   <p>Se você não pediu a troca de senha, ignore este e-mail.</p>
   ```

6. Copie o endereço do projeto e a chave publicável (**Project Settings → API**) para o `.env`.

**Primeiro administrador:** toda conta nova é criada como Estudante ([ADR-008](docs/03-ADRs/ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md)). Para definir o primeiro Administrador, cadastre-se pelo app e execute no **SQL Editor** do Supabase, trocando o e-mail:

```sql
update public.usuarios set perfil = 'admin'
where id = (select id from auth.users where email = 'seu-email@exemplo.com');
```

Os demais perfis são alterados pelo próprio app, na tela Usuários.

#### Contas de teste, dados de exemplo e reset

Scripts para executar no **SQL Editor** do Supabase, depois dos arquivos 01 a 04:

| Script | O que faz |
|---|---|
| [`05-resetar.sql`](supabase/05-resetar.sql) | Apaga **todos** os dados (locais, itens, empréstimos, histórico) e **todas** as contas. Não tem volta. Para manter as contas, apague as duas linhas indicadas no arquivo antes de executar |
| [`06-contas-de-teste.sql`](supabase/06-contas-de-teste.sql) | Cria as 3 contas de teste da tabela acima, já confirmadas e com o perfil certo. Pode ser executado de novo: restaura senha, perfil e conta ativa |
| [`07-dados-de-exemplo.sql`](supabase/07-dados-de-exemplo.sql) | Cria 5 locais e 21 itens (10 reagentes, 6 vidrarias e 5 equipamentos), com 1 reagente vencido, 2 vencendo, 2 abaixo do mínimo, 1 empréstimo em dia, 1 atrasado, 1 devolvido e 1 consumo. As datas são calculadas a partir do dia em que o script roda. Exige as contas de teste e o inventário vazio |

Para recomeçar do zero: `05` → `06` → `07`. Depois, no celular, toque em **Sair** e entre de novo, para o app apagar a cópia antiga dos dados.

Se o login com uma conta de teste falhar ("Database error querying schema" ou senha inválida), crie a conta pelo painel em **Authentication → Users → Add user → Create new user**, com o mesmo e-mail e senha e **Auto Confirm User** marcado, e execute o `06` de novo para ajustar o nome e o perfil.

**Excluir uma conta pelo painel:** em **Authentication → Users**, abra a conta e escolha **Delete user**. Só funciona para contas sem histórico: uma conta que já cadastrou, retirou ou devolveu algo aparece no histórico, que não pode ser apagado (RNF20), e o Supabase mostra "Database error deleting user". Nesse caso, **desative** a conta na tela Usuários do app (ela não entra mais, e o histórico continua) ou apague tudo com o `05-resetar.sql`.

### Configuração da IA (Entrega 3)

A leitura do rótulo roda numa **Edge Function** do Supabase, que guarda a chave do Gemini ([ADR-006](docs/03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md)).

1. Em [aistudio.google.com](https://aistudio.google.com), crie a chave do Gemini num projeto do Google **sem faturamento** (o pior caso é a cota acabar, nunca uma cobrança).
2. No Supabase, em **Edge Functions → Secrets**, cadastre `GEMINI_API_KEY` com a chave. Ela existe só ali.
3. Em **Edge Functions → Deploy a new function → Via Editor**, dê o nome `extrair-rotulo`, apague o código de exemplo, cole o conteúdo de [`supabase/functions/extrair-rotulo/index.ts`](supabase/functions/extrair-rotulo/index.ts) e clique em **Deploy function**. Confira em **Overview** que o endereço termina em `/functions/v1/extrair-rotulo`: o nome dado na criação vira o endereço e não muda depois, nem renomeando.
4. Em **Settings** da função, **desligue** "Verify JWT with legacy secret" e clique em **Save changes**. Essa opção só aceita tokens assinados com o segredo antigo do Supabase e recusaria o login do app; a própria função confere o usuário pelo banco (`registrar_extracao_ia()`), como o painel recomenda.
5. O app não precisa de nenhuma variável nova: ele chama a função pelo cliente do Supabase.

O editor do painel não guarda histórico. Toda mudança na função é feita primeiro no arquivo do repositório e depois colada de novo no painel (**Code → Deploy updates**).

**Se a leitura falhar**, o app mostra o código do erro no modo de desenvolvimento: `código 404` sem mais nada = a função não existe com o nome `extrair-rotulo`; `código 401` = token recusado (confira o passo 4); `código 502, Gemini — …` = o Google recusou ou demorou em todos os modelos tentados (o detalhe lista cada um; mais informações em **Edge Functions → extrair-rotulo → Logs**). Cada chamada registra nos Logs a versão da função (`extrair-rotulo versão …`), o modelo tentado e quanto tempo o Gemini levou; se a versão não for a do arquivo do repositório, a função publicada está desatualizada.

**Aviso amarelo ao ligar a notificação diária:** o Expo Go avisa que o `expo-notifications` não é totalmente suportado nele. O aviso trata das notificações push (remotas); a notificação local do LabSto (RF20) funciona no Expo Go.

**Projeto pausado:** o plano gratuito do Supabase pausa projetos sem uso por 7 dias. Se o app não conseguir carregar os dados, abra o painel do Supabase e clique em **Resume project**; os dados são preservados.

---

## 🧱 Tecnologias

| Área | Tecnologia | Decisão |
|---|---|---|
| App | React Native + **Expo** (Expo Go), JavaScript | Exigência da disciplina |
| Navegação | **Expo Router** | [ADR-005](docs/03-ADRs/ADR%20005%20—%20Navegação%20e%20rotas%20protegidas.md) |
| Banco local | Arquivo JSON no aparelho (**expo-file-system**) | [ADR-002](docs/03-ADRs/ADR%20002%20—%20Persistencia%20local%20remota.md) |
| Banco remoto | **PostgreSQL** no **Supabase** (Entrega 3) | [ADR-009](docs/03-ADRs/ADR%20009%20—%20Banco%20de%20dados%20relacional.md), [ADR-001](docs/03-ADRs/ADR%20001%20—%20Modelagem%20de%20dados.md), [ADR-003](docs/03-ADRs/ADR%20003%20—%20Sincronização%20dos%20dados.md) |
| Autenticação | **Supabase Auth** (Entrega 3) | [ADR-005](docs/03-ADRs/ADR%20005%20—%20Navegação%20e%20rotas%20protegidas.md), [ADR-008](docs/03-ADRs/ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md) |
| IA | **Google Gemini** via **Edge Function** do Supabase (Entrega 3) | [ADR-006](docs/03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md) |
| API externa | **PubChem** (Entrega 3) | [ADR-007](docs/03-ADRs/ADR%20007%20—%20API%20externa.md) |
| Recursos nativos | Câmera (`expo-camera`), notificações locais (`expo-notifications`), PDF e compartilhamento (`expo-print`, `expo-sharing`) | [PRD — RF08, RF20, RF25](docs/01-PRD.md) |
| Estado | React Context (apenas sessão) + hooks | [ADR-004](docs/03-ADRs/ADR%20004%20—%20Arquitetura%20em%20camadas.md) |

---

## 🏗️ Arquitetura

O app é organizado em quatro camadas. Cada uma só conversa com a de baixo:

```
Telas (app/)  →  Hooks (hooks/)  →  Serviços (services/)  →  Repositórios (data/)
 exibem          carregando /        regras de negócio        arquivo local (Entrega 2)
 dados           erro / vazio        e transações             + Supabase (Entrega 3)
```

Com isso, a chegada do banco remoto na Entrega 3 fica restrita à pasta `data/` e à sessão, sem reescrever as telas. Detalhes, alternativas consideradas e consequências na [ADR-004](docs/03-ADRs/ADR%20004%20—%20Arquitetura%20em%20camadas.md).

### Estrutura do repositório

```
app/            telas e rotas (Expo Router)
components/     componentes visuais reutilizáveis
hooks/          acesso a dados para as telas
services/       regras de negócio
data/           repositórios: Supabase, cópia local (arquivo JSON), IA, PubChem, PDF e notificações
context/        sessão do usuário
constants/      cores, estilos e textos fixos
utils/          funções de data, texto e validação
supabase/       SQL do banco (tabelas, regras de acesso, funções, teste das regras, reset, contas de teste
                e dados de exemplo) e a Edge Function da IA
docs/           PRD, protótipo, ADRs, plano da Entrega 3, modelagem do banco, tutorial e diário de IA
```

---

## 📚 Documentação

- [**Tutorial de uso**](docs/06-Tutorial-de-uso.md): passo a passo do app para cada perfil
- [PRD — Documento de Requisitos do Produto](docs/01-PRD.md)
- [Protótipo das telas (Entrega 1)](docs/02-labsto_mobile_app_prototype.html)
- Decisões de arquitetura (ADRs):
  - [ADR-001 — Modelagem dos dados](docs/03-ADRs/ADR%20001%20—%20Modelagem%20de%20dados.md)
  - [ADR-002 — Persistência local e remota](docs/03-ADRs/ADR%20002%20—%20Persistencia%20local%20remota.md)
  - [ADR-003 — Sincronização dos dados](docs/03-ADRs/ADR%20003%20—%20Sincronização%20dos%20dados.md)
  - [ADR-004 — Arquitetura em camadas](docs/03-ADRs/ADR%20004%20—%20Arquitetura%20em%20camadas.md)
  - [ADR-005 — Navegação e rotas protegidas](docs/03-ADRs/ADR%20005%20—%20Navegação%20e%20rotas%20protegidas.md)
  - [ADR-006 — Integração com a IA](docs/03-ADRs/ADR%20006%20—%20Integração%20com%20a%20IA.md)
  - [ADR-007 — API externa: PubChem](docs/03-ADRs/ADR%20007%20—%20API%20externa.md)
  - [ADR-008 — Atribuição de perfis](docs/03-ADRs/ADR%20008%20—%20Atribuição%20de%20perfis%20de%20usuário.md)
  - [ADR-009 — Banco de dados relacional](docs/03-ADRs/ADR%20009%20—%20Banco%20de%20dados%20relacional.md)
- [Entrega 3 — plano de implementação](docs/04-Entrega-3.md)
- [Modelagem do banco de dados](docs/05-Modelagem-do-banco-de-dados.md)
- [Diário de bordo de uso de IA](docs/Diário-de-bordo-de-uso-de-IA.md)
