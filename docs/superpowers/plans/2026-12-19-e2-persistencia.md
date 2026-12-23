# E2: Persistência — Plano de implementação

> **Executado.** Os checkboxes deste plano não foram mantidos durante a execução; o progresso real e a evidência ficam no spec, seção 13. O código atual pode ter divergido dos trechos daqui.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As tarefas ficam guardadas num arquivo SQLite na pasta de dados do app. O Tauri expõe os comandos de CRUD, de status e de fila. Cada comando devolve o retrato completo, e nenhum comando perde dados quando falha.

**Architecture:**
- **`pr-core`** ganha a trait `Store` e a `Library`, ambas em Rust puro. A `Library` orquestra cada comando: carrega, valida, grava de forma atômica, recarrega e devolve o `Snapshot`.
- **Novo crate `crates/pr-store`** implementa `Store` com `rusqlite` (SQLite embutido) e migrações versionadas.
- **`src-tauri`** só abre o banco, guarda a `Library` no estado e repassa os comandos.

**Tech Stack:**
- Rust 1.100;
- `rusqlite` 0.44 com o recurso `bundled`, que compila o SQLite dentro do executável, sem DLL e sem instalação;
- `tempfile` 3 nos testes;
- Tauri 2.13.

**Spec:** `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seções 3, 4, 7, 8, 9, 10 e 13). Regras de trabalho: `CLAUDE.md`. Mapa do core: `.agents/core.md`.

## Global Constraints

- **Público:** a usuária não usa ferramentas de desenvolvimento. Tudo funciona só com o instalador `.exe`: sem servidor de banco, sem Docker, sem git, sem instalar SQLite, sem rede. O banco é um único arquivo local criado pelo próprio app.
- **Arquivo do banco:** `paper-ranker.db`, dentro de `app_data_dir()` do Tauri (`com.paperranker.desktop`). A pasta é criada se não existir.
- **Código:** sem comentários; identificadores em inglês; mensagens para a usuária em pt-BR (`CLAUDE.md`).
- **Fonte única:** toda regra de negócio fica no `pr-core`, inclusive o que um comando faz (validar, limpar pré-requisitos ao excluir). O `pr-store` só converte linhas em `Task` e de volta. O `src-tauri` só liga os comandos.
- **Testes:** cada teste passa pela API pública do crate, em `crates/<crate>/tests/` ou `src-tauri/tests/`.
- **Dependências:** uma dependência entra no `Cargo.toml` só na tarefa que a usa. Toda crate nova tem `[lints] workspace = true`.
- **Commits:** cada tarefa termina com `git add -A`; o commit é um só, ao fechar a entrega (autorizado pelo usuário).
- **Gate:** `npm run check` passa sem erros nem avisos.
- **Formatos no banco:**
  - IDs são UUID em texto minúsculo com hífens;
  - datas e horas em RFC 3339 com nanossegundos e `Z`;
  - prazo em `AAAA-MM-DD`;
  - status em `pending`, `inProgress` ou `done`.

## Review Focus

1. **Banco criado por uma versão mais nova do app**, por exemplo depois de reinstalar uma versão antiga: abrir é recusado com uma mensagem pt-BR e o arquivo não é alterado. Teste na Task 2.
2. **Arquivo no caminho do banco que não é SQLite** (corrompido ou trocado): o app abre mesmo assim; os comandos devolvem uma mensagem pt-BR e o arquivo fica byte a byte igual. Teste na Task 4.
3. **Horário com nanossegundos**, que é o que o `Utc::now()` produz: volta do banco idêntico, senão o desempate por criação e a igualdade mudam depois de reabrir. Teste na Task 3.
4. **Pasta de dados com espaço e acento**, como um usuário do Windows chamado "Usuária Teste": abre e grava normalmente. Teste na Task 3.
5. **Falha do banco no meio de um commit** com várias tarefas: nada do commit fica gravado. Teste na Task 3 (FK violada na segunda tarefa).

---

## Ajustes da revisão do plano (vinculantes; prevalecem sobre o texto das tarefas)

Dois revisores leram o plano antes da execução: um avaliou a aderência ao spec e ao público, outro a parte técnica. O revisor técnico conferiu num build de rascunho:
- o `bundled` compila com MSVC;
- STRICT, FK adiada, upsert e rollback no `Drop` funcionam;
- datas com nanossegundos fazem ida e volta;
- caminho com acento funciona;
- um arquivo que não é SQLite falha sem ser alterado.

**Task 1**
- A mensagem de `Storage` passa a ser "Não foi possível acessar os dados: {e}", porque também vale para leitura.
- `Library::store()` fica só para os testes do core.
- Sai a asserção `urgency_source == None` do teste de exclusão, porque nunca falharia.
- `MemoryError` e `LibraryError` derivam `Debug`.

**Task 2**
- A migração não repete as faixas do core. Saem os CHECKs de urgência, importância, dificuldade, páginas e minutos, que já vivem em `task.rs` e são revalidados na leitura por `rows.rs`. Ficam NOT NULL, PK, FK e o CHECK de status, que é formato de armazenamento.
- `StoreError` ganha `NotADatabase`, mapeado de `ErrorCode::NotADatabase` e `DatabaseCorrupt`. Mensagem: "O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado. Feche o app e restaure uma cópia de segurança."
- Teste: um arquivo que não é SQLite dá `NotADatabase` e fica intacto.

**Task 3**
- `pr-core` sai de `[dev-dependencies]` e vai para `[dependencies]`, porque declarado nos dois lugares o lint dispara.
- `load` lê dentro de uma transação de leitura (`unchecked_transaction`).
- O teste da segunda-feira não repete a ordem da seção 4. Ele confere que o `snapshot()` antes de fechar é igual ao depois de reabrir.
- Novo teste `deferred_prerequisite_violation_rolls_back_and_store_stays_usable`: uma tarefa válida e outra com pré-requisito inexistente; o commit dá `Err`, `load` volta vazio e um commit seguinte funciona.
- Nova fixture `crates/pr-store/tests/fixtures/v1.db`, gerada uma única vez por um programa fora do repositório, com três tarefas:
  - "Base", extra, concluída;
  - "Artigo", com pré-requisito "Base", em andamento;
  - "Assunto", pendente.

  O teste `v1_database_from_a_real_install_loads_exactly` abre uma cópia dela em tempdir e confere títulos, status, tag, pré-requisito, `completed_at` e `schema_version == SCHEMA_VERSION`. A fixture nunca é regerada; cada versão de schema futura ganha a sua.
- O `tests/support/mod.rs` do `pr-store` tem `#![allow(dead_code)]`.

