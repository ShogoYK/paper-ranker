mod support;
#[path = "support/recording.rs"]
mod recording;

use std::path::{Path, PathBuf};

use paper_ranker_lib::backup_file::backup_file_name;
use pr_core::testing::{exported_backup, extra_tag_only};
use pr_core::{ArticleError, Backup, BackupError};
use pr_store::{StoreError, SCHEMA_VERSION};
use recording::{recorded, DesktopCall, Dialog, RecordingDesktop};
use serde_json::{json, Value};
use support::{app, app_in, field_refusal, invoke, refusal, titles, App};

fn every_id(snapshot: &Value) -> Vec<Value> {
    ["inProgress", "queue", "extras", "done"]
        .iter()
        .flat_map(|key| snapshot[key].as_array().unwrap().iter().map(|r| r["task"]["id"].clone()))
        .collect()
}

fn create(app: &App, draft: Value) -> Value {
    let snapshot = invoke(app, "create_task", json!({ "draft": draft })).unwrap();
    let title = draft["title"].as_str().unwrap();
    ["inProgress", "queue", "extras", "done"]
        .iter()
        .flat_map(|key| snapshot[key].as_array().unwrap().clone())
        .find(|r| r["task"]["title"] == title)
        .unwrap()["task"]["id"]
        .clone()
}

const LIVRO: &str = r"C:\Usuários\Ana\Livros\livro y.epub";

fn articles(path: &Path) -> Vec<(String, String)> {
    let backup = Backup::parse(&std::fs::read_to_string(path).unwrap()).unwrap();
    let mut articles: Vec<_> = backup.tasks().iter().filter_map(|t| t.article.clone().map(|article| (t.title.clone(), article))).collect();
    articles.sort();
    articles
}

fn populated() -> (App, RecordingDesktop) {
    let (app, desktop) = recorded();
    populate(&app);
    (app, desktop)
}

fn populate(app: &App) {
    let base = create(app, json!({ "title": "Base", "urgency": 1, "importance": 3, "pages": 8 }));
    create(
        app,
        json!({ "title": "Artigo 1", "urgency": 5, "importance": 4, "pages": 30, "difficulty": 3, "deadline": "2026-12-25", "prerequisites": [base], "article": "https://exemplo.org/artigo" }),
    );
    create(
        app,
        json!({ "title": "Curiosidade", "urgency": 1, "importance": 3, "minutes": 90, "notes": "Ler com calma", "tags": ["00000000-0000-0000-0000-000000000001"] }),
    );
    let livro = create(app, json!({ "title": "Livro Y", "urgency": 1, "importance": 5, "article": LIVRO }));
    invoke(app, "start_task", json!({ "id": livro })).unwrap();
    let antiga = create(app, json!({ "title": "Leitura antiga", "urgency": 1, "importance": 2 }));
    invoke(app, "complete_task", json!({ "id": antiga })).unwrap();
}

fn snapshot(app: &App) -> Value {
    invoke(app, "get_snapshot", json!({})).unwrap()
}

fn backup_path(app: &App) -> PathBuf {
    app.data_dir().join("escolhido").join("b.json")
}

fn export_to(app: &App, desktop: &RecordingDesktop, path: &Path) {
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    desktop.choose(Some(path.to_path_buf()));
    assert_eq!(invoke(app, "export_backup", json!({})).unwrap(), json!(path));
}

fn inspect(app: &App, desktop: &RecordingDesktop, path: &Path) -> Result<Value, Value> {
    desktop.choose(Some(path.to_path_buf()));
    invoke(app, "inspect_backup", json!({}))
}

fn confirm_import(app: &App) -> Result<Value, Value> {
    invoke(app, "import_backup", json!({}))
}

fn import_from(app: &App, desktop: &RecordingDesktop, path: &Path) -> Result<Value, Value> {
    inspect(app, desktop, path)?;
    confirm_import(app)
}

fn safety_copies(app: &App) -> Vec<PathBuf> {
    match std::fs::read_dir(app.data_dir().join("backups")) {
        Ok(entries) => entries.map(|e| e.unwrap().path()).collect(),
        Err(_) => vec![],
    }
}

fn with_third_task_urgency_7(path: &Path) {
    let mut value: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    value["tasks"][2]["urgency"] = json!(7);
    std::fs::write(path, value.to_string()).unwrap();
}

fn create_tag(app: &App, name: &str, color: &str) -> Value {
    let snapshot = invoke(app, "create_tag", json!({ "draft": { "name": name, "color": color } })).unwrap();
    snapshot["tags"].as_array().unwrap().iter().find(|t| t["name"] == name).unwrap()["id"].clone()
}

