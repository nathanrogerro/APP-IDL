# ADR 003 — Sincronização dos dados

**Status:** Aceita · **Data:** 28/09 · **Revisada:** 28/10 (corrigidas a detecção de exclusões e a origem do `updatedAt`) · 30/10 (o banco local passou a ser um arquivo JSON; a estratégia não muda) · **28/11 (banco remoto passou a ser o PostgreSQL no Supabase, [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md); acrescentada a margem de segurança)**

## Resumo

No contexto de um sistema que utiliza o PostgreSQL no Supabase e uma cópia local dos dados, diante da necessidade de manter o cache local atualizado sem baixar tudo a cada abertura, decidimos por utilizar **sincronização incremental com `updated_at` (gerado pelo banco), `lastSyncAt` por tabela, margem de segurança e exclusão lógica**, para alcançar pouca transferência de dados e alterações que chegam a todos os aparelhos, aceitando uma maior complexidade na sincronização.

## Contexto

Baixar todos os itens novamente a cada sincronização seria desperdício: num inventário com **500 itens**, se só **20** mudaram, não faz sentido baixar os outros **480** a cada abertura do app.

### Problemas que a estratégia precisa evitar

1. **Exclusões não detectadas.** Uma linha apagada do banco não aparece na consulta `updated_at > lastSyncAt`, porque ela não existe mais. A cópia local dos outros aparelhos manteria o item para sempre.
2. **Relógio do celular.** Se o `updated_at` viesse do aparelho e o relógio de um celular estivesse 10 minutos atrasado, as alterações feitas nele ficariam "antes" do `lastSyncAt` de outro aparelho e nunca seriam baixadas.
3. **Transação em andamento.** No PostgreSQL, `now()` é o horário do **início** da transação. Uma gravação que começou antes de uma sincronização e terminou depois dela fica com um `updated_at` anterior ao último visto pelo aparelho e poderia ser pulada.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | Baixar todos os dados novamente | Transferência proporcional ao tamanho do inventário a cada abertura |
| B | **Supabase Realtime** em todas as tabelas | Mantém uma conexão aberta o tempo todo; para um inventário consultado algumas vezes por dia, o ganho não compensa a complexidade |
| C | Incremental com **exclusão física** | Não detecta exclusões (problema 1) |
| **D** | **Incremental com exclusão lógica, `updated_at` do banco e margem de segurança** | **Escolhida** |

## Solução

1. As tabelas `usuarios`, `locais`, `itens` e `emprestimos` têm a coluna `updated_at`, preenchida **sempre pelo banco**, por gatilho (`now()`), nunca pelo relógio do aparelho (problema 2).
2. **Nada é apagado fisicamente.** "Excluir" grava `arquivado = true`, e o gatilho atualiza o `updated_at`. Na sincronização, a linha arquivada chega como qualquer outra alteração, e o app a esconde das listas (problema 1).
3. `movimentacoes` é somente inclusão (nunca alterada), então é sincronizada pela coluna `data_hora`.
4. O aplicativo guarda um `lastSyncAt` **por tabela** no banco local: o maior `updated_at` (ou `data_hora`) recebido do servidor, e não o horário do celular.
5. Na sincronização, para cada tabela, são buscadas apenas as linhas em que:

   ```
   updated_at >= lastSyncAt − 2 minutos
   ```

   A **margem de 2 minutos** cobre as transações em andamento (problema 3): as transações do LabSto duram milissegundos, então nenhuma gravação fica de fora. As linhas repetidas não causam problema, porque a gravação na cópia local é um *upsert* (insere ou substitui pelo `id`).
6. **O que é sincronizado:** `itens_detalhados`, `emprestimos_detalhados` e `movimentacoes_detalhadas` (visões que já trazem os nomes por JOIN, [ADR-001](ADR%20001%20—%20Modelagem%20de%20dados.md)) e `locais`. A tabela `usuarios` não é sincronizada: o registro de quem está logado (perfil e preferências) é lido ao entrar e ao abrir o app.
7. **Nomes nas visões:** renomear um local, um item ou um usuário atualiza, por gatilho, o `updated_at` dos itens ou empréstimos ligados a ele, para que o nome novo chegue na próxima sincronização.
8. **Quando sincronizar:** ao entrar na conta, ao abrir o app, ao puxar a lista para baixo (*pull to refresh*) e logo após cada gravação feita pelo próprio usuário.
9. A **primeira sincronização** de um aparelho (`lastSyncAt` vazio) baixa tudo uma única vez.
10. As regras de acesso do banco ([`supabase/02-regras-de-acesso.sql`](../../supabase/02-regras-de-acesso.sql)) valem também na sincronização: uma conta desativada não recebe nada.

## Consequências

- **Ganho:** Pouca transferência de dados e a cópia local atualizada de forma eficiente.
- **Ganho:** Exclusões chegam a todos os aparelhos.
- **Ganho:** Diferenças de relógio entre aparelhos e transações em andamento não fazem alterações se perderem.
- **Ganho:** Uma alteração feita num aparelho aparece no outro na próxima sincronização (RNF05: ≤ 1 min, puxando a lista para baixo).
- **Custo:** Linhas arquivadas continuam ocupando espaço no banco e no aparelho. Para o volume de um laboratório, isso é irrelevante.
- **Custo:** Toda consulta de tela precisa filtrar `arquivado`; essa regra fica nos repositórios ([ADR-004](ADR%20004%20—%20Arquitetura%20em%20camadas.md)) para não ser esquecida.
- **Custo:** O app precisa controlar `lastSyncAt` e falhas no meio da sincronização: se a sincronização de uma tabela falhar, o `lastSyncAt` dela não é atualizado e a próxima tentativa repete a busca.
- **Custo:** A margem de 2 minutos baixa de novo algumas linhas a cada sincronização; são poucas e o *upsert* as descarta.
- **Observação:** O script de reset das demonstrações (`supabase/05-resetar.sql`) apaga os dados fisicamente, e isso não chega aos aparelhos pela sincronização. Por isso, depois de um reset, cada pessoa sai e entra de novo no app: ao sair, a cópia local é apagada.