**Task 4**
- `serde_json` entra como dev-dependency do `src-tauri`.
- `lib.rs` exporta `pub mod backend` e `pub fn app_builder<R: tauri::Runtime>() -> tauri::Builder<R>`, que registra os 8 comandos. O `run()` usa esse builder.
- Os comandos são `async`, para não travar a thread da janela durante o `busy_timeout`.
- Se `Backend::run` está em `Unavailable`, ele tenta `open` de novo antes de devolver o erro. Teste: arquivo inválido, `run` falha, troca-se por um banco válido, `run` funciona.
- Falha de `app_data_dir()` vira `Backend::Unavailable`; o app não fecha.
- Testes IPC com `tauri::test` (feature `test` do `tauri` em dev-dependency): cada um dos 8 comandos é invocado pelo IPC com JSON camelCase, e o teste confere a seção certa do retrato. Se o mock do Tauri não puder ser usado, o fallback é a verificação manual dos 8 comandos, com ruling registrado.
- Os helpers de teste do `src-tauri` são a terceira cópia aceita.

**Task 5**
- `.agents/persistence.md` registra:
  - o modo de journal (DELETE, `synchronous=FULL`), que não deve virar WAL sem motivo;
  - que o `paper-ranker.db-journal` nunca deve ser apagado;
  - que o identificador `com.paperranker.desktop` é contrato de dados;
  - que a pasta é Roaming (`%APPDATA%`);
  - que a cascata de FK é só rede de segurança, já que a limpeza de referências é regra da `Library`;
  - a regra das fixtures.

