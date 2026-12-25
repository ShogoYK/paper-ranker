# Visualizador da tarefa (ver e editar)

Aprovado pelo usuário em 2026-12-25. Mock aprovado, que é a fonte da verdade visual: `docs/superpowers/mocks/tarefa.html` (PNG ao lado).

## Intenção

Ver tudo sobre uma tarefa num lugar só, sem cair direto no formulário e sem o risco de mudar algo sem querer. A pessoa só edita quando pede, e a passagem de ver para editar deve ser imperceptível: a mesma janela, com os mesmos campos nos mesmos lugares.

## O que muda para quem usa

- Clicar numa tarefa abre a janela **no modo ver**. Vale para as linhas de Depois, Conhecimento extra e Concluídas, para o bloco "Próxima tarefa" e o cartão da frente do baralho em andamento, e para as linhas da tabela de Tarefas. Hoje esse clique abre o formulário de edição. Os botões e o ícone do artigo continuam sem abrir a janela, e a borda do baralho continua só trazendo a carta de trás para a frente.
- O modo ver tem a moldura, a largura (560 px) e a ordem de campos do formulário, com "Mais detalhes" sempre aberto. O nome da tarefa é o título da janela, e o botão **Editar** (lápis) fica à direita dele.
- **Editar** troca para o formulário na mesma janela, sem fechar nem reabrir, com "Mais detalhes" aberto. **Salvar** grava e volta ao modo ver com os valores novos. **Cancelar** volta ao modo ver sem gravar. Uma recusa do core mantém o modo editar com a mensagem, como hoje.
- "Editar" no menu ⋯ e "+ Nova tarefa" continuam abrindo o formulário direto, como hoje: Salvar fecha a janela.

## Como cada valor aparece no modo ver

- Cada valor fica na mesma caixa que o campo ocupa no formulário, sem borda e sem fundo. Assim, ao entrar em edição, o texto fica onde está e só as caixas aparecem.
- Campo vazio: "—".
- Urgência e importância: a etiqueta efetiva (a mesma do resto do app). A urgência leva o significado ao lado ("urgente imediato"), o mesmo texto do formulário. A importância não tem significado no app e mostra só a etiqueta. Um valor herdado mostra "herdada de <origem> · própria: <n>", porque o formulário edita o valor próprio.
- Pré-requisitos: etiquetas sem o ✕, com o rótulo de concluído que o app já usa.
- Notas: inteiras, com negrito e itálico.
- Artigo: ícone e endereço como link, que abre o arquivo ou o link (o mesmo `useOpenArticle`).
- Tags: pílulas na ordem pt-BR, com **Conhecimento extra sempre primeiro**. A Extra não tem linha própria no modo ver. No modo editar, ela continua sendo a caixa de seleção do formulário.
- Dificuldade: só o número. Páginas: o número. Tempo estimado: o formato do resto do app (`~4h`, `~40min`). Prazo: dia da semana por extenso, com a inicial maiúscula, e a data completa ("Sexta 25/12/2026"). Esse formato vale só nesta janela: linhas e tabela continuam com "sex 25/12".
- Rodapé, no lugar de Cancelar/Salvar: à esquerda, status, posição na fila ("nº 2 na fila"; para extras, "fora da fila"; nada para em andamento e concluídas), "concluída em" quando houver, e "criada em DD/MM/AAAA HH:MM" no horário local (o formato de `formatDateTime`). À direita, o botão **Fechar**. Esc e clique fora também fecham.

## Altura

As notas nunca ficam numa caixa com rolagem própria. A janela cresce na vertical até 90% da altura da tela e, passando disso, a janela inteira rola, nos dois modos. É a regra atual do formulário (`max-h-[90vh] overflow-y-auto`). Título e rodapé rolam junto.

## Abordagens consideradas

- **A) Uma janela com dois modos** (escolhida pelo usuário). O formulário ganha um modo de leitura. Cada campo tem uma versão de leitura e uma de edição na mesma posição. A troca é imperceptível, e não há uma segunda lista de campos para manter em sincronia.
- **B) Duas janelas** (um visualizador novo e o formulário atual, trocadas com animação). O formulário não mudaria, mas a janela seria desmontada e montada de novo: o foco pula, as animações do Radix aparecem e as duas listas de campos podem se afastar com o tempo.
- **Descartada:** o formulário com os campos travados, só de leitura. Os campos continuariam com cara de campo, o oposto do pedido.

## Regras que continuam valendo

- A UI só exibe o retrato do core: valores efetivos, origem da herança, posição na fila e status vêm do `Snapshot`. Nada de novo no core: "criada em" e "concluída em" já estão no contrato.
- No modo editar, os campos de "Mais detalhes" continuam sempre montados (o `badInput` da data digitada pela metade).
- Uma tarefa excluída ou sumida do retrato enquanto a janela está aberta fecha a janela.

## Não metas

- Listar as tarefas que dependem desta, porque precisaria de uma leitura nova no core.
- Ações de status (Começar, Concluir…) ou Excluir dentro da janela.
- Mudar o formato do prazo fora desta janela.

## Fica para quem constrói

- Como dividir o `TaskDialog` em peças de leitura e edição, e onde mora o estado do modo (`DialogsProvider` ou a própria janela).
- A transição da altura ao trocar de modo (o modo editar tem o campo Título e é mais alto). Decidido na execução: troca instantânea, sem animar a altura; a janela segue centralizada.
- Para onde vai o foco ao trocar de modo: na ida, o primeiro campo, como no formulário de hoje; na volta, o botão Editar.
- Quais testes de hoje, que esperam o formulário ao clicar na linha, passam a esperar o modo ver.
- Atualizar o spec principal (seção 5, "Clicar no título abre a edição") e o `.agents/ui.md` quando o comportamento mudar.