fn tag_names(snapshot: &Value) -> Vec<&str> {
    let mut names: Vec<&str> = snapshot["tags"].as_array().unwrap().iter().map(|t| t["name"].as_str().unwrap()).collect();
    names.sort();
    names
}

#[test]
fn export_wipe_import_round_trip_through_ipc() {
    let (app, desktop) = populated();
    let theory = create_tag(&app, "Teoria", "#7FA7D9");
    create_tag(&app, "Sem uso", "#B39DDB");
    create(&app, json!({ "title": "Resenha", "urgency": 3, "importance": 2, "tags": [theory] }));
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    let exported = [("Artigo 1".to_string(), "https://exemplo.org/artigo".to_string()), ("Livro Y".to_string(), LIVRO.to_string())];
    assert_eq!(articles(&path), exported);
    for id in every_id(&before) {
        invoke(&app, "delete_task", json!({ "id": id })).unwrap();
    }
    for tag in before["tags"].as_array().unwrap().iter().filter(|t| t["name"] != "Conhecimento extra") {
        invoke(&app, "delete_tag", json!({ "id": tag["id"] })).unwrap();
    }
    create_tag(&app, "Depois do backup", "#7FA7D9");
    assert!(every_id(&snapshot(&app)).is_empty());
    let restored = import_from(&app, &desktop, &path).unwrap();
    assert_eq!(restored, before);
    assert_eq!(tag_names(&restored), ["Conhecimento extra", "Sem uso", "Teoria"]);
    assert_eq!(titles(&restored["queue"]), ["Base", "Artigo 1", "Resenha"]);
    assert_eq!(snapshot(&app), before);
    let again = app.data_dir().join("escolhido").join("de-novo.json");
    export_to(&app, &desktop, &again);
    assert_eq!(articles(&again), exported);
}

#[test]
fn import_keeps_an_article_outside_the_rule() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    let text = std::fs::read_to_string(&path).unwrap().replace("https://exemplo.org/artigo", "C:\\\\virus.exe");
    std::fs::write(&path, text).unwrap();
    import_from(&app, &desktop, &path).unwrap();
    let again = app.data_dir().join("escolhido").join("de-novo.json");
    export_to(&app, &desktop, &again);
    let kept = ("Artigo 1".to_string(), r"C:\virus.exe".to_string());
    assert_eq!(articles(&again)[0], kept);
    let imported = snapshot(&app);
    let task = imported["queue"].as_array().unwrap().iter().find(|r| r["task"]["title"] == kept.0.as_str()).unwrap();
    let refused = invoke(&app, "open_article", json!({ "id": task["task"]["id"] })).unwrap_err();
    assert_eq!(refused, field_refusal("article", ArticleError::UnsupportedType));
    assert!(!desktop.calls().iter().any(|call| matches!(call, DesktopCall::OpenUrl(_) | DesktopCall::OpenPath(_))));
}

#[test]
fn reimport_over_current_data_keeps_everything() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    assert_eq!(import_from(&app, &desktop, &path).unwrap(), before);
}

#[test]
fn export_overwrites_an_existing_file_and_leaves_no_temp() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, "velho").unwrap();
    export_to(&app, &desktop, &path);
    assert_eq!(Backup::parse(&std::fs::read_to_string(&path).unwrap()).unwrap().tasks().len(), 5);
    let names: Vec<_> = std::fs::read_dir(path.parent().unwrap()).unwrap().map(|e| e.unwrap().file_name()).collect();
    assert_eq!(names, ["b.json"]);
}

#[test]
fn inspect_reports_count_and_date_without_changing_data() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    let summary = inspect(&app, &desktop, &path).unwrap();
    assert_eq!(summary["taskCount"], json!(5));
    assert!(summary["exportedAt"].is_string());
    assert_eq!(snapshot(&app), before);
}

const NOTHING_CHOSEN: &str = "Escolha um arquivo de backup antes de importar.";

fn backup_dialog(title: &str) -> Dialog {
    Dialog { title: Some(title.to_string()), filter: "Backup do Paper Ranker".to_string(), extensions: vec!["json".to_string()] }
}

fn suggested_today() -> String {
    backup_file_name(chrono::Local::now())
}

