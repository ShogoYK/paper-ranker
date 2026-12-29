mod support;

use chrono::{NaiveDate, TimeZone, Utc};
use pr_core::{snapshot, Changes, Library, Status, Store, Tag, TagId, Task, TaskDraft, TaskId, EXTRA_TAG_COLOR};
use pr_store::{SqliteStore, StoreError};
use rusqlite::Connection;
use pr_core::testing::{at, draft, make, tag};
use support::db_path;

fn upsert(store: &mut SqliteStore, tasks: Vec<Task>) {
    store.commit(Changes { upserts: tasks, deletes: vec![], ..Changes::default() }).unwrap();
}

fn count(dir: &tempfile::TempDir, table: &str) -> i64 {
    Connection::open(db_path(dir)).unwrap().query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |r| r.get(0)).unwrap()
}

#[test]
fn every_field_round_trips() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let mut done = make(TaskDraft { minutes: Some(15), ..draft("Feita", 3, 2) }, 0);
    done.complete(at(30)).unwrap();
    let mut full = make(
        TaskDraft {
            tags: [TagId::EXTRA].into(),
            pages: Some(12),
            difficulty: Some(3),
            minutes: Some(50),
            deadline: NaiveDate::from_ymd_opt(2026, 12, 25),
            prerequisites: [done.id].into(),
            notes: "Ler cap. 2 — com acentuação".to_string(),
            article: Some(r"C:\Usuários\Ana\Artigos\vigiar e punir.pdf".to_string()),
            ..draft("Foucault", 5, 4)
        },
        1,
    );
    full.start().unwrap();
    upsert(&mut store, vec![full.clone(), done.clone()]);
    assert_eq!(store.load().unwrap().tasks, vec![done, full]);
}

#[test]
fn updating_a_task_replaces_and_clears_its_article() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let mut task = make(TaskDraft { article: Some("https://exemplo.org/a".to_string()), ..draft("T", 1, 1) }, 0);
    upsert(&mut store, vec![task.clone()]);
    for article in [Some("/home/ana/b.pdf".to_string()), None] {
        task.article = article;
        upsert(&mut store, vec![task.clone()]);
        assert_eq!(store.load().unwrap().tasks, vec![task.clone()]);
    }
}

#[test]
fn a_stored_article_outside_the_rule_is_read_as_it_is() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let task = make(draft("T", 1, 1), 0);
    upsert(&mut store, vec![task]);
    Connection::open(db_path(&dir)).unwrap().execute(r"UPDATE tasks SET article = 'C:\virus.exe'", []).unwrap();
    assert_eq!(store.load().unwrap().tasks[0].article.as_deref(), Some(r"C:\virus.exe"));
}

#[test]
fn nanosecond_timestamps_round_trip_exactly() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let created = Utc.with_ymd_and_hms(2026, 12, 21, 8, 0, 0).unwrap() + chrono::Duration::nanoseconds(123_456_789);
    let mut task = Task::create(draft("T", 1, 1), TaskId::new(), created).unwrap();
    task.complete(Utc::now()).unwrap();
    upsert(&mut store, vec![task.clone()]);
    let loaded = &store.load().unwrap().tasks[0];
    assert_eq!((loaded.created_at, loaded.completed_at), (created, task.completed_at));
}

#[test]
fn extra_tag_is_applied_and_removed_through_the_association() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let mut task = make(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("T", 1, 1) }, 0);
    upsert(&mut store, vec![task.clone()]);
    assert!(store.load().unwrap().tasks[0].is_extra());
    assert_eq!(count(&dir, "task_tags"), 1);
    task.tags.clear();
    upsert(&mut store, vec![task]);
    assert!(!store.load().unwrap().tasks[0].is_extra());
    assert_eq!(count(&dir, "task_tags"), 0);
}