**Decisões tomadas sem o usuário (registradas em "Onde paramos" para ele revisar)**
- **Banco danificado:** o arquivo fica intacto e o app mostra a mensagem. Não renomeia nem começa um banco vazio sozinho.
- **Cópia automática antes de migrar:** só faz sentido a partir da migração 2. A regra "antes de criar a migração 2, implementar a cópia `paper-ranker.db.v{n}.bak` antes de migrar" fica em `.agents/persistence.md`.
- **Instância única** (`tauri-plugin-single-instance`): fica para depois.
- **Desinstalador NSIS** (opção de apagar os dados): pendência da E5.
- **Runtime C do SQLite:** testar o `.exe` num Windows limpo, sem VC++ Redistributable. Pendência da E5.

---

## Estrutura de arquivos

```
crates/pr-core/src/store.rs        trait Store, Changes
crates/pr-core/src/library.rs      Library, LibraryError
crates/pr-core/tests/support/store.rs   MemoryStore (só para testes)
crates/pr-core/tests/library.rs
crates/pr-store/Cargo.toml
crates/pr-store/migrations/0001_initial.sql
crates/pr-store/src/lib.rs         re-exporta SqliteStore, StoreError
crates/pr-store/src/migrate.rs     MIGRATIONS, migrate
crates/pr-store/src/rows.rs        Task <-> linhas
crates/pr-store/src/sqlite.rs      SqliteStore (impl Store)
crates/pr-store/tests/migrations.rs
crates/pr-store/tests/store.rs
src-tauri/src/backend.rs           Backend (Ready | Unavailable)
src-tauri/src/commands.rs          #[tauri::command]s
src-tauri/tests/backend.rs
.agents/persistence.md
```

---

### Task 1: `Store` e `Library` no core

**Files:**
- Create: `crates/pr-core/src/store.rs`, `crates/pr-core/src/library.rs`, `crates/pr-core/tests/support/store.rs`, `crates/pr-core/tests/library.rs`
- Modify: `crates/pr-core/src/lib.rs`, `crates/pr-core/tests/support/mod.rs` (`pub mod store;`)

**Interfaces:**
- Consumes: `Task::create/update/start/pause/complete/reopen`, `validate_prerequisites`, `snapshot` (E1).
- Produces:
  - `pub struct Changes { pub upserts: Vec<Task>, pub deletes: Vec<TaskId> }` (`Default, Debug, Clone`).
  - `pub trait Store { type Error: std::error::Error + Send + Sync + 'static; fn load(&self) -> Result<Vec<Task>, Self::Error>; fn commit(&mut self, changes: Changes) -> Result<(), Self::Error>; }`. O contrato de `commit` é aplicar tudo ou nada.
  - `pub struct Library<S: Store>` com:
    - `new(store: S) -> Self`;
    - `snapshot(&self) -> Result<Snapshot, LibraryError<S::Error>>`;
    - `create(&mut self, draft: TaskDraft, now: DateTime<Utc>)`;
    - `update(&mut self, id: TaskId, draft: TaskDraft)`;
    - `start(&mut self, id)`;
    - `pause(&mut self, id)`;
    - `complete(&mut self, id, now)`;
    - `reopen(&mut self, id)`;
    - `delete(&mut self, id)`.

    Todos os métodos que alteram dados devolvem `Result<Snapshot, LibraryError<S::Error>>`.
  - `pub enum LibraryError<E> { Validation(ValidationError), Transition(TransitionError), Graph(GraphError), NotFound(TaskId), Storage(E) }`, com `Display` em pt-BR. `Validation`, `Transition` e `Graph` repassam a mensagem do erro interno. `NotFound` diz "Essa tarefa não existe mais.". `Storage` diz "Não foi possível salvar os dados: {e}". Implementa `std::error::Error`.

Fluxo de cada comando que altera dados:
1. `load()` e localizar a tarefa (`NotFound` se não existir).
2. Aplicar a mudança numa cópia.
3. Em `create` e `update`, chamar `validate_prerequisites(&existentes, &candidata)`.
4. `commit` com as mudanças.
5. `load()` de novo e devolver `snapshot(&tarefas)`. O retrato vem sempre do que foi gravado.

Qualquer erro antes do passo 4 retorna sem chamar `commit`. Em `delete`, o commit leva `deletes: [id]` e, em `upserts`, toda tarefa que tinha `id` nos pré-requisitos, já sem ele. `create` usa `TaskId::new()`.

