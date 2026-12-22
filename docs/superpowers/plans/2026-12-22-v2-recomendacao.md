# V2 — Recomendação: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a visão Recomendação no layout "AB1": bloco escuro com a Próxima tarefa e, à direita, o baralho de tarefas em andamento; embaixo, os painéis Depois e Conhecimento extra; Editar e Excluir num menu ⋯ por tarefa.

**Architecture:** o bloco escuro é uma superfície CSS (`.hero-surface`) que troca as variáveis de cor dentro dele, para os componentes de sempre (botões, etiquetas, menu) ficarem legíveis sem variantes novas. A ordem do baralho é estado de sessão calculado por funções puras em `ui/views/recommendation/deck.ts`; a UI continua só exibindo o `Snapshot`. Fixtures novas com duas e três tarefas em andamento vêm do core, pelo `ui_contract.rs`.

**Tech Stack:** React 19, TypeScript, Tailwind 4, shadcn/ui (Radix DropdownMenu), Vitest + Testing Library, `lucide-react`; Rust só para gerar fixtures.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md`, seção 4.4 e itens V2 das seções 8 e 9. Spec principal: `docs/superpowers/specs/2026-12-19-paper-ranker-design.md`, seção 5.

## Global Constraints

- A UI só exibe o `Snapshot`. Fila, posição, ações de status (`actions`) e a ordem de `inProgress` vêm do core. A ordem do baralho é só de sessão e não é salva.
- Contraste WCAG AA nos dois temas, inclusive dentro do bloco escuro: 4,5:1 para texto, 3:1 para bordas e anel de foco. Todo par novo entra em `ui/theme/contrast.test.ts`.
- A lavanda é a única cor de destaque. Concluir é o botão em destaque (`variant="default"`).
- Fixtures nunca são escritas à mão: saem de `crates/pr-core/tests/ui_contract.rs` (`UPDATE_UI_FIXTURES=1`).
- `prefers-reduced-motion` continua respeitado; a troca do baralho é curta.
- Código sem comentários; identificadores em inglês; interface e docs em pt-BR.
- Gate: `npm run check` sem erros nem avisos.

## Review Focus

1. **Tarefa da frente do baralho é pausada ou concluída** com três em andamento: a que estava logo atrás assume a frente, e o contador vira "1 de 2". Teste na Task 4.
2. **Tarefa começada com o baralho já reordenado:** entra no fim da pilha e não rouba a frente. Teste na Task 4 (função pura e tela).
3. **Botões escondidos nas linhas e o teclado:** Tab numa linha de Depois mostra os botões dela (foco dentro da linha). Conferido no app real na Task 6, porque o jsdom não calcula `opacity`.
4. **Texto apagado, anel de foco e etiqueta de herança dentro do bloco escuro:** precisam passar no contraste nos dois temas. Teste na Task 1.
5. **Fila só com a Próxima** (nenhuma tarefa depois dela) e **nenhum extra:** o painel Depois some, sem cabeçalho vazio, e não há painel de extras. Teste na Task 5.

---

### Task 1: Superfície do bloco escuro

**Files:**
- Modify: `ui/styles.css`, `ui/theme/contrast.test.ts`

**Interfaces:**
- Produces: a classe `hero-surface`. Dentro dela, `--paper`, `--sheet`, `--ink`, `--ink-faded`, `--rule`, `--rule-soft` e `--lavender-text` são trocadas pelas versões do bloco, então `bg-card`, `text-foreground`, `text-muted-foreground`, `border`, `ring` e `text-brand` funcionam sem classe nova. Variáveis novas nos dois temas: `--graphite-faded`, `--graphite-rule`, `--graphite-soft`, `--graphite-raised`, `--graphite-lavender`.

- [ ] **Step 1: Write the failing test.** Em `contrast.test.ts`, acrescente pares medidos nos dois temas:
  - texto: `["graphite-faded", "graphite"]`, `["graphite-ink", "graphite-raised"]`, `["graphite-faded", "graphite-raised"]`, `["graphite-lavender", "graphite"]`, `["graphite-lavender", "graphite-raised"]`, `["graphite-ink", "graphite-soft"]`;
  - borda (3:1): `graphite-rule` sobre `graphite` e sobre `graphite-raised`.

  Acrescente também `test("o bloco escuro troca as cores de que os componentes dependem")`: o bloco `.hero-surface { … }` existe em `styles.css` e define `--paper`, `--sheet`, `--ink`, `--ink-faded`, `--rule`, `--rule-soft` e `--lavender-text`, cada um com `var(--graphite…)`.

- [ ] **Step 2: Run** `npx vitest run ui/theme/contrast.test.ts`. Expected: FAIL, porque as variáveis e o bloco não existem.

- [ ] **Step 3: Implement.** No Papel o bloco é grafite escuro (`--graphite #48433a`); no Escuro ele inverte e fica claro (`#cfc9bd`). `--graphite-raised` é o fundo dos cartões dentro do bloco, um degrau acima do bloco; `--graphite-lavender` é a lavanda de texto e anel legível sobre o bloco. O `.hero-surface` aplica `background: var(--graphite); color: var(--graphite-ink);` e troca `--paper`/`--sheet` → `--graphite`/`--graphite-raised`, `--ink` → `--graphite-ink`, `--ink-faded` → `--graphite-faded`, `--rule` → `--graphite-rule`, `--rule-soft` → `--graphite-soft`, `--lavender-text` → `--graphite-lavender`. Ajuste as cores até todos os pares passarem.

