# ADR 002 — Persistência local e remota

**Status:** Aceita · **Data:** 28/09 · **Revisada:** 28/10 (acrescentadas as fases de implementação e a alternativa AsyncStorage) · 30/10 (banco local trocado do SQLite por um arquivo JSON, ver [Revisão de 30/10](#revisão-de-3010-sqlite--arquivo-json)) · **28/11 (banco remoto trocado do Firestore pelo PostgreSQL no Supabase, ver [Revisão de 28/11](#revisão-de-2811-firestore--postgresql-no-supabase))**

## Resumo

No contexto de um aplicativo React Native executado no Expo Go e limitado a planos gratuitos, diante da necessidade de armazenar os dados de forma centralizada e de continuar consultando o inventário com rapidez, decidimos por utilizar o **PostgreSQL no Supabase como fonte oficial dos dados** e um **arquivo JSON no aparelho como cache local**, para alcançar persistência compartilhada, busca instantânea e consulta mesmo sem conexão, aceitando a necessidade de sincronização entre as duas cópias.

## Contexto

- O enunciado exige **persistência local e remota**.
- O banco remoto compartilha os dados entre usuários e aparelhos ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)).
- Uma cópia local permite **buscar por parte do nome** em tempo de digitação, sem esperar a rede (RF22, RNF01: ≤ 1 s com 500 itens), comparando o termo com o nome em minúsculas e sem acentos:

  ```
  "etan" → "Etanol 70%"
  ```

- No laboratório, o sinal de internet nem sempre é bom: com a cópia local, o usuário continua **consultando** o inventário sem conexão.
- O enunciado exige que o app rode no **Expo Go**, então o banco local só pode usar módulos nativos que já vêm dentro dele.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | Somente o banco remoto | Toda busca e toda abertura de tela dependeria da rede; sem conexão, o app não mostraria nada; não atende a exigência de persistência local |
| B | Somente banco local | Não compartilha os dados entre usuários e aparelhos; não atende o enunciado (persistência remota) |
| C | Remoto + **AsyncStorage** | Guardaria o mesmo conteúdo do arquivo JSON, mas é um pacote a mais, e o `expo-file-system` já faz parte do próprio Expo |
| D | Remoto + **SQLite** (`expo-sqlite`) | Escolhida em 28/09. Descartada em 30/10: o Expo Go 58 para Android não carrega o módulo nativo do `expo-sqlite` (erro `Cannot find native module 'ExpoSQLite'`) |
| E | **Firestore** + arquivo JSON | Escolhida em 30/10. Substituída em 28/11 pelo banco relacional ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)) |
| **F** | **PostgreSQL no Supabase + arquivo JSON** (`expo-file-system`) | **Escolhida** (revisão de 28/11) |

## Solução

