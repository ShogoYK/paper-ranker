#[path = "support/messages.rs"]
mod messages;

use chrono::{FixedOffset, TimeZone, Utc};
use messages::unopened;
use paper_ranker_lib::backend::Backend;
use paper_ranker_lib::backup_file::backup_file_name;
use pr_core::testing::draft;
use pr_core::ValidationError;
use pr_store::StoreError;

#[test]
fn missing_data_folder_is_created_on_first_run() {
    let dir = tempfile::tempdir().unwrap();
    let data_dir = dir.path().join("Usuária Teste").join("com.paperranker.desktop");
    let mut backend = Backend::open(&data_dir);
    assert!(backend.run(|lib| lib.snapshot()).unwrap().queue.is_empty());
    assert!(data_dir.join("paper-ranker.db").exists());
}

#[test]
fn tasks_survive_an_app_restart() {
    let dir = tempfile::tempdir().unwrap();
    Backend::open(dir.path()).run(|lib| lib.create(draft("Artigo 1", 5, 4), Utc::now())).unwrap();
    let after = Backend::open(dir.path()).run(|lib| lib.snapshot()).unwrap();
    assert_eq!(after.queue[0].task.title, "Artigo 1");
}

#[test]
fn non_sqlite_file_leaves_the_app_usable_with_a_message_and_the_file_intact() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("paper-ranker.db");
    let garbage = b"isto nao e um banco de dados, so texto".repeat(200);
    std::fs::write(&path, &garbage).unwrap();
    let mut backend = Backend::open(dir.path());
    let err = backend.run(|lib| lib.snapshot()).unwrap_err();
    assert_eq!(err.message, unopened(StoreError::NotADatabase));
    assert_eq!(std::fs::read(&path).unwrap(), garbage);
}

#[test]
fn unavailable_backend_retries_opening_on_the_next_command() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("paper-ranker.db");
    std::fs::write(&path, b"travado".repeat(200)).unwrap();
    let mut backend = Backend::open(dir.path());
    assert!(backend.run(|lib| lib.snapshot()).is_err());
    std::fs::remove_file(&path).unwrap();
    assert!(backend.run(|lib| lib.create(draft("Depois", 1, 1), Utc::now())).is_ok());
}

#[test]
fn unavailable_without_a_folder_reports_its_message() {
    let mut backend = Backend::unavailable("Não foi possível localizar a pasta de dados do Paper Ranker: teste".to_string());
    assert_eq!(backend.run(|lib| lib.snapshot()).unwrap_err().message, "Não foi possível localizar a pasta de dados do Paper Ranker: teste");
}

#[test]
fn a_refused_command_reaches_the_ui_with_the_core_message() {
    let dir = tempfile::tempdir().unwrap();
    let err = Backend::open(dir.path()).run(|lib| lib.create(draft("   ", 1, 1), Utc::now())).unwrap_err();
    assert_eq!(err.message, ValidationError::EmptyTitle.to_string());
}

#[test]
fn backup_name_uses_the_date_on_the_users_clock() {
    let brasilia = FixedOffset::west_opt(3 * 3600).unwrap();
    let late_evening = brasilia.with_ymd_and_hms(2026, 12, 21, 23, 30, 0).unwrap();
    assert_eq!(backup_file_name(late_evening), "paper-ranker-backup-2026-12-21.json");
    let tokyo = FixedOffset::east_opt(9 * 3600).unwrap();
    let after_midnight = tokyo.with_ymd_and_hms(2027, 1, 5, 0, 10, 0).unwrap();
    assert_eq!(backup_file_name(after_midnight), "paper-ranker-backup-2027-01-05.json");
}
