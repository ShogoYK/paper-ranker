# E0 + E1: Fundação e core de ranqueamento — Plano de implementação

> **Executado.** Os checkboxes deste plano não foram mantidos durante a execução; o progresso real e a evidência ficam no spec, seção 13. O código atual pode ter divergido dos trechos daqui.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Projeto Tauri 2 + React/TS que abre uma janela vazia, com todas as checagens num único comando, e o crate `pr-core` com toda a regra de negócio da seção 4 do spec, testada.

**Architecture:** Workspace Cargo com `crates/pr-core` (Rust puro, sem Tauri nem banco) e `src-tauri` (casca, ainda sem comandos). Frontend React + TypeScript + Vite em `ui/`. O `pr-core` expõe `snapshot(&[Task]) -> Snapshot`: recebe todas as tarefas e devolve as seções já calculadas (em andamento, fila, extras, concluídas), que em E2 vira o "retrato completo" devolvido por todo comando.

**Tech Stack:** Rust 1.100 (edition 2021), Tauri 2, `uuid` (v4 + serde), `chrono` (serde), `serde`; Node 22, React 19, TypeScript, Vite, Vitest + React Testing Library + jsdom, ESLint (typescript-eslint + react-hooks).

**Spec:** `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seções 3, 4, 7, 9, 10, 13). Regras de trabalho: `CLAUDE.md`.

## Global Constraints

- Sem comentários no código; nomes, tipos e testes carregam o significado (`CLAUDE.md`).
- Identificadores de código em inglês; textos de interface em pt-BR.
- Toda regra de ranqueamento vive em `crates/pr-core`; nada dela em `src-tauri` ou `ui/`.
- Testes do core são testes de integração em `crates/pr-core/tests/`, usando só a API pública.
- Windows 11 primeiro, sem APIs que impeçam macOS/Linux. 100% offline: sem rede em runtime, sem CDN.
- Commits só quando o usuário pedir: os passos de fechamento fazem `git add` (stage); o revisor lê `git diff --cached`.
- Urgência ∈ {1, 3, 5}; importância ∈ 1..=5; dificuldade ∈ 1..=3; páginas e minutos > 0.
- Minutos por página: dificuldade 1 → 3, 2 → 5, 3 → 8; sem dificuldade usa 2.
- Serialização JSON em camelCase (contrato com o frontend em E2/E3).

## Review Focus

1. **Pré-requisito apontando para tarefa inexistente** (dado antigo ou backup importado): `snapshot` ignora o ID desconhecido e ranqueia a tarefa normalmente, sem pânico. Teste na Task 8.
2. **Ciclo já gravado nos dados** (backup editado à mão): `effective_attributes` e `snapshot` terminam e devolvem todas as tarefas. Testes nas Tasks 7 e 8.
3. **Título só com espaços**: recusado como vazio; título válido é guardado sem espaços nas pontas. Teste na Task 3.
4. **Tarefa destravada já concluída**: o pré-requisito pendente perde a herança na hora, inclusive quando a cadeia passa por uma tarefa concluída no meio. Teste na Task 7.
5. **Número de páginas absurdo** (ex.: digitou 4000000000): a estimativa satura em `u32::MAX` em vez de estourar. Teste na Task 4.

---

## Estrutura de arquivos

```
Cargo.toml                       workspace
package.json, vite.config.ts, tsconfig.json, eslint.config.js, index.html
ui/main.tsx, ui/App.tsx, ui/App.test.tsx, ui/setupTests.ts
src-tauri/Cargo.toml, build.rs, tauri.conf.json, capabilities/default.json, icons/, src/main.rs, src/lib.rs
crates/pr-core/Cargo.toml
crates/pr-core/src/lib.rs        re-exporta a API pública
crates/pr-core/src/task.rs       Task, TaskDraft, IDs, valores validados, ValidationError
crates/pr-core/src/estimate.rs   estimated_minutes
crates/pr-core/src/status.rs     transições de status, TransitionError
crates/pr-core/src/graph.rs      validate_prerequisites, GraphError, travessia de dependentes
crates/pr-core/src/inherit.rs    Effective, effective_attributes
crates/pr-core/src/rank.rs       Criterion, listas padrão, ordenação
crates/pr-core/src/snapshot.rs   Snapshot, RankedTask, snapshot, snapshot_with
crates/pr-core/tests/support/mod.rs + um arquivo de teste por módulo
.agents/build-and-test.md, .agents/core.md
```

---

## E0 — Esqueleto

### Task 1: Repositório e workspace Rust

**Files:**
- Create: `.gitignore`, `Cargo.toml`, `crates/pr-core/Cargo.toml`, `crates/pr-core/src/lib.rs`

**Interfaces:**
- Produces: crate `pr_core` vazio, compilável; workspace com membros `crates/pr-core` e `src-tauri` (o segundo entra na Task 2).

- [x] **Step 1:** `git init` na raiz. `.gitignore` com `target/`, `node_modules/`, `dist/`, `src-tauri/gen/`.
- [x] **Step 2:** `Cargo.toml` da raiz: `[workspace] resolver = "2"`, `members = ["crates/pr-core"]`.
- [x] **Step 3:** `crates/pr-core/Cargo.toml`: `name = "pr-core"`, edition 2021, `[lints] workspace = true`, sem dependências (entram na Task 3). Raiz com `[workspace.lints.cargo] unused_dependencies = "deny"`. `src/lib.rs` vazio.
- [x] **Step 4:** Rodar `cargo build --workspace` e `cargo clippy --workspace --all-targets -- -D warnings`. Esperado: ambos sem erros nem avisos.
- [x] **Step 5:** `git add -A`.

### Task 2: Casca Tauri + React e o comando único de checagem

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `index.html`, `ui/main.tsx`, `ui/App.tsx`, `ui/App.test.tsx`, `ui/setupTests.ts`, `src-tauri/Cargo.toml`, `src-tauri/build.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/icons/*`, `.agents/build-and-test.md`
- Modify: `Cargo.toml` (adiciona `src-tauri` aos membros), `CLAUDE.md` (linha de roteamento)

**Interfaces:**
- Consumes: workspace da Task 1.
- Produces: `npm run check` (o gate de toda entrega daqui em diante); `pub fn run()` em `src-tauri/src/lib.rs`, chamado por `main.rs`. `src-tauri` ainda **não** depende de `pr-core`: o lint `unused_dependencies = "deny"` recusa dependência sem uso, e a ligação entra na E2 junto com o primeiro comando.

- [x] **Step 1: Teste da interface que falha.** `ui/App.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

test("shows the app name as the main heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Paper Ranker");
});
```

- [x] **Step 2: Frontend.** `npm init` + instalar (versões estáveis mais recentes): `react`, `react-dom`, `@tauri-apps/api@2`; dev: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `@tauri-apps/cli@2`. `package.json` com `"type": "module"` e scripts:
  - `dev`: `vite` · `build`: `tsc --noEmit && vite build` · `test`: `vitest run` · `lint`: `eslint .` · `typecheck`: `tsc --noEmit` · `tauri`: `tauri`
  - `check`: `cargo test --workspace && cargo clippy --workspace --all-targets -- -D warnings && npm run typecheck && npm run lint && npm test`
- [x] **Step 3:** `vite.config.ts`: plugin react, `server: { port: 5173, strictPort: true }`, `test: { environment: "jsdom", globals: true, setupFiles: ["ui/setupTests.ts"] }`. `ui/setupTests.ts` importa `@testing-library/jest-dom/vitest`. `tsconfig.json` estrito (`strict: true`, `jsx: "react-jsx"`, `types: ["vitest/globals"]`, inclui `ui`). `eslint.config.js` (flat): `@eslint/js` recommended + `typescript-eslint` recommended + `react-hooks` recommended; ignora `dist`, `target`, `src-tauri`.
- [x] **Step 4:** `index.html` (`lang="pt-BR"`, `<title>Paper Ranker</title>`, `<div id="root">`, script `/ui/main.tsx`). `ui/main.tsx` monta `<App />` em `StrictMode`. `ui/App.tsx` renderiza `<main><h1>Paper Ranker</h1></main>`.
- [x] **Step 5:** Rodar `npm test`. Esperado: PASS de `shows the app name as the main heading` (falha antes do Step 4).
- [x] **Step 6: Casca Tauri.** `src-tauri/Cargo.toml`: `name = "paper-ranker"`, `[lib] name = "paper_ranker_lib"`, `crate-type = ["staticlib", "cdylib", "rlib"]`; build-dep `tauri-build = "2"`; deps `tauri = "2"`, `pr-core = { path = "../crates/pr-core" }`, `serde`, `serde_json`. `build.rs` chama `tauri_build::build()`. `src/lib.rs`: `pub fn run()` com `tauri::Builder::default().run(tauri::generate_context!())`, tratando o erro com `expect` e mensagem clara. `src/main.rs`: atributo `windows_subsystem = "windows"` fora de debug e chama `paper_ranker_lib::run()`. Adicionar `src-tauri` aos membros do workspace.
- [x] **Step 7:** `tauri.conf.json`: `productName "Paper Ranker"`, `identifier "com.paperranker.desktop"`, `version "0.1.0"`, `build` com `devUrl http://localhost:5173`, `frontendDist ../dist`, `beforeDevCommand npm run dev`, `beforeBuildCommand npm run build`; uma janela `"Paper Ranker"` 1280×800; CSP `default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src ipc: http://ipc.localhost`. `capabilities/default.json` com `core:default` para a janela `main`. Ícones: gerar um PNG 1024×1024 de cor sólida e rodar `npx tauri icon <png>`; manter só os arquivos em `src-tauri/icons/`.
- [x] **Step 8:** Rodar `npm run check`. Esperado: todas as etapas passam, sem avisos de clippy nem do ESLint.
- [x] **Step 9:** Rodar `npm run tauri dev`. Esperado: abre uma janela "Paper Ranker" mostrando o título. Fechar a janela.
- [x] **Step 10: Docs.** `.agents/build-and-test.md`: o que `npm run check` cobre e por que é o gate; como verificar a janela (`npm run tauri dev`); onde ficam os testes (core em `crates/pr-core/tests/`, UI ao lado do componente). Em `CLAUDE.md`, linha de roteamento `| Build, testes, gate de entrega | .agents/build-and-test.md |`.
- [x] **Step 11: Fechamento do E0.** `git add -A`. Disparar o revisor frio descrito em `CLAUDE.md` (spec + "E0" + `git diff --cached --stat`). Corrigir o que ele apontar e rodar `npm run check` de novo. Marcar os itens do E0 na seção 13 do spec e adicionar uma linha em "Onde paramos".

---

## E1 — Core de ranqueamento (`pr-core`)

Todos os testes deste bloco ficam em `crates/pr-core/tests/` e começam com `mod support; use support::*;`.

### Task 3: Modelo de tarefa e validação

**Files:**
- Create: `crates/pr-core/src/task.rs`, `crates/pr-core/tests/support/mod.rs`, `crates/pr-core/tests/validation.rs`
- Modify: `crates/pr-core/src/lib.rs`, `crates/pr-core/Cargo.toml` (as dependências entram aqui, na primeira tarefa que as usa: `serde = { version = "1", features = ["derive"] }`, `uuid = { version = "1", features = ["v4", "serde"] }`, `chrono = { version = "0.4", default-features = false, features = ["serde", "clock", "std"] }`; dev-dep `serde_json = "1"`)

**Interfaces:**
- Produces:
  - `TaskId(Uuid)` com `TaskId::new()`; `TagId(Uuid)` com `pub const TagId::EXTRA` = `Uuid::from_u128(1)`. Ambos `Copy, Eq, Ord, Hash, Serialize, Deserialize, Debug`.
  - `Urgency` enum `Low | Next | Immediate` (1, 3, 5), `TryFrom<u8>`, `fn value(self) -> u8`, `Ord` pelo valor.
  - `Importance(u8)` 1..=5, `TryFrom<u8>`, `fn value(self) -> u8`, `Ord`.
  - `Difficulty` enum `Simple | Normal | Dense` (1, 2, 3), `TryFrom<u8>`, `fn value(self) -> u8`.
  - `Status` enum `Pending | InProgress | Done`.
  - `TaskDraft { title: String, urgency: u8, importance: u8, tags: BTreeSet<TagId>, pages: Option<u32>, difficulty: Option<u8>, minutes: Option<u32>, deadline: Option<NaiveDate>, prerequisites: BTreeSet<TaskId>, notes: String }` — `Default`, `Clone`, `Deserialize`.
  - `Task { id, title, urgency: Urgency, importance: Importance, tags, pages, difficulty: Option<Difficulty>, minutes, deadline, prerequisites, notes, status: Status, created_at: DateTime<Utc>, completed_at: Option<DateTime<Utc>> }` — campos públicos, `Clone, Debug, PartialEq, Serialize, Deserialize`, `#[serde(rename_all = "camelCase")]`.
  - `Task::create(draft: TaskDraft, id: TaskId, now: DateTime<Utc>) -> Result<Task, ValidationError>` (status `Pending`, `completed_at` `None`).
  - `Task::update(&mut self, draft: TaskDraft) -> Result<(), ValidationError>` (mantém id, status, datas; em erro, a tarefa não muda).
  - `Task::is_extra(&self) -> bool`; `Task::is_active(&self) -> bool` (não `Done`).
  - `ValidationError` enum: `EmptyTitle`, `InvalidUrgency(u8)`, `InvalidImportance(u8)`, `InvalidDifficulty(u8)`, `ZeroPages`, `ZeroMinutes`; implementa `Display` (mensagem pt-BR) e `std::error::Error`.

- [ ] **Step 1: Suporte de testes.** `tests/support/mod.rs` (com `#![allow(dead_code)]`, pois cada arquivo de teste usa parte dos helpers):

```rust
pub fn draft(title: &str, urgency: u8, importance: u8) -> TaskDraft;
pub fn at(minute: i64) -> DateTime<Utc>;
pub fn make(draft: TaskDraft, minute: i64) -> Task;
pub fn titles(items: &[RankedTask]) -> Vec<&str>;
```

`at(0)` é 2026-12-21T08:00:00Z (segunda-feira). `make` chama `Task::create(draft, TaskId::new(), at(minute)).unwrap()`. `titles` entra na Task 8 (deixe-o para lá se `RankedTask` ainda não existir).

- [ ] **Step 2: Testes que falham.** `tests/validation.rs`:

```rust
#[test]
fn minimal_task_is_pending_with_creation_time() {
    let t = make(draft("Artigo 1", 5, 4), 0);
    assert_eq!(t.status, Status::Pending);
    assert_eq!(t.created_at, at(0));
    assert_eq!(t.completed_at, None);
    assert!(!t.is_extra());
}

#[test]
fn title_is_trimmed_and_blank_title_is_rejected() {
    assert_eq!(make(draft("  Artigo 1  ", 1, 1), 0).title, "Artigo 1");
    let err = Task::create(draft("   ", 1, 1), TaskId::new(), at(0)).unwrap_err();
    assert_eq!(err, ValidationError::EmptyTitle);
}

#[test]
fn urgency_accepts_only_one_three_five() {
    for ok in [1, 3, 5] { assert!(Task::create(draft("t", ok, 1), TaskId::new(), at(0)).is_ok()); }
    for bad in [0, 2, 4, 6] {
        assert_eq!(Task::create(draft("t", bad, 1), TaskId::new(), at(0)).unwrap_err(), ValidationError::InvalidUrgency(bad));
    }
}

#[test]
fn importance_accepts_one_to_five() { /* 1..=5 ok; 0 e 6 → InvalidImportance */ }

