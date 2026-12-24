# Gerenciamento de tags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tags do usuário (nome e cor) criadas, editadas e excluídas pela janela Tags e pelo formulário, exibidas nas duas telas e filtráveis com OU/E; Conhecimento extra continua tag de sistema, só com a cor editável.

**Architecture:** A tag vira entidade do `pr-core` (`Tag`, validação, comandos da `Library`), o `Store` passa a carregar e gravar tags, o retrato ganha `tags`, o backup sobe para v3 e o banco ganha a migração 0003. A UI só exibe: etiqueta com texto preto/branco calculado numa função, combobox comum extraído do seletor de pré-requisitos, filtros na visão Tarefas e a janela Tags no menu ⋯.

**Tech Stack:** Rust (pr-core, pr-store com rusqlite), Tauri 2, React + TypeScript, TanStack Table, Radix/shadcn, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-24-gerenciamento-de-tags-design.md`. **DoD e fonte da verdade visual:** `docs/superpowers/mocks/recomendacao.png`, `tarefas.png`, `formulario.png`, `tags.png` (e os `.html`), nos dois temas.

## Global Constraints

- Código sem comentários; nomes, tipos e testes carregam o significado (CLAUDE.md).
- Toda regra de tag mora em `crates/pr-core`; a UI só exibe o que o core devolve.
- Interface e mensagens em pt-BR; identificadores em inglês.
- 100% offline; Windows primeiro, sem APIs que impeçam macOS/Linux.
- Testes pela interface pública; asserção nunca é ajustada só para ficar verde.
- Nome da tag: espaços nas pontas removidos, não vazio, no máximo 40 caracteres, único sem diferenciar maiúsculas (inclui "Conhecimento extra").
- Cor: `#RRGGBB`, aceita minúsculas, guardada em maiúsculas.
- Conhecimento extra: ID `00000000-0000-0000-0000-000000000001`, nome fixo "Conhecimento extra", cor inicial `#CDC3E6`, não pode ser renomeada nem excluída.
- Cores iniciais em rodízio: `#7FA7D9`, `#8CC5A3`, `#E8A87C`, `#D98FB0`, `#E4CF7A`, `#9FD0D6`, `#B39DDB`, `#C9A27E`.
- Mensagens de erro (copiar exatamente): "Dê um nome à tag.", "O nome da tag pode ter até 40 caracteres.", "Já existe uma tag com esse nome.", "A cor precisa estar no formato #RRGGBB.", "A tag Conhecimento extra não pode ser renomeada nem excluída.", "Essa tag não existe mais."
- Gate: `npm run check` com exit 0 e zero avisos (ver `.agents/build-and-test.md`).
- Commit ao fim de cada tarefa, na branch `feat/tags`, terminando com as linhas de atribuição da sessão.

## Review Focus

1. Renomear uma tag só trocando maiúsculas ("teoria" → "Teoria") é permitido: a unicidade ignora a própria tag. Teste na Task 2.
2. No formulário, digitar um nome que já existe com outra caixa ("sociologia") oferece a tag existente, e não "Criar tag". Teste na Task 9.
3. Excluir uma tag que está marcada no filtro Tag (na sessão e no estado salvo) tira a tag do filtro na hora; a tabela não fica vazia por um ID morto. Teste na Task 8.
4. Exportar e importar um backup mantém a cor editada da Conhecimento extra e as tags das tarefas concluídas. Teste na Task 3.
5. Hex de 3 dígitos (`#abc`), sem `#` ou com espaços é recusado com a mensagem da cor; minúsculas são aceitas e voltam em maiúsculas. Teste na Task 1 e, na tela, na Task 10.

---

### Task 1: Modelo e validação da tag no core

**Files:**
- Create: `crates/pr-core/src/tag.rs`
- Modify: `crates/pr-core/src/task.rs` (mover `TagId` para `tag.rs`; tirar `is_known` e a checagem de `UnknownTag` de `ValidFields`), `crates/pr-core/src/lib.rs`
- Test: `crates/pr-core/tests/tags.rs`