#[test]
fn updating_a_task_replaces_its_prerequisites() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let a = make(draft("A", 1, 1), 0);
    let b = make(draft("B", 1, 1), 1);
    let mut c = make(TaskDraft { prerequisites: [a.id].into(), ..draft("C", 1, 1) }, 2);
    upsert(&mut store, vec![a, b.clone(), c.clone()]);
    c.prerequisites = [b.id].into();
    upsert(&mut store, vec![c.clone()]);
    assert_eq!(store.load().unwrap().tasks[2].prerequisites, c.prerequisites);
}

#[test]
fn data_survives_closing_and_reopening_the_file() {
    let dir = tempfile::tempdir().unwrap();
    let tasks = vec![make(draft("A", 1, 1), 0), make(draft("B", 5, 5), 1)];
    upsert(&mut SqliteStore::open(&db_path(&dir)).unwrap(), tasks.clone());
    assert_eq!(SqliteStore::open(&db_path(&dir)).unwrap().load().unwrap().tasks, tasks);
}

#[test]
fn deleting_cascades_its_associations() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let b = make(draft("B", 1, 1), 0);
    let a = make(TaskDraft { prerequisites: [b.id].into(), tags: [TagId::EXTRA].into(), ..draft("A", 1, 1) }, 1);
    upsert(&mut store, vec![a.clone(), b.clone()]);
    store.commit(Changes { upserts: vec![], deletes: vec![a.id], ..Changes::default() }).unwrap();
    assert_eq!(store.load().unwrap().tasks, vec![b]);
    assert_eq!((count(&dir, "task_tags"), count(&dir, "task_prerequisites")), (0, 0));
}

#[test]
fn failed_commit_writes_nothing() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let ok = make(draft("Válida", 1, 1), 0);
    let mut bad = make(draft("Tag inexistente", 1, 1), 1);
    bad.tags.insert(TagId(uuid::Uuid::from_u128(99)));
    assert!(matches!(store.commit(Changes { upserts: vec![ok, bad], deletes: vec![], ..Changes::default() }), Err(StoreError::Sqlite(_))));
    assert!(store.load().unwrap().tasks.is_empty());
}

#[test]
fn deferred_prerequisite_violation_rolls_back_and_store_stays_usable() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let ok = make(draft("Válida", 1, 1), 0);
    let orphan = make(TaskDraft { prerequisites: [TaskId::new()].into(), ..draft("Órfã", 1, 1) }, 1);
    assert!(matches!(store.commit(Changes { upserts: vec![ok.clone(), orphan], deletes: vec![], ..Changes::default() }), Err(StoreError::Sqlite(_))));
    assert!(store.load().unwrap().tasks.is_empty());
    upsert(&mut store, vec![ok.clone()]);
    assert_eq!(store.load().unwrap().tasks, vec![ok]);
}

#[test]
fn works_in_a_folder_with_spaces_and_accents() {
    let dir = tempfile::tempdir().unwrap();
    let folder = dir.path().join("Usuária Teste").join("Paper Ranker");
    std::fs::create_dir_all(&folder).unwrap();
    let path = folder.join("paper-ranker.db");
    let task = make(draft("Ação", 1, 1), 0);
    upsert(&mut SqliteStore::open(&path).unwrap(), vec![task.clone()]);
    assert_eq!(SqliteStore::open(&path).unwrap().load().unwrap().tasks, vec![task]);
}

#[test]
fn library_over_sqlite_gives_the_same_snapshot_after_reopening() {
    let dir = tempfile::tempdir().unwrap();
    let mut lib = Library::new(SqliteStore::open(&db_path(&dir)).unwrap());
    let base = lib.create(TaskDraft { pages: Some(8), ..draft("Artigo paralelo 1", 1, 3) }, Utc::now()).unwrap().queue[0].task.id;
    lib.create(
        TaskDraft { prerequisites: [base].into(), deadline: NaiveDate::from_ymd_opt(2026, 12, 25), pages: Some(30), difficulty: Some(3), ..draft("Artigo 1", 5, 4) },
        Utc::now(),
    )
    .unwrap();
    let extra = lib.create(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("Curiosidade", 1, 3) }, Utc::now()).unwrap().extras[0].task.id;
    lib.start(extra).unwrap();
    let before = lib.create(draft("Assunto X", 1, 5), Utc::now()).unwrap();
    drop(lib);
    let after = Library::new(SqliteStore::open(&db_path(&dir)).unwrap()).snapshot().unwrap();
    assert_eq!(after, before);
    let stored = SqliteStore::open(&db_path(&dir)).unwrap().load().unwrap();
    assert_eq!(after, snapshot(&stored.tasks, &stored.tags));
    assert_eq!(after.in_progress[0].task.status, Status::InProgress);
}