#[test]
fn difficulty_accepts_one_to_three() { /* Some(1..=3) ok; Some(0), Some(4) → InvalidDifficulty */ }

#[test]
fn zero_pages_and_zero_minutes_are_rejected() { /* Some(0) → ZeroPages / ZeroMinutes; None ok */ }

#[test]
fn extra_tag_marks_task_as_extra() {
    let t = make(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("Foucault", 1, 3) }, 0);
    assert!(t.is_extra());
}

#[test]
fn update_keeps_identity_status_and_dates_and_is_atomic_on_error() {
    let mut t = make(draft("Artigo 1", 1, 1), 0);
    let before = t.clone();
    t.update(draft("Artigo 1 revisado", 5, 4)).unwrap();
    assert_eq!((t.id, t.created_at, t.status), (before.id, before.created_at, before.status));
    assert_eq!((t.title.as_str(), t.urgency.value(), t.importance.value()), ("Artigo 1 revisado", 5, 4));
    let snapshot = t.clone();
    assert!(t.update(draft("x", 2, 1)).is_err());
    assert_eq!(t, snapshot);
}

#[test]
fn task_serializes_in_camel_case() {
    let json = serde_json::to_value(make(draft("t", 1, 1), 0)).unwrap();
    assert!(json.get("createdAt").is_some() && json.get("completedAt").is_some());
}
```

Os corpos indicados entre `/* */` seguem o mesmo padrão do teste de urgência, com os valores escritos.

- [ ] **Step 3:** Rodar `cargo test -p pr-core --test validation`. Esperado: FAIL de compilação (tipos inexistentes).
- [ ] **Step 4:** Implementar `task.rs` com as interfaces acima e re-exportar tudo em `lib.rs`. A validação converte o draft inteiro antes de tocar na tarefa, o que dá a atomicidade do `update`.
- [ ] **Step 5:** Rodar `cargo test -p pr-core --test validation`. Esperado: PASS.
- [ ] **Step 6:** `git add -A`.

### Task 4: Tempo estimado

**Files:**
- Create: `crates/pr-core/src/estimate.rs`, `crates/pr-core/tests/estimate.rs`
- Modify: `crates/pr-core/src/lib.rs`

**Interfaces:**
- Produces: `pub fn estimated_minutes(task: &Task) -> Option<u32>`; `Difficulty::minutes_per_page(self) -> u32` (3, 5, 8).

- [ ] **Step 1: Testes que falham.**

```rust
#[test]
fn informed_minutes_win_over_pages() {
    let t = make(TaskDraft { minutes: Some(50), pages: Some(10), difficulty: Some(3), ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&t), Some(50));
}

