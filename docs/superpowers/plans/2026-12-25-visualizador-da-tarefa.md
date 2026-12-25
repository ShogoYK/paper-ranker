# Visualizador da tarefa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um clique numa tarefa abre uma janela no modo ver, com tudo sobre ela. Editar troca para o formulário na mesma janela, e Salvar ou Cancelar voltam ao modo ver.

**Architecture:** o `TaskDialog` se divide numa moldura (`TaskDialogFrame`: `Dialog` + `DialogContent` com as classes de hoje) e no conteúdo do formulário (`TaskForm`). Uma janela nova, `TaskWindow`, monta a moldura uma vez e troca só o conteúdo entre `TaskView` (leitura) e `TaskForm`, então nada abre nem fecha. O `DialogsProvider` ganha `view(id)`. Todos os pontos de clique (linhas, bloco, cartão, tabela) chamam `view(id)`; "Editar" no menu ⋯ continua chamando `edit(id)`.

**Tech Stack:** React 19, TypeScript, Radix Dialog (shadcn), Tailwind 4, Vitest + Testing Library (`renderApp`, `mockIPC`).

**Spec:** `docs/superpowers/specs/2026-12-25-visualizador-da-tarefa-design.md`. Mock, a fonte da verdade visual: `docs/superpowers/mocks/tarefa.html` / `tarefa.png`. Leia também `.agents/ui.md`.

## Global Constraints

- Código sem comentários; identificadores em inglês, textos da interface em pt-BR (`CLAUDE.md`).
- A UI só exibe o `Snapshot`: valores efetivos, origem da herança, `queuePosition` e status vêm do core. Sem mudança no core nem nas fixtures.
- Os significados dos níveis ficam numa lista só, em `ui/api/types.ts`.
- Testes rodam com `TZ=America/Sao_Paulo` e a data fixada em 21/12/2026: `createdAt` `2026-12-21T08:01:00Z` aparece como `21/12/2026 05:01`.
- Testes pela interface pública (`renderApp`, papéis e textos), nunca pelo estado interno.
- Gate de cada tarefa: `npm run check` com saída 0 e zero avisos (`.agents/build-and-test.md`).
- Textos exatos: vazio `—`; prazo `Sexta 25/12/2026`; herança `herdada de <título> · própria: <n>`; rodapé `Pendente · nº 2 na fila · criada em 21/12/2026 05:01`; botões `Editar`, `Fechar`.

## Review Focus

1. **Clique duplo pelo título:** o título é um botão dentro de uma linha que também abre a janela. Um clique deve abrir **uma** janela. Teste na Task 4.
2. **Clique dentro de um portal:** escolher "Excluir" no menu ⋯ de uma linha da Recomendação borbulha pela árvore do React até a linha. Deve abrir só a confirmação. Teste na Task 4.
3. **Ícone do artigo numa linha:** abre o artigo e não a janela. Teste na Task 4.
4. **Esc com a lista de tags aberta no modo editar:** fecha só a lista e continua editando. Não volta ao modo ver. Teste na Task 3.
5. **Notas longas:** a janela inteira rola, sem caixa com rolagem própria (o jsdom não mede layout). Conferido no app real na Task 5.

---

### Task 1: Textos do cartão (prazo por extenso, significados, rodapé)

**Files:**
- Modify: `ui/format.ts`, `ui/api/types.ts`, `ui/form/TaskDialog.tsx` (importa os significados de `types.ts`)
- Create: `ui/form/taskFacts.ts`
- Test: `ui/format.test.ts` (crie se não existir), `ui/form/taskFacts.test.ts`

**Interfaces:**
- Produces:
  - `formatFullDeadline(isoDate: string): string` em `format.ts`. Os dias da semana: `Domingo, Segunda, Terça, Quarta, Quinta, Sexta, Sábado`. Monta a data local pelas partes, como `formatDeadline`, nunca `new Date("AAAA-MM-DD")`.
  - `URGENCY_MEANINGS: Record<UrgencyLevel, string>` e `DIFFICULTY_MEANINGS: Record<DifficultyLevel, string>`, exportados de `api/types.ts`, com os textos de hoje (saem do `TaskDialog.tsx`).
  - `taskFooter(ranked: RankedTask): string` em `taskFacts.ts`.
  - `inheritedFrom(value: number, source: TaskId | null, own: number, titleOf: (id: TaskId) => string): string | null` em `taskFacts.ts`. Devolve `null` sem origem.

