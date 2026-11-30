# ADR 006 — Integração com a IA (Gemini via Edge Function do Supabase)

**Status:** Aceita · **Data:** 25/10 · **Implementação:** Entrega 3 · **Revisada:** 28/11 (o servidor passa a conferir o token do Supabase Auth, [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)) · **29/11 (o servidor no Render foi trocado por uma Edge Function do Supabase, ver [Revisão de 29/11](#revisão-de-2911-render--edge-function-do-supabase))**

## Resumo

No contexto de um app acadêmico executado no Expo Go, limitado a serviços gratuitos, diante da necessidade de chamar o Google Gemini para extrair os dados do rótulo **sem expor a chave da API**, decidimos por **uma Edge Function do Supabase que guarda a chave nos Secrets do projeto e só atende Administradores e Técnicos autenticados e ativos**, para alcançar uma chave que nunca sai do servidor e proteção contra uso indevido da cota, sem depender de mais um fornecedor, aceitando que o código da função é publicado copiando-o para o editor do painel.

## Contexto

- O enunciado proíbe chaves de API **versionadas no repositório**.
- No Expo, toda variável lida pelo app precisa do prefixo `EXPO_PUBLIC_`, e o valor é **copiado para dentro do código JavaScript** do app. Uma chave guardada assim sai do repositório, mas viaja dentro do app e pode ser extraída por qualquer pessoa que tenha o app ou acesse o servidor de desenvolvimento.
- Com a chave, outra pessoa poderia consumir toda a cota gratuita do Gemini, e a funcionalidade de IA do LabSto pararia de responder.
- O back-end do LabSto é o Supabase ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), que executa funções no servidor (Edge Functions) no plano gratuito e guarda chaves nos **Secrets** do projeto. Até 28/11 o back-end era o Firebase, cujo plano gratuito não permite funções no servidor; por isso a primeira versão desta ADR usava um servidor no Render.

## Alternativas consideradas

| # | Alternativa | Vantagem | Por que não |
|---|---|---|---|
| A | **Chave no app** (`EXPO_PUBLIC_GEMINI_KEY` no `.env`) | Simples; funciona no Expo Go | A chave pode ser extraída do app; qualquer um pode esgotar a cota |
| B | **Firebase AI Logic** (avaliada quando o back-end era o Firebase) | Não expõe a chave do Gemini | A proteção contra abuso depende do App Check, que **não funciona no Expo Go**; o abuso de cota continua possível |
| C | Servidor no Render **sem autenticação** | Chave fora do app | O endereço do servidor fica no app; qualquer pessoa poderia chamá-lo e gastar a cota do mesmo jeito. O problema só mudaria de lugar |
| D | **Servidor no Render que exige o token do Supabase Auth** | Chave fora do app e só usuários do LabSto usam a cota | Escolhida em 25/10 (com o token do Firebase) e mantida em 28/11. Substituída em 29/11: exigia mais uma conta, e o servidor "dorme" depois de 15 minutos sem uso, com até cerca de 1 minuto de espera na primeira chamada |
| **E** | **Edge Function do Supabase** (`extrair-rotulo`), com a chave nos Secrets do projeto | Chave fora do app; a função só segue com o token de um usuário que o banco aceita; mesmo fornecedor do banco; sem a espera do servidor dormindo | **Escolhida** (revisão de 29/11) |

## Solução

### Fluxo

```
App (Administrador ou Técnico logado)
  │  1. tira a foto, recorta na moldura e comprime (≤ 500 KB, RNF08)
  │  2. chama a Edge Function `extrair-rotulo` (supabase.functions.invoke)
  │     Authorization: Bearer <token de acesso do Supabase Auth>
  │     { imagemBase64, mimeType }
  ▼
Edge Function `extrair-rotulo` (supabase/functions/extrair-rotulo/index.ts)
  │  3. sem token no cabeçalho ── 401
  │  4. chama registrar_extracao_ia() com o token do usuário; o banco confere:
  │     token inválido ou conta desativada → 401 · Estudante → 403 · mais de 30 no dia → 429
  │  5. chama o Gemini com a chave (Secret GEMINI_API_KEY),
  │     pedindo resposta em JSON                ── Gemini fora do ar ou sem cota → 502
  │     modelo retirado, sem cota, sobrecarregado ou lento → tenta o próximo da lista (50 s no total)
  │  6. valida a resposta                        ── fora do formato → 422
  ▼
App
  7. preenche o formulário com os campos como SUGESTÃO (RF09)
     Qualquer erro → mensagem + cadastro manual com os campos vazios (US03)
```

### Por que só Administrador e Técnico

A leitura do rótulo faz parte do cadastro de itens, que a matriz de permissões do PRD reserva ao Administrador e ao Técnico. Por isso a função `registrar_extracao_ia()` ([`supabase/04-ia.sql`](../../supabase/04-ia.sql)) recusa o Estudante, além de contar o limite diário no próprio banco.

### Contrato da resposta

```json
{
  "campos": {
    "nome": "Solução Tampão pH 7,00",
    "concentracao": "0,05 M",
    "fabricante": "Labsynth",
    "lote": "2024-B90",
    "cas": null,
    "validade": "2027-10-15"
  }
}
```

Um campo que a IA não conseguiu ler vem como `null` e aparece vazio e sinalizado no formulário — nunca inventado (US03). A função também troca por `null` um CAS fora do formato `NNNNNNN-NN-N` e uma data inexistente (como 30/02). Uma resposta sem nenhum campo legível conta como fora do formato (422).

### Configuração

| Onde | Variável | Conteúdo |
|---|---|---|
| Supabase → Edge Functions → **Secrets** | `GEMINI_API_KEY` | Chave do Google AI Studio — **existe só aqui** |
| Supabase → Edge Functions → **Secrets** (opcional) | `GEMINI_MODEL` | Força um modelo do Gemini com entrada de imagem no plano gratuito. Sem ela, a função tenta `gemini-flash-latest` e, a cada 404 do Google, o próximo modelo da lista do código |
| Fornecidas pelo próprio Supabase | `SUPABASE_URL`, chaves publicáveis | Usadas pela função para chamar o banco **com o token do usuário**. A chave secreta do Supabase não é usada |

O app não precisa de nenhuma variável nova: ele chama a função pelo mesmo cliente do Supabase que já usa para o banco. O repositório contém apenas `.env.example`, sem valores.

### Publicação

O código oficial fica no repositório, em [`supabase/functions/extrair-rotulo/index.ts`](../../supabase/functions/extrair-rotulo/index.ts). Para publicar, ele é colado no editor do painel (Edge Functions → Deploy a new function → Via Editor), sem precisar de linha de comando. O editor do painel não guarda histórico, então toda mudança é feita primeiro no repositório.

### Mitigações complementares

1. **Projeto do Google dedicado ao LabSto, sem conta de faturamento**: o pior cenário é a cota acabar, nunca uma cobrança.
2. **Chave restrita**, no Google Cloud Console, apenas à API do Gemini.
3. **Limite de 30 extrações por usuário por dia** (RNF31), contado numa tabela do banco (`extracoes_ia`) que o app não lê nem grava.
4. **Tempo limite de 60 s** no app, com botão "Cancelar e preencher manualmente" (RNF02).
5. **Troca da chave** ao fim do semestre ou se houver suspeita de vazamento.

## Revisão de 29/11: Render → Edge Function do Supabase

Com o back-end no Supabase ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)), a equipe perguntou se a chave do Gemini poderia ficar no próprio Supabase. A pesquisa mostrou que as Edge Functions podem ser criadas e publicadas pelo editor do painel, sem linha de comando, que os Secrets também são cadastrados pelo painel e que o login do usuário pode ser conferido pela própria função, chamando o banco com o token dele. Com isso, os motivos que tinham afastado essa alternativa (linha de comando e prazo) deixaram de valer, e ela elimina a principal desvantagem do Render: a espera de até 1 minuto com o servidor dormindo.

