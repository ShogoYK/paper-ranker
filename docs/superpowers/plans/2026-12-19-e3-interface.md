# E3: Interface — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A usuária abre o app e vê a Recomendação (em andamento, cartão "Próxima", fila, extras, concluídas) e a visão Tarefas (tabela com todos os atributos, ordenação, filtros, busca). Ela cria, edita, começa, pausa, conclui, reabre e exclui tarefas pela tela.

**Architecture:**
- A UI só exibe o `Snapshot` que os comandos Tauri da E2 devolvem. Ela não ordena a fila nem calcula herança, estimativa ou posição.
- O retrato fica num Context (`LibraryProvider`), atrás de um único hook (`useLibrary`). Cada ação chama um comando e troca o retrato inteiro pelo que voltou.
- **Contrato UI ↔ core por fixtures geradas pelo core:** um teste do `pr-core` serializa cenários fixos em `ui/fixtures/*.json` e falha se o JSON mudar. Os testes da UI usam essas fixtures com `mockIPC`, então nenhum retrato de teste é escrito à mão e a UI nunca testa contra uma ordem inventada.
- O que só o app real prova (exemplo de segunda-feira cadastrado pela tela, ordem calculada pelo core) é conferido no `npm run tauri dev` na Task 7.

**Tech Stack:**
- React 19 + TypeScript 6 + Vite 8 (já instalados);
- Tailwind CSS 4 (`tailwindcss`, `@tailwindcss/vite` 4.3) e componentes shadcn/ui (Radix via pacote `radix-ui`, `cmdk` 1.1, `lucide-react`), copiados para `ui/components/ui/`;
- `@tanstack/react-table` 8;
- `@tauri-apps/api` 2.13 (`invoke`; `mockIPC`/`clearMocks` de `@tauri-apps/api/mocks` nos testes);
- Vitest + React Testing Library + `@testing-library/user-event` 14.