#[test]
fn pages_times_rate_by_difficulty_with_normal_as_default() {
    let with = |difficulty| make(TaskDraft { pages: Some(10), difficulty, ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&with(Some(1))), Some(30));
    assert_eq!(estimated_minutes(&with(Some(2))), Some(50));
    assert_eq!(estimated_minutes(&with(Some(3))), Some(80));
    assert_eq!(estimated_minutes(&with(None)), Some(50));
}

#[test]
fn no_minutes_and_no_pages_means_no_estimate() {
    assert_eq!(estimated_minutes(&make(draft("t", 1, 1), 0)), None);
}

#[test]
fn absurd_page_count_saturates() {
    let t = make(TaskDraft { pages: Some(u32::MAX), difficulty: Some(3), ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&t), Some(u32::MAX));
}
```

- [ ] **Step 2:** Rodar `cargo test -p pr-core --test estimate`. Esperado: FAIL de compilação.
- [ ] **Step 3:** Implementar com `saturating_mul`.
- [ ] **Step 4:** Rodar `cargo test -p pr-core --test estimate`. Esperado: PASS.
- [ ] **Step 5:** `git add -A`.

### Task 5: Transições de status

**Files:**
- Create: `crates/pr-core/src/status.rs`, `crates/pr-core/tests/status.rs`
- Modify: `crates/pr-core/src/lib.rs`

**Interfaces:**
- Produces: em `Task`: `start(&mut self) -> Result<(), TransitionError>` (Pending → InProgress), `pause(&mut self)` (InProgress → Pending), `complete(&mut self, now: DateTime<Utc>)` (Pending | InProgress → Done, grava `completed_at`), `reopen(&mut self)` (Done → Pending, limpa `completed_at`). `TransitionError { from: Status, action: Action }` com `Action` enum `Start | Pause | Complete | Reopen`; `Display` pt-BR. Em erro, a tarefa não muda.

- [ ] **Step 1: Testes que falham.**

```rust
#[test]
fn full_lifecycle() {
    let mut t = make(draft("t", 1, 1), 0);
    t.start().unwrap();
    assert_eq!(t.status, Status::InProgress);
    t.pause().unwrap();
    assert_eq!(t.status, Status::Pending);
    t.start().unwrap();
    t.complete(at(30)).unwrap();
    assert_eq!((t.status, t.completed_at), (Status::Done, Some(at(30))));
    t.reopen().unwrap();
    assert_eq!((t.status, t.completed_at), (Status::Pending, None));
}

