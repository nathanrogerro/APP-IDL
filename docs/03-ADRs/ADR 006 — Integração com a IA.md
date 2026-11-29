# ADR 006 — Integração com a IA (Gemini via servidor intermediário no Render)

**Status:** Aceita · **Data:** 25/10 · **Implementação:** Entrega 3 · **Revisada:** 28/11 (o servidor passa a conferir o token do Supabase Auth, [ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md))

## Resumo

No contexto de um app acadêmico executado no Expo Go, limitado a serviços gratuitos, diante da necessidade de chamar o Google Gemini para extrair os dados do rótulo **sem expor a chave da API**, decidimos por **um servidor intermediário pequeno hospedado no plano gratuito do Render, que guarda a chave e só atende usuários autenticados e ativos no LabSto (Supabase Auth)**, para alcançar uma chave que nunca sai do servidor e proteção contra uso indevido da cota, aceitando lentidão na primeira chamada após inatividade e uma peça a mais para implantar e manter.

## Contexto

- O enunciado proíbe chaves de API **versionadas no repositório**.
- No Expo, toda variável lida pelo app precisa do prefixo `EXPO_PUBLIC_`, e o valor é **copiado para dentro do código JavaScript** do app. Uma chave guardada assim sai do repositório, mas viaja dentro do app e pode ser extraída por qualquer pessoa que tenha o app ou acesse o servidor de desenvolvimento.
- Com a chave, outra pessoa poderia consumir toda a cota gratuita do Gemini, e a funcionalidade de IA do LabSto pararia de responder.
- O back-end do LabSto é o Supabase ([ADR-009](ADR%20009%20—%20Banco%20de%20dados%20relacional.md)). Até 28/11 era o Firebase, cujo plano gratuito (Spark) **não permite Cloud Functions**; por isso o servidor da IA foi planejado no Render desde o início.

## Alternativas consideradas

| # | Alternativa | Vantagem | Por que não |
|---|---|---|---|
| A | **Chave no app** (`EXPO_PUBLIC_GEMINI_KEY` no `.env`) | Simples; funciona no Expo Go | A chave pode ser extraída do app; qualquer um pode esgotar a cota |
| B | **Supabase Edge Functions** | Mesmo fornecedor do banco; o token já é conferido pelo Supabase; evitaria a espera do servidor "dormindo" do Render | Considerada na troca de 28/11 e não adotada pelo prazo: exige reescrever o servidor para Deno e publicar pela linha de comando do Supabase, enquanto o Render publica direto do GitHub |
| C | **Firebase AI Logic** (avaliada quando o back-end era o Firebase) | Não expõe a chave do Gemini | A proteção contra abuso depende do App Check, que **não funciona no Expo Go**; o abuso de cota continua possível |
| D | Servidor no Render **sem autenticação** | Chave fora do app | O endereço do servidor fica no app; qualquer pessoa poderia chamá-lo e gastar a cota do mesmo jeito. O problema só mudaria de lugar |
| **E** | **Servidor no Render que exige o token do Supabase Auth** | Chave fora do app **e** só usuários do LabSto usam a cota | **Escolhida** |

## Solução

### Fluxo

```
App (usuário logado)
  │  1. tira a foto, comprime (≤ 500 KB, RNF08)
  │  2. POST /extrair-rotulo
  │     Authorization: Bearer <token de acesso do Supabase Auth>
  │     { imagemBase64, mimeType }
  ▼
Servidor no Render (pasta server/ do repositório, Node + Express)
  │  3. pergunta ao Supabase se o token é válido
  │     e se a conta está ativa               ── inválido ou desativado → 401
  │  4. confere o limite diário do usuário   ── excedido → 429
  │  5. chama o Gemini com a chave (variável de ambiente)
  │     pedindo resposta em JSON com esquema definido
  │  6. valida a resposta                    ── fora do formato → 422
  ▼
App
  7. preenche o formulário com os campos como SUGESTÃO (RF09)
     Qualquer erro → mensagem + cadastro manual com os campos vazios (US03)
```

### Como o servidor confere o token

1. Chama `GET {SUPABASE_URL}/auth/v1/user` com a chave publicável e o token recebido. Resposta 200 = token válido e não expirado; o Supabase devolve o `id` da conta. É o método indicado na [documentação do Supabase](https://supabase.com/docs/guides/auth/jwts) e funciona com qualquer tipo de chave de assinatura do projeto.
2. Chama `GET {SUPABASE_URL}/rest/v1/usuarios?id=eq.{id}&select=ativo` com o mesmo token. A regra de acesso devolve o próprio registro; `ativo = false` → 401.
3. As duas consultas levam poucos milissegundos e acontecem só quando alguém fotografa um rótulo.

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

Um campo que a IA não conseguiu ler vem como `null` e aparece vazio e sinalizado no formulário — nunca inventado (US03).

### Configuração

| Onde | Variável | Conteúdo |
|---|---|---|
| Render (painel) | `GEMINI_API_KEY` | Chave do Google AI Studio — **existe só aqui** |
| Render (painel) | `GEMINI_MODEL` | Modelo do Gemini com entrada de imagem disponível no plano gratuito |
| Render (painel) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Usados para conferir o token e a conta. A chave publicável **não é segredo** (é a mesma que vai no app); a chave secreta do Supabase **não** é usada pelo servidor |
| App (`.env`, fora do Git) | `EXPO_PUBLIC_IA_URL` | Endereço do servidor. **Não é segredo**: sem um token válido, o servidor recusa |

O repositório contém apenas `.env.example`, com os nomes das variáveis e sem valores.

### Mitigações complementares

1. **Projeto do Google dedicado ao LabSto, sem conta de faturamento**: o pior cenário é a cota acabar, nunca uma cobrança.
2. **Chave restrita**, no Google Cloud Console, apenas à API do Gemini.
3. **Limite de 30 extrações por usuário por dia** (RNF31), contado em memória no servidor.
4. **Tempo limite de 60 s** no app, com botão "Cancelar e preencher manualmente" (RNF02).
5. **Troca da chave** ao fim do semestre ou se houver suspeita de vazamento.

## Consequências

- **Ganho:** A chave do Gemini **não está no repositório nem no app** (RNF15).
- **Ganho:** Só usuários autenticados do LabSto conseguem consumir a cota (RNF31).
- **Ganho:** O servidor valida o formato da resposta antes de devolvê-la ao app, o que facilita atender à exigência de a IA "continuar utilizável quando a API falhar ou responder fora do formato esperado".
- **Custo:** **O servidor "dorme"** após 15 minutos sem uso no plano gratuito do Render; a primeira chamada depois disso pode levar até cerca de 1 minuto. Antes de demonstrações, o servidor deve ser acordado acessando seu endereço.
- **Custo:** O limite diário é perdido quando o servidor dorme ou reinicia. Aceitamos isso: o objetivo é conter abuso, não contabilidade exata.
- **Ganho:** O servidor também recusa contas **desativadas** pelo Administrador: com o próprio token do usuário, ele lê o registro dele na tabela `usuarios` (as regras de acesso deixam cada um ler o próprio registro). Com o Firebase, isso exigiria uma credencial de serviço no servidor.
- **Custo:** Mais uma peça para implantar e documentar. O enunciado permite back-end próprio "por conta e risco do grupo"; aqui o risco é pequeno, pois o Supabase continua sendo o back-end principal e o servidor tem uma única rota.
- **Observação:** No plano gratuito, o Google pode usar o conteúdo enviado para melhorar seus modelos. Fotos de rótulos de reagentes não contêm dados pessoais, então aceitamos esse termo.