- [ ] **Step 4: Run** `npx vitest run ui/theme/contrast.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(ui): superfície do bloco escuro com contraste testado`.

---

### Task 2: Menu ⋯ de cada tarefa

**Files:**
- Create: `ui/components/TaskMenu.tsx`
- Modify: `ui/components/TaskActions.tsx`, `ui/components/components.test.tsx` e todo teste que clica em `Editar “…”` ou `Excluir “…”` (procure com `grep -rn "Editar “\|Excluir “" ui --include=*.test.tsx`)

**Interfaces:**
- Produces: `TaskMenu({ ranked }: { ranked: RankedTask }): JSX.Element`, um `Button variant="ghost" size="icon-sm"` com o ícone `Ellipsis` e `aria-label` `Mais ações para “<título>”`, que abre um `DropdownMenu` com os itens "Editar" e "Excluir". `TaskActions` passa a renderizar os botões de status (de `ranked.actions`) e depois o `TaskMenu`. Os dois itens chamam `dialogs.edit(id)` e `dialogs.confirmDelete(id)`. O gatilho fica desabilitado enquanto `library.busy`.
- Helper de teste novo em `ui/test/menu.ts`: `openTaskMenu(user, title): Promise<void>` e `chooseFromTaskMenu(user, title, item: "Editar" | "Excluir"): Promise<void>`.

- [ ] **Step 1: Change the tests first.**
  - `components.test.tsx`: a lista de botões de uma tarefa concluída passa a ser `["Reabrir “Fichamento antigo”", "Mais ações para “Fichamento antigo”"]`.
  - Novo: `"Editar e Excluir ficam no menu ⋯ da tarefa"`. Abrir o menu de "Artigo 1" mostra exatamente os `menuitem` "Editar" e "Excluir"; escolher "Editar" abre o diálogo "Editar tarefa" com o título "Artigo 1"; escolher "Excluir" abre o `alertdialog` "Excluir “Artigo 1”?".
  - Novo: `"não há botões Editar e Excluir soltos"`: nenhum `button` com nome começando por `Editar “` ou `Excluir “`.
  - Os testes que clicavam nos botões soltos passam a usar `chooseFromTaskMenu`. O que cada um verifica não muda.

- [ ] **Step 2: Run** `npm test`. Expected: FAIL nos testes alterados.

- [ ] **Step 3: Implement** `TaskMenu` e o novo `TaskActions`.