**Interfaces:**
- Produces:
  - `pub struct TagId(pub Uuid)` com `TagId::EXTRA` e `TagId::new()` (em `tag.rs`, reexportado como hoje).
  - `pub struct Tag { pub id: TagId, pub name: String, pub color: String }` (Serialize/Deserialize camelCase).
  - `pub struct TagDraft { pub name: String, pub color: String }` (Deserialize camelCase, default).
  - `pub const EXTRA_TAG_NAME: &str = "Conhecimento extra"`, `pub const EXTRA_TAG_COLOR: &str = "#CDC3E6"`.
  - `impl Tag { pub fn extra(color: &str) -> Result<Tag, TagError>; pub fn create(draft: TagDraft, id: TagId) -> Result<Tag, TagError>; pub fn is_system(&self) -> bool }`.
  - `pub fn normalize_color(raw: &str) -> Result<String, TagError>`, `pub fn normalize_name(raw: &str) -> Result<String, TagError>`.
  - `pub fn refuse_duplicate_name(tags: &[Tag], name: &str, except: Option<TagId>) -> Result<(), TagError>`.
  - `pub enum TagError { EmptyName, NameTooLong, DuplicateName, InvalidColor, SystemTag, NotFound(TagId) }` com `Display` nas mensagens das Global Constraints.
  - `ValidationError::UnknownTag(TagId)` continua existindo (usado nas Tasks 2 e 3).

- [ ] **Step 1: Write the failing tests** em `tests/tags.rs`: `name_is_trimmed`, `blank_name_is_refused` (`"   "` → `EmptyName`), `name_up_to_40_chars_is_accepted_and_41_refused`, `lowercase_hex_is_stored_uppercase` (`"#cdc3e6"` → `"#CDC3E6"`), `malformed_colors_are_refused` (`"#abc"`, `"CDC3E6"`, `" #CDC3E6"`, `"#GGGGGG"` → `InvalidColor`), `duplicate_name_ignores_case` (contra "Sociologia" e contra `EXTRA_TAG_NAME`), `duplicate_check_skips_the_tag_itself`, `error_messages_are_in_portuguese` (compara `to_string()` com as mensagens exatas).
- [ ] **Step 2:** `cargo test -p pr-core --features testing --test tags` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `tag.rs`; tamanho do nome em `chars().count()`; comparação de nomes por `to_lowercase()`.
- [ ] **Step 4:** `cargo test -p pr-core --features testing` → PASS (os testes atuais de tarefa com tag desconhecida migram para a Task 2; remova-os daqui só se o comportamento passou para a `Library`).
- [ ] **Step 5: Commit** `feat(core): modelo e validação da tag`.

### Task 2: Store, Library e retrato com tags

**Files:**
- Modify: `crates/pr-core/src/store.rs`, `library.rs`, `snapshot.rs`, `testing.rs`, `lib.rs`
- Modify: `crates/pr-core/tests/ui_contract.rs` (Monday ganha tags), `ui/fixtures/*.json` (regerar com `UPDATE_UI_FIXTURES=1`)
- Test: `crates/pr-core/tests/tags.rs`, `crates/pr-core/tests/library.rs`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `pub struct Stored { pub tasks: Vec<Task>, pub tags: Vec<Tag> }`; `Store::load(&self) -> Result<Stored, Self::Error>`.
  - `Changes { upserts, deletes, tag_upserts: Vec<Tag>, tag_deletes: Vec<TagId> }` (todos `Default`). Ordem de aplicação que todo `Store` respeita: `tag_upserts`, `upserts`, `deletes`, `tag_deletes`.
  - `Snapshot` ganha `pub tags: Vec<Tag>` (na ordem do `Store`; a ordem de exibição é da UI, Task 6). `snapshot(&[Task])` continua com a mesma assinatura e `tags` vazio; a `Library` preenche.
  - `Library::create_tag(&mut self, draft: TagDraft) -> Outcome`, `update_tag(&mut self, id: TagId, draft: TagDraft) -> Outcome`, `delete_tag(&mut self, id: TagId) -> Outcome`.
  - `LibraryError::Tag(TagError)`, com `Display` repassando a mensagem.
  - `create`/`update` de tarefa recusam tag que não está em `Stored.tags` com `ValidationError::UnknownTag`.
  - `testing::MemoryState` ganha `tags: Vec<Tag>`, iniciado com `Tag::extra(EXTRA_TAG_COLOR)`; `testing::tag(name: &str, color: &str) -> TagDraft`.