#[test]
fn pending_task_can_be_completed_directly() { /* complete em Pending → Done */ }

#[test]
fn invalid_transitions_are_rejected_without_change() {
    let mut pending = make(draft("t", 1, 1), 0);
    assert_eq!(pending.pause().unwrap_err(), TransitionError { from: Status::Pending, action: Action::Pause });
    assert_eq!(pending.reopen().unwrap_err().action, Action::Reopen);
    let mut done = make(draft("t", 1, 1), 0);
    done.complete(at(1)).unwrap();
    let before = done.clone();
    assert_eq!(done.start().unwrap_err().from, Status::Done);
    assert_eq!(done.complete(at(2)).unwrap_err().action, Action::Complete);
    assert_eq!(done, before);
}
```

- [ ] **Step 2:** Rodar `cargo test -p pr-core --test status`. Esperado: FAIL de compilação.
- [ ] **Step 3:** Implementar em `status.rs` (bloco `impl Task`).
- [ ] **Step 4:** Rodar `cargo test -p pr-core --test status`. Esperado: PASS.
- [ ] **Step 5:** `git add -A`.

### Task 6: Validação de pré-requisitos

**Files:**
- Create: `crates/pr-core/src/graph.rs`, `crates/pr-core/tests/prerequisites.rs`
- Modify: `crates/pr-core/src/lib.rs`

**Interfaces:**
- Produces:
  - `pub fn validate_prerequisites(existing: &[Task], candidate: &Task) -> Result<(), GraphError>`: `candidate` substitui a tarefa de mesmo ID em `existing`, se houver (edição), ou é acrescentada (criação).
  - `GraphError` enum: `SelfReference`, `UnknownPrerequisite(TaskId)`, `Cycle(Vec<TaskId>)` (o caminho que fecha o ciclo, começando e terminando no candidato); `Display` pt-BR.
  - `pub(crate) fn dependents_of(tasks: &[Task]) -> HashMap<TaskId, Vec<TaskId>>` (arestas invertidas, só entre tarefas ativas), usado pela Task 7.

- [ ] **Step 1: Testes que falham.**

```rust
#[test]
fn self_reference_is_rejected() {
    let mut a = make(draft("A", 1, 1), 0);
    a.prerequisites.insert(a.id);
    assert_eq!(validate_prerequisites(&[], &a), Err(GraphError::SelfReference));
}