- [ ] **Step 1: Escreva os testes que falham**

```ts
test("formatFullDeadline writes the weekday in full", () => {
  expect(formatFullDeadline("2026-12-25")).toBe("Sexta 25/12/2026");
  expect(formatFullDeadline("2027-01-03")).toBe("Domingo 03/01/2027");
});

test("taskFooter", () => {
  const find = (s: Snapshot, title: string) => allTasks(s).find((r) => r.task.title === title)!;
  expect(taskFooter(find(monday, "Artigo 1"))).toBe("Pendente · nº 2 na fila · criada em 21/12/2026 05:01");
  expect(taskFooter(find(monday, "Curiosidade Foucault"))).toBe("Pendente · fora da fila · criada em 21/12/2026 05:05");
  expect(taskFooter(find(monday, "Fichamento antigo"))).toBe("Concluída em 21/12/2026 05:50 · criada em 21/12/2026 05:06");
  expect(taskFooter(find(mondayTwoStarted, "Assunto X"))).toBe("Em andamento · criada em 21/12/2026 05:03");
});

test("inheritedFrom names the source and the own value", () => {
  const titles = titleOf(monday);
  const paralelo = allTasks(monday).find((r) => r.task.title === "Artigo paralelo 1")!;
  expect(inheritedFrom(paralelo.effective.urgency, paralelo.effective.urgencySource, paralelo.task.urgency, titles)).toBe("herdada de Artigo 1 · própria: 1");
  expect(inheritedFrom(5, null, 5, titles)).toBeNull();
});
```

- [ ] **Step 2:** `npx vitest run ui/format.test.ts ui/form/taskFacts.test.ts` → FAIL (funções não existem).
- [ ] **Step 3: Implemente.** Regra do rodapé, nesta ordem, juntando com ` · `:
  - status `pending`: `Pendente`, depois `nº <n> na fila` se `queuePosition !== null`, ou `fora da fila` se `isExtra(task)`;
  - `inProgress`: `Em andamento`;
  - `done`: `Concluída em <formatDateTime(completedAt)>`;
  - por fim, sempre, `criada em <formatDateTime(createdAt)>`.

  Reuse `formatDateTime`, sem vírgula. O mock tem vírgula, e a Task 5 a tira do mock, porque a fonte única é `formatDateTime`.
- [ ] **Step 4:** os mesmos testes → PASS; `npm run check` → saída 0.
- [ ] **Step 5:** `git commit -m "feat(ui): textos do visualizador da tarefa"`

---

### Task 2: Dividir o `TaskDialog` em moldura e formulário (sem mudar comportamento)

**Files:**
- Create: `ui/form/TaskDialogFrame.tsx`, `ui/form/TaskForm.tsx`
- Modify: `ui/form/TaskDialog.tsx` (fica só a composição), `ui/form/MoreDetails.tsx` (exporta a classe da caixa)

**Interfaces:**
- Produces:
  - `TaskDialogFrame({ onDismiss, children }: { onDismiss(): void; children: ReactNode })`: o `<Dialog open onOpenChange={(o) => !o && onDismiss()}>` e o `DialogContent` com as classes de hoje (`max-h-[90vh] … overflow-y-auto … sm:max-w-[560px]`, `showCloseButton={false}`, `aria-describedby={undefined}`). É a única fonte da largura, do limite de altura e da rolagem.
  - `TaskForm({ task, detailsInitiallyOpen, onSaved, onCancel }: { task: Task | null; detailsInitiallyOpen: boolean; onSaved(): void; onCancel(): void })`: o `DialogHeader` ("Nova tarefa"/"Editar tarefa") e o `<form>` de hoje. O "fechado durante a checagem do artigo" passa a valer quando o formulário é cancelado **ou desmontado**: um ref zerado no cleanup de um `useEffect`, além do Cancelar.
  - `TaskDialog({ task, onClose })` mantém a assinatura e vira `<TaskDialogFrame onDismiss={onClose}><TaskForm task={task} detailsInitiallyOpen={false} onSaved={onClose} onCancel={onClose} /></TaskDialogFrame>`.
  - `DETAILS_BOX: string` em `MoreDetails.tsx`: as classes da caixa aberta (`mt-2.5 flex flex-col gap-3.5 rounded-[10px] border border-muted bg-background px-3.5 pt-3 pb-3.5`), usadas pelo `MoreDetails` e, na Task 3, pelo modo ver.

