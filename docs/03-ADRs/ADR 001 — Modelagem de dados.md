# ADR 001 — Modelagem dos dados

**Status:** Aceita · **Data:** 28/09 · **Revisada:** 28/10 (detalhamento das coleções, campos, identificadores e exclusão lógica) · 30/10 (banco local passou a ser um arquivo JSON, ver [ADR-002](ADR%20002%20—%20Persistencia%20local%20remota.md)) · **28/11 (modelo relacional no PostgreSQL, ver [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md))**

## Resumo

No contexto de um aplicativo de inventário para laboratórios, diante da necessidade de organizar usuários, locais, itens, empréstimos e movimentações num banco relacional (PostgreSQL no Supabase) espelhado num banco local (arquivo JSON no aparelho), decidimos por **cinco tabelas normalizadas, ligadas por chaves estrangeiras, com exclusão lógica, saldo guardado no item e alterado só por funções do banco**, para alcançar integridade garantida pelo próprio banco e um histórico confiável, aceitando que as telas precisam de visões com JOIN para mostrar os nomes e que parte das regras existe também no app.

## Contexto

O sistema precisa armazenar diferentes tipos de informações e relacionamentos. Um item pertence a um local e pode ter vários empréstimos e movimentações; um usuário pode ser responsável por vários empréstimos.

Restrições que influenciam a modelagem:

- A mesma informação precisa existir no **banco local** do aparelho (cache, [ADR-002](ADR%20002%20—%20Persistencia%20local%20remota.md)) e ser sincronizada de forma incremental ([ADR-003](ADR%20003%20—%20Sincronização%20dos%20dados.md)).
- O histórico é **imutável** (RNF20) e precisa continuar legível mesmo depois que um item for excluído ou renomeado.
- E-mail e senha ficam no **Supabase Auth** (RNF10), e não numa tabela do app.

### Histórico desta decisão

Até 28/11 a modelagem era para o **Firestore** (NoSQL): cinco coleções na raiz, com nomes copiados entre elas (`itemNome`, `usuarioNome`, `localDescricao`), porque o Firestore não faz JOIN e cada leitura extra gastava cota. Com a troca para o PostgreSQL ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), as cópias deixaram de ser necessárias e as regras de integridade passaram para o banco.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | Uma tabela "larga" de itens com os empréstimos e movimentações em colunas JSON | Perde chaves estrangeiras e restrições; listar "todos os empréstimos atrasados" exigiria ler todos os itens |
| B | Cinco coleções no **Firestore**, com nomes copiados (modelo anterior) | Substituída pela [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md): as regras de integridade ficavam só no app |
| C | Tabelas normalizadas com o **saldo calculado** pela soma das movimentações | Toda lista precisaria somar o histórico de cada item; o saldo guardado é mais simples de ler e de proteger com `CHECK` |
| **D** | **Tabelas normalizadas com chaves estrangeiras, saldo no item e gravação só por funções** | **Escolhida** |

## Solução

### Diagrama

```mermaid
erDiagram
    AUTH_USERS ||--|| USUARIOS : "mesma conta"
    USUARIOS ||--o{ EMPRESTIMOS : "retira"
    USUARIOS ||--o{ MOVIMENTACOES : "realiza"
    USUARIOS ||--o{ ITENS : "cadastra"
    USUARIOS ||--o{ EXTRACOES_IA : "usa a IA"
    LOCAIS   ||--o{ ITENS : "guarda"
    ITENS    ||--o{ EMPRESTIMOS : "é emprestado em"
    ITENS    ||--o{ MOVIMENTACOES : "tem histórico"
```

`AUTH_USERS` é a tabela `auth.users`, criada e mantida pelo Supabase Auth: guarda o e-mail e a senha (em hash). As demais ficam no esquema `public`. Além das cinco tabelas do inventário, a tabela `extracoes_ia` registra as leituras de rótulo pela IA, só para o limite diário ([ADR-006](ADR%20006%20—%20Integração%20com%20a%20IA.md)). As colunas, tipos e restrições completos estão em [Modelagem do banco de dados](../05-Modelagem-do-banco-de-dados.md) e no SQL em [`supabase/01-esquema.sql`](../../supabase/01-esquema.sql).

### Tabelas

| Tabela | O que guarda | Chaves e restrições principais |
|---|---|---|
| `usuarios` | Nome, perfil, ativo e preferências de cada conta | `id` = `auth.users.id`; `perfil` em (`admin`, `tecnico`, `estudante`), padrão `estudante`; `dias_alerta_validade` entre 7 e 180 |
| `locais` | Sala, armário e prateleira | `descricao` calculada pelo banco ("Sala 2 › Armário 3 › Prateleira B"); descrição única entre os locais ativos |
| `itens` | Reagentes, vidraria e equipamentos | `local_id` → `locais`; `quantidade >= 0`; reagente exige `validade`; `cas` no formato `NNNNNNN-NN-N` |
| `emprestimos` | Retiradas com devolução prevista | `item_id` → `itens`; `usuario_id` → `usuarios`; `quantidade > 0`; `data_devolucao` nula = aberto |
| `movimentacoes` | Histórico de cada item | `item_id` → `itens`; `usuario_id` → `usuarios`; `tipo` em (`cadastro`, `edicao`, `retirada`, `devolucao`, `consumo`, `exclusao`); somente inclusão |