#[test]
fn the_backup_dialogs_suggest_todays_name_and_only_show_json_files() {
    let (app, desktop) = recorded();
    let before = suggested_today();
    invoke(&app, "export_backup", json!({})).unwrap();
    let after = suggested_today();
    invoke(&app, "inspect_backup", json!({})).unwrap();
    let calls = desktop.calls();
    let DesktopCall::PickSaveFile { dialog, suggested_name } = &calls[0] else { panic!("{calls:?}") };
    assert_eq!(dialog, &backup_dialog("Exportar dados do Paper Ranker"));
    assert!([before, after].contains(suggested_name), "{suggested_name}");
    assert_eq!(calls[1..], [DesktopCall::PickFile(backup_dialog("Importar backup do Paper Ranker"))]);
}

#[test]
fn cancelling_the_backup_dialogs_writes_and_reads_nothing() {
    let (app, _desktop) = populated();
    let before = snapshot(&app);
    assert_eq!(invoke(&app, "export_backup", json!({})).unwrap(), Value::Null);
    assert_eq!(invoke(&app, "inspect_backup", json!({})).unwrap(), Value::Null);
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert_eq!(snapshot(&app), before);
    assert!(safety_copies(&app).is_empty());
}

#[test]
fn a_path_sent_by_the_screen_is_never_used() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    let exported = std::fs::read(&path).unwrap();
    for id in every_id(&snapshot(&app)) {
        invoke(&app, "delete_task", json!({ "id": id })).unwrap();
    }
    desktop.choose(None);
    let planted = app.data_dir().join("plantado.json");
    assert_eq!(invoke(&app, "export_backup", json!({ "path": planted })).unwrap(), Value::Null);
    assert!(!planted.exists());
    assert_eq!(invoke(&app, "inspect_backup", json!({ "path": path })).unwrap(), Value::Null);
    assert_eq!(invoke(&app, "import_backup", json!({ "path": path })).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert!(every_id(&snapshot(&app)).is_empty());
    assert_eq!(std::fs::read(&path).unwrap(), exported);
}

#[test]
fn cancelling_the_confirmation_forgets_the_chosen_file() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    inspect(&app, &desktop, &path).unwrap();
    assert_eq!(invoke(&app, "cancel_import", json!({})).unwrap(), Value::Null);
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert_eq!(snapshot(&app), before);
    assert!(safety_copies(&app).is_empty());
}

#[test]
fn a_new_choice_that_fails_or_is_cancelled_forgets_the_previous_file() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    inspect(&app, &desktop, &path).unwrap();
    desktop.choose(None);
    invoke(&app, "inspect_backup", json!({})).unwrap();
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    inspect(&app, &desktop, &path).unwrap();
    inspect(&app, &desktop, &app.data_dir().join("nao-existe.json")).unwrap_err();
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert!(safety_copies(&app).is_empty());
}

#[test]
fn one_confirmation_imports_only_once() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    import_from(&app, &desktop, &path).unwrap();
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert_eq!(safety_copies(&app).len(), 1);
}

#[test]
fn a_file_changed_after_the_confirmation_is_not_imported() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    inspect(&app, &desktop, &path).unwrap();
    std::fs::write(&path, exported_backup(extra_tag_only(), vec![], chrono::Utc::now()).to_json()).unwrap();
    assert_eq!(
        confirm_import(&app).unwrap_err(),
        refusal("O arquivo mudou depois da confirmação. Escolha-o de novo. Os dados atuais não foram alterados.")
    );
    assert_eq!(snapshot(&app), before);
    assert!(safety_copies(&app).is_empty());
}

#[test]
fn invalid_file_is_refused_and_nothing_changes() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    with_third_task_urgency_7(&path);
    let message = backup_refusal(BackupError::InvalidTask { number: 3, reason: None });
    assert_eq!(inspect(&app, &desktop, &path).unwrap_err(), message);
    assert_eq!(confirm_import(&app).unwrap_err(), refusal(NOTHING_CHOSEN));
    assert_eq!(snapshot(&app), before);
    assert!(safety_copies(&app).is_empty());
}

#[test]
fn missing_or_binary_file_is_refused() {
    let (app, desktop) = populated();
    let missing = app.data_dir().join("nao-existe.json");
    let err = import_from(&app, &desktop, &missing).unwrap_err();
    assert!(err["message"].as_str().unwrap().starts_with("Não foi possível ler o arquivo"), "{err}");
    let binary = app.data_dir().join("binario.json");
    std::fs::write(&binary, [0xff, 0xfe, 0x00, 0x81]).unwrap();
    assert_eq!(
        import_from(&app, &desktop, &binary).unwrap_err(),
        backup_refusal(BackupError::NotABackup)
    );
}