- [ ] **Step 1: Write the failing tests:** `create_tag_appears_in_snapshot`; `update_tag_renames_and_recolors`; `renaming_only_case_is_allowed` (Review Focus 1); `rename_to_existing_name_is_refused`; `extra_tag_accepts_only_color` (cor muda; nome diferente → `SystemTag`; o nome volta sempre "Conhecimento extra"); `deleting_extra_is_refused`; `delete_tag_removes_it_from_every_task_including_done` (num único commit: `commits` sobe 1); `delete_unknown_tag_is_not_found`; `task_with_unknown_tag_is_refused` (create e update); `user_tags_do_not_change_queue_order` (mesma fila com e sem tags do usuário em `monday()`).
- [ ] **Step 2:** `cargo test -p pr-core --features testing` → FAIL.
- [ ] **Step 3:** Implementar. `Library::save` devolve `Snapshot { tags: stored.tags, ..snapshot(&stored.tasks) }`. `delete_tag` monta `upserts` com as tarefas que tinham a tag e `tag_deletes: vec![id]`.
- [ ] **Step 4:** Em `ui_contract.rs`, dar tags à Monday (criadas por `Library` ou montadas com IDs fixos `TagId(Uuid::from_u128(0x201..))`): Metodologia `#8CC5A3` e Sociologia `#7FA7D9` em Artigo paralelo 1; Fichamento `#E8A87C`, Metodologia, Sociologia em Artigo 1; Orientação `#2F5D8A` em Relatório mensal; Teoria `#B39DDB` em Curiosidade Foucault; o retrato da fixture inclui as 6 tags (Extra + 5). Regerar: `UPDATE_UI_FIXTURES=1 cargo test -p pr-core --features testing --test ui_contract`; depois rodar sem a variável → PASS.
- [ ] **Step 5:** `cargo test -p pr-core --features testing` → PASS. Commit `feat(core): comandos de tag e tags no retrato`.

### Task 3: Backup v3

**Files:**
- Modify: `crates/pr-core/src/backup.rs`, `library.rs` (`export`, `import`)
- Create: `crates/pr-core/tests/fixtures/backup-v3.json` (gerado uma vez a partir de um retrato com tags e nunca regerado)
- Test: `crates/pr-core/tests/backup.rs`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `BACKUP_VERSION = 3`; `Backup { exported_at, tags: Vec<Tag>, tasks }`; JSON `{ app, version, exportedAt, tags, tasks }`.
  - `BackupError` ganha `InvalidTag { number: usize, reason: Option<TagError> }`, `DuplicateTag { number: usize }`, `MissingExtraTag`. Mensagens: "A tag nº {n} do backup tem dados inválidos." (+ " {motivo}"), "A tag nº {n} do backup repete o nome ou o identificador de outra tag.", "O backup não traz a tag Conhecimento extra."
  - v1/v2: `tags = vec![Tag::extra(EXTRA_TAG_COLOR)]`.
  - v3: cada tag passa por `Tag::create` (a Extra por `Tag::extra`, ignorando o nome do arquivo); IDs e nomes repetidos → `DuplicateTag`; sem Extra → `MissingExtraTag`; tarefa com tag fora da lista → `InvalidTask { reason: Some(UnknownTag) }`.
  - `Library::import` grava `tag_upserts = backup.tags` e `tag_deletes` = tags atuais fora do backup, no mesmo commit.