#[test]
fn unknown_prerequisite_is_rejected() {
    let ghost = TaskId::new();
    let a = make(TaskDraft { prerequisites: [ghost].into(), ..draft("A", 1, 1) }, 0);
    assert_eq!(validate_prerequisites(&[], &a), Err(GraphError::UnknownPrerequisite(ghost)));
}

#[test]
fn editing_a_task_into_a_cycle_is_rejected() {
    let b = make(draft("B", 1, 1), 0);
    let a = make(TaskDraft { prerequisites: [b.id].into(), ..draft("A", 1, 1) }, 1);
    let mut b_edit = b.clone();
    b_edit.prerequisites.insert(a.id);
    assert!(matches!(validate_prerequisites(&[a, b], &b_edit), Err(GraphError::Cycle(path)) if path.first() == Some(&b_edit.id) && path.last() == Some(&b_edit.id)));
}

#[test]
fn indirect_cycle_is_rejected() { /* A→B→C e editar C com pré-requisito A → Cycle */ }

#[test]
fn valid_chain_and_done_prerequisite_are_accepted() {
    let mut done = make(draft("Feito", 1, 1), 0);
    done.complete(at(5)).unwrap();
    let b = make(draft("B", 1, 1), 1);
    let a = make(TaskDraft { prerequisites: [b.id, done.id].into(), ..draft("A", 1, 1) }, 2);
    assert_eq!(validate_prerequisites(&[done, b], &a), Ok(()));
}
```

- [ ] **Step 2:** Rodar `cargo test -p pr-core --test prerequisites`. Esperado: FAIL de compilação.
- [ ] **Step 3:** Implementar: checar auto-referência, depois IDs desconhecidos, depois uma DFS a partir dos pré-requisitos do candidato que, se alcançar o candidato, devolve o caminho.
- [ ] **Step 4:** Rodar `cargo test -p pr-core --test prerequisites`. Esperado: PASS.
- [ ] **Step 5:** `git add -A`.

### Task 7: Herança de pré-requisitos

**Files:**
- Create: `crates/pr-core/src/inherit.rs`, `crates/pr-core/tests/inheritance.rs`
- Modify: `crates/pr-core/src/lib.rs`

**Interfaces:**
- Consumes: `dependents_of` (Task 6), `Task::is_active` (Task 3).
- Produces: `Effective { urgency: Urgency, urgency_source: Option<TaskId>, importance: Importance, importance_source: Option<TaskId> }` (`Serialize`, camelCase, `Copy, PartialEq, Debug`); `pub fn effective_attributes(tasks: &[Task]) -> HashMap<TaskId, Effective>` com uma entrada para cada tarefa.

Regra: para uma tarefa ativa X, os **doadores** são as tarefas ativas alcançáveis a partir de X seguindo "quem me tem como pré-requisito", passando só por tarefas ativas. O valor efetivo de cada atributo é o máximo entre o próprio e o dos doadores. `*_source` é o doador que deu o máximo, e só existe se esse máximo for estritamente maior que o próprio valor. Empate entre doadores: o de `created_at` mais antigo, depois o menor ID. Tarefas concluídas ficam com os próprios valores e fonte `None`. A travessia guarda os visitados, então termina mesmo com ciclo nos dados.

- [ ] **Step 1: Testes que falham.**

```rust
#[test]
fn direct_prerequisite_inherits_from_dependent() {
    let p = make(draft("Paralelo", 1, 3), 0);
    let d = make(TaskDraft { prerequisites: [p.id].into(), ..draft("Artigo 1", 5, 4) }, 1);
    let eff = effective_attributes(&[p.clone(), d.clone()])[&p.id];
    assert_eq!((eff.urgency.value(), eff.urgency_source), (5, Some(d.id)));
    assert_eq!((eff.importance.value(), eff.importance_source), (4, Some(d.id)));
}

