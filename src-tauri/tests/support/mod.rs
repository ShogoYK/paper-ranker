use std::path::{Path, PathBuf};
use std::sync::Mutex;

use paper_ranker_lib::desktop::{Desktop, FileDialog, SharedDesktop};
use paper_ranker_lib::{backend::Backend, with_commands};
use serde_json::{json, Value};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{mock_builder, mock_context, noop_assets, MockRuntime, INVOKE_KEY};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

pub struct App {
    dir: tempfile::TempDir,
    _app: tauri::App<MockRuntime>,
    window: WebviewWindow<MockRuntime>,
}

impl App {
    pub fn data_dir(&self) -> &Path {
        self.dir.path()
    }
}

pub fn app() -> App {
    app_in(tempfile::tempdir().unwrap())
}

struct RefusingDesktop;

impl RefusingDesktop {
    fn refuse<T>(&self) -> Result<T, String> {
        Err("Este teste não pede nada ao sistema.".to_string())
    }
}

impl Desktop for RefusingDesktop {
    fn open_url(&self, _url: &str) -> Result<(), String> {
        self.refuse()
    }

    fn open_path(&self, _path: &Path) -> Result<(), String> {
        self.refuse()
    }

    fn pick_file(&self, _dialog: &FileDialog) -> Result<Option<PathBuf>, String> {
        self.refuse()
    }

    fn pick_save_file(&self, _dialog: &FileDialog, _suggested_name: &str) -> Result<Option<PathBuf>, String> {
        self.refuse()
    }
}

pub fn app_in(dir: tempfile::TempDir) -> App {
    app_with(dir, Box::new(RefusingDesktop))
}

pub fn app_with(dir: tempfile::TempDir, desktop: SharedDesktop) -> App {
    let app = with_commands(mock_builder())
        .manage(Mutex::new(Backend::open(dir.path())))
        .manage(desktop)
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default()).build().unwrap();
    App { dir, _app: app, window }
}

pub fn invoke(app: &App, cmd: &str, args: Value) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: cmd.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: if cfg!(windows) { "http://tauri.localhost" } else { "tauri://localhost" }.parse().unwrap(),
        body: InvokeBody::Json(args),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    };
    tauri::test::get_ipc_response(&app.window, request).map(|body| body.deserialize::<Value>().unwrap())
}

pub fn refusal(message: impl ToString) -> Value {
    json!({ "message": message.to_string() })
}

pub fn field_refusal(field: &str, message: impl ToString) -> Value {
    json!({ "field": field, "message": message.to_string() })
}

pub fn titles(section: &Value) -> Vec<&str> {
    section.as_array().unwrap().iter().map(|r| r["task"]["title"].as_str().unwrap()).collect()
}
