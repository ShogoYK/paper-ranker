mod support;

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use paper_ranker_lib::desktop::Desktop;
use pr_core::{ArticleError, ARTICLE_EXTENSIONS};
use serde_json::{json, Value};
use support::{app, app_in, app_with, invoke, titles, App};

#[derive(Clone, Debug, PartialEq, Eq)]
enum DesktopCall {
    OpenUrl(String),
    OpenPath(PathBuf),
    PickFile { filter: String, extensions: Vec<String> },
}

#[derive(Clone, Default)]
struct RecordingDesktop {
    calls: Arc<Mutex<Vec<DesktopCall>>>,
    choice: Arc<Mutex<Option<PathBuf>>>,
}

impl RecordingDesktop {
    fn record(&self, call: DesktopCall) {
        self.calls.lock().unwrap().push(call);
    }

    fn calls(&self) -> Vec<DesktopCall> {
        self.calls.lock().unwrap().clone()
    }

    fn will_choose(&self, choice: Option<PathBuf>) {
        *self.choice.lock().unwrap() = choice;
    }
}

impl Desktop for RecordingDesktop {
    fn open_url(&self, url: &str) -> Result<(), String> {
        self.record(DesktopCall::OpenUrl(url.to_string()));
        Ok(())
    }

    fn open_path(&self, path: &Path) -> Result<(), String> {
        self.record(DesktopCall::OpenPath(path.to_path_buf()));
        Ok(())
    }

    fn pick_file(&self, filter: &str, extensions: &[&str]) -> Result<Option<PathBuf>, String> {
        self.record(DesktopCall::PickFile { filter: filter.to_string(), extensions: extensions.iter().map(|e| e.to_string()).collect() });
        Ok(self.choice.lock().unwrap().clone())
    }
}

fn recorded() -> (App, RecordingDesktop) {
    let desktop = RecordingDesktop::default();
    (app_with(tempfile::tempdir().unwrap(), Box::new(desktop.clone())), desktop)
}

fn create_with_article(app: &App, title: &str, article: Value) -> Value {
    let snapshot = invoke(app, "create_task", json!({ "draft": { "title": title, "urgency": 3, "importance": 3, "article": article } })).unwrap();
    assert_eq!(titles(&snapshot["queue"]), [title]);
    snapshot["queue"][0]["task"]["id"].clone()
}

fn article_file(app: &App, name: &str) -> PathBuf {
    let path = app.data_dir().join("Artigos").join(name);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, b"%PDF-1.7").unwrap();
    path
}

fn store_article_outside_the_rule(app: &App, stored: &str) -> Value {
    let id = create_with_article(app, "Artigo 1", json!("https://exemplo.org/artigo"));
    let path = app.data_dir().join("b.json");
    invoke(app, "export_backup", json!({ "path": path })).unwrap();
    let mut backup: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    backup["tasks"][0]["article"] = json!(stored);
    std::fs::write(&path, backup.to_string()).unwrap();
    invoke(app, "import_backup", json!({ "path": path })).unwrap();
    id
}

fn snapshot(app: &App) -> Value {
    invoke(app, "get_snapshot", json!({})).unwrap()
}

#[test]
fn check_article_normalizes_accepts_and_refuses_in_portuguese() {
    let app = app();
    assert_eq!(invoke(&app, "check_article", json!({ "text": "  \"C:\\Artigos\\a.pdf\"  " })).unwrap(), json!(r"C:\Artigos\a.pdf"));
    assert_eq!(invoke(&app, "check_article", json!({ "text": "https://exemplo.org/a" })).unwrap(), json!("https://exemplo.org/a"));
    assert_eq!(invoke(&app, "check_article", json!({ "text": "   " })).unwrap(), Value::Null);
    let refused = invoke(&app, "check_article", json!({ "text": r"C:\Programas\virus.exe" })).unwrap_err();
    assert_eq!(refused, json!(ArticleError::UnsupportedType.to_string()));
    let relative = invoke(&app, "check_article", json!({ "text": r"Artigos\a.pdf" })).unwrap_err();
    assert_eq!(relative, json!(ArticleError::RelativePath.to_string()));
}

#[test]
fn check_article_answers_even_when_the_data_does_not_open() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("paper-ranker.db"), b"isto nao e um banco de dados".repeat(200)).unwrap();
    let app = app_in(dir);
    assert!(invoke(&app, "get_snapshot", json!({})).is_err());
    assert_eq!(invoke(&app, "check_article", json!({ "text": "https://exemplo.org/a" })).unwrap(), json!("https://exemplo.org/a"));
}