- [x] **Step 1: `MemoryStore` de teste** em `tests/support/store.rs`:
  - guarda um `Vec<Task>`;
  - conta os commits (`pub commits: usize`);
  - `pub fail_next_commit: bool`, que quando ligado faz `commit` devolver um erro de teste sem aplicar nada;
  - o erro é `pub struct MemoryError;`, com `Display` e `Error`.
- [x] **Step 2: Testes que falham.** `tests/library.rs`:

```rust
#[test]
fn create_persists_and_returns_the_new_snapshot() {
    let mut lib = Library::new(MemoryStore::default());
    let s = lib.create(draft("Artigo 1", 5, 4), at(0)).unwrap();
    assert_eq!(titles(&s.queue), ["Artigo 1"]);
    assert_eq!(titles(&lib.snapshot().unwrap().queue), ["Artigo 1"]);
}

#[test]
fn invalid_draft_writes_nothing() {
    let mut lib = Library::new(MemoryStore::default());
    assert!(matches!(lib.create(draft("  ", 1, 1), at(0)), Err(LibraryError::Validation(ValidationError::EmptyTitle))));
    assert_eq!(lib.store().commits, 0);
}

#[test]
fn update_that_creates_a_cycle_is_refused_and_writes_nothing() { /* A pré-req de B; update de A com pré-req B → Err(Graph(Cycle(_))); commits continua 2; retrato igual ao anterior */ }

#[test]
fn update_keeps_status_and_creation_date() { /* start, depois update do título → in_progress com título novo e created_at igual */ }

#[test]
fn status_actions_move_the_task_between_sections() {
    /* create → queue; start → in_progress; pause → queue; complete(at(9)) → done com completed_at at(9); reopen → queue */
}

#[test]
fn invalid_transition_is_refused_and_writes_nothing() { /* pause em pendente → Err(Transition(_)); commits igual */ }

#[test]
fn unknown_id_is_not_found() { /* start(TaskId::new()) → Err(NotFound(id)); delete idem */ }

#[test]
fn delete_removes_the_task_and_its_references_so_dependents_stay_editable() {
    let mut lib = Library::new(MemoryStore::default());
    let base = only_id(&lib.create(draft("Base", 1, 1), at(0)).unwrap());
    let artigo = lib.create(TaskDraft { prerequisites: [base].into(), ..draft("Artigo", 5, 4) }, at(1)).unwrap();
    let artigo_id = artigo.queue.iter().find(|r| r.task.title == "Artigo").unwrap().task.id;
    let s = lib.delete(base).unwrap();
    assert_eq!(titles(&s.queue), ["Artigo"]);
    assert!(s.queue[0].task.prerequisites.is_empty());
    assert_eq!(s.queue[0].effective.urgency_source, None);
    assert!(lib.update(artigo_id, draft("Artigo revisado", 5, 4)).is_ok());
}

#[test]
fn storage_failure_is_reported_and_state_is_unchanged() {
    /* com uma tarefa criada, fail_next_commit = true; create → Err(Storage(MemoryError)); snapshot só com a tarefa antiga */
}

#[test]
fn library_errors_explain_in_portuguese() {
    assert_eq!(LibraryError::<MemoryError>::NotFound(TaskId::new()).to_string(), "Essa tarefa não existe mais.");
    assert_eq!(LibraryError::<MemoryError>::Validation(ValidationError::EmptyTitle).to_string(), "O título não pode ficar vazio.");
}
```

`only_id(&Snapshot) -> TaskId` é um helper do suporte: o ID da única tarefa do retrato. `Library::store(&self) -> &S` também entra na API pública; os testes e o `src-tauri` (para fechar a conexão nos testes) usam esse acesso.

- [x] **Step 3:** `cargo test -p pr-core --test library` → FAIL de compilação.
- [x] **Step 4:** Implementar `store.rs` e `library.rs` e re-exportar `Store`, `Changes`, `Library` e `LibraryError` em `lib.rs`.
- [x] **Step 5:** `cargo test -p pr-core` → PASS em tudo, inclusive nos testes da E1.
- [x] **Step 6:** `git add -A`.