- [ ] **Step 1: Write the failing tests:** `v3_round_trip_keeps_tags_colors_and_done_tasks` (Review Focus 4: Extra recolorida e tarefa concluída com tag); `v1_and_v2_fixtures_import_with_default_extra_color`; `v3_fixture_imports`; `task_with_tag_missing_from_file_is_refused`; `repeated_tag_name_is_refused`; `user_tag_with_extra_id_is_refused`; `file_without_extra_is_refused`; `extra_name_from_file_is_ignored`; `import_replaces_tags_in_one_commit`.
- [ ] **Step 2:** `cargo test -p pr-core --features testing --test backup` → FAIL.
- [ ] **Step 3:** Implementar; gerar `backup-v3.json` uma vez e conferir à mão que tem `version: 3`, a Extra e duas tags do usuário.
- [ ] **Step 4:** `cargo test -p pr-core --features testing` → PASS.
- [ ] **Step 5:** Commit `feat(core): backup v3 com tags`.

### Task 4: Banco (migração 0003 e tags no SQLite)

**Files:**
- Create: `crates/pr-store/migrations/0003_tag_color.sql`
- Modify: `crates/pr-store/src/migrate.rs` (`MIGRATIONS`), `rows.rs`, `sqlite.rs`
- Test: `crates/pr-store/tests/migrations.rs`, `crates/pr-store/tests/store.rs`

**Interfaces:**
- Consumes: `Stored`, `Changes` da Task 2.
- Produces: `0003_tag_color.sql`: `ALTER TABLE tags ADD COLUMN color TEXT NOT NULL DEFAULT '#CDC3E6';`. `rows.rs`: `read_tags`, `write_tag` (upsert de nome e cor), `delete_tag` (apaga `task_tags` da tag e depois a tag). `SqliteStore::commit` aplica na ordem da Task 2.

- [ ] **Step 1: Write the failing tests:** `migration_3_gives_extra_its_color` (banco v2 → v3, Extra com `#CDC3E6`, `.v2.bak` criado); `fresh_database_has_extra_with_color`; `tags_and_links_survive_reopen`; `deleting_a_tag_leaves_no_orphan_links` (conta linhas em `task_tags`); `import_like_commit_replaces_tags` (upsert de tarefa sem a tag + delete da tag no mesmo commit).
- [ ] **Step 2:** `cargo test -p pr-store` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `cargo test --workspace` → PASS.
- [ ] **Step 5:** Commit `feat(store): migração 0003 e tags no SQLite`.

### Task 5: Comandos Tauri e API da UI

**Files:**
- Modify: `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs` (registro), `ui/api/types.ts`, `ui/api/commands.ts`, `ui/test/ipc.ts` se precisar
- Test: `ui/api/commands.test.ts`

**Interfaces:**
- Produces: comandos `create_tag(draft: TagDraft)`, `update_tag(id: TagId, draft: TagDraft)`, `delete_tag(id: TagId)` → `Result<Snapshot, String>`. TS: `interface Tag { id: TagId; name: string; color: string }`, `type TagId = string`, `interface TagDraft { name: string; color: string }`, `Snapshot.tags: Tag[]`, `EMPTY_SNAPSHOT.tags = []`; `commands.createTag(draft)`, `commands.updateTag(id, draft)`, `commands.deleteTag(id)`.

- [ ] **Step 1:** Teste em `commands.test.ts`: cada função chama o comando com os argumentos certos (padrão dos testes existentes).
- [ ] **Step 2:** `npx vitest run ui/api/commands.test.ts` → FAIL.
- [ ] **Step 3:** Implementar os três comandos chamando `run(state, |lib| lib.create_tag(draft))` etc.
- [ ] **Step 4:** `cargo build -p paper-ranker` (ou o nome do crate do `src-tauri`) e o teste → PASS.
- [ ] **Step 5:** Commit `feat: comandos de tag`.

### Task 6: Etiqueta de tag e helpers

**Files:**
- Modify: `ui/theme/contrast.ts`, `ui/theme/contrast.test.ts`, `ui/api/snapshot.ts`, `ui/components/Badges.tsx`
- Create: `ui/components/TagBadges.tsx`
- Test: `ui/components/components.test.tsx`