- O **PostgreSQL no Supabase** é a fonte oficial dos dados. Um **arquivo JSON no aparelho** (`labsto-dados.json`) é o cache local.
- O arquivo é lido e gravado com o [`expo-file-system`](https://docs.expo.dev/versions/latest/sdk/filesystem/), que faz parte do próprio pacote `expo` e vem embutido no Expo Go. No navegador (`npx expo start --web`), o mesmo conteúdo fica no `localStorage`.
- As **leituras** (listas, busca, detalhe, painel) são feitas na cópia local, que é atualizada pela sincronização incremental ([ADR-003](ADR%20003%20—%20Sincronização%20dos%20dados.md)).
- As **escritas** vão primeiro ao servidor: cadastro e edição de locais direto na tabela; retirada, devolução, consumo, cadastro, edição e exclusão de itens pelas funções do banco ([ADR-001](ADR%20001%20—%20Modelagem%20de%20dados.md), decisão 5). Depois da confirmação, o app sincroniza e a cópia local recebe a alteração. Escritas exigem conexão: o modo offline completo está fora do escopo do projeto.
- O acesso aos dois bancos fica isolado na camada de repositórios ([ADR-004](ADR%20004%20—%20Arquitetura%20em%20camadas.md)): nenhuma tela sabe qual banco está sendo usado.

### Como o arquivo funciona

- O arquivo tem uma lista para cada tabela da [ADR-001](ADR%20001%20—%20Modelagem%20de%20dados.md), já com os nomes resolvidos pelas visões do banco (nome do local no item, nome do item e do usuário no empréstimo). Além delas, guarda as `configuracoes` do aparelho (pares chave/valor), que não são sincronizadas: a sessão, a marca da última sincronização de cada tabela e o cache da PubChem ([ADR-007](ADR%20007%20—%20API%20externa.md)).
- A **sessão do Supabase Auth** também fica nas `configuracoes`: o app passa ao Supabase um adaptador próprio (`getItem`, `setItem`, `removeItem`) que grava nesse arquivo. O guia oficial do Supabase para Expo usa o `expo-sqlite` para isso, que não funciona no Expo Go 58 para Android.
- Na abertura do app, o arquivo é lido uma vez e fica na memória. Cada alteração regrava o arquivo inteiro.
- O campo `versao` controla o formato do arquivo. Quando o formato muda, o app adapta o arquivo ao abrir: na Entrega 3, a versão 2 apagou os dados de exemplo da Entrega 2, que passaram a vir do servidor, e manteve as configurações.
- Ao **sair da conta**, as listas sincronizadas são apagadas do aparelho, para que a próxima pessoa a entrar não veja dados de uma sessão anterior.

### Fases de implementação

| Fase | Situação | O que muda |
|---|---|---|
| **Entrega 2** (30/10) | Somente o **arquivo local**, como banco único | O enunciado da Entrega 2 exige apenas persistência local. As regras (transação, histórico imutável) eram garantidas pelo código do app |
| **Entrega 3** (30/11) | O arquivo passa a ser **cache** do PostgreSQL | Os repositórios passam a gravar no Supabase e a sincronizar ([ADR-003](ADR%20003%20—%20Sincronização%20dos%20dados.md)); as funções de leitura continuam as mesmas, e as telas não mudam |

## Revisão de 28/11: Firestore → PostgreSQL no Supabase

A versão de 30/10 desta ADR usava o Firestore como banco remoto e justificava o cache local por dois motivos: economizar a cota de leituras do Firestore e permitir a busca por parte do texto, que o Firestore não faz. Com o PostgreSQL ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), o servidor também faz busca parcial (`ILIKE '%etan%'`) e o plano gratuito não cobra por leitura. O cache local foi mantido pelos motivos que continuam valendo: a exigência de persistência local do enunciado, a busca enquanto o usuário digita sem esperar a rede e a consulta sem conexão.

## Revisão de 30/10: SQLite → arquivo JSON

A primeira versão desta ADR escolheu o SQLite (alternativa D). Ao rodar o app em um celular Android com o **Expo Go 58**, ele fechou na abertura com o erro `Cannot find native module 'ExpoSQLite'`: essa versão do Expo Go não carrega o módulo nativo do `expo-sqlite`. O `expo-crypto`, usado para gerar os IDs, passou pela mesma mudança interna no Expo (migração para a nova versão da API de módulos nativos; no projeto, só esses dois pacotes passaram por ela), então também foi retirado, por precaução. Como o enunciado exige o Expo Go, a equipe trocou o banco local pelo arquivo JSON e passou a gerar os IDs no próprio código.

A troca ficou restrita à pasta `data/`: os repositórios mantiveram as mesmas funções, e a lógica das telas, dos hooks e dos serviços não foi alterada (só dois comentários que citavam o SQLite), como previsto na [ADR-004](ADR%20004%20—%20Arquitetura%20em%20camadas.md).

## Consequências

- **Ganho:** Busca instantânea por parte do nome e consulta do inventário mesmo sem conexão.
- **Ganho:** Menos requisições ao servidor: as telas leem do aparelho, e a sincronização traz só o que mudou.
- **Ganho:** O banco local funciona no Expo Go de Android e iOS sem nenhum módulo nativo extra, inclusive para guardar a sessão.
- **Custo:** Existem duas cópias dos dados, sendo necessário mantê-las sincronizadas.
- **Custo:** A cópia local pode ficar temporariamente desatualizada até a próxima sincronização.
- **Custo:** Sem conexão, o usuário consegue consultar, mas não registrar retiradas ou cadastros.
- **Custo:** Todos os dados ficam na memória do aparelho, e cada alteração regrava o arquivo inteiro. Para o volume de um laboratório (centenas de registros), isso leva poucos milissegundos, mas não serviria para dezenas de milhares de itens.
