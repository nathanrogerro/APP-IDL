# LabSto — Tutorial de uso

Guia passo a passo do app, para quem vai usar o LabSto no laboratório. Para instalar e rodar o projeto, veja o [README](../README.md).

---

## Sumário

1. [Antes de começar](#1-antes-de-começar)
2. [Entrar, criar conta e recuperar a senha](#2-entrar-criar-conta-e-recuperar-a-senha)
3. [Conhecendo o app](#3-conhecendo-o-app)
4. [Painel](#4-painel)
5. [Inventário e busca](#5-inventário-e-busca)
6. [Detalhe do item e dados do reagente](#6-detalhe-do-item-e-dados-do-reagente)
7. [Cadastrar um item pela foto do rótulo](#7-cadastrar-um-item-pela-foto-do-rótulo)
8. [Cadastrar um item manualmente](#8-cadastrar-um-item-manualmente)
9. [Editar e excluir um item](#9-editar-e-excluir-um-item)
10. [Retirada, consumo e devolução](#10-retirada-consumo-e-devolução)
11. [Locais](#11-locais)
12. [Perfil: alertas e notificação diária](#12-perfil-alertas-e-notificação-diária)
13. [Relatório do inventário em PDF](#13-relatório-do-inventário-em-pdf)
14. [Usuários (Administrador)](#14-usuários-administrador)
15. [Sem internet](#15-sem-internet)
16. [Perguntas frequentes](#16-perguntas-frequentes)

---

## 1. Antes de começar

**O que é o LabSto.** Um app para controlar o inventário do laboratório: reagentes, vidrarias e equipamentos, onde cada um está guardado, quando vence, quem retirou e quando devolveu.

**Perfis.** Cada conta tem um perfil, que define o que ela pode fazer:

| O que fazer | Administrador | Técnico | Estudante |
|---|---|---|---|
| Ver o inventário, buscar, ver histórico e dados da PubChem | Sim | Sim | Sim |
| Retirar, consumir e devolver itens | Sim | Sim | Sim |
| Cadastrar, editar e excluir itens (inclusive pela foto) | Sim | Sim | Não |
| Cadastrar, editar e excluir locais | Sim | Sim | Não |
| Ver e compartilhar o relatório do inventário | Sim | Sim | Não |
| Alterar perfis e desativar contas | Sim | Não | Não |

Toda conta nova começa como **Estudante**. O Administrador muda o perfil depois, na tela Usuários.

**O que você precisa.** Celular com o app **Expo Go** e o LabSto aberto nele (o README explica como), e internet para entrar e para gravar dados.

**Contas de teste.** Para conhecer o app sem criar conta, use as contas de teste de Administrador, Técnico e Estudante listadas no [README](../README.md#contas-de-acesso). Elas já vêm com locais, itens, empréstimos e histórico de exemplo.

---

## 2. Entrar, criar conta e recuperar a senha

### Criar conta

1. Na tela inicial, toque em **Criar conta**.
2. Preencha **Nome completo**, **E-mail** e **Senha**. A senha precisa ter pelo menos 8 caracteres, com 1 letra e 1 número; as regras ficam verdes conforme você digita.
3. Toque em **Criar conta**. Você já entra no app, com o perfil Estudante.

### Entrar

1. Informe **E-mail** e **Senha** e toque em **Entrar**.
2. Se o e-mail ou a senha estiverem errados, aparece "E-mail ou senha inválidos." (o app não diz qual dos dois, por segurança).
3. Você continua logado mesmo fechando o app. Para sair, use **Sair** no Perfil.

Se a conta foi desativada pelo Administrador, aparece "Conta desativada. Procure o responsável pelo laboratório."

### Recuperar a senha

1. Na tela de login, toque em **Esqueceu a senha?**.
2. Informe o e-mail da conta e toque em **Enviar código**.
3. Abra o e-mail do LabSto (confira também o spam) e copie o **código de 6 dígitos**. Ele vale por 1 hora.
4. No app, digite o código, a **nova senha** e a mesma senha em **Repita a nova senha**.
5. Toque em **Salvar nova senha**. Você já entra no app com a senha nova.

Se o código não chegar, espere o contador e toque em **Reenviar código**. Digitou o e-mail errado? Toque em **Trocar e-mail**.

---

## 3. Conhecendo o app

Na parte de baixo da tela ficam quatro abas:

| Aba | Para quê |
|---|---|
| **Painel** | Resumo do laboratório: vencidos, vencendo, empréstimos e movimentações recentes |
| **Inventário** | Lista de todos os itens, com busca e filtros |
| **Empréstimos** | Itens retirados que ainda não foram devolvidos |
| **Perfil** | Seus dados, alertas, notificação, locais, relatório, usuários e saída |

Em todas as listas:

- **Puxe a tela para baixo** para buscar no servidor o que mudou (por exemplo, o que outra pessoa cadastrou em outro celular).
- Enquanto carrega, aparece "Carregando..."; se der erro, aparece a mensagem e o botão **Tentar novamente**; lista vazia mostra uma explicação.

---

## 4. Painel

O Painel mostra cartões com números. **Toque num cartão** para ver a lista correspondente:

| Cartão | Abre |
|---|---|
| **Vencidos** | Inventário filtrado pelos itens vencidos |
| **Vencendo em até N dias** | Inventário filtrado pelos que vencem dentro do prazo do seu alerta (padrão: 30 dias) |
| **Devoluções atrasadas** | Empréstimos atrasados |
| **Abaixo do mínimo** | Itens com quantidade menor que o estoque mínimo |
| **Empréstimos em aberto** | Empréstimos ainda não devolvidos |
| **Itens no inventário** | Inventário completo |

Abaixo dos cartões ficam as **Movimentações recentes** (cadastros, retiradas, consumos, devoluções e edições).

---

## 5. Inventário e busca

1. Abra a aba **Inventário**.
2. Digite parte do nome em **Buscar por nome (ex.: etanol)**. Acentos e maiúsculas não importam.
3. Use os filtros para combinar a busca com o **tipo** (Reagente, Vidraria, Equipamento) e o **local**.
4. Cada item mostra a quantidade disponível e etiquetas de situação: **Vencido** (vermelho), **Vencendo** (amarelo), **Abaixo do mínimo** e **Emprestado**.
5. Toque num item para abrir o detalhe.

Quando você chega pelo Painel, o filtro do cartão aparece no topo da lista (por exemplo, "Vencidos"); toque no **x** dele para ver todos os itens.

---

## 6. Detalhe do item e dados do reagente

O detalhe mostra:

- tipo, nome, situação, **quantidade disponível** e quantidade **em empréstimo**;
- botão **Retirar** (e, para Administrador e Técnico, **Editar** e **Excluir**);
- **Informações**: local, validade, fabricante, concentração, lote, número CAS, estoque mínimo e observações;
- **Dados do reagente** (só para reagentes), vindos da base pública **PubChem**;
- **Empréstimos em aberto** do item, com o botão para registrar a devolução;
- **Histórico de movimentações**, do mais recente para o mais antigo. O histórico não pode ser alterado nem apagado por ninguém.

### Dados do reagente (PubChem)

Para reagentes, o app consulta a PubChem pelo **número CAS** (ou, sem CAS, pelo nome) e mostra:

- **Fórmula**, **massa molar** e **nome IUPAC**;
- a palavra de advertência **PERIGO** ou **ATENÇÃO**;
- os **pictogramas de perigo** com o nome em português (Inflamável, Corrosivo, Tóxico, Irritante ou nocivo...);
- o link **Ver na PubChem** e o botão **Atualizar**.

Situações possíveis:

| O que aparece | O que fazer |
|---|---|
| "Consultando a PubChem..." | Aguarde; o resto do detalhe já pode ser usado |
| "Composto não encontrado na PubChem. Informe o número CAS..." | Edite o item e preencha o **Número CAS** (está no rótulo do frasco). A PubChem usa nomes em inglês, então "Acetona" pode não ser encontrada, mas o CAS `67-64-1` é |
| "Não foi possível consultar a PubChem." | Sem internet ou PubChem fora do ar; toque em **Tentar novamente** |

O app guarda a consulta no celular por 30 dias: abrir o mesmo reagente de novo é instantâneo e funciona sem internet.

---

## 7. Cadastrar um item pela foto do rótulo

*Administrador e Técnico.* A IA lê o rótulo do reagente e preenche o formulário para você conferir.

1. Na aba **Inventário**, toque no botão **+** e escolha **Cadastro por foto**.
2. Na primeira vez, toque em **Permitir acesso à câmera** e aceite.
3. Enquadre o rótulo **dentro da moldura**, com boa luz e sem reflexo, e toque no botão redondo.
4. O app mostra só a parte que vai para a IA: "Esta é a parte que vai para a IA. O texto está legível?".
   - Se estiver ruim, toque em **Tirar outra**.
   - Se estiver bom, toque em **Ler rótulo**.
5. Aguarde a leitura (alguns segundos). Se demorar, você pode tocar em **Cancelar e preencher manualmente**.
6. O formulário abre com o aviso **Campos lidos do rótulo**. Os campos preenchidos pela IA ficam destacados: **confira cada um com o rótulo**, corrija o que for preciso e complete o resto (quantidade, unidade, local).
7. Toque em **Salvar no inventário**. Nada é gravado antes disso.

Se a leitura falhar (sem internet, rótulo ilegível, resposta fora do formato ou limite diário de 30 leituras atingido), o app avisa e abre o **formulário vazio** para o cadastro manual. Você nunca perde o cadastro por causa da IA.

Se você negar a câmera, a tela explica o motivo e oferece **Abrir configurações** e **Cadastrar manualmente**.

---

## 8. Cadastrar um item manualmente

*Administrador e Técnico.*

1. Na aba **Inventário**, toque em **+** e escolha **Cadastro manual**.
2. Escolha o **Tipo de material**: Reagente, Vidraria ou Equipamento.
3. Preencha os campos. Os obrigatórios têm **\***:
   - **Nome do item / descrição**;
   - **Quantidade** e **Unidade** (frasco, litro, unidade, caixa);
   - **Local onde fica guardado** (cadastre os locais antes, seção 11);
   - **Data de validade** (obrigatória para reagentes);
   - opcionais: fabricante, concentração, lote, **número CAS** (no formato `67-64-1`), estoque mínimo e observações.
4. Toque em **Salvar no inventário**.

Campos com erro ficam destacados com a explicação logo abaixo. Se já existir um item com o mesmo nome e o mesmo fabricante, o app avisa **Possível item duplicado** e oferece **Ver item existente** ou **Salvar mesmo assim**.

---

## 9. Editar e excluir um item

*Administrador e Técnico.*

- **Editar:** abra o item, toque em **Editar**, altere os campos e toque em **Salvar alterações**. A edição fica registrada no histórico, com os campos alterados.
- **Excluir:** abra o item, toque em **Excluir** e confirme. O item some do inventário, mas o histórico dele é mantido. Um item com empréstimo em aberto não pode ser excluído: registre a devolução antes.

---

## 10. Retirada, consumo e devolução

*Todos os perfis.*

### Retirada (empréstimo)

1. Abra o item e toque em **Retirar**.
2. Em **Tipo de registro**, deixe **Empréstimo** (para reagentes, aparece também a opção Consumo).
3. Informe a **quantidade** (os botões − e + ajudam), a **Finalidade** (Aula prática, Pesquisa IC, Análise de rotina) e a **Data prevista de devolução** (atalhos: Hoje, +1 dia, +7 dias, +15 dias).
4. Toque em **Confirmar retirada**.

Se a quantidade for maior que o saldo, o erro aparece no campo, com a quantidade disponível. Item sem saldo mostra o botão **Sem saldo para retirada**.

### Consumo (reagentes)

Para reagente que é usado e não volta: em **Tipo de registro**, escolha **Consumo**, informe a quantidade e a finalidade e toque em **Registrar consumo**. O consumo dá baixa na quantidade, sem empréstimo e sem devolução.

### Devolução

1. Abra a aba **Empréstimos** (ou o detalhe do item, na seção Empréstimos em aberto).
2. Use os filtros **Em aberto**, **Atrasados** e **Meus**.
3. No empréstimo, toque em **Registrar devolução** e confirme. A quantidade volta ao saldo do item.

Qualquer pessoa pode registrar a devolução de um empréstimo, inclusive de outra pessoa (por exemplo, o técnico que recebe o material). O histórico registra quem fez.

---

## 11. Locais

Os locais seguem a ordem **Sala › Armário › Prateleira** (só a sala é obrigatória).

1. No **Perfil**, toque em **Locais**.
2. *Administrador e Técnico:* toque em **Novo local**, preencha **Sala**, **Armário** e **Prateleira** e toque em **Salvar local**.
3. Para editar, toque no ícone de lápis do local; para excluir, no ícone de lixeira. Um local com itens não pode ser excluído: mova os itens antes. Ao renomear um local, todos os itens dele mostram o nome novo.

---

## 12. Perfil: alertas e notificação diária

### Prazo do alerta de validade

1. No **Perfil**, em **Alertas de validade**, informe com quantos dias de antecedência quer ser avisado (de 7 a 180; atalhos de 15, 30, 60 e 90 dias).
2. Toque em **Salvar prazo**. O cartão "Vencendo" do Painel passa a usar esse prazo.

### Notificação diária

1. Ligue **Notificação diária**.
2. O celular pede permissão para notificações: toque em **Permitir**.
3. Todo dia, **às 8h**, chega um resumo como: "1 item vencido, 2 itens vencem em até 30 dias e 1 devolução atrasada." Nos dias sem nada a avisar, não chega notificação.

Se você negar a permissão, a opção continua desligada e o app mostra o motivo e o botão **Abrir configurações**, para liberar as notificações do Expo Go. Os alertas continuam no Painel de qualquer jeito.

O app agenda os avisos dos próximos 7 dias e refaz a agenda sempre que é aberto. Se ficar mais de uma semana sem abrir o app, as notificações param até a próxima abertura.

---

## 13. Relatório do inventário em PDF

*Administrador e Técnico.*

1. No **Perfil**, toque em **Relatório do inventário**.
2. Confira o relatório na tela:
   - totais (itens, vencidos, vencendo, abaixo do mínimo, empréstimos abertos, devoluções atrasadas);
   - itens agrupados por **local**, com quantidade, validade e situação de cada um;
   - devoluções atrasadas, com quem retirou e há quantos dias.
3. Toque no **ícone de compartilhar**, no topo da tela (ou em **Compartilhar em PDF**, no fim).
4. O app gera o PDF `LabSto-inventario-AAAA-MM-DD.pdf` e abre o menu do celular: envie por WhatsApp, e-mail, salve no Drive etc.

O relatório usa os dados da última sincronização. Puxe a tela para baixo antes de compartilhar para garantir os dados mais recentes.

---

## 14. Usuários (Administrador)

1. No **Perfil**, toque em **Usuários**.
2. Para cada conta, escolha o perfil: **Administrador**, **Técnico** ou **Estudante**. A mudança vale no próximo acesso da pessoa.
3. Use o interruptor **Conta ativa** para **desativar** uma conta. A pessoa não consegue mais entrar; o histórico dela continua. Para reativar, ligue o interruptor de novo.

Você não pode alterar o próprio perfil nem desativar a própria conta (para o laboratório nunca ficar sem Administrador).

---

## 15. Sem internet

- As listas, o Painel e o detalhe dos itens continuam abrindo, com a última cópia guardada no celular.
- Os dados da PubChem já consultados também continuam aparecendo.
- **Gravar não funciona sem internet** (cadastrar, editar, retirar, devolver): o app mostra "Sem conexão com o servidor. Verifique a internet e tente novamente." Nada é gravado pela metade.
- Ao voltar a internet, puxe a lista para baixo para atualizar.

---

## 16. Perguntas frequentes

**Não vejo o botão + no Inventário nem as opções de editar.**
Sua conta é Estudante. Peça ao Administrador para mudar o seu perfil.

**A IA preencheu um campo errado.**
Os campos da IA são só sugestões: corrija antes de salvar. Fotos com o rótulo inteiro dentro da moldura, boa luz e sem reflexo dão os melhores resultados.

**"Limite de 30 leituras de rótulo por dia atingido."**
Cada conta pode usar a leitura do rótulo 30 vezes por dia. Cadastre manualmente ou espere o dia seguinte.

**O código de recuperação não chegou.**
Confira o spam, espere 1 minuto e toque em **Reenviar código**. Confira se digitou o e-mail da conta.

**Outra pessoa cadastrou um item e ele não aparece no meu celular.**
Puxe a lista para baixo para sincronizar.

**Saí da conta e os dados sumiram do celular.**
É proposital: ao sair, o app apaga a cópia local por segurança. Ao entrar de novo, os dados voltam do servidor.