**Spec:** `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seções 2, 3, 5, 7, 10 e 13). Regras: `CLAUDE.md`. Contrato dos comandos: `.agents/persistence.md`, seção "Comandos".

## Global Constraints

- **Fonte única:** nenhuma regra de ranqueamento na UI. Fila, posição (`queuePosition`), valores efetivos, origem da herança, estimativa e seções vêm do `Snapshot`. A UI só formata, filtra e ordena a *tabela* pela coluna que a usuária escolher.
- **Validação:** o core é quem valida. A UI só converte texto em número (e recusa texto que não é inteiro) e marca título, urgência e importância como `required`. Mensagens de erro dos comandos aparecem como vieram.
- **Idioma:** toda a interface em pt-BR; identificadores em inglês; sem comentários no código (vale também para os componentes shadcn copiados: apague comentários que vierem).
- **Offline:** sem CDN, sem fonte remota. Fonte do sistema (`"Segoe UI Variable", "Segoe UI", system-ui, sans-serif`). Ícones do `lucide-react`, empacotados.
- **Diálogos:** confirmação de exclusão dentro do app (AlertDialog), nunca `window.confirm`.
- **Anti-objetivos (seção 2):** urgência, importância e extra sempre visíveis em toda tarefa, sem abrir nada; toda herança explicada na tela; cadastrar com só título, urgência e importância; escolher outra tarefa tão fácil quanto seguir a recomendada.
- **Testes:** `*.test.tsx` ao lado do componente, consultando por papel e texto. Retratos só de `ui/fixtures/` (gerados pelo core) ou o retrato vazio.
- **Commits:** cada tarefa termina com `git add -A`; o commit é um só, ao fechar a entrega.
- **Gate:** `npm run check` sem erros nem avisos.

## Review Focus

1. **Prazo exibido um dia antes.** `new Date("2026-12-25")` é meia-noite UTC, que no Brasil (UTC−3) ainda é dia 24. O prazo nunca passa por `new Date(string)`. Teste na Task 3 com `TZ=America/Sao_Paulo`.
2. **Clique duplo numa ação** (Concluir duas vezes rápido): só um comando é enviado, e a segunda chamada não vira um erro de transição na tela. Teste na Task 2.
3. **Estado salvo da tabela inválido** (JSON quebrado, versão antiga, coluna que não existe mais, valor fora da faixa): a visão abre com o padrão e não quebra. Teste na Task 5.
4. **Comando recusado pelo core no formulário** (ciclo de pré-requisitos, título só com espaços): o formulário continua aberto, com o que ela digitou, e mostra a mensagem do core. Teste na Task 6.
5. **Busca sem acento e sem maiúscula:** "relatorio" encontra "Relatório mensal", na tabela e no seletor de pré-requisitos. Testes nas Tasks 5 e 6.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `crates/pr-core/tests/ui_contract.rs` | Gera e confere `ui/fixtures/*.json` |
| `ui/fixtures/*.json` | Retratos reais do core (nunca editados à mão) |
| `ui/api/types.ts` | Tipos do `Snapshot`, `TaskDraft` e `EXTRA_TAG_ID` |
| `ui/api/commands.ts` | Um wrapper de `invoke` por comando |
| `ui/api/snapshot.ts` | Leituras do retrato: todas as tarefas, título por ID, dependentes |
| `ui/test/fixtures.ts`, `ui/test/renderApp.tsx` | Fixtures tipadas, `idOf`, `mockIPC` com registro de chamadas |
| `ui/library/LibraryProvider.tsx` | Context do retrato, carregamento, erro, ocupado, ações |
| `ui/dialogs/DialogsProvider.tsx` | Abre o formulário (criar/editar) e a confirmação de exclusão |
| `ui/format.ts` | Tempo, prazo e normalização para busca |
| `ui/components/Badges.tsx`, `inheritance.ts`, `TaskAttributes.tsx`, `TaskActions.tsx`, `ConfirmDelete.tsx` | Peças comuns às duas visões |
| `ui/views/RecommendationView.tsx` | Visão Recomendação |
| `ui/views/tasks/TasksView.tsx`, `columns.tsx`, `filters.ts`, `viewState.ts` | Visão Tarefas |
| `ui/form/draft.ts`, `TaskDialog.tsx`, `PrerequisitePicker.tsx` | Formulário |
| `ui/App.tsx` | Cabeçalho, abas, banner de erro |
| `.agents/ui.md` | Doc da área UI (Task 7) |

---

### Task 1: Contrato UI ↔ core

**Files:**
- Create: `crates/pr-core/tests/ui_contract.rs`, `ui/fixtures/monday.json`, `ui/fixtures/monday-next-done.json`, `ui/fixtures/monday-relatorio-started.json`
- Create: `ui/api/types.ts`, `ui/api/commands.ts`, `ui/api/snapshot.ts`, `ui/test/fixtures.ts`, `ui/test/renderApp.tsx` (só a parte de IPC nesta task), `ui/api/commands.test.ts`
- Modify: `tsconfig.json` (`"resolveJsonModule": true`)

**Interfaces:**
- Produces (TS):
  ```ts
  export type TaskId = string;
  export type Status = "pending" | "inProgress" | "done";
  export interface Task { id: TaskId; title: string; urgency: number; importance: number; tags: string[]; pages: number | null; difficulty: number | null; minutes: number | null; deadline: string | null; prerequisites: TaskId[]; notes: string; status: Status; createdAt: string; completedAt: string | null }
  export interface Effective { urgency: number; urgencySource: TaskId | null; importance: number; importanceSource: TaskId | null }
  export interface RankedTask { task: Task; effective: Effective; estimatedMinutes: number | null; queuePosition: number | null }
  export interface Snapshot { inProgress: RankedTask[]; queue: RankedTask[]; extras: RankedTask[]; done: RankedTask[] }
  export interface TaskDraft { title: string; urgency: number; importance: number; tags: string[]; pages: number | null; difficulty: number | null; minutes: number | null; deadline: string | null; prerequisites: TaskId[]; notes: string }
  export const EXTRA_TAG_ID = "00000000-0000-0000-0000-000000000001";
  export const EMPTY_SNAPSHOT: Snapshot;
  ```
  Urgência e importância são `number`, e não uniões literais, para que o JSON importado seja atribuível a `Snapshot` sem cast: o `tsc` confere a forma das fixtures.
- Produces: `commands.{getSnapshot, createTask(draft), updateTask(id, draft), startTask(id), pauseTask(id), completeTask(id), reopenTask(id), deleteTask(id)}`, todos `Promise<Snapshot>`, chamando `get_snapshot`, `create_task` `{ draft }`, `update_task` `{ id, draft }` e os demais `{ id }`.
- Produces: `allTasks(s): RankedTask[]` (em andamento, fila, extras, concluídas, nessa ordem), `titleOf(s): (id: TaskId) => string`, `dependentsOf(s, id): RankedTask[]` (tarefas que têm `id` nos pré-requisitos).
- Produces (teste): `monday`, `mondayNextDone`, `mondayRelatorioStarted: Snapshot`; `idOf(s, title): TaskId`; `mockCommands(handlers): { calls: { cmd: string; args: unknown }[] }`, em que cada handler recebe os args e devolve um `Snapshot` ou lança uma string (que vira rejeição do `invoke`). `get_snapshot` sem handler devolve `EMPTY_SNAPSHOT`. `afterEach(clearMocks)` no `setupTests.ts`.

- [x] **Step 1: Escrever `ui_contract.rs`**

Monta tarefas com `Task::create` e IDs fixos (`TaskId(Uuid::from_u128(0x101 + n))`), `created_at = at(n)` (helper de `tests/support`), e serializa `snapshot(&tasks)`:

| Tarefa | Campos |
|---|---|
| Artigo paralelo 1 | U1, I3, 8 páginas, pré-requisito de Artigo 1 |
| Artigo 1 | U5, I4, prazo `2026-12-25`, 30 páginas, dificuldade 3, notas "Ler com o caderno ao lado" |
| Relatório mensal | U3, I5, prazo `2026-12-30` |
| Assunto X | U1, I5 |
| Assunto Y | U1, I4, 60 minutos |
| Curiosidade Foucault | extra, U1, I3, 12 páginas, dificuldade 3 |
| Fichamento antigo | U1, I2, concluída em `2026-12-18T15:00:00Z` |

- `monday.json`: o cenário acima.
- `monday-next-done.json`: Artigo paralelo 1 concluída com `Task::complete(at(100))`.
- `monday-relatorio-started.json`: Relatório mensal em andamento (`Task::start`).

Fichamento antigo é concluída com `Task::complete` no horário da tabela.

O teste compara `serde_json::Value` do retrato com o arquivo. Com a variável `UPDATE_UI_FIXTURES=1` ele grava o arquivo (JSON com indentação e `\n` no fim) em vez de comparar. Caminho: `concat!(env!("CARGO_MANIFEST_DIR"), "/../../ui/fixtures/")`. Uma asserção extra prende a premissa da fixture: `titles(&queue) == ["Artigo paralelo 1", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]` no `monday`.

- [x] **Step 2:** `cargo test -p pr-core --test ui_contract` → FAIL (arquivo não existe). Rodar com `UPDATE_UI_FIXTURES=1`, ler os três JSON gerados e conferir à mão que `effective.urgencySource` do Artigo paralelo 1 é o ID do Artigo 1 e que `queuePosition` vai de 1 a 5. Rodar sem a variável → PASS.

- [x] **Step 3: Testes de `commands.test.ts`**
  - `each command invokes its Tauri name with camelCase arguments`: com `mockCommands`, chama os 8 wrappers e confere `calls` exatamente: `[{ cmd: "get_snapshot", args: {} }, { cmd: "create_task", args: { draft } }, { cmd: "update_task", args: { id, draft } }, …]`.
  - `a rejected command surfaces the core message`: handler lança `"Dependência circular: …"`; `await expect(commands.startTask(id)).rejects.toBe("Dependência circular: …")`.
  - `fixtures match the TypeScript contract`: `const s: Snapshot = mondayJson` (a checagem é do `tsc`) e `monday.extras[0].task.tags` contém `EXTRA_TAG_ID`, o que prende a constante ao ID do core.

- [x] **Step 4:** `npm test -- ui/api` → FAIL, implementar `types.ts`, `commands.ts`, `snapshot.ts`, `ui/test/*`, `npm test -- ui/api` → PASS; `npm run typecheck` → limpo.

- [x] **Step 5:** `git add -A`

---

### Task 2: Fundação visual, retrato e casca do app

**Files:**
- Modify: `package.json`, `vite.config.ts`, `tsconfig.json` (alias `@/*` → `ui/*`), `ui/main.tsx`, `ui/setupTests.ts`, `ui/App.tsx`, `ui/App.test.tsx`, `index.html`
- Create: `ui/styles.css`, `components.json`, `ui/lib/utils.ts`, `ui/components/ui/*` (shadcn), `ui/library/LibraryProvider.tsx`, `ui/library/LibraryProvider.test.tsx`, `ui/dialogs/DialogsProvider.tsx`

**Interfaces:**
- Consumes: `commands`, `Snapshot`, `mockCommands` (Task 1).
- Produces:
  ```ts
  interface Library {
    snapshot: Snapshot; busy: boolean; error: string | null; dismissError(): void;
    start(id: TaskId): Promise<void>; pause(id: TaskId): Promise<void>; complete(id: TaskId): Promise<void>;
    reopen(id: TaskId): Promise<void>; remove(id: TaskId): Promise<void>;
    save(id: TaskId | null, draft: TaskDraft): Promise<string | null>;
  }
  export function LibraryProvider({ children }): JSX.Element;
  export function useLibrary(): Library;
  export function useDialogs(): { create(): void; edit(id: TaskId): void; confirmDelete(id: TaskId): void };
  export function renderApp(options?: { snapshot?: Snapshot; handlers?: Handlers }): { user: UserEvent; calls: Call[] };
  ```
  - `save` devolve `null` em sucesso e a mensagem do core em falha. As outras ações mostram a falha em `error`.
  - Enquanto `busy`, qualquer ação é ignorada e os botões de ação ficam `disabled`.
  - O provider mostra "Carregando…" até o primeiro `get_snapshot`. Se ele falhar, mostra "Não foi possível abrir os dados" com a mensagem do core e o botão "Tentar de novo", que chama `get_snapshot` outra vez (o backend tenta abrir o banco a cada comando).
  - `DialogsProvider` guarda qual diálogo está aberto. Nesta task ele só existe e é montado no `App`; o formulário entra na Task 6 e a confirmação na Task 3.

- [x] **Step 1: Ferramentas.** Carregue o skill `frontend-design:frontend-design` para a direção visual (app de estudo calmo e denso de informação, claro, sem tema escuro na v1). Instale `tailwindcss @tailwindcss/vite radix-ui cmdk lucide-react @tanstack/react-table clsx tailwind-merge class-variance-authority` e, como dev, `@testing-library/user-event`. Rode `npx shadcn@latest init` com aliases em `@/components`, `@/lib/utils` e CSS em `ui/styles.css`; depois `npx shadcn@latest add button dialog alert-dialog tabs popover command checkbox input textarea label radio-group`. Apague comentários dos arquivos gerados. Em `vite.config.ts`: plugin do Tailwind, alias `@`, `test.env.TZ = "America/Sao_Paulo"`.
- [x] **Step 2: `setupTests.ts`.** Polyfills que o Radix e o cmdk exigem no jsdom: `ResizeObserver`, `Element.prototype.scrollIntoView`, `hasPointerCapture`, `releasePointerCapture`. `vi.useFakeTimers({ toFake: ["Date"] })` com `vi.setSystemTime(new Date(2026, 11, 21, 9))` (segunda-feira do cenário), `afterEach(clearMocks)` e `localStorage.clear()`.
- [x] **Step 3: Testes (`App.test.tsx`, `LibraryProvider.test.tsx`)**
  - `shows Recomendação and Tarefas tabs once the snapshot loads`: `renderApp({ snapshot: monday })`; `findByRole("tab", { name: "Recomendação" })` com `aria-selected="true"` e a aba "Tarefas" presente; antes de resolver, "Carregando…" aparece.
  - `a failed first load explains and retries`: o primeiro `get_snapshot` lança `"O arquivo de dados do Paper Ranker está danificado…"`; a tela mostra a mensagem; clicar em "Tentar de novo" com o handler já devolvendo `monday` mostra as abas; `calls` tem dois `get_snapshot`.
  - `an action keeps only one command in flight`: com um consumidor de teste que chama `complete(id)` duas vezes sem esperar, e o handler de `complete_task` só resolvendo depois, `calls.filter(c => c.cmd === "complete_task")` tem tamanho 1 (Review Focus 2).
  - `a failed action shows the core message and keeps the snapshot`: `start_task` lança `"A tarefa já está em andamento."`; `error` vira a mensagem, `snapshot` continua o mesmo. No `App`, a mensagem aparece em `role="alert"` com o botão "Fechar".
  - `save returns the core message instead of setting the banner`.
- [x] **Step 4:** FAIL → implementar → `npm test` PASS → `npm run check` limpo (inclui `vite build` com Tailwind).
- [x] **Step 5:** `git add -A`

---

### Task 3: Peças comuns (formatos, etiquetas, herança, ações, exclusão)

**Files:**
- Create: `ui/format.ts` + `format.test.ts`; `ui/components/Badges.tsx`, `inheritance.ts`, `TaskAttributes.tsx`, `TaskActions.tsx`, `ConfirmDelete.tsx` + `components.test.tsx`
- Modify: `ui/dialogs/DialogsProvider.tsx` (monta `ConfirmDelete`)

**Interfaces:**
- Consumes: `useLibrary`, `useDialogs`, `titleOf`, `dependentsOf`.
- Produces:
  - `formatMinutes(minutes: number): string`: `40 → "~40min"`, `60 → "~1h"`, `240 → "~4h"`, `90 → "~1h30"`, `96 → "~1h36"`.
  - `formatDeadline(isoDate: string, today: Date): string`: `"sex 25/12"` no ano de `today`, `"sex 25/12/2027"` em outro ano. Dias: `dom seg ter qua qui sex sáb`. Converte quebrando o texto `AAAA-MM-DD` e montando `new Date(y, m - 1, d)` local.
  - `normalizeForSearch(text: string): string`: minúsculas, sem acentos (NFD sem marcas).
  - `inheritanceNote(effective: Effective, titleOf): string | null`. Texto exato:
    - nada herdado → `null`;
    - os dois da mesma origem → `"U5 e I4 herdados de Artigo 1"`;
    - só um → `"U5 herdado de Artigo 1"` ou `"I5 herdado de Relatório mensal"`;
    - origens diferentes → `"U5 herdado de A · I5 herdado de B"`.
  - `UrgencyBadge`, `ImportanceBadge({ ranked, titleOf })`: texto visível `U5` / `I4`, com `*` quando herdado; `aria-label` e `title` `"Urgência 5, herdada de Artigo 1"` ou `"Importância 4"`. Cor por nível via `data-level`: urgência 5 vermelho, 3 âmbar, 1 neutro; importância em cinco tons de uma mesma cor. Herdado ganha borda tracejada.
  - `ExtraBadge()`: `"extra"`, `aria-label="Conhecimento extra"`.
  - `TaskAttributes({ ranked })`: etiquetas e, quando preenchidos, tempo (`estimatedMinutes`), `prazo: sex 25/12`, `30 pág.`, `dif. 3`, `pré-requisitos: A, B` e a nota de herança.
  - `TaskActions({ ranked })`. Por status:
    - pendente: Começar, Concluir;
    - em andamento: Pausar, Concluir;
    - concluída: Reabrir;
    - sempre: Editar, Excluir.

    Texto visível curto e `aria-label` com o título: `Concluir “Artigo 1”`.
  - `ConfirmDelete`: AlertDialog com título `Excluir “Artigo 1”?`, o texto "Isso não pode ser desfeito." e, se houver dependentes, `Ela deixa de ser pré-requisito de: Artigo 1.`. Botões "Cancelar" e "Excluir".

- [x] **Step 1: Testes**
  - `format.test.ts`: os valores acima. `formatDeadline("2026-12-25", new Date(2026, 11, 21))` → `"sex 25/12"` com `TZ=America/Sao_Paulo` (Review Focus 1); `formatDeadline("2027-01-04", …)` → `"seg 04/01/2027"`; `normalizeForSearch("Relatório MENSAL") === "relatorio mensal"`.
  - `inheritance note names the source task`: com `monday`, `inheritanceNote` do Artigo paralelo 1 → `"U5 e I4 herdados de Artigo 1"`; do Artigo 1 → `null`.
  - `actions follow the task status`: em `mondayRelatorioStarted`, o Relatório mensal tem "Pausar" e não "Começar"; Fichamento antigo só tem "Reabrir", "Editar" e "Excluir".
  - `delete asks inside the app and names dependents`: Excluir “Artigo paralelo 1” → o dialog mostra "Ela deixa de ser pré-requisito de: Artigo 1."; "Cancelar" não chama comando; "Excluir" chama `delete_task` com o ID dele. `window.confirm` espionado nunca é chamado.
- [x] **Step 2:** FAIL → implementar → PASS → `npm run check`.
- [x] **Step 3:** `git add -A`

---

### Task 4: Visão Recomendação

**Files:**
- Create: `ui/views/RecommendationView.tsx`, `ui/views/RecommendationView.test.tsx`
- Modify: `ui/App.tsx` (aba Recomendação)

**Interfaces:**
- Consumes: `useLibrary`, `useDialogs`, `TaskAttributes`, `TaskActions`, `allTasks`.
- Layout (seção 5): seção "Em andamento" (só se houver), `<section aria-label="Próxima">` com `queue[0]` em destaque, lista numerada com `queue[1..]` usando `queuePosition` como número, seção "Conhecimento extra", rodapé com "+ Nova tarefa" e "Concluídas (n)", que abre e fecha a lista de concluídas com Reabrir. Clicar no título abre a edição.
- Vazios:
  - sem nenhuma tarefa: "Nenhuma tarefa ainda." e o botão "+ Nova tarefa";
  - fila vazia com outras seções: "A fila está vazia."

- [x] **Step 1: Testes**
  - `shows the Monday order with the next task highlighted`: `monday` → dentro de "Próxima", "Artigo paralelo 1" e a nota "U5 e I4 herdados de Artigo 1"; a lista numerada lê, em ordem, `2. Artigo 1`, `3. Relatório mensal`, `4. Assunto X`, `5. Assunto Y`.
  - `every task shows urgency, importance and extra without opening it`: para cada tarefa ativa do `monday`, as etiquetas com `aria-label` de urgência e importância estão no item; Curiosidade Foucault, na seção "Conhecimento extra", tem a etiqueta "Conhecimento extra" e `~1h36`; Artigo 1 mostra `prazo: sex 25/12`, `30 pág.`, `dif. 3`.
  - `completing the next task promotes the following one`: `complete_task` devolve `mondayNextDone`; clicar Concluir “Artigo paralelo 1” → `calls` tem `{ cmd: "complete_task", args: { id: idOf(monday, "Artigo paralelo 1") } }` e "Próxima" passa a mostrar "Artigo 1".
  - `an in-progress task is pinned above the next card and pausing returns it`: `start_task` devolve `mondayRelatorioStarted` e `pause_task` devolve `monday`; começar Relatório mensal → ele aparece em "Em andamento" antes de "Próxima"; pausar → volta como `3.`.
  - `done tasks open in their own list and can be reopened`: "Concluídas (1)" → mostra Fichamento antigo; "Reabrir" chama `reopen_task`.
  - `empty library invites the first task`: `EMPTY_SNAPSHOT` → "Nenhuma tarefa ainda."
- [x] **Step 2:** FAIL → implementar → PASS → `npm run check`.
- [x] **Step 3:** `git add -A`

---

### Task 5: Visão Tarefas

**Files:**
- Create: `ui/views/tasks/TasksView.tsx`, `columns.tsx`, `filters.ts`, `viewState.ts`, `TasksView.test.tsx`, `viewState.test.ts`
- Modify: `ui/App.tsx` (aba Tarefas)

**Interfaces:**
- Consumes: `allTasks`, `titleOf`, `normalizeForSearch`, `formatMinutes`, `formatDeadline`, badges, `TaskActions`.
- Produces:
  ```ts
  type ColumnId = "title" | "urgency" | "importance" | "extra" | "pages" | "difficulty" | "time" | "deadline" | "queue" | "status";
  interface TaskFilters { urgency: number[]; importance: number[]; extra: "all" | "only" | "none"; status: Status[] }
  interface TasksViewState { sorting: { id: ColumnId; desc: boolean }[]; filters: TaskFilters }
  const DEFAULT_VIEW_STATE: TasksViewState;
  function loadViewState(storage: Storage): TasksViewState;
  function saveViewState(storage: Storage, state: TasksViewState): void;
  function matchesFilters(ranked: RankedTask, filters: TaskFilters, search: string): boolean;
  ```
  - Chave do `localStorage`: `paper-ranker:tasks-view`, gravada como `{ version: 1, sorting, filters }`.
  - O padrão não tem ordenação (as linhas ficam na ordem de `allTasks`, a do core). Os filtros começam vazios, com extra em `"all"` e status `["pending", "inProgress"]`. Concluídas aparecem pelo filtro de status (seção 5).
  - A busca não é salva.
- Colunas (TanStack Table, `getSortedRowModel` + `getFilteredRowModel`), na ordem: Título, Urg, Imp, Extra, Pág, Dif., Tempo, Prazo, Fila, Status, Ações.
  - Urg e Imp ordenam e filtram pelo valor **efetivo** e exibem o badge.
  - Fila mostra `1º`…`nº` pelo `queuePosition`, "em andamento" para em andamento e `—` para o resto.
  - Sem valor ordena por último (`sortUndefined: "last"`).
  - Status em pt-BR: "pendente", "em andamento", "concluída".
  - O cabeçalho é um botão com `aria-sort`.
- Filtros: um Popover por filtro, com checkboxes nativas (Urgência 1/3/5, Importância 1–5, Status) e um grupo de rádio para Extra. Filtros e busca combinam com E. A busca procura no título, sem acento e sem maiúscula.
- Clicar no título abre a edição.

- [x] **Step 1: Testes (`TasksView.test.tsx`)**
  - `all attributes of every task appear without opening any`: aba Tarefas com `monday`. A linha "Artigo 1" tem células `5`, `4`, `30`, `3`, `~4h`, `sex 25/12`, `2º` e "pendente". A linha "Artigo paralelo 1" tem `5*` e `4*`, com `title` "herdada de Artigo 1", e `1º`. "Curiosidade Foucault" tem "extra" e `—`.
  - `the Fila column matches the recommendation`: para cada tarefa de `monday.queue`, a célula Fila mostra `${queuePosition}º`.
  - `sorting by each column orders the rows`: para cada coluna ordenável, clicar no cabeçalho ordena em ordem crescente e clicar de novo inverte. Por exemplo:
    - Título ↑ começa em "Artigo 1";
    - Prazo ↑ dá Artigo 1, Relatório mensal e depois os sem prazo;
    - Tempo ↑ começa em "~40min" (Artigo paralelo 1, 8 × 5).
  - `filters combine with each other and with search`: Importância {5} → Relatório mensal e Assunto X; + Urgência {1} → só Assunto X; limpar e buscar "relatorio" → só Relatório mensal (Review Focus 5); Status + "concluída" → aparece Fichamento antigo.
  - `starting a non-recommended task pins it on the Recomendação tab`: na tabela, Começar “Relatório mensal” (`start_task` → `mondayRelatorioStarted`); trocar para a aba Recomendação → ele está em "Em andamento"; Pausar (→ `monday`) devolve à fila.
  - `completing any task refreshes the table`: Concluir “Assunto Y” chama `complete_task` com o ID dele.
  - `sorting and filters survive reopening`: ordenar por Prazo e filtrar Importância {5}, desmontar, renderizar de novo → mesmo estado.
- [x] **Step 2: Testes (`viewState.test.ts`, Review Focus 3)**: `loadViewState` devolve `DEFAULT_VIEW_STATE` para chave ausente, `"{"`, `{ version: 0 }`, `sorting: [{ id: "colunaAntiga", desc: false }]` (descarta só a entrada inválida) e `urgency: [2, 9]` (descarta valores fora de 1/3/5). Ida e volta de um estado válido devolve o mesmo estado.
- [x] **Step 3:** FAIL → implementar → PASS → `npm run check`.
- [x] **Step 4:** `git add -A`

---

### Task 6: Formulário de criar e editar

**Files:**
- Create: `ui/form/draft.ts`, `draft.test.ts`, `ui/form/TaskDialog.tsx`, `ui/form/PrerequisitePicker.tsx`, `ui/form/TaskDialog.test.tsx`
- Modify: `ui/dialogs/DialogsProvider.tsx` (monta `TaskDialog`)

**Interfaces:**
- Consumes: `useLibrary().save`, `allTasks`, `normalizeForSearch`, `EXTRA_TAG_ID`.
- Produces:
  ```ts
  interface FormValues { title: string; urgency: string; importance: string; extra: boolean; pages: string; difficulty: string; minutes: string; deadline: string; prerequisites: TaskId[]; notes: string }
  function emptyForm(): FormValues;
  function formFromTask(task: Task): FormValues;
  function toDraft(values: FormValues): { draft: TaskDraft } | { field: keyof FormValues; message: string };
  ```
  - Para `pages`, `minutes` e `difficulty`: vazio vira `null`; só dígitos viram número; qualquer outra coisa (`"2,5"`, `"-1"`, `"abc"`) dá `{ field, message: "Use um número inteiro, sem vírgula." }`. O `0` passa para o core, que responde "O número de páginas deve ser maior que zero."
  - `extra` vira `tags: [EXTRA_TAG_ID]` ou `[]`.
  - Ao editar, as tags que não são a de extra são preservadas.
- Layout (seção 5):
  - Em destaque: título (foco inicial), urgência como rádios com o significado ("1 · não é urgente", "3 · preciso para a próxima etapa", "5 · urgente imediato") e importância como rádios de 1 a 5. Os três são `required` e não vêm pré-selecionados.
  - Abaixo: "Conhecimento extra" (checkbox), Páginas, Dificuldade (rádios "—", "1 · simples", "2 · normal", "3 · denso"), Tempo estimado (min), Prazo (`type="date"`), Pré-requisitos e Notas.
  - Título do dialog: "Nova tarefa" ou "Editar tarefa"; botões "Salvar" e "Cancelar". No modo edição há também "Excluir", que abre a confirmação.
- `PrerequisitePicker`: Popover + Command (cmdk) com `filter` próprio por `normalizeForSearch`. Lista todas as tarefas, menos a que está sendo editada; as concluídas levam o sufixo "(concluída)". As escolhidas aparecem como chips com o botão `Remover “X”`.

- [x] **Step 1: Testes (`draft.test.ts`)**: `toDraft` de um formulário só com título, urgência `"5"` e importância `"4"` dá o draft com todos os opcionais `null`/vazios; `"2,5"` em páginas dá o erro no campo `pages`; `formFromTask` → `toDraft` devolve os mesmos campos da tarefa Artigo 1 do `monday`.
- [x] **Step 2: Testes (`TaskDialog.test.tsx`)**
  - `creating with only title, urgency and importance works`: "+ Nova tarefa" → digitar "Assunto Z", marcar U1 e I2, Salvar → `create_task` com `{ draft: { title: "Assunto Z", urgency: 1, importance: 2, tags: [], pages: null, difficulty: null, minutes: null, deadline: null, prerequisites: [], notes: "" } }`, e o dialog fecha.
  - `editing loads every field and sends the full draft`: Editar “Artigo 1” → os campos vêm preenchidos (30, dificuldade 3, `2026-12-25`, as notas). Mudar páginas para 32 e salvar → `update_task` com `id` do Artigo 1 e `pages: 32`, sem perder notas nem pré-requisitos.
  - `choosing a prerequisite by accent-free search`: na nova tarefa, abrir Pré-requisitos e digitar "relatorio" → a opção "Relatório mensal" aparece e Artigo 1 não; escolher → chip "Relatório mensal"; o draft enviado tem o ID dele.
  - `a refused save keeps the form and shows the core message`: `update_task` lança `"Dependência circular entre Artigo 1 e Artigo paralelo 1."` → o dialog continua aberto, com os valores digitados, e a mensagem aparece em `role="alert"` dentro dele; o retrato não muda (Review Focus 4).
  - `a non-integer number is caught before sending`: páginas "2,5" → mensagem junto ao campo e nenhum `create_task` em `calls`.
- [x] **Step 3:** FAIL → implementar → PASS → `npm run check`.
- [x] **Step 4:** `git add -A`

---

### Task 7: Conferência no app real, docs e fechamento

**Files:**
- Create: `.agents/ui.md`
- Modify: `CLAUDE.md` (linha "Interface (React)" em Roteamento), `.agents/build-and-test.md` (fixtures do contrato e polyfills), spec seção 13

- [x] **Step 1: App real.** Rodar `npm run tauri dev` sobre um banco vazio. A pasta de dados real tem só dados de teste da E2; mova o `paper-ranker.db` para o lado, com outro nome, antes de começar e devolva no fim. Pela tela:
  1. Cadastrar o exemplo de segunda-feira (seção 4): criar Artigo paralelo 1 primeiro e depois Artigo 1, com Artigo paralelo 1 como pré-requisito.
  2. Conferir a ordem: Artigo paralelo 1 → Artigo 1 → Relatório mensal → Assunto X → Assunto Y, com "U5 e I4 herdados de Artigo 1".
  3. Concluir a Próxima e ver Artigo 1 subir.
  4. Na aba Tarefas, começar Assunto Y e vê-lo fixado na Recomendação; pausar.
  5. Conferir que a coluna Fila bate com a Recomendação.
  6. Criar uma tarefa só com título, urgência e importância.
  7. Excluir com confirmação.
  8. Fechar e reabrir: ordenação e filtros da tabela continuam.
  9. Criar um ciclo e ver a mensagem.

  Tirar screenshot de cada passo. Se a automação da janela não estiver disponível, pedir ao usuário que faça os passos e registrar o que ele relatar.
- [x] **Step 2: Docs.** Em `.agents/ui.md`:
  - mapa de pastas de `ui/`;
  - o contrato por fixtures: quem gera, como regerar com `UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract` e quando é legítimo regerar (mudança intencional do contrato, nunca para deixar teste verde);
  - a regra de que a UI não ordena a fila;
  - a chave e a versão do estado salvo da tabela;
  - os polyfills do jsdom.
- [x] **Step 3:** `npm run check` com exit 0 e zero avisos.
- [x] **Step 4: Revisor frio** (regra 3 do `CLAUDE.md`): passar só o caminho do spec, "E3" e a lista de arquivos alterados. Corrigir os achados com teste RED→GREEN.
- [x] **Step 5:** Atualizar a seção 13 (itens da E3 com evidência, linha datada em "Onde paramos", pendências: banco danificado com "começar do zero" vai para a E4, junto do backup).
- [x] **Step 6:** Commit único da entrega: `feat: E3 interface (Recomendação, Tarefas, formulário)`.