- [ ] **Step 4: Run** `npm test`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(ui): Editar e Excluir no menu ⋯ de cada tarefa`.

---

### Task 3: Bloco "Próxima tarefa" com Em andamento à direita

**Files:**
- Create: `ui/views/recommendation/NextBlock.tsx`, `ui/views/recommendation/TaskSummary.tsx`
- Modify: `ui/views/RecommendationView.tsx`, `ui/views/RecommendationView.test.tsx`

**Interfaces:**
- Consumes: `hero-surface` (Task 1), `TaskActions` com `TaskMenu` (Task 2).
- Produces:
  - `TaskSummary({ ranked, size, notes }: { ranked: RankedTask; size: "hero" | "card" | "row"; notes: "full" | "clamped" })`: título (Fraunces; `text-3xl` no `hero`, `text-lg` no `card`, `text-base` na `row`), `TaskAttributes` e as notas. Com `notes="clamped"`, as notas ficam em uma linha (`line-clamp-1`) e o elemento recebe `title` com o texto inteiro.
  - `NextBlock({ next, inProgressSlot }: { next: RankedTask | null; inProgressSlot: ReactNode | null })`: `<section className="hero-surface rounded-xl …" aria-labelledby="next-title">`. À esquerda, o rótulo `h2#next-title` "Próxima tarefa" e a tarefa (`size="hero"`, `notes="full"`) com `TaskActions`, ou o texto "A fila está vazia." quando `next` é `null`. À direita, separado por uma linha vertical, o `inProgressSlot`, que só aparece quando não é `null`; sem ele, a Próxima ocupa o bloco inteiro.
  - Nesta task, o `inProgressSlot` é uma `section` "Em andamento" com o cartão da primeira tarefa de `snapshot.inProgress` (`size="card"`, `notes="full"`, `TaskActions`). O baralho entra na Task 4.

- [ ] **Step 1: Change the tests first** em `RecommendationView.test.tsx`. A região passa a se chamar "Próxima tarefa", em vez de "Próxima" (mudança de texto prevista na seção 4.4):
  - `"a próxima tarefa abre o bloco, com a herança e as notas inteiras"`: com `monday`, a região "Próxima tarefa" tem o título "Artigo paralelo 1", o texto "U5 e I4 herdados de Artigo 1" e os botões "Começar" e "Concluir" da tarefa, e não há região "Em andamento".
  - `"a tarefa em andamento fica dentro do bloco, à direita da próxima"`: com `mondayRelatorioStarted`, a região "Em andamento" está dentro da região "Próxima tarefa" (`contains`), vem depois do título da Próxima no DOM, e mostra "Relatório mensal" com "Pausar" e "Concluir".
  - `"fila vazia com tarefa em andamento mostra o aviso no lugar da próxima"`: com `{ ...mondayRelatorioStarted, queue: [] }`, a região "Próxima tarefa" mostra "A fila está vazia." e continua contendo "Em andamento".
  - Os testes que já existiam (concluir promove a seguinte, pausar devolve à fila) passam a usar o nome novo da região.

- [ ] **Step 2: Run** `npx vitest run ui/views`. Expected: FAIL.

- [ ] **Step 3: Implement** `TaskSummary`, `NextBlock` e a montagem em `RecommendationView`. O layout é uma grade: Próxima mais larga, Em andamento com `w-80` à direita no tamanho da janela do app, e empilhado quando a janela é estreita (`md:`).