#[test]
fn v1_database_from_a_real_install_loads_exactly() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::copy("tests/fixtures/v1.db", db_path(&dir)).unwrap();
    let store = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(store.schema_version().unwrap(), 3);
    let copy = Connection::open(dir.path().join("paper-ranker.db.v1.bak")).unwrap();
    let copied: (u32, i64) = copy
        .query_row("SELECT user_version, (SELECT COUNT(*) FROM tasks) FROM pragma_user_version", [], |r| Ok((r.get(0)?, r.get(1)?)))
        .unwrap();
    assert_eq!(copied, (1, 3));
    let id = |n| TaskId(uuid::Uuid::from_u128(n));
    let fixed = |title: &str, draft: TaskDraft, n, minute| Task::create(TaskDraft { title: title.into(), ..draft }, id(n), at(minute)).unwrap();
    let mut base = fixed("Base", TaskDraft { tags: [TagId::EXTRA].into(), pages: Some(10), difficulty: Some(1), ..draft("", 1, 2) }, 101, 0);
    base.complete(at(10)).unwrap();
    let mut artigo = fixed(
        "Artigo",
        TaskDraft { prerequisites: [id(101)].into(), deadline: NaiveDate::from_ymd_opt(2026, 12, 25), notes: "Notas do artigo".into(), ..draft("", 5, 4) },
        102,
        1,
    );
    artigo.start().unwrap();
    let assunto = fixed("Assunto", TaskDraft { minutes: Some(45), ..draft("", 3, 5) }, 103, 2);
    assert_eq!(store.load().unwrap().tasks, vec![base, artigo, assunto]);
}

#[test]
fn v2_database_loads_exactly() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::copy("tests/fixtures/v2.db", db_path(&dir)).unwrap();
    let store = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(store.schema_version().unwrap(), pr_store::SCHEMA_VERSION);
    let id = |n| TaskId(uuid::Uuid::from_u128(n));
    let fixed = |title: &str, draft: TaskDraft, n, minute| Task::create(TaskDraft { title: title.into(), ..draft }, id(n), at(minute)).unwrap();
    let mut base = fixed(
        "Com link",
        TaskDraft { tags: [TagId::EXTRA].into(), pages: Some(10), difficulty: Some(1), article: Some("https://exemplo.org/artigo?id=1".into()), ..draft("", 1, 2) },
        201,
        0,
    );
    base.complete(at(10)).unwrap();
    let mut file = fixed(
        "Com arquivo",
        TaskDraft {
            prerequisites: [id(201)].into(),
            deadline: NaiveDate::from_ymd_opt(2026, 12, 25),
            notes: "Notas do artigo".into(),
            article: Some(r"C:\Usuários\Ana\Artigos\leitura crítica.pdf".into()),
            ..draft("", 5, 4)
        },
        202,
        1,
    );
    file.start().unwrap();
    let none = fixed("Sem artigo", TaskDraft { minutes: Some(45), ..draft("", 3, 5) }, 203, 2);
    assert_eq!(store.load().unwrap().tasks, vec![base, file, none]);
    assert_eq!(store.load().unwrap().tags, vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()]);
}