- [ ] **Step 1:** `npx vitest run ui/form` → PASS antes de mexer (linha de base).
- [ ] **Step 2:** faça a divisão.
- [ ] **Step 3:** `npm run check` → saída 0, e nenhum teste alterado. Se um teste precisar mudar, a divisão mudou comportamento: refaça.
- [ ] **Step 4:** `git commit -m "refactor(ui): moldura e formulário da tarefa separados"`

---

### Task 3: `TaskView`, `TaskWindow` e `dialogs.view`, com a tabela como primeira entrada

**Files:**
- Create: `ui/form/TaskView.tsx`, `ui/form/TaskWindow.tsx`
- Modify: `ui/dialogs/DialogsProvider.tsx`, `ui/components/ArticleLink.tsx`, `ui/views/tasks/columns.tsx` e `ui/views/tasks/TasksView.tsx` (o título e a linha chamam `view`)
- Test: `ui/form/TaskWindow.test.tsx`. Ajuste os testes de `ui/form/TaskDialog.test.tsx` que hoje esperam o editor ao clicar no título ou na linha da tabela ("clicking a title in the table opens its editor", "clicking anywhere on a table row opens its editor…"): eles passam a esperar o modo ver.

**Interfaces:**
- Consumes: Task 1 (`formatFullDeadline`, `URGENCY_MEANINGS`, `taskFooter`, `inheritedFrom`), Task 2 (`TaskDialogFrame`, `TaskForm`, `DETAILS_BOX`).
- Produces:
  - `Dialogs.view(id: TaskId): void`; `OpenDialog` ganha `{ kind: "view"; id: TaskId }`, renderizado como `<TaskWindow key={id} ranked={target} onClose={close} />`. O alvo some do retrato → nada renderiza (como `edit`).
  - `TaskWindow({ ranked, onClose }: { ranked: RankedTask; onClose(): void })`: estado local `mode: "view" | "edit"`. Usa uma só `TaskDialogFrame`, cujo `onDismiss` fecha no modo ver e volta ao ver no modo editar (Esc e clique fora agem como Cancelar). No editar, renderiza `<TaskForm task={ranked.task} detailsInitiallyOpen onSaved={toView} onCancel={toView} />`. Ao voltar ao ver, o foco vai para o botão Editar.
  - `TaskView({ ranked, onEdit, onClose })`: o `DialogTitle` é o título da tarefa, com o botão `Editar` (ícone `Pencil` do lucide) à direita. Os campos ficam numa `<dl>`, cada um com `<dt id>` e `<dd aria-labelledby>`, na ordem do mock: Urgência e Importância (em duas colunas), Pré-requisitos, Notas, Artigo, Tags e, sob o separador "Mais detalhes" (sem botão), a caixa `DETAILS_BOX` com Dificuldade, Páginas, Tempo estimado e Prazo. No rodapé, `taskFooter` à esquerda e `Fechar` à direita. Cada `<dd>` tem a caixa de um `Input` (mesma altura mínima e mesmo padding horizontal de `components/ui/input.tsx`), com borda transparente e sem fundo, para o texto ficar no mesmo lugar ao trocar de modo.
  - `ArticleAddressButton({ ranked })` em `ArticleLink.tsx`: o endereço como link (cor `text-brand`, sublinhado), com o mesmo `useOpenArticle`, nome acessível igual ao endereço e `stopPropagation`.
- Valores (do spec): urgência com `URGENCY_MEANINGS` ao lado, ou `inheritedFrom(...)` quando herdada (o texto de herança substitui o significado); importância só a etiqueta, ou a herança; etiquetas pelos `UrgencyBadge`/`ImportanceBadge` de hoje. Pré-requisitos são etiquetas com `prerequisiteLabelOf`, sem ✕. Notas com `FormattedNotes`, `whitespace-pre-line wrap-anywhere`. Tags por `TagBadges` com `tagsOfTask`, que já põe a Extra primeiro. Dificuldade e páginas só o número; tempo com `formatMinutes`; prazo com `formatFullDeadline`; vazio `—`.