- [ ] **Step 4: Run** `npm test`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(ui): bloco Próxima tarefa com Em andamento à direita`.

---

### Task 4: Baralho de tarefas em andamento

**Files:**
- Create: `ui/views/recommendation/deck.ts`, `ui/views/recommendation/deck.test.ts`, `ui/views/recommendation/InProgressDeck.tsx`
- Modify: `crates/pr-core/tests/ui_contract.rs`, `ui/test/fixtures.ts`, `ui/views/RecommendationView.tsx`, `ui/views/RecommendationView.test.tsx`
- Generated: `ui/fixtures/monday-two-started.json`, `ui/fixtures/monday-three-started.json`

**Interfaces:**
- Produces, em `deck.ts` (funções puras sobre `TaskId[]`):
  - `reconcileDeck(previous: readonly TaskId[], inProgress: readonly TaskId[]): TaskId[]`: mantém a ordem de `previous` só com os IDs que ainda estão em `inProgress` e acrescenta no fim os novos, na ordem do core. Com `previous` vazio, devolve `inProgress`.
  - `bringToFront(order: readonly TaskId[], id: TaskId): TaskId[]`: troca `id` de lugar com o primeiro. Um `id` ausente devolve a ordem igual.
- Produces: `InProgressDeck({ tasks }: { tasks: RankedTask[] })` no `inProgressSlot` do `NextBlock`:
  - guarda a ordem em `useState` e a reconcilia com `reconcileDeck` a cada retrato novo;
  - cabeçalho `h2` "Em andamento" e, com mais de uma tarefa, o contador "1 de n" ao lado, fora do `h2`;
  - acima do cartão da frente, até duas bordas, das tarefas logo atrás dela (a 2ª fica mais perto do cartão), cada uma um `button` com o título visível e `aria-label` `Trazer “<título>” para a frente`;
  - o cartão da frente inteiro, com `TaskActions`.
  - A troca anima só a opacidade e a posição, em até 150 ms, e desliga com `prefers-reduced-motion`.
- Fixtures do core: `monday-two-started.json` (começadas "Relatório mensal" e depois "Assunto X") e `monday-three-started.json` (também "Assunto Y"). O teste Rust confere `titles(&s.in_progress)` na ordem que o core devolve, antes de gravar.
- `ui/test/fixtures.ts` exporta `mondayTwoStarted` e `mondayThreeStarted`.

- [ ] **Step 1: Write the failing tests.**
  - `ui_contract.rs`: `monday_with_two_started_matches_the_core` e `monday_with_three_started_matches_the_core`. Rode `cargo test -p pr-core --test ui_contract` e confira que falham por falta do arquivo. Depois gere com `UPDATE_UI_FIXTURES=1` e rode de novo sem a variável: PASS, com `git diff` mostrando só os dois arquivos novos.
  - `deck.test.ts`:
    - `reconcileDeck([], ["a","b"])` → `["a","b"]`;
    - `reconcileDeck(["b","a"], ["a","b"])` → `["b","a"]` (a troca da sessão sobrevive a um retrato novo);
    - `reconcileDeck(["b","a","c"], ["a","c"])` → `["a","c"]` (a da frente saiu, e a que estava logo atrás assume);
    - `reconcileDeck(["b","a"], ["a","b","c"])` → `["b","a","c"]` (a começada agora entra no fim);
    - `bringToFront(["a","b","c"], "c")` → `["c","b","a"]`;
    - `bringToFront(["a","b"], "z")` → `["a","b"]`.
  - `RecommendationView.test.tsx`:
    - `"com uma tarefa em andamento não há baralho"`: com `mondayRelatorioStarted`, não há botão `Trazer “…” para a frente` nem o texto "1 de".
    - `"com duas, a de trás aparece como borda acima e um clique a traz para a frente"`: com `mondayTwoStarted`, o contador é "1 de 2", e a borda `Trazer “<2ª>” para a frente` vem antes do cartão da frente no DOM. Clicar nela põe a 2ª no cartão da frente, e "Pausar" e "Concluir" passam a agir sobre ela: confira o `id` enviado em `pause_task`.
    - `"com três, o contador mostra 1 de 3 e há duas bordas"`.
    - `"pausar a da frente faz a de trás assumir"`: com `mondayThreeStarted`, depois de trazer a 3ª para a frente, pausar a da frente responde com `mondayTwoStarted`. A nova frente é a que estava logo atrás, e o contador é "1 de 2".
    - `"uma tarefa começada agora entra no fim da pilha"`: com `mondayTwoStarted`, traga a 2ª para a frente e comece "Assunto Y" pela linha da fila, respondendo com `mondayThreeStarted`. A frente continua a mesma, e "Assunto Y" é a borda mais distante.

- [ ] **Step 2: Run** `npx vitest run ui/views`. Expected: FAIL (`deck.ts` não existe).

- [ ] **Step 3: Implement** `deck.ts`, `InProgressDeck` e a troca no `RecommendationView`.

- [ ] **Step 4: Run** `npm test` e `cargo test -p pr-core --test ui_contract`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(ui): baralho de tarefas em andamento`.

---

### Task 5: Painéis Depois e Conhecimento extra, e Concluídas

**Files:**
- Create: `ui/views/recommendation/TaskRow.tsx`, `ui/views/recommendation/Panel.tsx`
- Modify: `ui/views/RecommendationView.tsx`, `ui/views/RecommendationView.test.tsx`

