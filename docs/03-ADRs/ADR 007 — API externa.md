# ADR 007 — API externa: PubChem

**Status:** Aceita · **Data:** 25/10 · **Implementação:** Entrega 3 (29/11) · **Revisada:** 30/10 (cache no banco local em arquivo, [ADR-002](ADR%20002%20—%20Persistencia%20local%20remota.md)) · 28/11 (cache não sincronizado com o banco remoto, agora o Supabase)

## Resumo

No contexto de um inventário de laboratório que precisa consumir ao menos uma API externa, diante da necessidade de escolher uma API **útil para o usuário** e que não exija chave nem custo, decidimos por consultar a **PubChem (NIH)** no detalhe de reagentes, buscando pelo **número CAS** e guardando a resposta em cache local, para alcançar dados de segurança do reagente sem digitação, aceitando que a busca por nome em português nem sempre encontra o composto.

## Contexto

- O enunciado exige o consumo de ao menos uma API externa, com tratamento de erro e indicação de carregamento. A IA (Gemini) não foi contada para esse requisito, para não depender de uma única integração.
- Quem manuseia um reagente precisa saber se ele é inflamável, corrosivo ou tóxico. Essa informação existe em bases públicas, mas hoje ninguém a consulta antes de usar.

## Alternativas consideradas

| # | Alternativa | Por que não |
|---|---|---|
| A | **BrasilAPI (feriados)**, para avisar quando a devolução cai em feriado | Gratuita e simples, mas pouco útil no fluxo principal |
| B | **ChemSpider** (Royal Society of Chemistry) | Exige cadastro e chave de API, voltando ao problema da [ADR-006](ADR%20006%20—%20Integração%20com%20a%20IA.md) |
| C | Usar o próprio **Gemini** para descrever o reagente | A LLM pode inventar dados de segurança; para perigo químico, a fonte precisa ser uma base oficial |
| **D** | **PubChem PUG REST** | **Escolhida** — gratuita, sem chave, mantida pelo NIH, com dados de perigo GHS |

## Solução

### O que é consultado

| Informação | Endpoint (base `https://pubchem.ncbi.nlm.nih.gov/rest`) |
|---|---|
| Fórmula, massa molar, nome IUPAC e CID | `/pug/compound/name/{CAS ou nome}/property/MolecularFormula,MolecularWeight,IUPACName/JSON` |
| Classificação de perigo GHS (pictogramas) | `/pug_view/data/compound/{CID}/JSON?heading=GHS+Classification` |

### Regras

1. A consulta é feita **apenas para itens do tipo reagente**, ao abrir o detalhe.
2. Busca **pelo número CAS** quando informado; sem CAS, tenta pelo nome. A PubChem indexa nomes em inglês, então "Acetona" pode não ser encontrada, mas o CAS `67-64-1` é, porque é um identificador único e internacional do composto. Por isso o CAS foi acrescentado ao cadastro (RF07) e à extração por IA (RF08).
3. A resposta é guardada em um **cache local** no aparelho (lista `cachePubchem` do arquivo de dados, chave = CAS ou nome), válida por 30 dias. Ela não é sincronizada com o banco remoto e não é apagada ao sair da conta, porque são dados públicos. Sem internet e com o cache vencido, o app mostra o cache antigo, avisando a data da consulta.
4. Os códigos de pictograma (GHS02, GHS05...) são traduzidos para português por uma tabela fixa no app ("Inflamável", "Corrosivo"...).
5. Arquivos, pelas camadas da [ADR-004](ADR%20004%20—%20Arquitetura%20em%20camadas.md): `data/pubchemRepository.js` (chamadas HTTP com tempo limite e cache), `services/pubchemService.js` (regras acima e tradução), `hooks/useDadosDoReagente.js` (estados da seção) e `components/DadosDoReagente.js` (seção no detalhe do item).
6. Os pictogramas aparecem com o nome em português e um ícone, sem baixar as imagens da PubChem. A palavra de advertência ("Danger" ou "Warning") aparece como **PERIGO** ou **ATENÇÃO**.

### Estados na tela de detalhe

| Situação | O que aparece na seção "Dados do reagente" |
|---|---|
| Carregando | Indicador de carregamento só na seção; o restante do detalhe já está visível |
| Sucesso | Fórmula, massa molar, nome IUPAC, advertência e pictogramas GHS, com a data da consulta, o link "Ver na PubChem" e o botão "Atualizar" |
| Composto sem classificação GHS | Fórmula e massa molar, com "A PubChem não tem classificação de perigo GHS para este composto." |
| 404 (não encontrado) | Sem CAS: "Composto não encontrado na PubChem. Informe o número CAS para melhorar a busca." Com CAS: "… Confira o número CAS do item." |
| Sem conexão / tempo limite (10 s) / PubChem fora do ar | "Não foi possível consultar a PubChem." + "Tentar novamente"; se houver cache vencido, mostra o cache com "sem conexão para atualizar" |
| Item não é reagente | A seção não aparece |

## Consequências

- **Ganho:** Informação de segurança útil no fluxo do usuário, sem digitação e sem custo.
- **Ganho:** Nenhuma chave de API envolvida.
- **Ganho:** Com o cache, abrir o mesmo reagente de novo não gera outra chamada e funciona sem internet.
- **Custo:** Sem CAS e com nome em português, a consulta pode falhar; a mensagem orienta o usuário a informar o CAS.
- **Custo:** A PubChem limita a 5 requisições por segundo; o uso do app (uma consulta por abertura de detalhe, com cache) fica muito abaixo disso.
- **Custo:** Os dados vêm em inglês; apenas os pictogramas são traduzidos.
