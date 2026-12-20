use std::path::Path;
use std::sync::Mutex;

use paper_ranker_lib::{backend::Backend, with_commands};
use serde_json::Value;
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

pub fn app_in(dir: tempfile::TempDir) -> App {
    let app = with_commands(mock_builder()).manage(Mutex::new(Backend::open(dir.path()))).build(mock_context(noop_assets())).unwrap();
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

pub fn titles(section: &Value) -> Vec<&str> {
    section.as_array().unwrap().iter().map(|r| r["task"]["title"].as_str().unwrap()).collect()
}