**Interfaces:**
- Consumes: `TaskSummary` (Task 3), `TaskActions` (Task 2).
- Produces:
  - `Panel({ title, children, className })`: `section` arredondada (`rounded-xl border bg-card`), com `aria-labelledby` no `h2` do título.
  - `TaskRow({ ranked, position }: { ranked: RankedTask; position?: number })`: `article data-task` com a posição (quando há), o `TaskSummary` (`size="row"`, `notes="clamped"`) e um contêiner de ações com `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100` (a linha é o `group`). O contêiner volta a ficar sempre visível sob `@media (hover: none)`.
  - Layout: o painel "Depois" (lista ordenada `aria-label="Fila"`, posições do core) e o painel "Conhecimento extra" lado a lado, com o de extras mais estreito. Sem extras, não há painel de extras, e "Depois" ocupa a largura toda. Sem tarefas depois da Próxima, não há painel "Depois".
  - "Concluídas (n)" continua um botão abaixo dos painéis, com `aria-expanded`, e abre um `Panel` "Concluídas" com `TaskRow`s.
  - Sem nenhuma tarefa: "Nenhuma tarefa ainda." e o botão "+ Nova tarefa", como hoje.

- [ ] **Step 1: Change and add tests.**
  - Os testes atuais de ordem da fila, atributos, Concluídas, notas e biblioteca vazia continuam e procuram os painéis pelo nome: região "Depois", região "Conhecimento extra", região "Concluídas".
  - `"Depois e Conhecimento extra ficam lado a lado"`: com `monday`, as duas regiões existem e têm o mesmo elemento pai.
  - `"sem extras, só o painel Depois"`: com `{ ...monday, extras: [] }`, não há região "Conhecimento extra".
  - `"fila só com a próxima não mostra o painel Depois"`: com `{ ...monday, queue: monday.queue.slice(0, 1) }`, não há região "Depois" nem lista "Fila".
  - `"as notas ficam em uma linha na lista, com o texto inteiro ao passar o mouse"`: a nota de "Artigo 1" no painel Depois tem `title` "Ler com o caderno ao lado".
  - `"cada linha mostra todos os atributos"`: "Artigo 1" mostra U5, I4, "~4h", "prazo: sex 25/12", "30 pág.", "dif. 3" e "pré-requisitos: Artigo paralelo 1".

- [ ] **Step 2: Run** `npx vitest run ui/views`. Expected: FAIL.

- [ ] **Step 3: Implement** `Panel`, `TaskRow` e a montagem.

- [ ] **Step 4: Run** `npm test`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(ui): painéis Depois e Conhecimento extra`.

---

### Task 6: App real, docs e fechamento da V2

**Files:**
- Modify: `.agents/ui.md`, `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 9), `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seção 13, uma linha)

- [ ] **Step 1: Run the gate:** `npm run check`. Expected: exit 0, sem avisos.

- [ ] **Step 2: Check the real app in both themes.** Siga `.agents/ui.md` ("Conferir no app real"): guarde o banco real, importe `crates/pr-core/tests/fixtures/backup-v1.json` pelo `invoke`, e confira por screenshot, no Papel e no Escuro:
  - a Recomendação mostra "Artigo paralelo 1" em "Próxima tarefa", e o painel Depois mostra Artigo 1 → Relatório mensal → Assunto X → Assunto Y;
  - comece "Relatório mensal" pela linha. Com duas em andamento, clique na borda de trás: ela vem para a frente, e "Pausar" age sobre ela;
  - com o mouse sobre uma linha de Depois, os botões aparecem (`getComputedStyle(...).opacity` é `"1"`); fora dela, somem (`"0"`). Tab até um botão da linha também os mostra;
  - o menu ⋯ de uma tarefa abre com Editar e Excluir;
  - nada fica ilegível dentro do bloco escuro.

  Devolva o banco real e remova a cópia prévia que a importação criou em `backups/`.

- [ ] **Step 3: Update docs.**
  - `.agents/ui.md`: na tabela de pastas, a linha de `views/` cita `recommendation/` (bloco, baralho, linhas, painéis); na seção "Tema", acrescente o `.hero-surface`; acrescente que a ordem do baralho é de sessão (`deck.ts`) e não vem do core nem é salva.
  - Na seção 9 do design, marque os itens da V2 com evidência e acrescente a linha datada em "Onde paramos". Na seção 13 do spec principal, uma linha com o ponteiro.

- [ ] **Step 4: Commit** `docs: V2 da interface concluída`.
