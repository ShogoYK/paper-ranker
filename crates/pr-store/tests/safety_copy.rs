mod support;

use std::path::{Path, PathBuf};

use chrono::{DateTime, Utc};
use pr_store::{file_stamp, SqliteStore, StoreError};
use rusqlite::Connection;
use support::db_path;

const V1: &str = include_str!("../migrations/0001_initial.sql");
const ONE_PENDING: &[&str] = &[V1, "CREATE TABLE pending_marker (id INTEGER);"];
const BROKEN_PENDING: &[&str] = &[V1, "CREATE TABLE tasks (id INTEGER);"];

fn v1_database(dir: &tempfile::TempDir) -> PathBuf {
    let path = db_path(dir);
    std::fs::copy(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/v1.db"), &path).unwrap();
    path
}

fn contents(path: &Path) -> (u32, Vec<String>, Vec<String>) {
    let conn = Connection::open(path).unwrap();
    let version = conn.pragma_query_value(None, "user_version", |r| r.get(0)).unwrap();
    let column = |sql: &str| -> Vec<String> {
        let mut statement = conn.prepare(sql).unwrap();
        let rows = statement.query_map([], |r| r.get(0)).unwrap();
        rows.map(Result::unwrap).collect()
    };
    (version, column("SELECT name FROM sqlite_master ORDER BY name"), column("SELECT title FROM tasks ORDER BY title"))
}

fn file_names(dir: &tempfile::TempDir) -> Vec<String> {
    let mut names: Vec<String> =
        std::fs::read_dir(dir.path()).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    names.sort();
    names
}

fn moment() -> DateTime<Utc> {
    "2026-12-23T15:04:05.678Z".parse().unwrap()
}

fn dated_copy_name() -> String {
    format!("paper-ranker.db.v1-{}.bak", file_stamp(moment()))
}

#[test]
fn pending_migration_first_copies_the_database_as_it_was() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    let original = contents(&path);
    assert!(!original.2.is_empty());

    let store = SqliteStore::open_migrating(&path, ONE_PENDING, moment()).unwrap();

    assert_eq!(store.schema_version().unwrap(), 2);
    assert_eq!(file_names(&dir), ["paper-ranker.db", "paper-ranker.db.v1.bak"]);
    assert_eq!(contents(&dir.path().join("paper-ranker.db.v1.bak")), original);
}

#[test]
fn taken_copy_name_gets_date_and_time_and_the_old_copy_is_kept() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    let original = contents(&path);
    let old = dir.path().join("paper-ranker.db.v1.bak");
    std::fs::write(&old, "de uma tentativa anterior").unwrap();

    drop(SqliteStore::open_migrating(&path, ONE_PENDING, moment()).unwrap());

    assert_eq!(std::fs::read_to_string(&old).unwrap(), "de uma tentativa anterior");
    assert_eq!(contents(&dir.path().join(dated_copy_name())), original);
}

#[test]
fn failed_copy_does_not_migrate_nor_change_anything() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    let taken = ["paper-ranker.db.v1.bak".to_string(), dated_copy_name()];
    for name in &taken {
        std::fs::write(dir.path().join(name), "ocupado").unwrap();
    }
    let before = std::fs::read(&path).unwrap();

    let err = SqliteStore::open_migrating(&path, ONE_PENDING, moment()).err().unwrap();

    assert!(matches!(err, StoreError::SafetyCopy { .. }), "{err:?}");
    let message = err.to_string();
    assert!(message.starts_with("Não foi possível guardar uma cópia dos dados antes de atualizá-los."), "{message}");
    assert!(message.contains(&dated_copy_name()) && message.contains("já existe"), "{message}");
    assert_eq!(std::fs::read(&path).unwrap(), before);
    for name in &taken {
        assert_eq!(std::fs::read_to_string(dir.path().join(name)).unwrap(), "ocupado");
    }
}

#[test]
fn damaged_database_found_while_copying_is_still_reported_as_damaged() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    let mut bytes = std::fs::read(&path).unwrap();
    let page_size = usize::from(u16::from_be_bytes([bytes[16], bytes[17]]));
    bytes[page_size..].fill(0xAB);
    std::fs::write(&path, &bytes).unwrap();

    let err = SqliteStore::open_migrating(&path, ONE_PENDING, moment()).err().unwrap();

    assert!(matches!(err, StoreError::NotADatabase), "{err:?}");
    assert_eq!(std::fs::read(&path).unwrap(), bytes);
    assert_eq!(file_names(&dir), ["paper-ranker.db"]);
}

#[test]
fn copy_is_kept_when_the_migration_itself_fails() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    let original = contents(&path);

    assert!(SqliteStore::open_migrating(&path, BROKEN_PENDING, moment()).is_err());

    assert_eq!(contents(&path), original);
    assert_eq!(contents(&dir.path().join("paper-ranker.db.v1.bak")), original);
}

#[test]
fn new_database_gets_no_copy_even_with_several_migrations() {
    let dir = tempfile::tempdir().unwrap();
    drop(SqliteStore::open_migrating(&db_path(&dir), ONE_PENDING, moment()).unwrap());
    assert_eq!(file_names(&dir), ["paper-ranker.db"]);
}

#[test]
fn up_to_date_database_gets_no_copy() {
    let dir = tempfile::tempdir().unwrap();
    let path = v1_database(&dir);
    drop(SqliteStore::open_migrating(&path, &[V1], moment()).unwrap());
    assert_eq!(file_names(&dir), ["paper-ranker.db"]);
}