**Interfaces:**
- Produces:
  - `readableTextOn(color: string): "#000000" | "#FFFFFF"` (em `contrast.ts`).
  - Em `api/snapshot.ts`: `tagCollator = new Intl.Collator("pt-BR", { sensitivity: "base" })`; `userTags(snapshot): Tag[]` (sem a Extra, ordenadas pelo collator); `extraTag(snapshot): Tag`; `tagsOfTask(snapshot, task): Tag[]` (Extra primeiro, depois as do usuário ordenadas); `tagByName(snapshot, name): Tag | undefined` (comparação pelo collator, sem a Extra).
  - `TagBadge({ tag })`: pílula `rounded-full h-5 px-2 text-[11.5px] font-semibold`, `style={{ background: tag.color, color: readableTextOn(tag.color) }}`, `ring-1 ring-(--badge-edge) ring-inset`, `role="img"`, `aria-label`/`title` = `Tag ${name}`.
  - `TagBadges({ tags, limit? })`: mostra até `limit` e uma pílula contornada `+N` com `title` listando os nomes escondidos e `aria-label` "Mais N tags: …".
  - `ExtraBadge` sai; quem o usava passa a `TagBadges`.

- [ ] **Step 1: Failing tests:** `readable text clears 4.5:1 on any color` (amostra: `#000000`, `#FFFFFF`, `#777777`, `#808080`, `#CDC3E6`, `#2F5D8A`, `#FF0000`, `#00FF00`, `#0000FF`, as 8 do rodízio, e uma varredura de cinzas `#000000`…`#FFFFFF` de 17 em 17); `TagBadges shows two and +N with the hidden names`; `tagsOfTask puts extra first and sorts the rest in pt-BR` ("Ética" antes de "Zoologia", "orientação" junto de "Orientação").
- [ ] **Step 2:** `npx vitest run ui/theme ui/components` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(ui): etiqueta de tag`.

### Task 7: Recomendação com tags (opção 2A)

**Files:**
- Modify: `ui/views/recommendation/TaskSummary.tsx`, `ui/views/recommendation/TaskRow.tsx`
- Test: `ui/views/recommendation/TaskSummary.test.tsx`, `ui/views/RecommendationView.test.tsx`

**Interfaces:**
- Consumes: `TagBadges`, `tagsOfTask` (Task 6).
- Produces: no bloco e no cartão, `TagBadges` sem limite, logo depois de U/I (a Extra aparece quando a tarefa é extra). Na linha, `TagBadges limit={2}` com `data-row-tags`, `shrink-0`, logo depois do título e do ícone do artigo; a nota usa `flex-[1_1_0]` para encolher primeiro e o título mantém `truncate`. `showExtraBadge={false}` vira `hideExtra` e tira a Extra da lista no painel Conhecimento extra.

- [ ] **Step 1: Failing tests:** bloco "Próxima tarefa" da fixture Monday mostra "Tag Metodologia" e "Tag Sociologia"; linha "Artigo 1" mostra 2 tags e "+1" com "Sociologia" na dica; linha do painel Conhecimento extra não tem "Tag Conhecimento extra"; tarefa sem tags não renderiza `data-row-tags`.
- [ ] **Step 2:** `npx vitest run ui/views` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Conferir no navegador (`npm run dev` com a fixture, se o projeto tiver essa via, ou no app real na Task 11) contra `recomendacao.png`. Commit `feat(ui): tags na Recomendação`.

### Task 8: Visão Tarefas: coluna Tags e filtros Extras e Tag

**Files:**
- Modify: `ui/views/tasks/columns.tsx`, `filters.ts`, `FilterBar.tsx`, `viewState.ts`, `TasksView.tsx`
- Test: `ui/views/tasks/viewState.test.ts`, `ui/views/tasks/TasksView.test.tsx`

**Interfaces:**
- Produces:
  - `filters.ts`: `EXTRA_OPTIONS = ["all", "only", "none"]`, `type ExtraFilter`, `EXTRA_LABELS` (Todas, Só extras, Sem extras); `type TagMode = "any" | "all"`; `TaskFilters { urgency, importance, extra: ExtraFilter, tags: TagId[], tagMode: TagMode }`; `matchesFilters(ranked, filters, search)` com OU = alguma das marcadas, E = todas; lista vazia não filtra.
  - `viewState.ts`: `VERSION = 3`; `SORTABLE_COLUMNS` sem `"tag"`; `loadViewState(storage, knownTags: TagId[])` converte v2 (`tag` → `extra`, resto igual) e descarta IDs fora de `knownTags`; sorting salvo por `"tag"` é descartado.
  - `TasksView`: a cada retrato novo, `filters.tags` perde os IDs que não estão mais em `userTags` (Review Focus 3).
  - Coluna `tags` (cabeçalho "Tags", não ordenável): `TagBadges limit={2}` com `tagsOfTask`. Células e Pré-requisitos mais justos para caber a 1280 px, como `tarefas.png`.
  - `FilterBar`: pílula **Extras** (rótulo = "Extras" ou a escolha ativa, rádios) e pílula **Tag** (contador; segmentado "Qualquer uma (OU)" / "Todas (E)"; caixas com `TagBadge`; "Limpar"). Nomes acessíveis: "Extras, Sem extras"; "Tag, 2 marcadas".

- [ ] **Step 1: Failing tests:** `v2 state with tag "none" becomes extra "none"`; `deleted tag ids are dropped on load`; `sorting by tag is dropped`; na tela: OU com Fichamento+Teoria mostra Artigo 1 e Curiosidade Foucault; E com Fichamento+Metodologia mostra só Artigo 1; "Sem extras" + OU Teoria mostra nenhuma extra; excluir a tag marcada (novo retrato sem ela) remove o filtro e a tabela volta a mostrar tudo; pílula Extras ativa tem o nome "Extras, Sem extras".
- [ ] **Step 2:** `npx vitest run ui/views/tasks` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(ui): coluna Tags e filtros Extras e Tag`.