#[test]
fn indirect_prerequisite_inherits_from_the_original_source() {
    /* A pré-req de B, B pré-req de C(U5 I5); A recebe U5 e I5 com fonte C */
}

#[test]
fn own_higher_value_is_kept_without_source() {
    /* P(U5 I5) pré-req de D(U3 I2): P fica U5/I5, fontes None */
}

#[test]
fn each_attribute_takes_its_own_maximum_donor() {
    let p = make(draft("P", 1, 1), 0);
    let d1 = make(TaskDraft { prerequisites: [p.id].into(), ..draft("D1", 5, 2) }, 1);
    let d2 = make(TaskDraft { prerequisites: [p.id].into(), ..draft("D2", 3, 5) }, 2);
    let eff = effective_attributes(&[p.clone(), d1.clone(), d2.clone()])[&p.id];
    assert_eq!((eff.urgency_source, eff.importance_source), (Some(d1.id), Some(d2.id)));
}

#[test]
fn done_dependent_and_done_link_stop_inheritance() {
    let p = make(draft("P", 1, 1), 0);
    let mut d = make(TaskDraft { prerequisites: [p.id].into(), ..draft("D", 5, 5) }, 1);
    d.complete(at(10)).unwrap();
    assert_eq!(effective_attributes(&[p.clone(), d])[&p.id].urgency_source, None);

    let a = make(draft("A", 1, 1), 0);
    let mut b = make(TaskDraft { prerequisites: [a.id].into(), ..draft("B", 1, 1) }, 1);
    b.complete(at(10)).unwrap();
    let c = make(TaskDraft { prerequisites: [b.id].into(), ..draft("C", 5, 5) }, 2);
    assert_eq!(effective_attributes(&[a.clone(), b, c])[&a.id].urgency.value(), 1);
}

#[test]
fn in_progress_dependent_still_donates() { /* D em andamento (start) doa normalmente */ }