- [ ] **Step 1: Escreva os testes que falham** (`TaskWindow.test.tsx`; `openView(title, snapshot = monday)` vai à aba Tarefas e clica no botão do título; `value(name)` = `within(dialog).getByRole("definition", { name })`):
  - `opens in view mode with every value and no inputs`: dialog `"Artigo 1"`. `value("Urgência")` contém `"U5"` e `"urgente imediato"`. `value("Pré-requisitos")` = `"Artigo paralelo 1"`. `value("Notas")` contém o `<strong>` `"caderno"`. `value("Artigo")` tem o botão `"C:\\Users\\Shogo\\Downloads\\artigo-1.pdf"`. `value("Tags")` = `"FichamentoMetodologiaSociologia"`. `value("Dificuldade")` = `"3"`. `value("Páginas")` = `"30"`. `value("Tempo estimado")` = `"—"`. `value("Prazo")` = `"Sexta 25/12/2026"`. O texto do rodapé = `"Pendente · nº 2 na fila · criada em 21/12/2026 05:01"`. `queryAllByRole("textbox")` vazio.
  - `inherited values show source and own value`: `"Artigo paralelo 1"`, `value("Urgência")` contém `"herdada de Artigo 1 · própria: 1"`, `value("Importância")` contém `"herdada de Artigo 1 · própria: 3"`.
  - `Conhecimento extra is the first tag, without a row of its own`: `"Curiosidade Foucault"`, a primeira etiqueta de `value("Tags")` = `"Conhecimento extra"`, `queryByRole("definition", { name: "Conhecimento extra" })` nulo, `value("Notas")` = `"—"`.
  - `Editar switches in place to the form with details open`: guarde `getByRole("dialog")`; clique em Editar; o mesmo nó agora se chama `"Editar tarefa"`, `getByLabelText("Título")` tem o valor `"Artigo 1"` e o botão "Mais detalhes" tem `aria-expanded="true"`.
  - `Salvar returns to view with the saved values`: `update_task` devolve `monday` com o título de Artigo 1 trocado para `"Artigo 1 revisado"` (`structuredClone`). Depois de Salvar, o dialog se chama `"Artigo 1 revisado"`, não há textbox e há um `update_task` em `calls`.
  - `Cancelar and Esc return to view without saving; Esc in view closes`: nenhum `update_task`.
  - `a refusal keeps the form open with the message`: `update_task` lança `"O título não pode ficar vazio."`; o dialog continua `"Editar tarefa"` e mostra a mensagem.
  - `Esc with the tag list open closes only the list` (Review Focus 4): no modo editar, foque o campo Tags, `{Escape}`, e o dialog continua `"Editar tarefa"`.
  - `Fechar closes the window`.
  - `the article address opens the article`: clicar chama `open_article` com o id de Artigo 1.
  - `Editar in the ⋯ menu still opens the form directly, and Salvar closes it`: com `update_task: () => monday`, depois de Salvar `queryByRole("dialog")` é nulo.
- [ ] **Step 2:** `npx vitest run ui/form/TaskWindow.test.tsx` → FAIL.
- [ ] **Step 3:** implemente as Interfaces acima. Na tabela, `onEdit` vira `onView` (`dialogs.view`) no botão do título e no clique da linha.
- [ ] **Step 4:** `npm run check` → saída 0.
- [ ] **Step 5:** `git commit -m "feat(ui): janela da tarefa com modos ver e editar"`

---

### Task 4: Abrir a janela pela Recomendação

**Files:**
- Create: `ui/components/TaskTitleButton.tsx`, `ui/components/opensTask.ts`
- Modify: `ui/views/recommendation/TaskRow.tsx`, `ui/views/recommendation/TaskSummary.tsx`, `ui/views/recommendation/NextBlock.tsx`, `ui/views/recommendation/InProgressDeck.tsx`, `ui/views/tasks/TasksView.tsx` (usa `opensTask` no lugar de `editUnlessInteractive`)
- Test: `ui/views/RecommendationView.test.tsx`

**Interfaces:**
- Consumes: `useDialogs().view` (Task 3).
- Produces:
  - `opensTask(event: MouseEvent<HTMLElement>): boolean`: verdadeiro só se o alvo está no DOM de `currentTarget` (fora de portais) e não está dentro de `button` nem de `a`. É a fonte única dessa regra para as linhas, o bloco, o cartão e a tabela.
  - `TaskTitleButton({ ranked, className }: { ranked: RankedTask; className?: string })`: `<button type="button">` com o título, que chama `dialogs.view(id)`. É o caminho pelo teclado. Ele fica dentro do `<h3>` de `TaskRow` e de `TaskSummary` (o heading continua com o nome do título).
  - O `<article data-task>` de `TaskRow`, o do bloco "Próxima tarefa" e o cartão da frente do baralho ganham `onClick={(e) => opensTask(e) && dialogs.view(id)}` e `cursor-pointer`. Em `TaskRow`, isso se soma ao `rowProps.onClick()` do `useRowReveal`, como a tabela já faz. As bordas do baralho são botões: continuam só trazendo a carta para a frente.