#[test]
fn import_first_saves_the_current_data() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, exported_backup(extra_tag_only(), vec![], chrono::Utc::now()).to_json()).unwrap();
    import_from(&app, &desktop, &path).unwrap();
    assert!(every_id(&snapshot(&app)).is_empty());
    let copies = safety_copies(&app);
    assert_eq!(copies.len(), 1);
    let name = copies[0].file_name().unwrap().to_str().unwrap().to_string();
    assert!(name.starts_with("antes-de-importar-") && name.ends_with(".json"), "{name}");
    let saved = Backup::parse(&std::fs::read_to_string(&copies[0]).unwrap()).unwrap();
    assert_eq!(saved.tasks().len(), 5);
}

#[test]
fn two_imports_in_a_row_keep_both_safety_copies() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    import_from(&app, &desktop, &path).unwrap();
    import_from(&app, &desktop, &path).unwrap();
    assert_eq!(safety_copies(&app).len(), 2);
}

fn unopened(error: StoreError) -> String {
    format!("Não foi possível abrir os dados do Paper Ranker: {error}")
}

fn backup_refusal(error: BackupError) -> Value {
    refusal(format!("{error} Os dados atuais não foram alterados."))
}

const NOTHING_MOVED: &str = "Os dados abriram normalmente; nada foi movido.";

fn dir_with(files: &[(&str, &[u8])]) -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    for (name, bytes) in files {
        std::fs::write(dir.path().join(name), bytes).unwrap();
    }
    dir
}

fn file_names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(dir).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    names.sort();
    names
}

const GARBAGE: &[u8] = b"isto nao e um banco de dados sqlite, so lixo para o teste ............................................";
const JOURNAL: &[u8] = b"journal quente de mentira";

#[test]
fn damaged_database_is_reported_with_its_path() {
    let app = app_in(dir_with(&[("paper-ranker.db", GARBAGE)]));
    assert_eq!(invoke(&app, "get_snapshot", json!({})).unwrap_err(), refusal(unopened(StoreError::NotADatabase)));
    assert_eq!(invoke(&app, "damaged_database", json!({})).unwrap(), json!(app.data_dir().join("paper-ranker.db")));
}

#[test]
fn healthy_database_is_not_reported() {
    let app = app();
    populate(&app);
    assert_eq!(invoke(&app, "damaged_database", json!({})).unwrap(), Value::Null);
}

#[test]
fn set_aside_renames_database_and_journal_and_starts_empty() {
    let app = app_in(dir_with(&[("paper-ranker.db", GARBAGE)]));
    std::fs::write(app.data_dir().join("paper-ranker.db-journal"), JOURNAL).unwrap();
    let fresh = invoke(&app, "set_aside_damaged_database", json!({})).unwrap();
    assert!(every_id(&fresh).is_empty());
    let names = file_names(app.data_dir());
    let damaged = names.iter().find(|n| n.starts_with("paper-ranker.db.danificado-") && !n.ends_with("-journal")).unwrap();
    assert_eq!(std::fs::read(app.data_dir().join(damaged)).unwrap(), GARBAGE);
    assert_eq!(std::fs::read(app.data_dir().join(format!("{damaged}-journal"))).unwrap(), JOURNAL);
    assert!(!names.contains(&"paper-ranker.db-journal".to_string()), "{names:?}");
    create(&app, json!({ "title": "Depois", "urgency": 1, "importance": 1 }));
    assert_eq!(invoke(&app, "damaged_database", json!({})).unwrap(), Value::Null);
}

#[test]
fn set_aside_refuses_when_database_is_not_damaged() {
    let app = app();
    populate(&app);
    let before = snapshot(&app);
    assert_eq!(invoke(&app, "set_aside_damaged_database", json!({})).unwrap_err(), refusal(NOTHING_MOVED));
    assert_eq!(snapshot(&app), before);
}

#[test]
fn set_aside_refuses_a_newer_schema_database() {
    let app = app();
    populate(&app);
    let dir = app.data_dir().to_path_buf();
    let kept = tempfile::tempdir().unwrap();
    drop(app);
    let database = dir.join("paper-ranker.db");
    let mut bytes = std::fs::read(&database).unwrap();
    bytes[60..64].copy_from_slice(&99u32.to_be_bytes());
    std::fs::write(kept.path().join("paper-ranker.db"), &bytes).unwrap();
    let app = app_in(kept);
    let newer = StoreError::NewerSchema { found: 99, supported: SCHEMA_VERSION };
    assert_eq!(invoke(&app, "get_snapshot", json!({})).unwrap_err(), refusal(unopened(newer)));
    assert_eq!(invoke(&app, "damaged_database", json!({})).unwrap(), Value::Null);
    assert_eq!(invoke(&app, "set_aside_damaged_database", json!({})).unwrap_err(), refusal(NOTHING_MOVED));
    assert_eq!(std::fs::read(app.data_dir().join("paper-ranker.db")).unwrap(), bytes);
    assert_eq!(file_names(app.data_dir()), ["paper-ranker.db"]);
}