### Task 2: Crate `pr-store` e migrações

**Files:**
- Create: `crates/pr-store/Cargo.toml`, `crates/pr-store/migrations/0001_initial.sql`, `crates/pr-store/src/lib.rs`, `crates/pr-store/src/migrate.rs`, `crates/pr-store/src/sqlite.rs` (só `open` nesta tarefa), `crates/pr-store/tests/migrations.rs`
- Modify: `Cargo.toml` (membro `crates/pr-store`)

**Interfaces:**
- Produces:
  - `SqliteStore::open(path: &Path) -> Result<SqliteStore, StoreError>`. Abre ou cria o arquivo, liga `PRAGMA foreign_keys = ON`, define `busy_timeout` de 5 s e roda `migrate`.
  - `SqliteStore::schema_version(&self) -> Result<u32, StoreError>`.
  - `pub const SCHEMA_VERSION: u32`, igual ao número de migrações.
  - `StoreError`: `Sqlite(rusqlite::Error)`, `NewerSchema { found: u32, supported: u32 }`, `InvalidData(String)`. `Display` em pt-BR:
    - `NewerSchema` diz "Este arquivo de dados foi criado por uma versão mais nova do Paper Ranker (versão {found}; esta aceita até {supported}). Instale a versão mais recente."
    - `Sqlite` diz "Erro no banco de dados: {e}".
    - `InvalidData` diz "Dado inválido no banco: {0}".

    Implementa `std::error::Error`.
- Dependências: `rusqlite = { version = "0.44", features = ["bundled"] }`, `pr-core = { path = "../pr-core" }`, `uuid` e `chrono`, com os mesmos recursos do `pr-core`. Dev: `tempfile = "3"`. Cada uma só entra quando o código a usa: `pr-core`, `uuid` e `chrono` na Task 3.

Migração 1 (`0001_initial.sql`), tabelas `STRICT`:
- **`tasks`:**
  - `id TEXT PRIMARY KEY`, `title TEXT NOT NULL`;
  - `urgency INTEGER NOT NULL CHECK (urgency IN (1,3,5))`;
  - `importance INTEGER NOT NULL CHECK (importance BETWEEN 1 AND 5)`;
  - `pages INTEGER CHECK (pages > 0)`;
  - `difficulty INTEGER CHECK (difficulty BETWEEN 1 AND 3)`;
  - `minutes INTEGER CHECK (minutes > 0)`;
  - `deadline TEXT`, `notes TEXT NOT NULL`;
  - `status TEXT NOT NULL CHECK (status IN ('pending','inProgress','done'))`;
  - `created_at TEXT NOT NULL`, `completed_at TEXT`.
- **`tags`:** `id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `is_system INTEGER NOT NULL`. A migração insere `('00000000-0000-0000-0000-000000000001', 'Conhecimento extra', 1)`, que é o `TagId::EXTRA`.
- **`task_tags`:**
  - `task_id` referencia `tasks(id)` com `ON DELETE CASCADE`;
  - `tag_id` referencia `tags(id)`;
  - `PRIMARY KEY (task_id, tag_id)`.
- **`task_prerequisites`:**
  - `task_id` e `prerequisite_id` referenciam `tasks(id)`, ambas com `ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED`; o adiamento permite gravar no mesmo commit uma tarefa e o pré-requisito dela.
  - `PRIMARY KEY (task_id, prerequisite_id)`.

`migrate(conn: &mut Connection) -> Result<(), StoreError>`:
1. Ler `PRAGMA user_version`.
2. Se ele for maior que `SCHEMA_VERSION`, devolver `NewerSchema` sem tocar no arquivo.
3. Senão, para cada migração pendente, numa transação: `execute_batch(sql)` seguido de `PRAGMA user_version = n`, e depois `commit`.

`MIGRATIONS: &[&str] = &[include_str!("../migrations/0001_initial.sql")]`.

- [x] **Step 1: Testes que falham.** `tests/migrations.rs`, todos sobre um `tempfile::tempdir()`:

```rust
#[test]
fn new_database_is_created_at_the_current_version() {
    let dir = tempfile::tempdir().unwrap();
    let store = SqliteStore::open(&dir.path().join("paper-ranker.db")).unwrap();
    assert_eq!(store.schema_version().unwrap(), SCHEMA_VERSION);
}