#[test]
fn stored_cycle_terminates_and_covers_every_task() {
    let mut a = make(draft("A", 1, 1), 0);
    let mut b = make(draft("B", 5, 5), 1);
    a.prerequisites.insert(b.id);
    b.prerequisites.insert(a.id);
    let eff = effective_attributes(&[a.clone(), b.clone()]);
    assert_eq!(eff.len(), 2);
    assert_eq!(eff[&a.id].urgency.value(), 5);
}
```

- [ ] **Step 2:** Rodar `cargo test -p pr-core --test inheritance`. Esperado: FAIL de compilação.
- [ ] **Step 3:** Implementar `effective_attributes` com a regra acima (BFS por tarefa sobre `dependents_of`; centenas de tarefas, então O(n²) é aceitável).
- [ ] **Step 4:** Rodar `cargo test -p pr-core --test inheritance`. Esperado: PASS.
- [ ] **Step 5:** `git add -A`.

### Task 8: Ordenação, retrato e fechamento do E1

**Files:**
- Create: `crates/pr-core/src/rank.rs`, `crates/pr-core/src/snapshot.rs`, `crates/pr-core/tests/ranking.rs`, `crates/pr-core/tests/snapshot.rs`, `.agents/core.md`
- Modify: `crates/pr-core/src/lib.rs`, `crates/pr-core/tests/support/mod.rs` (`titles`), `CLAUDE.md` (roteamento)

**Interfaces:**
- Consumes: `effective_attributes` (Task 7), `dependents_of` (Task 6, para saber se um extra destrava uma tarefa principal), `estimated_minutes` (Task 4), `Task::is_extra`/`is_active` (Task 3).
- Produces:
  - `Criterion` enum: `ImmediateFirst` (urgência efetiva 5 antes das demais), `Importance` (efetiva, maior primeiro), `Urgency` (efetiva, maior primeiro), `Deadline` (mais próximo primeiro, sem prazo por último), `EstimatedTime` (menor primeiro, sem estimativa por último), `CreatedAt` (mais antiga primeiro).
  - `pub const DEFAULT_CRITERIA: &[Criterion] = &[ImmediateFirst, Importance, Urgency, Deadline, EstimatedTime, CreatedAt];`
  - `pub const EXTRAS_CRITERIA: &[Criterion] = &[Importance, CreatedAt];`
  - `RankedTask { task: Task, effective: Effective, estimated_minutes: Option<u32>, queue_position: Option<u32> }` (`Serialize`, camelCase).
  - `Snapshot { in_progress: Vec<RankedTask>, queue: Vec<RankedTask>, extras: Vec<RankedTask>, done: Vec<RankedTask> }` (`Serialize`, camelCase). Cada tarefa aparece em exatamente uma seção.
  - `pub fn snapshot(tasks: &[Task]) -> Snapshot` (usa `DEFAULT_CRITERIA`) e `pub fn snapshot_with(tasks: &[Task], criteria: &[Criterion]) -> Snapshot`.

Seções:
- `in_progress`: status `InProgress` (extras incluídos), ordenado pelos critérios.
- `queue`: `Pending` não extra, mais `Pending` extra que destrava (por cadeia ativa) alguma tarefa ativa não extra. Ordenada pelos critérios com a restrição de pré-requisito. `queue_position` = posição 1-based; nas outras seções é `None`.
- `extras`: os demais `Pending` extras, ordenados por `EXTRAS_CRITERIA` com a mesma restrição.
- `done`: `Done`, `completed_at` mais recente primeiro.

Desempate final, depois dos critérios, pelo `TaskId`, para a ordem ser determinística. Restrição de pré-requisito (o algoritmo que os critérios não determinam):

```rust
fn order(mut pending: Vec<RankedTask>, criteria: &[Criterion]) -> Vec<RankedTask> {
    pending.sort_by(|a, b| compare(a, b, criteria));
    let in_list: HashSet<TaskId> = pending.iter().map(|r| r.task.id).collect();
    let mut placed = HashSet::new();
    let mut out = Vec::with_capacity(pending.len());
    while !pending.is_empty() {
        let next = pending
            .iter()
            .position(|r| r.task.prerequisites.iter().all(|p| !in_list.contains(p) || placed.contains(p)))
            .unwrap_or(0);
        let r = pending.remove(next);
        placed.insert(r.task.id);
        out.push(r);
    }
    out
}
```

O `unwrap_or(0)` é o que faz um ciclo gravado nos dados terminar.

- [ ] **Step 1: Testes de ordenação que falham.** `tests/ranking.rs`, todos sobre `snapshot(&tasks).queue` com `titles(...)`:

```rust
#[test]
fn immediate_urgency_always_on_top() {
    let tasks = [make(draft("A", 1, 5), 0), make(draft("B", 5, 1), 1)];
    assert_eq!(titles(&snapshot(&tasks).queue), ["B", "A"]);
}

#[test]
fn below_immediate_importance_beats_urgency() {
    let tasks = [make(draft("U3 I4", 3, 4), 0), make(draft("U1 I5", 1, 5), 1)];
    assert_eq!(titles(&snapshot(&tasks).queue), ["U1 I5", "U3 I4"]);
}

#[test]
fn same_importance_breaks_by_urgency() { /* U3 I3 antes de U1 I3 */ }

#[test]
fn then_by_nearest_deadline_with_none_last() {
    let d = |s: &str| NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap();
    let tasks = [
        make(draft("Sem prazo", 1, 3), 0),
        make(TaskDraft { deadline: Some(d("2026-12-30")), ..draft("Quarta", 1, 3) }, 1),
        make(TaskDraft { deadline: Some(d("2026-12-25")), ..draft("Sexta", 1, 3) }, 2),
    ];
    assert_eq!(titles(&snapshot(&tasks).queue), ["Sexta", "Quarta", "Sem prazo"]);
}

#[test]
fn then_by_shortest_estimate_with_none_last() { /* minutos 60, 30, nenhum → 30, 60, nenhum */ }

#[test]
fn then_by_oldest_creation() { /* mesmos atributos, criadas em 5 e 1 → a de 1 primeiro */ }

#[test]
fn prerequisite_comes_before_dependent_even_when_criteria_prefer_dependent() {
    let p = make(draft("Paralelo", 1, 3), 0);
    let d = make(TaskDraft { prerequisites: [p.id].into(), deadline: Some(NaiveDate::from_ymd_opt(2026, 12, 25).unwrap()), ..draft("Artigo 1", 5, 4) }, 1);
    assert_eq!(titles(&snapshot(&[d, p]).queue), ["Paralelo", "Artigo 1"]);
}