- [ ] **Step 1: Escreva os testes que falham:**
  - `clicking a Depois row opens the task in view mode`: clique no `[data-row-note]` da linha Artigo 1 (fora de qualquer botão); `findByRole("dialog", { name: "Artigo 1" })`.
  - `clicking the Próxima tarefa block opens it`: clique no texto das notas ou dos atributos do bloco → dialog `"Artigo paralelo 1"`.
  - `clicking the front card of the deck opens it; an edge only brings it forward`: com `mondayTwoStarted`, clicar numa borda não abre dialog; clicar no corpo do cartão da frente abre a tarefa da frente.
  - `a done task opens from Concluídas`: abra "Concluídas (1)" e clique em Fichamento antigo; o rodapé contém `"Concluída em 21/12/2026 05:50"`.
  - `the title button opens by keyboard`: foque o botão "Artigo 1" da linha, `{Enter}`, e `findAllByRole("dialog")` tem tamanho 1 (Review Focus 1, também com `user.click` no botão).
  - `row buttons and the ⋯ menu do not open the window` (Review Focus 2 e 3): Concluir na linha chama `complete_task` sem dialog; "Excluir" pelo `chooseFromTaskMenu` abre só o `alertdialog`; o ícone do artigo chama `open_article` sem dialog.
- [ ] **Step 2:** `npx vitest run ui/views/RecommendationView.test.tsx` → FAIL.
- [ ] **Step 3:** implemente.
- [ ] **Step 4:** `npm run check` → saída 0.
- [ ] **Step 5:** `git commit -m "feat(ui): clicar numa tarefa abre a janela da tarefa"`

---

### Task 5: Docs, mock e conferência no app real

**Files:**
- Modify:
  - `docs/superpowers/specs/2026-12-19-paper-ranker-design.md`, seção 5: "Clicar no título abre a edição" passa a "clicar numa tarefa abre a janela da tarefa (modo ver), com Editar no topo; regras no design do visualizador". Na seção 13, uma linha datada em "Onde paramos".
  - `.agents/ui.md`:
    - a linha `form/` da tabela de pastas (`TaskDialogFrame`, `TaskForm`, `TaskWindow`, `TaskView`, `taskFacts.ts`);
    - a linha `dialogs/` (`view`);
    - uma seção "Janela da tarefa" com o que já mordeu: uma só moldura, Esc e clique fora voltam ao ver no modo editar, `opensTask`;
    - o item da tabela "A linha abre o editor…", que passa a abrir a janela.
  - `docs/superpowers/mocks/tarefa.html` e `.png`: o rodapé perde a vírgula (`21/12/2026 05:01`), para seguir `formatDateTime`. Regere o PNG com o Edge headless, a 1250 px de largura.
  - No design do visualizador, troque o item "A transição da altura…" pela decisão tomada: troca instantânea, sem animar a altura.

- [ ] **Step 1:** atualize os docs e o mock.
- [ ] **Step 2: App real** (`.agents/ui.md`, "Conferir no app real"; guarde o banco antes e devolva depois). Importe `crates/pr-core/tests/fixtures/backup-v1.json` e, a 1280 px, nos dois temas, confira:
  - a janela de Artigo 1 contra `tarefa.png`;
  - Editar troca sem piscar;
  - Salvar volta ao ver com o valor novo;
  - uma tarefa com notas de umas 80 linhas: a janela inteira rola até o rodapé, e não há rolagem só nas notas (Review Focus 5).

  Anote o que divergir do mock e corrija antes de seguir.
- [ ] **Step 3:** `npm run check` → saída 0.
- [ ] **Step 4:** revisor frio da branch (spec, mock, lista de arquivos alterados, regras do `CLAUDE.md`); corrija os achados.
- [ ] **Step 5:** `git commit -m "docs: visualizador da tarefa nos docs e no mock"`