### Decisões de detalhe

1. **Normalização**: cada informação fica num lugar só. O nome do item, do local e do usuário são lidos por JOIN, em visões (`itens_detalhados`, `emprestimos_detalhados`, `movimentacoes_detalhadas`), e não copiados entre tabelas.
2. **Uma cópia proposital**: `movimentacoes.item_nome` guarda o nome do item **no momento** da movimentação. O histórico registra como o item se chamava naquele dia; se ele for renomeado, as linhas antigas não mudam. O nome do usuário vem por JOIN, porque continua sendo a mesma pessoa.
3. **E-mail só no Supabase Auth**: a tabela `usuarios` não repete o e-mail. A tela Usuários, do Administrador, lê o e-mail por uma função do banco (`listar_usuarios`).
4. **Exclusão lógica** (`arquivado = true`) em itens e locais: o item some das listas, mas o histórico e os empréstimos continuam apontando para ele, e a exclusão chega aos outros aparelhos na sincronização ([ADR-003](ADR%20003%20—%20Sincronização%20dos%20dados.md)). Contas de usuário são desativadas (`ativo = false`), nunca apagadas.
5. **Saldo guardado no item** (`quantidade` = saldo disponível) e protegido por `CHECK (quantidade >= 0)`. O app não tem permissão para gravar direto em `itens`, `emprestimos` e `movimentacoes`: retirada, devolução, consumo, cadastro, edição e exclusão passam por **funções do banco** ([`supabase/03-funcoes.sql`](../../supabase/03-funcoes.sql)), que gravam tudo numa transação e sempre registram a movimentação.
6. **IDs**: chaves `uuid` geradas pelo banco (`gen_random_uuid()`); em `usuarios`, o `id` é o mesmo da conta no Supabase Auth.
7. **Validade como `date`**: o tipo `date` do PostgreSQL não tem horário nem fuso, e chega ao app como texto `AAAA-MM-DD`. Isso evita o problema de `new Date('2026-11-03')` ser interpretado como 21h do dia 02/11 em Brasília.
8. **Status do item não é armazenado**: "Vencido", "Vencendo", "Emprestado" e "Abaixo do mínimo" são calculados a partir de `validade`, `quantidade`, `estoque_minimo` e dos empréstimos abertos. Assim, nunca ficam desatualizados.
9. **`updated_at` preenchido pelo banco** (gatilho com `now()`), nunca pelo relógio do celular, para a sincronização incremental ([ADR-003](ADR%20003%20—%20Sincronização%20dos%20dados.md)).
10. **Nomes**: no banco, colunas em `snake_case` (`local_id`); no app, os repositórios convertem para `camelCase` (`localId`), e as telas não percebem a diferença.

### Exemplo de linha (`itens_detalhados`, como chega ao app)

```json
{
  "id": "7f3c2a9e-1b4d-4e8a-9c21-5d0f6b8e2a17",
  "tipo": "reagente",
  "nome": "Acetona PA 99,5%",
  "concentracao": "99,5%",
  "fabricante": "Synth",
  "lote": "A2291",
  "cas": "67-64-1",
  "validade": "2026-11-03",
  "quantidade": 3,
  "unidade": "frasco",
  "estoque_minimo": 2,
  "local_id": "c1e8b7d2-0a4f-4b6e-8d3a-2f9e7c5b1a60",
  "local_descricao": "Sala 2 › Armário de Inflamáveis › Prateleira B",
  "origem": "ia",
  "arquivado": false,
  "criado_por": "5b0c9e1a-77d2-4f0e-9a3b-1c2d3e4f5a6b",
  "criado_em": "2026-10-28T14:15:00Z",
  "updated_at": "2026-10-29T08:30:00Z"
}
```

## Consequências

- **Ganho:** A integridade é garantida pelo banco: um empréstimo não aponta para um item inexistente, o saldo não fica negativo e o histórico não pode ser alterado, mesmo por quem chamar a API sem o app.
- **Ganho:** Sem cópias de nomes, renomear um local ou um usuário não exige atualizar outras tabelas.
- **Ganho:** O histórico continua legível depois que o item é excluído ou renomeado.
- **Custo:** As telas precisam de visões com JOIN para mostrar nomes. Para a sincronização, renomear um local, um item ou um usuário "toca" (atualiza o `updated_at` de) os itens ou empréstimos ligados a ele, por gatilho, para que o nome novo chegue aos outros aparelhos.
- **Custo:** As regras de saldo e de histórico existem nas funções do banco e também nos serviços do app (que validam antes, para mostrar a mensagem no campo certo). Uma mudança de regra precisa ser feita nos dois ([ADR-004](ADR%20004%20—%20Arquitetura%20em%20camadas.md)).
- **Custo:** No histórico guardado no aparelho, o nome do usuário é o da época em que a linha foi sincronizada, porque movimentações nunca mudam e não voltam a ser baixadas. Renomear usuários é raro, e o histórico no servidor sempre mostra o nome atual.
