# Plano da V5 — Alinhar o app aos mocks (esboço)

> **Estado:** esboço mostrado ao usuário em 2026-12-23, ainda sem aprovação. Na próxima sessão, confirme o esboço com o usuário e então escreva o plano detalhado (skill writing-plans) neste mesmo arquivo, no lugar deste esboço.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seções 4, 7–9). **Referência visual:** `docs/superpowers/mocks/` (fonte da verdade de cada tela).

Referência de cada tarefa: o mock em `docs/superpowers/mocks/` e o PNG dele. O texto do design só cobre o que o mock não mostra. Core, banco e regra de ranqueamento não mudam; urgência continua 1, 3 e 5.

## Como executar
- Plano detalhado neste arquivo, uma tarefa por tela, cada uma com teste vermelho antes.
- Execução por subagentes, com revisor por tarefa que recebe o PNG do mock junto com o diff.
- Cada tarefa termina com screenshot do app real (CDP, exemplo de segunda-feira, 1250 px) ao lado do PNG, nos dois temas; diferença de layout, texto ou hierarquia reabre a tarefa.
- Commits pequenos na `main`; a tag `pre-redesign-ui` continua como ponto de volta, e crio `pre-v5` antes da primeira tarefa.

## Tarefas
1. **Barra:** "PAPER RANKER" em Inter caixa-alta com "RANKER" lavanda e espaço maior entre as palavras; abas como controle segmentado, sem sublinhado nem lavanda (`App.tsx`, `components/ui/tabs.tsx`).
2. **Recomendação — bloco:** rótulos em caixa-alta pequena; ações Concluir, Começar, ⋯; cartão em andamento compacto (`NextBlock`, `InProgressDeck`).
3. **Recomendação — listas:** linhas de uma altura com notas e "depois de …" cortados e atributos à direita; botões no lugar dos atributos com mouse ou foco (`TaskRow`, `TaskSummary`, `Panel`).
4. **Formulário — campos:** sem subtítulo; "Editar tarefa"; exemplos dentro dos campos; dica "fora da fila principal"; segmentos só com o número (significado no nome acessível); escolhido na cor do texto; Dificuldade sem "—", desmarcável clicando de novo (`TaskDialog`, `SegmentedChoice`).
5. **Formulário — pré-requisitos e Mais detalhes:** busca inline com etiquetas ✕ no lugar do botão; "Mais detalhes" listando os campos quando vazio; linha Dificuldade + Páginas estreito centralizado, depois Tempo + Prazo (`PrerequisitePicker`, `MoreDetails`, `details.ts`).
6. **Tarefas:** sem colunas Fila e Status; "Extra" vira "Tag" na coluna e no filtro; sem filtro de status e sem concluídas na tabela; títulos em Inter; filtros como pílulas com contador; botões das linhas só com mouse ou foco, numa coluna reservada (`columns.tsx`, `FilterBar`, `filters.ts`, `viewState.ts`).
7. **Diálogos:** título em Fraunces e confirmação em vermelho, conferidos contra o mock (`ConfirmDelete`, `ConfirmImport`).
8. **Fechamento:** `.agents/ui.md` atualizado, critérios da E3 no app real, revisor frio com os PNGs, progresso marcado e instalador gerado de novo.

## O que os testes precisam pegar (Review Focus)
- Estado salvo da visão Tarefas com o filtro de status ou ordenação por Fila/Status (de antes da V5): o app abre normalmente e cai no padrão.
- Tarefa com pré-requisito e notas na mesma linha: os dois aparecem, cortados, sem empurrar os atributos.
- Busca de pré-requisitos só pelo teclado: escolher, remover etiqueta com Backspace, e nunca oferecer a própria tarefa nem uma que criaria ciclo (a recusa continua vindo do core).
- Desmarcar a Dificuldade e salvar grava "sem dificuldade".
- Título longo sem espaço nas linhas de uma altura e na tabela: corta sem alargar a tela.