### Task 9: Formulário: combobox comum e campo Tags

**Files:**
- Create: `ui/form/ChipCombobox.tsx`, `ui/form/TagPicker.tsx`, `ui/form/tagColors.ts`
- Modify: `ui/form/PrerequisitePicker.tsx` (passa a usar `ChipCombobox`), `ui/form/TaskDialog.tsx`, `ui/library/LibraryProvider.tsx`
- Test: `ui/form/TaskDialog.test.tsx` (os testes atuais do seletor de pré-requisitos seguem verdes sem mudança)

**Interfaces:**
- Produces:
  - `ChipCombobox<T>({ inputId, placeholder, listLabel, emptyText, options: T[], chosen: T[], keyOf, chipOf(item, remove), optionOf, query, onQuery, onChoose, onRemoveLast, extraOption?: { label: string; onChoose(): void } })` com o mesmo teclado de hoje (↓/↑, Enter, Esc, Backspace) e `aria-activedescendant`; a `extraOption` entra como última opção da lista.
  - `nextTagColor(existing: Tag[]): string` em `tagColors.ts`: a primeira cor do rodízio de menor uso entre as tags do usuário (empate → ordem da lista).
  - `Library.createTag(draft: TagDraft): Promise<{ kind: "done"; snapshot: Snapshot } | { kind: "failed"; message: string } | { kind: "ignored" }>`, `updateTag(id, draft): Promise<Outcome>`, `deleteTag(id): Promise<Outcome>` em `LibraryProvider`.
  - `TagPicker`: placeholder "Buscar ou criar tag…", lista "Tags que combinam com a busca"; "+ Criar tag “{texto}”" aparece quando `tagByName` não acha o texto (Review Focus 2); criar chama `createTag({ name, color: nextTagColor(...) })` e coloca no campo a tag achada por `tagByName` no retrato devolvido; erro do core aparece abaixo do campo.
  - `TaskDialog`: campo "Tags" (opcional) logo abaixo do checkbox Conhecimento extra; `values.otherTags` (já existe em `draft.ts`) vira a fonte.