#[test]
fn reopening_an_existing_database_keeps_the_version_and_does_not_rerun_migrations() {
    /* open, drop, open de novo → schema_version == SCHEMA_VERSION; e a tabela tags tem exatamente 1 linha (rusqlite::Connection::open direto no arquivo, depois de dropar o store) */
}

#[test]
fn database_from_a_newer_app_is_refused_untouched() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("paper-ranker.db");
    drop(SqliteStore::open(&path).unwrap());
    rusqlite::Connection::open(&path).unwrap().pragma_update(None, "user_version", SCHEMA_VERSION + 1).unwrap();
    let before = std::fs::read(&path).unwrap();
    let err = SqliteStore::open(&path).err().unwrap();
    assert!(matches!(err, StoreError::NewerSchema { found, supported } if found == SCHEMA_VERSION + 1 && supported == SCHEMA_VERSION));
    assert!(err.to_string().contains("versão mais nova do Paper Ranker"));
    assert_eq!(std::fs::read(&path).unwrap(), before);
}

#[test]
fn system_extra_tag_exists_with_the_fixed_id() {
    /* depois de open: SELECT name, is_system FROM tags WHERE id = TagId::EXTRA.0.to_string() → ("Conhecimento extra", 1) */
}
```

`rusqlite` e `pr-core` entram como dev-dependencies do teste nesta tarefa, se o código de `src/` ainda não os usar.

- [x] **Step 2:** `cargo test -p pr-store --test migrations` → FAIL de compilação.
- [x] **Step 3:** Implementar `Cargo.toml`, a migração, `migrate.rs` e `SqliteStore::open/schema_version`.
- [x] **Step 4:** `cargo test -p pr-store --test migrations` → PASS. `cargo clippy -p pr-store --all-targets -- -D warnings` → sem avisos.
- [x] **Step 5:** `git add -A`.

### Task 3: `SqliteStore` implementa `Store`

**Files:**
- Create: `crates/pr-store/src/rows.rs`, `crates/pr-store/tests/store.rs`
- Modify: `crates/pr-store/src/sqlite.rs`, `crates/pr-store/Cargo.toml` (`pr-core`, `uuid`, `chrono`)

**Interfaces:**
- Consumes: `Store`, `Changes` (Task 1); `SqliteStore::open` (Task 2).
- Produces: `impl Store for SqliteStore { type Error = StoreError; }`.
  - **`load`** devolve as tarefas ordenadas por `created_at, id`, com as tags e os pré-requisitos.
  - **`commit`** roda numa única transação:
    1. Para cada upsert, grava a linha com `INSERT … ON CONFLICT(id) DO UPDATE`. `INSERT OR REPLACE` não serve, porque apagaria as associações em cascata.
    2. Apaga e reinsere as linhas de `task_tags` e `task_prerequisites` daquela tarefa.
    3. Apaga os `deletes`.
    4. Faz o `commit`. Qualquer erro desfaz tudo.
  - **`rows.rs`** concentra a conversão. Valores fora do domínio na leitura viram `StoreError::InvalidData`, via `Urgency::try_from` etc. Datas são gravadas com `to_rfc3339_opts(SecondsFormat::Nanos, true)`.

- [x] **Step 1: Testes que falham.** `tests/store.rs`:

```rust
#[test]
fn every_field_round_trips() {
    /* tarefa com todos os campos: tag EXTRA, pages 12, difficulty 3, minutes 50, deadline 2026-12-25, notes "Ler cap. 2", um pré-requisito, status InProgress; e outra Done com completed_at; commit; load == as duas tarefas (assert_eq! nos Vec ordenados por created_at) */
}

#[test]
fn nanosecond_timestamps_round_trip_exactly() {
    let created = Utc.with_ymd_and_hms(2026, 12, 21, 8, 0, 0).unwrap() + chrono::Duration::nanoseconds(123_456_789);
    /* Task::create(draft, id, created); commit; load()[0].created_at == created */
}

#[test]
fn extra_tag_is_applied_and_removed_through_the_association() {
    /* commit com tags {EXTRA} → load is_extra; update tags vazias e commit → load !is_extra; e SELECT COUNT(*) FROM task_tags == 0 */
}