#[test]
fn import_is_refused_when_the_safety_copy_cannot_be_written() {
    let (app, desktop) = populated();
    let before = snapshot(&app);
    let path = backup_path(&app);
    export_to(&app, &desktop, &path);
    std::fs::write(app.data_dir().join("backups"), "um arquivo no lugar da pasta").unwrap();
    let err = import_from(&app, &desktop, &path).unwrap_err();
    assert!(
        err["message"].as_str().unwrap().starts_with("Não foi possível guardar uma cópia dos dados atuais antes de importar. Nada foi importado."),
        "{err}"
    );
    assert_eq!(snapshot(&app), before);
}

#[test]
fn set_aside_refuses_when_the_target_name_is_taken() {
    use paper_ranker_lib::backend::{file_stamp, Backend};
    let dir = dir_with(&[("paper-ranker.db", GARBAGE), ("paper-ranker.db-journal", JOURNAL)]);
    let mut backend = Backend::open(dir.path());
    std::fs::write(dir.path().join("paper-ranker.db-journal"), JOURNAL).unwrap();
    let now = chrono::Utc::now();
    let taken = format!("paper-ranker.db.danificado-{}-journal", file_stamp(now));
    std::fs::write(dir.path().join(&taken), "de outra vez").unwrap();
    let err = backend.set_aside_damaged_database(now).unwrap_err();
    assert!(err.message.ends_with("nada foi movido."), "{err:?}");
    assert_eq!(std::fs::read(dir.path().join("paper-ranker.db")).unwrap(), GARBAGE);
    assert_eq!(std::fs::read(dir.path().join("paper-ranker.db-journal")).unwrap(), JOURNAL);
    assert_eq!(file_names(dir.path()), [String::from("paper-ranker.db"), "paper-ranker.db-journal".into(), taken]);
}

#[cfg(windows)]
fn locked(path: &Path, share: u32) -> std::fs::File {
    use std::os::windows::fs::OpenOptionsExt;
    std::fs::OpenOptions::new().read(true).write(true).share_mode(share).open(path).unwrap()
}

#[cfg(windows)]
const SHARE_READ_WRITE: u32 = 0x1 | 0x2;

#[cfg(windows)]
#[test]
fn set_aside_puts_everything_back_when_a_move_fails() {
    for blocked in ["paper-ranker.db-journal", "paper-ranker.db"] {
        let app = app_in(dir_with(&[("paper-ranker.db", GARBAGE)]));
        let journal = app.data_dir().join("paper-ranker.db-journal");
        std::fs::write(&journal, JOURNAL).unwrap();
        let lock = locked(&app.data_dir().join(blocked), 0);
        let err = invoke(&app, "set_aside_damaged_database", json!({})).unwrap_err();
        let message = err["message"].as_str().unwrap();
        assert!(message.starts_with("Não foi possível guardar o arquivo danificado") && message.ends_with("Nada foi movido."), "{blocked}: {err}");
        drop(lock);
        assert_eq!(file_names(app.data_dir()), ["paper-ranker.db", "paper-ranker.db-journal"], "{blocked}");
        assert_eq!(std::fs::read(app.data_dir().join("paper-ranker.db")).unwrap(), GARBAGE);
        assert_eq!(std::fs::read(&journal).unwrap(), JOURNAL);
        assert_eq!(invoke(&app, "damaged_database", json!({})).unwrap(), json!(app.data_dir().join("paper-ranker.db")));
    }
}

#[cfg(windows)]
#[test]
fn failed_export_leaves_the_old_file_intact() {
    let (app, desktop) = populated();
    let path = backup_path(&app);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, "velho").unwrap();
    desktop.choose(Some(path.clone()));
    let lock = locked(&path, SHARE_READ_WRITE);
    let err = invoke(&app, "export_backup", json!({})).unwrap_err();
    assert!(err["message"].as_str().unwrap().starts_with("Não foi possível salvar o backup em"), "{err}");
    drop(lock);
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "velho");
    assert_eq!(file_names(path.parent().unwrap()), ["b.json"]);
}