#[test]
fn v3_database_loads_exactly() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::copy("tests/fixtures/v3.db", db_path(&dir)).unwrap();
    let store = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(store.schema_version().unwrap(), pr_store::SCHEMA_VERSION);
    let teoria = Tag::create(tag("Teoria", "#B39DDB"), TagId(uuid::Uuid::from_u128(0x311))).unwrap();
    let orientacao = Tag::create(tag("Orientação", "#2F5D8A"), TagId(uuid::Uuid::from_u128(0x312))).unwrap();
    let stored = store.load().unwrap();
    assert_eq!(stored.tags.len(), 3);
    for expected in [Tag::extra("#E0D4F5").unwrap(), teoria.clone(), orientacao.clone()] {
        assert!(stored.tags.contains(&expected), "{expected:?}");
    }
    let id = |n| TaskId(uuid::Uuid::from_u128(n));
    let fixed = |title: &str, draft: TaskDraft, n, minute| Task::create(TaskDraft { title: title.into(), ..draft }, id(n), at(minute)).unwrap();
    let mut done = fixed("Concluída com tag", TaskDraft { tags: [TagId::EXTRA, teoria.id].into(), pages: Some(10), ..draft("", 1, 2) }, 301, 0);
    done.complete(at(10)).unwrap();
    let both = fixed("Com duas tags", TaskDraft { tags: [teoria.id, orientacao.id].into(), deadline: NaiveDate::from_ymd_opt(2026, 12, 30), ..draft("", 3, 5) }, 302, 1);
    let none = fixed("Sem tag", draft("", 1, 4), 303, 2);
    assert_eq!(stored.tasks, vec![done, both, none]);
}

#[test]
fn an_association_to_a_missing_task_is_reported_instead_of_crashing() {
    for insert in [
        "INSERT INTO task_tags (task_id, tag_id) VALUES ('00000000-0000-0000-0000-0000000000ff', '00000000-0000-0000-0000-000000000001')",
        "INSERT INTO task_prerequisites (task_id, prerequisite_id) VALUES ('00000000-0000-0000-0000-0000000000ff', '00000000-0000-0000-0000-0000000000fe')",
    ] {
        let dir = tempfile::tempdir().unwrap();
        let store = SqliteStore::open(&db_path(&dir)).unwrap();
        let damaging = Connection::open(db_path(&dir)).unwrap();
        damaging.pragma_update(None, "foreign_keys", false).unwrap();
        damaging.execute(insert, []).unwrap();
        let err = store.load().unwrap_err();
        assert!(matches!(err, StoreError::InvalidData(_)), "{err:?}");
        assert!(err.to_string().starts_with("Dado inválido no banco"), "{err}");
    }
}

#[test]
fn a_database_held_by_another_program_is_recognised() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let other = Connection::open(db_path(&dir)).unwrap();
    other.execute_batch("BEGIN EXCLUSIVE").unwrap();
    let err = store.commit(Changes { upserts: vec![make(draft("A", 1, 1), 0)], deletes: vec![], ..Changes::default() }).unwrap_err();
    assert!(matches!(err, StoreError::Locked), "{err:?}");
}

#[test]
fn a_read_only_database_is_recognised() {
    let dir = tempfile::tempdir().unwrap();
    drop(SqliteStore::open(&db_path(&dir)).unwrap());
    let set_read_only = |read_only| {
        let mut permissions = std::fs::metadata(db_path(&dir)).unwrap().permissions();
        permissions.set_readonly(read_only);
        std::fs::set_permissions(db_path(&dir), permissions).unwrap();
    };
    set_read_only(true);
    let result = SqliteStore::open(&db_path(&dir)).and_then(|mut store| store.commit(Changes { upserts: vec![make(draft("A", 1, 1), 0)], deletes: vec![], ..Changes::default() }));
    set_read_only(false);
    let err = result.unwrap_err();
    assert!(matches!(err, StoreError::ReadOnly), "{err:?}");
}

#[test]
fn a_full_disk_is_recognised() {
    let full = rusqlite::Error::SqliteFailure(rusqlite::ffi::Error::new(rusqlite::ffi::SQLITE_FULL), None);
    let err = StoreError::from(full);
    assert!(matches!(err, StoreError::DiskFull), "{err:?}");
}

fn user_tag(name: &str, color: &str) -> Tag {
    Tag::create(tag(name, color), TagId::new()).unwrap()
}