#[test]
fn data_survives_closing_and_reopening_the_file() {
    /* open, commit duas tarefas, drop; open de novo → load com as duas */
}

#[test]
fn deleting_cascades_its_associations() {
    /* A com pré-req B e tag EXTRA; commit deletes [A] → load só B; task_tags e task_prerequisites vazias */
}

#[test]
fn failed_commit_writes_nothing() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&dir.path().join("paper-ranker.db")).unwrap();
    let ok = make(draft("Válida", 1, 1), 0);
    let bad = make(TaskDraft { tags: [TagId(uuid::Uuid::from_u128(99))].into(), ..draft("Tag inexistente", 1, 1) }, 1);
    assert!(store.commit(Changes { upserts: vec![ok, bad], deletes: vec![] }).is_err());
    assert!(store.load().unwrap().is_empty());
}

#[test]
fn works_in_a_folder_with_spaces_and_accents() {
    /* tempdir().join("Usuária Teste").join("Paper Ranker"); create_dir_all; open; commit; drop; open; load com a tarefa */
}

#[test]
fn library_over_sqlite_runs_the_monday_scenario() {
    /* Library::new(SqliteStore::open(..)); cria as 5 tarefas do exemplo de segunda-feira pela Library (pré-requisito por ID); drop; reabre; snapshot().queue == ordem esperada da seção 4 */
}
```

Os testes usam um `tests/support/mod.rs` próprio do `pr-store`, com `draft`, `at` e `make` iguais aos do `pr-core`. A duplicação é aceita: são helpers de teste de crates diferentes, e o `pr-core` não exporta código de teste.

- [x] **Step 2:** `cargo test -p pr-store --test store` → FAIL de compilação (`Store` não implementado).
- [x] **Step 3:** Implementar `rows.rs` e `impl Store for SqliteStore`.
- [x] **Step 4:** `cargo test -p pr-store` → PASS. Clippy sem avisos.
- [x] **Step 5:** `git add -A`.

### Task 4: Comandos Tauri

**Files:**
- Create: `src-tauri/src/backend.rs`, `src-tauri/src/commands.rs`, `src-tauri/tests/backend.rs`
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml` (`pr-core`, `pr-store`, `chrono`; dev `tempfile`)

**Interfaces:**
- Consumes: `Library`, `LibraryError` (Task 1); `SqliteStore`, `StoreError` (Tasks 2–3).
- Produces:
  - `pub enum Backend { Ready(Library<SqliteStore>), Unavailable(String) }`.
  - `pub fn Backend::open(data_dir: &Path) -> Backend`: cria a pasta, abre `data_dir.join("paper-ranker.db")` e, em erro, guarda a mensagem pt-BR "Não foi possível abrir os dados do Paper Ranker: {erro}". O app nunca fecha sozinho por causa do banco.
  - `pub fn Backend::run(&mut self, command: impl FnOnce(&mut Library<SqliteStore>) -> Result<Snapshot, LibraryError<StoreError>>) -> Result<Snapshot, String>`. Em `Unavailable`, devolve `Err` com a mensagem guardada. Em erro de comando, devolve `Err(erro.to_string())`.
  - Comandos em `commands.rs`, todos `-> Result<Snapshot, String>`, sobre `State<'_, Mutex<Backend>>`:
    - `get_snapshot()`;
    - `create_task(draft: TaskDraft)`;
    - `update_task(id: TaskId, draft: TaskDraft)`;
    - `start_task(id)`;
    - `pause_task(id)`;
    - `complete_task(id)`;
    - `reopen_task(id)`;
    - `delete_task(id)`.

    O horário é `Utc::now()` só aqui. O mutex é travado com `lock().unwrap_or_else(PoisonError::into_inner)`: o estado verdadeiro está no banco, então recuperar depois de um pânico é seguro.
  - `lib.rs`:
    1. No `setup`, `app.path().app_data_dir()?`.
    2. `app.manage(Mutex::new(Backend::open(&dir)))`.
    3. `invoke_handler(tauri::generate_handler![...])` com os 8 comandos.

    Os argumentos chegam do JS em camelCase (`{ id, draft: { title, urgency, … } }`).