#[test]
fn open_article_sends_a_link_to_the_system_and_changes_nothing() {
    let (app, desktop) = recorded();
    let id = create_with_article(&app, "Artigo 1", json!("https://exemplo.org/artigo"));
    let before = snapshot(&app);
    assert_eq!(invoke(&app, "open_article", json!({ "id": id })).unwrap(), Value::Null);
    assert_eq!(desktop.calls(), [DesktopCall::OpenUrl("https://exemplo.org/artigo".to_string())]);
    assert_eq!(snapshot(&app), before);
}

#[test]
fn open_article_sends_an_existing_file_to_the_system() {
    let (app, desktop) = recorded();
    let file = article_file(&app, "artigo 1.PDF");
    let id = create_with_article(&app, "Artigo 1", json!(file));
    let before = snapshot(&app);
    assert_eq!(invoke(&app, "open_article", json!({ "id": id })).unwrap(), Value::Null);
    assert_eq!(desktop.calls(), [DesktopCall::OpenPath(file)]);
    assert_eq!(snapshot(&app), before);
}

#[test]
fn open_article_reports_a_missing_file_without_asking_the_system() {
    let (app, desktop) = recorded();
    let file = article_file(&app, "artigo.pdf");
    let id = create_with_article(&app, "Artigo 1", json!(file));
    std::fs::remove_file(&file).unwrap();
    let err = invoke(&app, "open_article", json!({ "id": id })).unwrap_err();
    let expected = format!(
        "Arquivo não encontrado: {}. Ele pode ter sido movido ou apagado. Edite a tarefa para apontar o novo lugar.",
        file.display()
    );
    assert_eq!(err, json!(expected));
    assert_eq!(desktop.calls(), []);
}

#[test]
fn open_article_refuses_a_task_without_article() {
    let (app, desktop) = recorded();
    let id = create_with_article(&app, "Sem artigo", Value::Null);
    let err = invoke(&app, "open_article", json!({ "id": id })).unwrap_err();
    assert_eq!(err, json!("Essa tarefa não tem artigo."));
    assert_eq!(desktop.calls(), []);
}

#[test]
fn open_article_refuses_a_stored_executable_without_asking_the_system() {
    let (app, desktop) = recorded();
    let program = app.data_dir().join("virus.exe");
    std::fs::write(&program, b"MZ").unwrap();
    let id = store_article_outside_the_rule(&app, program.to_str().unwrap());
    let err = invoke(&app, "open_article", json!({ "id": id })).unwrap_err();
    assert_eq!(err, json!(ArticleError::UnsupportedType.to_string()));
    assert_eq!(desktop.calls(), []);
}

#[test]
fn open_article_refuses_a_stored_link_with_another_scheme() {
    let (app, desktop) = recorded();
    let id = store_article_outside_the_rule(&app, "file:///C:/Artigos/a.pdf");
    let err = invoke(&app, "open_article", json!({ "id": id })).unwrap_err();
    assert_eq!(err, json!(ArticleError::Unrecognized.to_string()));
    assert_eq!(desktop.calls(), []);
}

#[test]
fn open_article_of_an_unknown_task_is_refused() {
    let (app, desktop) = recorded();
    let err = invoke(&app, "open_article", json!({ "id": "00000000-0000-0000-0000-0000000000ff" })).unwrap_err();
    assert_eq!(err, json!("Essa tarefa não existe mais."));
    assert_eq!(desktop.calls(), []);
}

fn picker_with_core_extensions() -> DesktopCall {
    DesktopCall::PickFile { filter: "Artigo".to_string(), extensions: ARTICLE_EXTENSIONS.iter().map(|e| e.to_string()).collect() }
}

#[test]
fn pick_article_returns_the_chosen_path_with_the_core_filter() {
    let (app, desktop) = recorded();
    let chosen = Path::new(r"C:\Artigos\escolhido.pdf").to_path_buf();
    desktop.will_choose(Some(chosen.clone()));
    assert_eq!(invoke(&app, "pick_article", json!({})).unwrap(), json!(chosen));
    assert_eq!(desktop.calls(), [picker_with_core_extensions()]);
}

#[test]
fn pick_article_returns_null_when_cancelled() {
    let (app, desktop) = recorded();
    assert_eq!(invoke(&app, "pick_article", json!({})).unwrap(), Value::Null);
    assert_eq!(desktop.calls(), [picker_with_core_extensions()]);
}
