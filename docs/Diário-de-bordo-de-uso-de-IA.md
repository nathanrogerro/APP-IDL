# Diário de Bordo de Uso de IA

| Etapa | Registros |
|---|---|
| Entrega 1 — Tema, PRD, ADRs e protótipo | [01 a 05](#registro-01--definição-do-problema-e-público-alvo) |
| Entrega 2 — Revisão dos documentos e implementação das telas | [06 a 15](#entrega-2) |
| Entrega 3 — Banco relacional e aplicativo final | [16 a 23](#entrega-3) |

---

## Registro 01 — Definição do problema e público-alvo

### O que foi pedido à IA

Foi solicitado auxílio para definir o problema, o público-alvo e as principais necessidades de um aplicativo de inventário para laboratórios.

### O que veio da IA

A IA sugeriu um sistema voltado ao controle de materiais e equipamentos de laboratório, incluindo localização dos itens, validade, empréstimos, movimentações e busca.

Também foram sugeridos como usuários técnicos de laboratório, professores responsáveis e estudantes de iniciação científica.

### O que foi aceito

Foram aceitas as ideias relacionadas a:

- controle da localização dos itens;
- controle de validade;
- registro de empréstimos e devoluções;
- histórico de movimentações;
- busca de itens;
- técnicos, professores e estudantes como público-alvo.

### O que foi recusado ou alterado

Algumas sugestões foram adaptadas para representar melhor a realidade do projeto e limitar o escopo da aplicação.

### Por quê

A equipe decidiu manter somente funcionalidades compatíveis com o tempo disponível e com os requisitos da atividade.

---

## Registro 02 — Definição dos requisitos do sistema

### O que foi pedido à IA

Foi solicitado auxílio para estruturar os requisitos funcionais e não funcionais do aplicativo em formato de PRD.

### O que veio da IA

A IA sugeriu requisitos relacionados a:

- autenticação;
- cadastro de usuários;
- cadastro de itens;
- pesquisa;
- empréstimos;
- devoluções;
- controle de validade;
- histórico de movimentações;
- persistência dos dados;
- uso de inteligência artificial para leitura de rótulos.

### O que foi aceito

Foram aproveitados os requisitos relacionados às funcionalidades previstas no projeto.

Também foi adotada a ideia de utilizar requisitos não funcionais mensuráveis, evitando descrições apenas subjetivas como "sistema rápido" ou "sistema seguro".

### O que foi recusado ou alterado

Funcionalidades que não eram necessárias para o escopo inicial foram retiradas ou deixadas como possibilidades futuras.

### Por quê

O objetivo foi evitar o crescimento desnecessário do escopo e manter o projeto compatível com os requisitos da disciplina.

---

## Registro 03 — Definição das decisões arquiteturais

### O que foi pedido à IA

Foi solicitado auxílio para identificar decisões arquiteturais necessárias para o sistema e estruturar os ADRs.

### O que veio da IA

Foram sugeridas decisões relacionadas a:

- modelagem dos dados;
- persistência local e remota;
- sincronização dos dados;
- arquitetura do sistema.

### O que foi aceito

As quatro decisões foram consideradas relevantes para o projeto.

A equipe decidiu registrar:

- ADR 001 — Modelagem dos dados
- ADR 002 — Persistência local e remota
- ADR 003 — Sincronização dos dados

Ainda está sendo decidido o **ADR 004 — Arquitetura do sistema**.

> **Atualização posterior:** decidido e registrado na [ADR-004 — Arquitetura em camadas](03-ADRs/ADR%20004%20—%20Arquitetura%20em%20camadas.md).

### O que foi recusado ou alterado

A IA apresentou outras possibilidades de decisões arquiteturais, mas elas não foram adicionadas ao conjunto principal de ADRs.

### Por quê

As decisões escolhidas representam problemas reais que precisam ser resolvidos no projeto e evitam criar ADRs apenas para aumentar a quantidade de documentos.

---

## Registro 04 — Modelagem dos dados

### O que foi pedido à IA

Foi solicitado auxílio para decidir como representar os principais dados do sistema.

### O que veio da IA

Foram apresentadas duas alternativas principais:

- concentrar os dados em uma única estrutura;
- separar os conceitos em entidades relacionadas.

A IA sugeriu entidades como **Usuário**, **Item**, **Empréstimo** e **Movimentação**, com relacionamentos através de identificadores.

### O que foi aceito

Foi aceita a separação dos principais conceitos em entidades relacionadas.

Exemplos:

| Campo de origem         | Referência   |
| ----------------------- | ------------ |
| `Empréstimo.itemId`     | `Item.id`    |
| `Empréstimo.usuarioId`  | `Usuário.id` |
| `Movimentação.itemId`   | `Item.id`    |

### O que foi recusado

A alternativa de manter todas as informações em uma única estrutura não foi escolhida.

### Por quê

A equipe considerou que essa alternativa poderia aumentar a duplicação de dados e dificultar a manutenção conforme o sistema crescesse.

---

## Registro 05 — Persistência dos dados

### O que foi pedido à IA

Foi solicitado auxílio para escolher uma estratégia de persistência considerando o uso do Expo Go, Firebase e a necessidade de armazenamento local.

### O que veio da IA

Foram comparadas três alternativas:

- somente Firestore;
- somente SQLite;
- Firestore + SQLite.

A IA sugeriu utilizar o Firestore como fonte oficial e o SQLite como cache local.

### O que foi aceito

Foi aceita a utilização de:

| Banco         | Papel                   |
| ------------- | ----------------------- |
| **Firestore** | Fonte oficial dos dados |
| **SQLite**    | Cache local             |

Também foi considerada adequada a utilização do `expo-sqlite` para o armazenamento local.

### O que foi recusado

A utilização exclusiva do SQLite foi recusada.

### Por quê

O SQLite sozinho não permite compartilhar os dados entre diferentes dispositivos e usuários.

A utilização exclusiva do Firestore também não foi escolhida porque o projeto possui necessidade de realizar buscas locais e reduzir consultas remotas desnecessárias.

---

# Entrega 2

Ferramenta utilizada nesta etapa: **Claude (Anthropic)**.

---

## Registro 06 — Alterações no PRD

### O que foi pedido à IA

A equipe solicitou à IA as seguintes alterações no PRD:

- incluir uma **API externa**, exigida pelo enunciado, apresentando opções;
- substituir o RNF11 ("sessão encerrada após 30 min") por **sessão persistente**, exigida pelo enunciado;
- deixar claro no RF11 que "arquivar" é a **exclusão disponível na interface**;
- ajustar as metas que o grupo não consegue verificar: 10.000 itens (RNF01), 50 usuários simultâneos (RNF05) e 70% de cobertura de testes (RNF27);
- padronizar o nome do app, que aparecia como "Inventário do Laboratório" no PRD e "LabSto" no protótipo;
- acrescentar as telas de **lista do inventário** e **detalhe do item**, com rotas e parâmetros;
- remover o RF10 (código de barras) e o fluxo de aprovação de contas do RF05, mantendo a notificação local (RF20) e a exportação CSV (RF25).

### O que veio da IA

A IA aplicou as alterações e criou no PRD uma seção de mapa de telas (seção 9) e um histórico de revisões. Para os requisitos não-funcionais, ofereceu duas opções: ajustar para metas testáveis ou manter o texto e marcá-los como "metas futuras". Para a API externa, sugeriu PubChem ou BrasilAPI (feriados).

### O que foi aceito

- Ajustar os RNFs para metas testáveis com os recursos do grupo.
- Padronizar o nome como **LabSto — Inventário do Laboratório**.
- Tratar "arquivar" como a exclusão da interface (exclusão lógica).
- Acrescentar ao PRD as telas que faltavam, com rotas e parâmetros (seção 9).
- Adotar a **PubChem** como API externa.

### O que foi recusado ou alterado

- A opção de manter os RNFs como "metas futuras" foi recusada.
- A BrasilAPI não foi escolhida.

### Por quê

Metas marcadas como "futuras" continuariam sem poder ser demonstradas; metas menores e verificáveis podem ser mostradas na apresentação. A PubChem é mais útil no fluxo do laboratório do que um aviso de feriado. O código de barras foi cortado para concentrar o tempo nos requisitos obrigatórios da disciplina.

---

## Registro 07 — Revisão das ADR-001 (modelagem) e ADR-002 (persistência)

### O que foi pedido à IA

A equipe solicitou à IA que detalhasse as ADR-001 e ADR-002, que estavam genéricas, informando o que cada uma deveria passar a registrar:

- **ADR-001 — Modelagem dos dados:** as coleções do Firestore (usuários, locais, itens, empréstimos e movimentações), com os campos de cada uma, e um exemplo em JSON de um item cadastrado;
- **ADR-002 — Persistência local e remota:** como a persistência funciona enquanto o app usa só o banco local e o que muda na Entrega 3, quando o Firestore entra.

### O que veio da IA

A IA reescreveu as duas ADRs e deu algumas dicas pelo caminho, que foram incorporadas ao texto:

- **copiar o nome do item, do usuário e do local** nos empréstimos e movimentações (desnormalização), porque o Firestore não faz JOIN e cada documento extra lido para montar o histórico gasta cota gratuita;
- usar **coleções na raiz** em vez de subcoleções, para o painel conseguir listar as movimentações recentes de todos os itens com uma única consulta;
- **guardar o saldo no próprio item** e atualizá-lo na mesma transação que grava o empréstimo e a movimentação;
- **gerar os IDs no app** (UUID), para usar o mesmo ID no SQLite e no Firestore;
- **guardar a validade como texto** `AAAA-MM-DD`, porque uma data guardada como objeto pode aparecer um dia antes por causa do fuso horário;
- **não guardar o status do item** ("vencido", "emprestado"), calculando-o a partir dos dados, para que nunca fique desatualizado;
- registrar na ADR-002 que o Firestore **não faz busca por parte do texto** ("etan" → "Etanol"), o que reforça o uso do SQLite;
- controlar a versão do banco local com `PRAGMA user_version`, para alterar tabelas sem apagar os dados do aparelho.

### O que foi aceito

As duas ADRs revisadas e todas as dicas acima. A ADR-001 ganhou também um diagrama das coleções.

### O que foi recusado ou alterado

As alternativas registradas nas ADRs não foram escolhidas:

- guardar tudo em uma única estrutura (item com empréstimos e movimentações dentro);
- entidades totalmente normalizadas, só com IDs, sem cópia de nomes;
- subcoleções dentro de cada item;
- usar AsyncStorage como banco local.

### Por quê

As versões anteriores diziam quais entidades existiam, mas não como seriam gravadas. Com as coleções e os campos definidos, a equipe consegue implementar o SQLite desde já com a mesma estrutura que será usada no Firestore na Entrega 3, sem retrabalho. O AsyncStorage foi descartado porque só guarda pares chave/valor: buscar e filtrar itens exigiria carregar tudo na memória.

---

## Registro 08 — Falhas encontradas na ADR-003 (sincronização)

### O que foi pedido à IA

Durante as alterações dos documentos, foi pedido que a IA verificasse se a estratégia de sincronização incremental funcionaria em todos os casos.

### O que veio da IA

A IA apontou duas falhas na estratégia original:

1. a consulta `updatedAt > lastSyncAt` **não detecta exclusões**, porque um documento apagado não aparece em nenhuma consulta;
2. se o `updatedAt` fosse gerado pelo relógio do celular, um aparelho com o relógio atrasado poderia ter alterações que nunca seriam baixadas pelos outros.

Sugeriu exclusão lógica (`arquivado: true`), `serverTimestamp()` do Firebase e a comparação com `>=` em vez de `>`, com gravação por *upsert*, para não perder documentos gravados no mesmo instante do último sincronismo.

### O que foi aceito

As três correções. A ADR-003 foi revisada, e a ADR-001 passou a usar exclusão lógica também nos locais.

### O que foi recusado ou alterado

Nada foi recusado.

### Por quê

Sem as correções, a sincronização deixaria itens excluídos aparecendo em outros aparelhos, um defeito difícil de perceber em testes com um único celular.

---

## Registro 09 — Criação das ADR-004 (arquitetura) e ADR-005 (navegação)

### O que foi pedido à IA

A equipe solicitou à IA que escrevesse duas novas ADRs, informando quais decisões cada uma deveria registrar:

- **ADR-004 — Arquitetura em camadas:** o app organizado em telas, hooks, serviços e repositórios, com estado global apenas para a sessão do usuário (React Context), sem biblioteca de estado como Redux;
- **ADR-005 — Navegação e rotas protegidas:** uso do Expo Router, com telas públicas (login e cadastro) separadas das telas privadas.

A equipe também informou as tecnologias já definidas (Expo Router, `expo-sqlite`, JavaScript) e pediu que as ADRs seguissem o mesmo formato das anteriores: resumo, contexto, alternativas consideradas, solução e consequências.

### O que veio da IA

A IA escreveu as duas ADRs e deu algumas dicas pelo caminho, que foram incorporadas ao texto:

- criar um **componente único** (`EstadoLista`) para os estados de carregamento, vazio e erro, usado em todas as listagens, para que nenhuma lista fique sem esses estados (RNF29);
- fazer a proteção das telas privadas em **um único layout** do grupo `(app)`, em vez de verificar a sessão em cada tela;
- lembrar que esconder telas na navegação não protege os dados: a proteção real fica nas **Security Rules** do Firestore;
- passar como parâmetro de rota **apenas IDs e filtros**, nunca o objeto inteiro, para que a tela de destino sempre busque o dado atualizado;
- usar `useFocusEffect` para **recarregar a tela ao voltar**, por exemplo do registro de uma retirada para o detalhe do item;
- definir a regra de tratamento de erros: o erro nasce na camada que tem a informação e sobe até a tela que sabe exibi-lo;
- incluir uma tabela mostrando **o que muda em cada camada quando o Firestore e a autenticação entrarem, na Entrega 3**.

### O que foi aceito

As duas ADRs e todas as dicas acima.

### O que foi recusado ou alterado

As alternativas registradas nas ADRs não foram escolhidas:

- acessar o banco diretamente das telas;
- usar Redux ou Zustand para o estado global;
- configurar a navegação manualmente com React Navigation;
- verificar a sessão em cada tela.

### Por quê

Com as camadas, a troca do SQLite pelo Firestore na Entrega 3 fica restrita aos repositórios e à sessão, sem reescrever as telas. As dicas da IA resolvem exigências do enunciado (estados de listagem, telas privadas protegidas, passagem de parâmetros) na estrutura do código, em vez de depender de cada integrante lembrar delas ao escrever uma tela.

---

## Registro 10 — Onde guardar a chave do Gemini: servidor no Render

### O que foi pedido à IA

Foi solicitado que a IA explicasse como guardar a chave do Gemini sem violar a regra de "nenhuma chave de API versionada no repositório".

Depois da primeira resposta, a equipe perguntou à IA se a chave **poderia ficar guardada em um servidor no Render**, em vez de ficar no app.

### O que veio da IA

Na primeira resposta, a IA propôs guardar a chave em `EXPO_PUBLIC_GEMINI_KEY` no `.env` (fora do Git) e **registrar em ADR o risco** de a chave ser embutida no app, porque variáveis `EXPO_PUBLIC_` são copiadas para dentro do código do app. Também listou as alternativas Cloud Functions (exige plano pago) e Firebase AI Logic (depende de App Check, que não funciona no Expo Go).

Sobre a proposta do Render, a IA confirmou que é possível e explicou como funcionaria: o app chama um servidor pequeno no Render, e **só esse servidor conhece a chave**, guardada nas variáveis de ambiente do painel do Render. A IA apontou, porém, que um servidor aceitando qualquer requisição só mudaria o problema de lugar, porque o endereço do servidor também fica no app. Sugeriu que o servidor **exigisse o token do Firebase Authentication** do usuário logado e limitasse o número de extrações por usuário por dia. Também listou os custos: o servidor "dorme" após 15 minutos sem uso no plano gratuito, e a primeira chamada depois disso pode levar até cerca de 1 minuto.

### O que foi aceito

- A chave do Gemini fica guardada **somente no Render**, como variável de ambiente (`GEMINI_API_KEY`). Ela não fica no repositório nem no app.
- O servidor no Render só atende usuários com **token válido do Firebase Authentication**, com limite de 30 extrações por usuário por dia (RNF31).
- O app guarda apenas o endereço do servidor (`EXPO_PUBLIC_IA_URL`), que não é segredo.
- A decisão foi registrada na ADR-006.

### O que foi recusado ou alterado

- A **proposta inicial da IA** (chave no app, com o risco registrado em ADR) foi recusada.
- Cloud Functions e Firebase AI Logic também foram recusados.

### Por quê

Aceitar o risco de a chave ser extraída do app era desnecessário, já que o Render oferece uma alternativa gratuita que elimina a exposição. O custo assumido (servidor lento na primeira chamada após inatividade) é tratado com indicação de progresso e opção de seguir no cadastro manual.

---

## Registro 11 — Busca na PubChem por número CAS

### O que foi pedido à IA

Foi solicitado que a IA detalhasse a integração com a PubChem.

### O que veio da IA

A IA alertou que a PubChem indexa nomes em **inglês**: uma busca por "Acetona" pode não encontrar o composto, mas o número CAS (`67-64-1`) sempre encontra. Sugeriu acrescentar o campo **CAS** ao cadastro e à extração por IA, guardar as respostas em cache local e usar a PubChem só para reagentes.

### O que foi aceito

O campo CAS (RF07, RF08), a busca por CAS com fallback por nome, o cache local e a tradução dos pictogramas GHS para português (ADR-007).

### O que foi recusado ou alterado

A IA também listou a possibilidade de pedir ao Gemini os dados de segurança do reagente. Essa opção foi recusada.

### Por quê

Para informação de perigo químico, a fonte precisa ser uma base oficial; uma LLM pode inventar dados.

---

## Registro 12 — Cadastro sem escolha de perfil

### O que foi pedido à IA

A equipe percebeu que o protótipo permitia **escolher o perfil no formulário de cadastro**, o que deixaria qualquer pessoa se cadastrar como Administrador. Foi solicitado que a IA alterasse o cadastro para que a pessoa **não pudesse escolher o perfil** e propusesse como os perfis passariam a ser atribuídos.

### O que veio da IA

A IA retirou o campo de perfil do cadastro (RF02 e US02) e propôs três formas de atribuir os perfis: toda conta nova como Estudante, com promoção pelo Administrador; código de convite por perfil; ou aprovação de toda conta nova pelo Administrador. Também sugeriu que a regra fosse garantida pelas Security Rules do Firestore, e não só pela interface.

### O que foi aceito

Cadastro sempre como Estudante, com o Administrador alterando perfis em uma lista de usuários, e a regra reforçada nas Security Rules (ADR-008). O RF05 foi reescrito e passou a ser obrigatório.

### O que foi recusado ou alterado

O código de convite e o fluxo de aprovação de toda conta nova foram recusados.

### Por quê

Os dois exigiriam telas e estados a mais. Como a maioria dos usuários são estudantes, eles podem usar o app logo após o cadastro, e só técnicos precisam ser promovidos.

---

## Registro 13 — Verificação de erros e incongruências nos documentos

### O que foi pedido à IA

Antes de enviar os documentos, a equipe solicitou à IA duas verificações completas do README, do PRD, das ADRs e deste diário: a primeira procurando **erros**, e a segunda procurando **incongruências** entre um documento e outro.

### O que veio da IA

A IA conferiu os links, a numeração dos requisitos e das ADRs e os valores repetidos em mais de um documento, e encontrou problemas **em textos que ela mesma tinha escrito** nas etapas anteriores.

Na verificação de erros:

- a **ADR-001** explicava ao contrário o problema de fuso horário da validade (o correto: `new Date('2026-11-03')` é lido como meia-noite em UTC, que em Brasília é 21h do dia 02/11);
- o **README** citava um nome de disciplina que não foi informado pela equipe;
- a tabela da **ADR-004** dizia que, na Entrega 3, as telas só mudariam no resultado da IA, esquecendo PubChem, notificação e exportação;
- a **ADR-007** afirmava que a busca pelo CAS "sempre" encontra o composto;
- um bloco de código quebrava a numeração da lista na **ADR-003**;
- o Registro 08 deste diário ainda falava em "revisão" depois que o Registro 06 foi alterado.

Na verificação de incongruências:

- o **RNF26** exigia que "um usuário novo" cadastrasse um item, mas toda conta nova é Estudante, e Estudante não pode cadastrar itens (ADR-008);
- o **RNF15** dizia "0 chaves embutidas no app", mas a configuração do Firebase, que vai no app, contém um campo `apiKey`;
- a **ADR-005** só protegia a tela de Usuários, embora a matriz de permissões também restrinja o cadastro e a edição de itens e locais;
- a **ADR-008** dizia que a criação do primeiro Administrador estava documentada no README, e não estava.

### O que foi aceito

Todas as correções:

- RNF26 passou a se referir a um técnico usando o app pela primeira vez;
- RNF15 passou a falar em chaves **secretas**, explicando que a configuração do Firebase não é segredo (o acesso é controlado pelas Security Rules);
- ADR-005 passou a listar todas as telas e ações restritas por perfil;
- o README ganhou o passo a passo para criar o primeiro Administrador;
- os demais erros foram corrigidos nos respectivos documentos, e as mudanças no PRD entraram no histórico de revisões.

A IA também alertou que o README indicava a entrega como concluída antes de o código existir. A situação foi alterada para "em andamento".

### O que foi recusado ou alterado

Nada foi recusado.

### Por quê

Os erros estavam em textos gerados pela própria IA, alguns em pontos que o professor pode perguntar na apresentação (como a chave do Firebase no app). Isso mostra que o conteúdo gerado precisa ser conferido antes da entrega, e a equipe passou a pedir uma verificação cruzada sempre que vários documentos são alterados juntos.

---

## Registro 14 — Codificação das telas a partir dos documentos

### O que foi pedido à IA

A equipe solicitou à IA que codificasse as telas usando os documentos do repositório como especificação:

- telas, rotas e parâmetros da seção 9 do PRD e da ADR-005;
- coleções e campos da ADR-001, gravados no SQLite (ADR-002);
- arquitetura em camadas da ADR-004;
- regra de perfis da ADR-008 e matriz de permissões do PRD;
- usuários e dados de exemplo descritos no README.

### O que veio da IA

A IA criou o projeto com o Expo SDK 58 e implementou as 13 telas, a camada de dados com uma tabela por coleção, as regras de negócio nos serviços, os hooks com os estados de carregamento, vazio e erro, e a sessão no `AuthContext`.

Antes de escrever o código, a IA conferiu as funções nos pacotes instalados, porque o SDK 58 é mais novo do que o conhecimento dela. Duas mudanças apareceram: o componente de abas passou a ser importado de `expo-router/js-tabs`, e o `SafeAreaView` do React Native foi descontinuado.

A IA também sugeriu alguns detalhes que não estavam nos documentos:

- bloquear no próprio banco (com *triggers* do SQLite) qualquer alteração ou exclusão do histórico, além das Security Rules previstas para a Entrega 3 (RNF20);
- impedir a exclusão de um item com empréstimo em aberto;
- atalhos de data na retirada ("+7 dias") e quantidade padrão 1, deixando a retirada em 2 toques a partir do detalhe do item (RNF25);
- uma ferramenta "Simular erro nas listagens" no Perfil, para mostrar o estado de erro na apresentação;
- uma conta de exemplo desativada, para demonstrar o bloqueio de login (US12).

### O que foi aceito

O código e os detalhes acima. O README, o PRD (seção 9) e as ADR-002 e ADR-005 foram atualizados com o que a implementação acrescentou.

### O que foi recusado ou alterado

Nada foi recusado.

### Por quê

Usar os documentos como especificação manteve o código coerente com o que foi decidido nas ADRs. A conferência das funções nos pacotes instalados evitou código baseado em versões antigas do Expo, que não funcionaria no Expo Go atual.

---

## Registro 15 — Erro ao abrir o app no Expo Go do celular

### O que foi pedido à IA

Ao rodar o app pela primeira vez num celular Android com o Expo Go 58, ele fechou na abertura com o erro `Cannot find native module 'ExpoSQLite'`. A equipe enviou o erro à IA e solicitou que encontrasse a causa e fizesse o app abrir no Expo Go, sem trocar a versão do SDK.

Antes disso, o comando `npx expo start --tunnel` também tinha falhado, pedindo login numa conta Expo.

### O que veio da IA

A IA verificou que o erro não vinha do computador da equipe: essa versão do Expo Go para Android não carrega o módulo nativo do `expo-sqlite`, e outro projeto público no GitHub registrou o mesmo erro com o Expo Go 58.0.5. Nos registros de alterações dos pacotes instalados, a IA viu que só dois pacotes do projeto passaram por uma mudança interna do Expo (a nova versão da API de módulos nativos): o `expo-sqlite` e o `expo-crypto`, usado para gerar os IDs.

A IA apresentou três caminhos:

1. voltar ao SDK 57, descartado porque o Expo Go da loja só abre projetos do SDK 58;
2. manter o SQLite e criar um banco reserva para quando o módulo faltar, descartado porque seriam dois bancos para manter;
3. trocar o banco local por um arquivo JSON gravado com o `expo-file-system`, que faz parte do próprio pacote `expo` e vem dentro do Expo Go.

Com o caminho 3, a IA reescreveu só a pasta `data/`: a leitura e a gravação do arquivo (com uma versão para o navegador, usando o `localStorage`), as transações (cópia dos dados antes da operação e restauração em caso de falha) e os repositórios, com as mesmas funções de antes. Os IDs passaram a ser gerados no próprio código, no mesmo formato UUID.

Para o túnel, a IA explicou que no SDK 58 o `--tunnel` usa o serviço do próprio Expo, que exige conta, e que `--tunnel ngrok` funciona sem conta.

Depois da troca, a IA repetiu os testes:

- 28 casos de regras de negócio, incluindo casos novos: o arquivo no disco acompanha os dados em memória, a transação desfeita não altera o arquivo, o histórico continua bloqueado para alteração e os IDs são únicos;
- uma simulação de fechar e abrir o app, em que os dados criados e a sessão continuam salvos, e uma simulação de arquivo corrompido, em que o app recria os dados de exemplo em vez de fechar;
- os dois roteiros no navegador (45 telas e estados), sem erros;
- o empacotamento para Android e iOS, conferindo que o app não usa mais os módulos `ExpoSQLite` e `ExpoCrypto`;
- a instalação a partir de um clone limpo.

Por fim, a equipe atualizou o projeto no computador (`git pull`, `npm install` e `npx expo start --clear`) e confirmou que o app abre e funciona no celular Android com o Expo Go 58.

### O que foi aceito

A troca do banco local e a revisão da ADR-002, que passou a registrar o SQLite como alternativa descartada, o motivo e os novos custos (todos os dados ficam em memória e cada alteração regrava o arquivo inteiro). As ADR-001, 003, 004, 005 e 007 tiveram só a nomenclatura ajustada, e o README passou a indicar `npx expo start --tunnel ngrok`.

### O que foi recusado ou alterado

Duas afirmações anteriores da IA estavam erradas e foram corrigidas: que o modo túnel não exigia conta e que o app estava pronto para o Expo Go. A IA tinha testado o app no navegador e em empacotamentos, que não usam o Expo Go, e por isso o erro só apareceu no celular.

O motivo usado no Registro 07 para descartar o AsyncStorage (buscar e filtrar exigiria carregar tudo na memória) também foi revisto: o arquivo JSON também mantém os dados em memória, o que a equipe aceitou para o volume de um laboratório. Na ADR-002, o AsyncStorage continua descartado, agora porque guardaria o mesmo conteúdo e seria um pacote a mais.

### Por quê

O enunciado exige que o app rode no Expo Go, então nenhuma solução que dependesse do `expo-sqlite` funcionaria na correção. A troca também mostrou, na prática, o ganho da arquitetura em camadas da ADR-004: o banco mudou sem alterar a lógica das telas, dos hooks e dos serviços. A equipe passou a testar no celular antes de cada entrega, e não só no navegador.

---

# Entrega 3

## Registro 16 — Troca do Firebase por um banco relacional

### O que foi pedido à IA

A equipe perguntou à IA como ficaria o LabSto com um banco de dados relacional, já que o enunciado aceita essa opção. Depois da resposta, a equipe decidiu usar o banco relacional e solicitou à IA que revisasse os documentos (PRD, ADRs e README) e criasse um documento com o plano da Entrega 3, sem fazer commit.

### O que veio da IA

Na primeira resposta, a IA mostrou as tabelas em SQL, comparou o modelo relacional com o do Firestore e apontou onde ele poderia rodar: Supabase (PostgreSQL com login e regras de acesso) ou um servidor próprio. Também recomendou **manter o Firebase**, por causa do prazo de dois dias e das oito ADRs já escritas.

Depois da decisão da equipe, a IA:

- pesquisou na documentação do Supabase os pontos que afetavam o projeto: o e-mail padrão só entrega para a equipe do projeto e no máximo 2 mensagens por hora; o plano gratuito pausa projetos parados por 7 dias; o guia oficial para Expo guarda a sessão com o `expo-sqlite`, que não funciona no Expo Go 58 para Android; e o modelo do e-mail só pode ser editado no plano gratuito com um servidor de e-mail (SMTP) próprio;
- escreveu o banco em três arquivos SQL (tabelas, regras de acesso e funções) e os testou num PostgreSQL real, com 21 casos. Um dos testes encontrou um erro na função de edição de itens, corrigido antes da entrega dos documentos;
- propôs que o app não grave direto em itens, empréstimos e movimentações: só funções do banco gravam, e elas sempre registram o histórico;
- criou a ADR-009 (banco relacional), revisou as ADR-001 a 008, o PRD e o README, e criou a modelagem do banco e o plano da Entrega 3.

### O que foi aceito

O Supabase como back-end, a modelagem normalizada (com o nome do item no histórico como única cópia proposital), as regras de acesso por linha, as funções do banco para as gravações, a recuperação de senha por código (e não por link) e o servidor de e-mail Brevo. O banco local em arquivo JSON e a sincronização incremental foram mantidos, com uma margem de 2 minutos acrescentada pela IA para não perder gravações feitas durante uma sincronização.

### O que foi recusado ou alterado

A recomendação da IA de manter o Firebase não foi seguida. A equipe preferiu o banco relacional porque as regras de integridade (saldo nunca negativo, histórico imutável, perfil só alterado pelo Administrador) passam a valer no próprio banco, e não só no código do app.

### Por quê

O modelo do LabSto é relacional por natureza, e o enunciado aceita essa escolha. Como a implementação do Firebase ainda não tinha começado, a troca não descartou código. Pela arquitetura em camadas da ADR-004, ela fica restrita à pasta `data/` e à sessão. A pesquisa antes de escrever evitou repetir o problema do SQLite: a sessão do Supabase foi planejada desde o início para não depender do `expo-sqlite`.

---

## Registro 17 — Login real e inventário ligado ao Supabase

### O que foi pedido à IA

Depois de criar o projeto no Supabase e executar o SQL, a equipe autorizou a IA a programar a Entrega 3, começando pelo login e pela ligação do inventário com o banco.

### O que veio da IA

- **Login com o Supabase Auth:** entrar, cadastrar, sair, sessão mantida ao fechar o app, conta desativada barrada e cópia do próprio perfil no aparelho para abrir sem internet. A sessão é guardada no arquivo do banco local por um adaptador próprio, porque o guia oficial do Supabase usa o `expo-sqlite`, que não funciona no Expo Go 58 para Android.
- **Sincronização incremental** (ADR-003): o app baixa só o que mudou em cada tabela e grava no arquivo local; as telas recarregam sozinhas quando chegam dados novos, e puxar a lista para baixo sincroniza.
- **Gravações pelas funções do banco:** retirada, devolução, consumo e cadastro, edição e exclusão de itens. Os serviços continuam validando com a cópia local, para mostrar a mensagem no campo certo, e o banco confere de novo.
- **Mensagens de erro do Supabase e do banco** traduzidas para o usuário, com o campo do formulário destacado.
- Retirada dos dados de exemplo da Entrega 2 e da opção "Restaurar dados de exemplo".

Como a rede de desenvolvimento da IA não alcança o Supabase, ela montou um teste com o mesmo SQL do projeto num PostgreSQL local, chamando os mesmos serviços que as telas usam: 13 casos, todos passando.

### O que foi aceito

Tudo. A equipe testou no celular: criação de conta, entrada e saída, senha errada, sessão mantida ao fechar o app, promoção a Administrador pelo SQL Editor e preferência gravada no banco.

### O que foi recusado ou alterado

Nada foi recusado nesta etapa.

### Por quê

O login real e os dados no servidor são exigências do enunciado, e todo o resto da Entrega 3 depende deles. A troca ficou em `data/`, nos serviços e na sessão; as telas só perderam os botões das contas de exemplo e da restauração dos dados.

---

## Registro 18 — Chave do Gemini no próprio Supabase

### O que foi pedido à IA

A equipe perguntou se a chave do Gemini poderia ficar guardada no Supabase, em vez de num servidor no Render. Com a resposta, pediu que a IA fizesse a troca, criasse a função e atualizasse os documentos.

### O que veio da IA

A IA pesquisou na documentação do Supabase e confirmou que as **Edge Functions** podem ser criadas e publicadas pelo editor do painel, sem linha de comando, que a chave pode ser guardada nos **Secrets** do projeto e que o Supabase podia conferir o login antes de a função rodar (ponto revisto no Registro 19). Mostrou também a vantagem sobre o Render: sem o servidor "dormindo" e sem mais uma conta.

Depois, escreveu:

- a função `extrair-rotulo`, que confere perfil, conta e limite diário, chama o Gemini, valida a resposta e devolve só os campos do rótulo;
- o arquivo `supabase/04-ia.sql`, com o limite de 30 leituras por dia contado no banco e restrito a Administrador e Técnico, que são os perfis que cadastram itens;
- testes: 6 casos da função, com o Supabase e o Gemini simulados (resposta correta, campos inválidos, resposta fora do formato, Gemini fora do ar ou sem cota, limite, perfil e conta), e um caso novo no teste do banco.

Também revisou a ADR-006 (a Edge Function passou a ser a alternativa escolhida e o Render ficou registrado como substituído), o PRD (RNF02, RNF15 e RNF31), o README, o plano da Entrega 3 e a modelagem.

### O que foi aceito

A Edge Function, a chave nos Secrets do Supabase e o limite diário no banco.

### O que foi recusado ou alterado

A decisão anterior, de usar o Render, foi alterada. O motivo para não usar as Edge Functions era a linha de comando e o prazo; a pesquisa mostrou que dava para fazer tudo pelo painel.

### Por quê

A chave continua fora do app e do repositório, a demonstração não depende de acordar um servidor, e o grupo usa um fornecedor a menos. O limite diário no banco também deixou de se perder quando o servidor reinicia.

---

## Registro 19 — Leitura do rótulo falhando no teste no celular

### O que foi pedido à IA

No teste no celular, todo o app funcionou, menos a leitura do rótulo. A equipe relatou que a foto saía inteira, além da moldura mostrada na tela, que a IA não conseguia ler o rótulo e que parecia nem ter sido usada. Depois da primeira correção, a leitura passou a mostrar "erro 404", e a equipe enviou as telas da função no Supabase e, depois, os registros (logs) da função.

### O que veio da IA

Na primeira correção, a IA:

- fez o app recortar a foto na área da moldura (com uma pequena folga) e enviar a imagem com mais resolução, mostrando a parte recortada para o usuário conferir antes de enviar;
- passou a mostrar o código do erro e um detalhe no modo de desenvolvimento, para descobrir onde a leitura falhava.

Com o "erro 404", a IA pesquisou e apontou duas causas possíveis:

- a opção "Verify JWT with legacy secret", ligada no painel, só aceita tokens assinados com o segredo antigo do Supabase, e o próprio painel recomenda desligá-la quando a função confere o usuário no código, como a `extrair-rotulo` já fazia pelo banco;
- o modelo `gemini-2.5-flash`, usado como padrão, só continua disponível para quem já o usava antes, e o Google responde 404 para chaves novas.

A IA alterou a função para recusar logo no início pedidos sem token e para tentar outros modelos (`gemini-flash-latest` e os seguintes da lista) quando o Google responde 404. Também fez o app mostrar uma mensagem própria quando a função não é encontrada no servidor.

A tela da função mostrou a causa real do 404: ela tinha sido criada com o nome automático (`bright-responder`) e renomeada depois, e renomear não muda o endereço. A IA orientou criar a função de novo já com o nome `extrair-rotulo`. Com isso, a função passou a ser chamada, mas os registros mostraram que o Gemini não respondia em 50 s. A IA encontrou no guia do Gemini 3 o aviso de que temperatura abaixo de 1,0 (a função usava 0) pode fazer o modelo entrar em repetição. A função passou a usar a temperatura padrão, raciocínio baixo, um esquema JSON para a resposta e um prazo por tentativa, trocando de modelo quando um deles demora, fica sem cota ou está sobrecarregado.

Ao todo, foram 7 casos novos no teste da função (13 no total) e 1 no teste do app. O README ganhou um passo para desligar a verificação de JWT do painel e um guia para entender cada código de erro, e a ADR-006 registrou o ajuste.

### O que foi aceito

O recorte na moldura, o diagnóstico com código de erro, a função criada de novo com o nome certo, a verificação de JWT do painel desligada, a nova configuração do Gemini e a troca automática de modelo.

### O que foi recusado ou alterado

A afirmação do Registro 18 e da ADR-006 de que o Supabase confere o login antes de a função rodar foi corrigida: quem confere é o banco, chamado pela função com o token do usuário.

### Por quê

O teste no celular mostrou problemas que os testes simulados não pegavam: o enquadramento real da câmera, a configuração do painel e o comportamento do modelo real. Os registros da função no Supabase foram o que permitiu achar a causa de cada falha. A troca automática de modelo evita que a leitura pare quando o Google retirar o modelo usado, e, quando a leitura falha, o cadastro manual continua funcionando, como pede o enunciado.

---

## Registro 20 — Dados do reagente pela PubChem

### O que foi pedido à IA

Com a leitura do rótulo funcionando no celular, a equipe pediu que a IA seguisse para as próximas etapas da Entrega 3. A primeira era a API externa: a consulta à PubChem no detalhe do reagente, decidida na ADR-007.

### O que veio da IA

A IA implementou a seção "Dados do reagente" seguindo as camadas da ADR-004:

- `data/pubchemRepository.js`: as duas chamadas à PubChem (propriedades pelo CAS ou pelo nome e classificação de perigo GHS), com tempo limite de 10 s, e o cache no arquivo local;
- `services/pubchemService.js`: as regras da ADR-007 (só para reagentes, CAS antes do nome, cache de 30 dias, mensagens de "não encontrado" e de falha) e a tradução dos pictogramas e da palavra de advertência;
- `hooks/useDadosDoReagente.js` e `components/DadosDoReagente.js`: os estados só da seção (carregando, sucesso, não encontrado, falha com "Tentar novamente") e o botão "Atualizar".

Também propôs mostrar o cache vencido quando não houver internet, com o aviso da data, em vez de só a mensagem de erro. Como o ambiente da IA não acessa a PubChem, os testes (9 casos) simularam as respostas no formato da API: sucesso, cache, cache vencido sem internet, não encontrado, composto sem classificação GHS, servidor fora do ar, tempo esgotado e cancelamento.

### O que foi aceito

A implementação e o uso do cache vencido sem internet, registrado na ADR-007.

### O que foi recusado ou alterado

A ADR-007 dizia que a chamada ficaria em `services/pubchemService.js`. A chamada HTTP foi para `data/pubchemRepository.js`, como as do Supabase e da IA, e o serviço ficou com as regras, mantendo a mesma divisão das outras integrações.

### Por quê

O enunciado exige ao menos uma API externa com carregamento e tratamento de erro. A PubChem mostra a quem vai manusear o reagente se ele é inflamável, corrosivo ou tóxico, e a falha dela não atrapalha o resto do detalhe do item (RNF32).

---

## Registro 21 — Recuperação de senha por código

### O que foi pedido à IA

Seguindo as etapas da Entrega 3, a próxima era a recuperação de senha (RF03), que até então só validava o e-mail.

### O que veio da IA

A IA fez a tela "Recuperar senha" em dois passos: o usuário informa o e-mail e recebe um código; depois digita o código e a nova senha. Os detalhes propostos:

- a tela avisa que, se houver conta com aquele e-mail, o código foi enviado, porque o Supabase responde do mesmo jeito para e-mails com e sem conta (assim o app não revela quem é cadastrado);
- o botão "Reenviar código" espera 60 s, o intervalo mínimo do Supabase entre e-mails para a mesma conta;
- conferido o código e gravada a nova senha, o usuário já entra no app;
- se a troca falhar depois de o código ser conferido (senha igual à anterior, por exemplo), a próxima tentativa não pede outro código, porque o código vale uma vez só;
- as regras da senha, que estavam só no cadastro, viraram um componente usado nas duas telas.

A IA também escreveu no README o passo a passo do SMTP do Brevo e o modelo do e-mail com o código, e testou o fluxo com o Supabase simulado (6 casos).

### O que foi aceito

A tela, o comportamento de entrar direto depois da troca e a configuração do Brevo.

### O que foi recusado ou alterado

Nada.

### Por quê

O enunciado pede autenticação funcionando, e a recuperação de senha está no PRD desde a Entrega 1. Por código, e não por link, porque no Expo Go o link do e-mail não teria um endereço fixo para abrir o app (ADR-005).

---

## Registro 22 — Notificação diária, relatório em PDF e revisão dos requisitos

### O que foi pedido à IA

A IA perguntou à equipe o que fazer com os dois requisitos do PRD que ainda não estavam no app (RF20, notificação diária, e RF25, exportar o inventário em CSV), como fazer o tutorial e o que fazer com o RNF27, que falava em testes com Jest. A equipe decidiu:

- fazer a notificação diária (RF20);
- trocar a exportação em CSV por um relatório em **PDF**, que aparece primeiro na tela e depois é compartilhado por um ícone;
- fazer o tutorial só com texto;
- revisar o RNF27, em vez de colocar o Jest no projeto.

### O que veio da IA

**Notificação diária (RF20).** A IA explicou que a notificação local não roda código na hora de aparecer, então o texto precisa ser montado quando ela é agendada. Propôs agendar os próximos 7 dias às 8h, calculando para cada dia o que estará vencido, vencendo ou atrasado, e refazer a agenda sempre que o app abre, sincroniza ou o usuário muda a opção. Ao ligar a opção no Perfil, o app pede a permissão do aparelho; se ela for negada, a opção continua desligada e aparece o botão "Abrir configurações". Ao sair da conta, as notificações agendadas são canceladas.

**Relatório do inventário (RF25).** Nova tela, aberta pelo Perfil, só para Administrador e Técnico: totais, itens agrupados por local com a situação de cada um (vencido, vence em X dias, sem saldo, abaixo do mínimo) e as devoluções atrasadas. O ícone de compartilhar no cabeçalho gera o PDF, com o mesmo conteúdo em tabelas, e abre o menu de compartilhar do aparelho.

Os módulos novos (`expo-notifications`, `expo-print` e `expo-sharing`) são carregados só quando usados, dentro de `try/catch`, pelo que aconteceu com o `expo-sqlite` na Entrega 2. Os testes (8 casos) cobriram o texto e os dias da notificação, a permissão negada, as permissões do relatório, os totais e a situação dos itens e a geração do PDF. Um dos testes encontrou um erro antes de chegar ao celular: o primeiro código carregava os módulos com `require(nome)`, que o Metro não aceita; a IA trocou por um `require` com o nome escrito para cada módulo.

A IA também revisou o PRD (RF20, RF25, RNF17, RNF27, US11, matriz de permissões e mapa de telas, que passou a ter 11 telas privadas), com um registro de revisão, e o plano da Entrega 3.

No teste no celular, a PubChem e a tela do relatório funcionaram, mas o compartilhamento do PDF mostrou o erro "Uncaught (in promise)". A causa: no SDK 58, a função que renomeia o arquivo (`File.move`) é assíncrona, e o código a chamava sem `await`, então a falha escapava do tratamento de erro. A IA corrigiu, acrescentou ao teste um caso com o `move` falhando e registrou que os testes simulados não pegaram o erro porque a simulação tratava o `move` como síncrono. Com a correção, o celular mostrou a causa real: no Expo Go, o `expo-print` grava o PDF numa pasta do próprio Expo Go que o app não tem permissão de ler, e o menu de compartilhar recusava o arquivo. A IA passou a pedir o PDF em base64 e gravá-lo de novo na pasta de cache do app, já com o nome `LabSto-inventario-<data>.pdf`.

### O que foi aceito

A notificação com a agenda de 7 dias e a tela do relatório com o PDF.

### O que foi recusado ou alterado

A exportação em CSV, prevista desde a Entrega 1, foi trocada pelo relatório em PDF por decisão da equipe. A IA tinha sugerido colocar os testes no repositório; a equipe preferiu só revisar o RNF27.

### Por quê

O PDF pode ser enviado e lido direto, sem abrir numa planilha, e o relatório na tela permite conferir antes de compartilhar. A notificação cumpre o RF20, que estava com prioridade Média no PRD, e trata a permissão negada, como o enunciado pede para recursos nativos.

---

## Registro 23 — Tutorial de uso

### O que foi pedido à IA

O tutorial de uso, exigido na Entrega 3. A equipe escolheu um tutorial só com texto, sem capturas de tela.

### O que veio da IA

A IA escreveu o [tutorial](06-Tutorial-de-uso.md) a partir do código das telas, usando os mesmos nomes de botões e mensagens que aparecem no app: perfis e o que cada um pode fazer, login, cadastro e recuperação de senha, Painel, Inventário, detalhe do item com a PubChem, cadastro pela foto e manual, retirada, consumo e devolução, locais, alertas e notificação, relatório em PDF, usuários, uso sem internet e perguntas frequentes.

Ao conferir o texto com o código, a IA corrigiu três pontos do primeiro rascunho: o aviso de item duplicado compara nome e fabricante (e não nome e local), o filtro vindo do Painel é retirado pelo "x" da etiqueta, e o Administrador não vê os controles de perfil e de conta para a própria conta.

### O que foi aceito

O tutorial completo.

### O que foi recusado ou alterado

As capturas de tela, previstas no plano, ficaram de fora por decisão da equipe.

### Por quê

O tutorial atende à exigência do enunciado e serve de roteiro para quem vai usar o app pela primeira vez. Escrito a partir do código, ele usa os mesmos textos da tela.