- [x] **Step 1: Testes que falham.** `src-tauri/tests/backend.rs`:

```rust
#[test]
fn missing_data_folder_is_created_on_first_run() {
    let dir = tempfile::tempdir().unwrap();
    let data_dir = dir.path().join("com.paperranker.desktop");
    let mut backend = Backend::open(&data_dir);
    assert!(backend.run(|lib| lib.snapshot()).unwrap().queue.is_empty());
    assert!(data_dir.join("paper-ranker.db").exists());
}

#[test]
fn tasks_survive_an_app_restart() {
    /* open, run create, drop; open de novo no mesmo dir → snapshot com a tarefa */
}

#[test]
fn non_sqlite_file_leaves_the_app_usable_with_a_message_and_the_file_intact() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("paper-ranker.db");
    std::fs::write(&path, b"isto nao e um banco").unwrap();
    let mut backend = Backend::open(dir.path());
    let err = backend.run(|lib| lib.snapshot()).unwrap_err();
    assert!(err.starts_with("Não foi possível abrir os dados do Paper Ranker"));
    assert_eq!(std::fs::read(&path).unwrap(), b"isto nao e um banco");
}

#[test]
fn command_errors_reach_the_ui_in_portuguese() {
    /* run(|lib| lib.create(draft("   ", 1, 1), Utc::now())) → Err("O título não pode ficar vazio.") */
}

#[test]
fn snapshot_json_matches_the_ui_contract() {
    /* serde_json::to_value(snapshot) depois de criar uma tarefa: chaves "inProgress", "queue", "extras", "done"; queue[0].task.id é string; queue[0].task.urgency é número */
}
```

- [x] **Step 2:** `cargo test -p paper-ranker --test backend` → FAIL de compilação.
- [x] **Step 3:** Implementar `backend.rs`, `commands.rs` e o `lib.rs`.
- [x] **Step 4:** `cargo test -p paper-ranker` → PASS.
- [x] **Step 5: Verificação no app real.**
  1. Rodar `npm run tauri dev`. A janela abre e o arquivo `%APPDATA%\com.paperranker.desktop\paper-ranker.db` passa a existir.
  2. No devtools, rodar `window.__TAURI_INTERNALS__.invoke("create_task", { draft: { title: "Teste", urgency: 5, importance: 4 } })`. Ele devolve um retrato com "Teste" na fila.
  3. Fechar o app, abrir de novo e rodar `invoke("get_snapshot")`. A tarefa continua lá.
  4. Excluir a tarefa de teste com `delete_task`.
- [x] **Step 6:** `git add -A`.

### Task 5: Docs, gate, revisão e commit da E2

**Files:**
- Create: `.agents/persistence.md`
- Modify: `CLAUDE.md` (roteamento), `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seção 7 e seção 13), `.agents/core.md` (`Library` e `Store` no mapa e no fluxo)

- [x] **Step 1: Docs.**
  - `.agents/persistence.md`:
    - onde fica o arquivo;
    - como adicionar uma migração (novo `000N_*.sql` no fim de `MIGRATIONS`, nunca editar uma antiga);
    - formatos gravados;
    - por que `bundled` (o `.exe` leva o SQLite junto);
    - o que acontece com banco mais novo ou corrompido;
    - os comandos e o contrato "todo comando devolve o retrato".
  - `CLAUDE.md`: linha `| Banco, migrações, comandos Tauri | .agents/persistence.md |`.
  - Spec, seção 7: o SQLite fica no crate `pr-store`, que o `src-tauri` usa; a trait `Store` e a `Library` ficam no `pr-core`.
- [x] **Step 2:** `npm run check` → exit 0, sem avisos.
- [x] **Step 3:** Revisor frio (`CLAUDE.md`, Sessão 3): passar o spec, "E2" e a lista de arquivos alterados. Corrigir os achados com TDD e rodar `npm run check` de novo.
- [x] **Step 4:** Marcar os itens da E2 na seção 13 com a evidência e adicionar uma linha em "Onde paramos". Depois `git add -A` e `git commit` (`feat: E2 persistence (SQLite store + Tauri commands)`).