#[test]
fn fresh_database_has_extra_with_color() {
    let dir = tempfile::tempdir().unwrap();
    let store = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(store.load().unwrap().tags, vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()]);
}

#[test]
fn tags_and_links_survive_reopen() {
    let dir = tempfile::tempdir().unwrap();
    let teoria = user_tag("Teoria", "#B39DDB");
    let extra = Tag::extra("#2F5D8A").unwrap();
    let task = make(TaskDraft { tags: [teoria.id, TagId::EXTRA].into(), ..draft("A", 1, 1) }, 0);
    SqliteStore::open(&db_path(&dir))
        .unwrap()
        .commit(Changes { tag_upserts: vec![teoria.clone(), extra.clone()], upserts: vec![task.clone()], ..Changes::default() })
        .unwrap();
    let stored = SqliteStore::open(&db_path(&dir)).unwrap().load().unwrap();
    assert_eq!(stored.tasks, vec![task]);
    assert_eq!(stored.tags.len(), 2);
    assert!(stored.tags.contains(&teoria) && stored.tags.contains(&extra));
}

#[test]
fn deleting_a_tag_leaves_no_orphan_links() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let teoria = user_tag("Teoria", "#B39DDB");
    let task = make(TaskDraft { tags: [teoria.id].into(), ..draft("A", 1, 1) }, 0);
    store.commit(Changes { tag_upserts: vec![teoria.clone()], upserts: vec![task], ..Changes::default() }).unwrap();
    store.commit(Changes { tag_deletes: vec![teoria.id], ..Changes::default() }).unwrap();
    assert_eq!(count(&dir, "task_tags"), 0);
    assert_eq!(count(&dir, "tags"), 1);
    assert!(store.load().unwrap().tasks[0].tags.is_empty());
}

#[test]
fn import_like_commit_replaces_tags() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SqliteStore::open(&db_path(&dir)).unwrap();
    let old = user_tag("Antiga", "#B39DDB");
    let new = user_tag("Nova", "#7FA7D9");
    let mut task = make(TaskDraft { tags: [old.id].into(), ..draft("A", 1, 1) }, 0);
    store.commit(Changes { tag_upserts: vec![old.clone()], upserts: vec![task.clone()], ..Changes::default() }).unwrap();
    task.tags = [new.id].into();
    store
        .commit(Changes { tag_upserts: vec![new.clone()], upserts: vec![task.clone()], tag_deletes: vec![old.id], ..Changes::default() })
        .unwrap();
    let stored = store.load().unwrap();
    assert_eq!(stored.tasks, vec![task]);
    assert!(stored.tags.contains(&new) && !stored.tags.contains(&old));
}

#[test]
fn store_errors_explain_in_portuguese() {
    let engine = || rusqlite::Error::QueryReturnedNoRows;
    let cases = [
        (StoreError::Sqlite(engine()), format!("Erro no banco de dados: {}", engine())),
        (
            StoreError::NewerSchema { found: 9, supported: 3 },
            "Este arquivo de dados foi criado por uma versão mais nova do Paper Ranker (versão 9; esta aceita até 3). Instale a versão mais recente.".to_string(),
        ),
        (StoreError::NotADatabase, "O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado.".to_string()),
        (StoreError::Locked, "Os dados do Paper Ranker estão em uso por outro programa. Feche esse programa e tente de novo.".to_string()),
        (StoreError::ReadOnly, "O Paper Ranker não tem permissão para gravar o arquivo de dados.".to_string()),
        (StoreError::DiskFull, "O disco está cheio. Libere espaço e tente de novo.".to_string()),
        (StoreError::InvalidData("urgência 7".to_string()), "Dado inválido no banco: urgência 7".to_string()),
        (
            StoreError::SafetyCopy { target: "dados.bak".into(), reason: "disco cheio.".to_string() },
            "Não foi possível guardar uma cópia dos dados antes de atualizá-los. Nada foi alterado. Cópia: dados.bak. Motivo: disco cheio.".to_string(),
        ),
    ];
    for (error, message) in cases {
        assert_eq!(error.to_string(), message);
    }
}