- [ ] **Step 1: Failing tests:** escolher "Teoria" pelo teclado e salvar envia `tags` com o ID dela; editar Artigo 1 abre com Fichamento, Metodologia e Sociologia; Backspace tira a última; digitar "sociologia" não oferece "Criar"; digitar "Epistemologia" e Enter chama `create_tag` com `{ name: "Epistemologia", color: <próxima do rodízio> }` e a etiqueta aparece no campo; recusa do core ("Já existe uma tag com esse nome.") aparece no campo.
- [ ] **Step 2:** `npx vitest run ui/form` → FAIL.
- [ ] **Step 3:** Extrair `ChipCombobox` primeiro e rodar os testes atuais (devem continuar verdes); depois `TagPicker` e o campo.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(ui): campo Tags com criação no formulário`.

### Task 10: Janela Tags no menu ⋯

**Files:**
- Create: `ui/tags/TagsDialog.tsx`, `ui/tags/TagRow.tsx`, `ui/tags/ConfirmDeleteTag.tsx`
- Modify: `ui/backup/BackupMenu.tsx` (item "Tags…" no topo do menu), `ui/dialogs/DialogsProvider.tsx` (`openTags()`)
- Test: `ui/tags/TagsDialog.test.tsx`

**Interfaces:**
- Consumes: `updateTag`, `createTag`, `deleteTag` (Task 9), `userTags`, `extraTag`, `nextTagColor`.
- Produces: diálogo "Tags" com a frase "A cor vale para a etiqueta nas duas telas."; linha da Extra (amostra, hex, nome somente leitura com "tag do sistema", sem lixeira); linhas do usuário (amostra = `<input type="color">` com nome "Cor de {nome}", campo hex "Código da cor de {nome}", campo "Nome de {nome}", botão vermelho de lixeira com nome "Excluir tag {nome}" e dica "Excluir"); "+ Nova tag" cria com nome "Nova tag" (e "Nova tag 2"… se já existir) e a próxima cor; "Fechar". Nome e hex gravam ao sair do campo ou com Enter; a recusa aparece embaixo da linha e o campo volta ao valor salvo com Esc. Confirmação: "Excluir a tag “{nome}”?", "Ela sai de {n} tarefas. As tarefas continuam." (n conta concluídas; "1 tarefa" no singular; com 0: "Nenhuma tarefa usa esta tag.").

- [ ] **Step 1: Failing tests:** abrir pelo menu ⋯ → "Tags…"; Extra sem campo de nome editável e sem lixeira; mudar o hex para `#abc` mostra "A cor precisa estar no formato #RRGGBB." (resposta do core simulada) e `#2f5d8a` envia `update_tag` com a cor; renomear Sociologia para "metodologia" mostra "Já existe uma tag com esse nome."; lixeira de Fichamento abre a confirmação com "Ela sai de 1 tarefa." na fixture e confirmar chama `delete_tag`; "+ Nova tag" chama `create_tag` com a próxima cor.
- [ ] **Step 2:** `npx vitest run ui/tags` → FAIL.
- [ ] **Step 3:** Implementar seguindo `tags.png`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(ui): janela Tags`.

### Task 11: Fechamento

- [ ] `npm run check` → exit 0 e zero avisos.
- [ ] App real (`.agents/ui.md`, "Conferir no app real"): guardar o `paper-ranker.db`, criar as tags da fixture, conferir Recomendação, Tarefas (filtros abertos), formulário (criar tag) e janela Tags lado a lado com os PNGs, nos dois temas, a 1280 px; exportar e importar um backup; devolver o banco do usuário.
- [ ] Revisor frio: recebe o spec, os PNGs dos mocks e a lista de arquivos alterados; corrigir os achados.
- [ ] Docs: `.agents/core.md` (tag.rs, regra de tarefa com tag), `.agents/persistence.md` (migração 0003, backup v3, ordem de `Changes`), `.agents/ui.md` (TagBadges, ChipCombobox, janela Tags, filtros, estado salvo v3), spec principal (seções 3, 5, 7 e 13), `roadmap.md` (item marcado). Commit.
- [ ] `npm run bundle` para gerar o instalador de novo.