#[test]
fn swapping_the_criteria_list_changes_the_order() {
    let tasks = [make(draft("U3 I4", 3, 4), 0), make(draft("U1 I5", 1, 5), 1)];
    assert_eq!(titles(&snapshot_with(&tasks, &[Criterion::Urgency, Criterion::Importance]).queue), ["U3 I4", "U1 I5"]);
}

#[test]
fn unknown_prerequisite_is_ignored() {
    let ghost = TaskId::new();
    let tasks = [make(TaskDraft { prerequisites: [ghost].into(), ..draft("A", 1, 5) }, 0), make(draft("B", 1, 4), 1)];
    assert_eq!(titles(&snapshot(&tasks).queue), ["A", "B"]);
}

#[test]
fn stored_cycle_still_returns_every_task() { /* A↔B gravados em ciclo → queue tem 2 tarefas */ }
```

- [ ] **Step 2: Testes de retrato que falham.** `tests/snapshot.rs`:

```rust
#[test]
fn in_progress_is_pinned_apart_including_extras() {
    let mut low = make(draft("Livro Y", 1, 1), 0);
    low.start().unwrap();
    let mut extra = make(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("Foucault", 1, 3) }, 1);
    extra.start().unwrap();
    let s = snapshot(&[low, extra, make(draft("Artigo 1", 5, 5), 2)]);
    assert_eq!(titles(&s.in_progress), ["Foucault", "Livro Y"]);
    assert_eq!(titles(&s.queue), ["Artigo 1"]);
}

#[test]
fn extras_live_in_their_own_section_by_importance_then_creation() { /* extras I2(0), I4(1), I4(2) → I4(1), I4(2), I2(0); fila vazia */ }

#[test]
fn extra_that_unlocks_a_main_task_joins_the_queue() {
    let extra = make(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("Base", 1, 1) }, 0);
    let main = make(TaskDraft { prerequisites: [extra.id].into(), ..draft("Artigo", 3, 4) }, 1);
    let s = snapshot(&[extra, main]);
    assert_eq!(titles(&s.queue), ["Base", "Artigo"]);
    assert!(s.extras.is_empty());
}

#[test]
fn done_tasks_leave_the_queue_newest_first() { /* concluídas em at(10) e at(20) → done = [at(20), at(10)]; fora da fila */ }

#[test]
fn queue_position_is_one_based_and_only_in_queue() { /* fila [1, 2]; in_progress/extras/done com None */ }

#[test]
fn every_task_appears_in_exactly_one_section() { /* conjunto misto: soma dos tamanhos == total e IDs sem repetição */ }

#[test]
fn monday_scenario_produces_the_expected_order() {
    let date = |d| NaiveDate::from_ymd_opt(2026, 12, d).unwrap();
    let paralelo = make(TaskDraft { pages: Some(8), ..draft("Artigo paralelo 1", 1, 3) }, 1);
    let artigo = make(TaskDraft { prerequisites: [paralelo.id].into(), deadline: Some(date(25)), pages: Some(30), difficulty: Some(3), ..draft("Artigo 1", 5, 4) }, 0);
    let relatorio = make(TaskDraft { deadline: Some(date(30)), ..draft("Relatório mensal", 3, 5) }, 2);
    let x = make(draft("Assunto X", 1, 5), 3);
    let y = make(draft("Assunto Y", 1, 4), 4);
    let s = snapshot(&[y, x, relatorio, artigo, paralelo]);
    assert_eq!(titles(&s.queue), ["Artigo paralelo 1", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
    let first = &s.queue[0];
    assert_eq!((first.effective.urgency.value(), first.estimated_minutes), (5, Some(40)));
}
```

- [ ] **Step 3:** Rodar `cargo test -p pr-core --test ranking --test snapshot`. Esperado: FAIL de compilação.
- [ ] **Step 4:** Implementar `rank.rs` (`Criterion`, as duas listas, `compare`, `order`) e `snapshot.rs` (montagem das seções). Re-exportar em `lib.rs`.
- [ ] **Step 5:** Rodar `cargo test -p pr-core`. Esperado: PASS de todos os testes do core.
- [ ] **Step 6: Docs.** `.agents/core.md`: mapa dos módulos e o fluxo `TaskDraft → Task::create/update → validate_prerequisites → effective_attributes → snapshot_with`; invariantes que o código garante (cada tarefa numa só seção, ordem determinística, termina com ciclo gravado); as regras em si são da seção 4 do spec, só referenciadas. Em `CLAUDE.md`, linha `| Modelo, validação, herança, ranqueamento | .agents/core.md |`.
- [ ] **Step 7:** Rodar `npm run check`. Esperado: tudo passa, sem avisos.
- [ ] **Step 8: Fechamento do E1.** `git add -A`. Disparar o revisor frio (spec + "E1" + `git diff --cached --stat`). Corrigir o que ele apontar e rodar `npm run check` de novo. Marcar os itens do E1 na seção 13 do spec e adicionar uma linha em "Onde paramos".
