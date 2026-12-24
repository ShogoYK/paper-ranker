mod support;

use pr_core::{Store, Tag, TagId, EXTRA_TAG_COLOR};
use pr_store::{SqliteStore, StoreError, SCHEMA_VERSION};
use rusqlite::Connection;
use support::db_path;

#[test]
fn new_database_is_created_at_the_current_version() {
    let dir = tempfile::tempdir().unwrap();
    let store = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(store.schema_version().unwrap(), SCHEMA_VERSION);
    assert_eq!(SCHEMA_VERSION, 3);
}

#[test]
fn reopening_an_existing_database_keeps_the_version_and_does_not_rerun_migrations() {
    let dir = tempfile::tempdir().unwrap();
    drop(SqliteStore::open(&db_path(&dir)).unwrap());
    let reopened = SqliteStore::open(&db_path(&dir)).unwrap();
    assert_eq!(reopened.schema_version().unwrap(), SCHEMA_VERSION);
    drop(reopened);
    let tags: i64 = Connection::open(db_path(&dir)).unwrap().query_row("SELECT COUNT(*) FROM tags", [], |r| r.get(0)).unwrap();
    assert_eq!(tags, 1);
}

#[test]
fn database_from_a_newer_app_is_refused_untouched() {
    let dir = tempfile::tempdir().unwrap();
    let path = db_path(&dir);
    drop(SqliteStore::open(&path).unwrap());
    Connection::open(&path).unwrap().pragma_update(None, "user_version", SCHEMA_VERSION + 1).unwrap();
    let before = std::fs::read(&path).unwrap();
    let err = SqliteStore::open(&path).err().unwrap();
    assert!(matches!(err, StoreError::NewerSchema { found, supported } if found == SCHEMA_VERSION + 1 && supported == SCHEMA_VERSION));
    assert!(err.to_string().contains("versão mais nova do Paper Ranker"));
    assert_eq!(std::fs::read(&path).unwrap(), before);
}

#[test]
fn file_that_is_not_a_database_is_refused_untouched() {
    let dir = tempfile::tempdir().unwrap();
    let path = db_path(&dir);
    let garbage = b"isto nao e um banco de dados, so texto qualquer que ocupa espaco".repeat(100);
    std::fs::write(&path, &garbage).unwrap();
    let err = SqliteStore::open(&path).err().unwrap();
    assert!(matches!(err, StoreError::NotADatabase));
    assert!(err.to_string().contains("Ele não foi alterado."));
    assert!(!err.to_string().contains("cópia de segurança"), "promete um backup que ainda não existe");
    assert_eq!(std::fs::read(&path).unwrap(), garbage);
}

#[test]
fn system_extra_tag_exists_with_the_fixed_id() {
    let dir = tempfile::tempdir().unwrap();
    drop(SqliteStore::open(&db_path(&dir)).unwrap());
    let row: (String, i64) = Connection::open(db_path(&dir))
        .unwrap()
        .query_row("SELECT name, is_system FROM tags WHERE id = ?1", [TagId::EXTRA.0.to_string()], |r| Ok((r.get(0)?, r.get(1)?)))
        .unwrap();
    assert_eq!(row, ("Conhecimento extra".to_string(), 1));
}

#[test]
fn migration_3_gives_extra_its_color() {
    let dir = tempfile::tempdir().unwrap();
    let path = db_path(&dir);
    let v2: &[&str] = &[include_str!("../migrations/0001_initial.sql"), include_str!("../migrations/0002_article.sql")];
    drop(SqliteStore::open_migrating(&path, v2, chrono::Utc::now()).unwrap());
    let store = SqliteStore::open(&path).unwrap();
    assert_eq!(store.schema_version().unwrap(), 3);
    assert_eq!(store.load().unwrap().tags, vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()]);
    let backups: Vec<String> = std::fs::read_dir(dir.path()).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    assert!(backups.iter().any(|name| name.contains(".v2.") && name.ends_with(".bak")), "{backups:?}");
}
