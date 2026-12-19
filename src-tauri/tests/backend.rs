use chrono::Utc;
use paper_ranker_lib::backend::Backend;
use pr_core::TaskDraft;

fn draft(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft { title: title.to_string(), urgency, importance, ..TaskDraft::default() }
}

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
    assert!(err.starts_with("Não foi possível abrir os dados do Paper Ranker"), "{err}");
    assert!(err.contains("Ele não foi alterado."), "{err}");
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
    assert_eq!(backend.run(|lib| lib.snapshot()).unwrap_err(), "Não foi possível localizar a pasta de dados do Paper Ranker: teste");
}

#[test]
fn command_errors_reach_the_ui_in_portuguese() {
    let dir = tempfile::tempdir().unwrap();
    let err = Backend::open(dir.path()).run(|lib| lib.create(draft("   ", 1, 1), Utc::now())).unwrap_err();
    assert_eq!(err, "O título não pode ficar vazio.");
}