### Ajuste de 29/11, depois do teste no celular

No primeiro teste, a leitura falhou com **código 404**; depois, com tempo esgotado. A pesquisa encontrou três pontos:

1. **Verificação de JWT do painel.** A opção "Verify JWT with legacy secret" só aceita tokens assinados com o segredo antigo do Supabase; o próprio painel recomenda desligá-la e conferir o usuário no código da função. A função já fazia isso pelo banco, então a opção fica **desligada** (README, passo 4), e a função passou a recusar, logo no início, pedidos sem token.
2. **Modelo do Gemini.** O `gemini-2.5-flash`, que era o padrão, só continua disponível para quem já o usava antes; para chaves novas, o Google responde 404 e recomenda os modelos da família 3 ([lista de modelos retirados](https://ai.google.dev/gemini-api/docs/deprecations)). A função agora tenta `gemini-flash-latest` (que aponta sempre para o Flash mais recente) e, a cada 404, o próximo modelo da lista. O Secret `GEMINI_MODEL` continua podendo forçar um modelo.
3. **Tempo esgotado.** Com o nome certo, a função chegou ao Gemini, mas o `gemini-flash-latest` não respondeu em 50 s. A função pedia temperatura 0, e o guia do Gemini 3 avisa que temperatura abaixo de 1,0 pode fazer o modelo entrar em repetição ([guia do Gemini 3](https://ai.google.dev/gemini-api/docs/generate-content/gemini-3)). A função passou a usar a temperatura padrão, raciocínio no nível "low", um esquema JSON para a resposta e um prazo de 30 s por tentativa (50 s no total). Se um modelo demorar, ficar sem cota ou estiver sobrecarregado, a função tenta o próximo da lista (os Flash-Lite, mais rápidos).

## Consequências

- **Ganho:** A chave do Gemini **não está no repositório nem no app** (RNF15).
- **Ganho:** Só Administradores e Técnicos autenticados e ativos conseguem consumir a cota (RNF31). O token, o perfil, a conta e o limite são conferidos pelo banco, numa única chamada (`registrar_extracao_ia()`), antes de o Gemini ser chamado.
- **Ganho:** A função valida o formato da resposta antes de devolvê-la ao app, o que facilita atender à exigência de a IA "continuar utilizável quando a API falhar ou responder fora do formato esperado".
- **Ganho:** O limite diário fica no banco e não se perde quando a função reinicia, como aconteceria com o contador em memória do Render.
- **Ganho:** Sem mais uma conta e sem o servidor dormindo: o app chama a função pelo mesmo cliente do Supabase.
- **Custo:** A função é escrita em TypeScript para o Deno, e não em Node.js. A diferença é pequena para uma única rota.
- **Custo:** Os modelos do Gemini são retirados com o tempo. A lista de modelos na função e o Secret `GEMINI_MODEL` permitem trocar sem mudar o app.
- **Custo:** O editor do painel não guarda histórico de versões. O código oficial fica no repositório e é copiado para o painel a cada mudança.
- **Custo:** Mais uma dependência do Supabase, que já pausa projetos parados por 7 dias no plano gratuito ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)).
- **Observação:** No plano gratuito, o Google pode usar o conteúdo enviado para melhorar seus modelos. Fotos de rótulos de reagentes não contêm dados pessoais, então aceitamos esse termo.
