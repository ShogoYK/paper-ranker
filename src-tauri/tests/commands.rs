use std::sync::Mutex;

use paper_ranker_lib::{backend::Backend, with_commands};
use serde_json::{json, Value};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{mock_builder, mock_context, noop_assets, MockRuntime, INVOKE_KEY};
use tauri::webview::InvokeRequest;
use tauri::{WebviewWindow, WebviewWindowBuilder};

struct App {
    _dir: tempfile::TempDir,
    _app: tauri::App<MockRuntime>,
    window: WebviewWindow<MockRuntime>,
}

fn app() -> App {
    let dir = tempfile::tempdir().unwrap();
    let app = with_commands(mock_builder()).manage(Mutex::new(Backend::open(dir.path()))).build(mock_context(noop_assets())).unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default()).build().unwrap();
    App { _dir: dir, _app: app, window }
}

fn invoke(app: &App, cmd: &str, args: Value) -> Result<Value, Value> {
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

fn titles(section: &Value) -> Vec<&str> {
    section.as_array().unwrap().iter().map(|r| r["task"]["title"].as_str().unwrap()).collect()
}

#[test]
fn every_command_works_through_ipc_with_camel_case_arguments() {
    let app = app();
    assert_eq!(invoke(&app, "get_snapshot", json!({})).unwrap()["queue"], json!([]));

    let created = invoke(&app, "create_task", json!({ "draft": { "title": "Base", "urgency": 1, "importance": 3 } })).unwrap();
    let base = created["queue"][0]["task"]["id"].clone();
    let artigo = invoke(&app, "create_task", json!({ "draft": { "title": "Artigo 1", "urgency": 5, "importance": 4, "prerequisites": [base], "deadline": "2026-12-25" } })).unwrap();
    assert_eq!(titles(&artigo["queue"]), ["Base", "Artigo 1"]);
    assert_eq!(artigo["queue"][0]["effective"]["urgency"], 5);
    let artigo_id = artigo["queue"][1]["task"]["id"].clone();

    let updated = invoke(&app, "update_task", json!({ "id": artigo_id, "draft": { "title": "Artigo 1 revisado", "urgency": 5, "importance": 4, "prerequisites": [base], "tags": ["00000000-0000-0000-0000-000000000001"] } })).unwrap();
    assert_eq!(titles(&updated["queue"]), ["Base"]);
    assert_eq!(titles(&updated["extras"]), ["Artigo 1 revisado"]);
    assert_eq!(updated["extras"][0]["task"]["tags"], json!(["00000000-0000-0000-0000-000000000001"]));

    assert_eq!(titles(&invoke(&app, "start_task", json!({ "id": base })).unwrap()["inProgress"]), ["Base"]);
    assert_eq!(titles(&invoke(&app, "pause_task", json!({ "id": base })).unwrap()["queue"]), ["Base"]);
    let completed = invoke(&app, "complete_task", json!({ "id": base })).unwrap();
    assert_eq!(titles(&completed["done"]), ["Base"]);
    assert!(completed["done"][0]["task"]["completedAt"].is_string());
    assert_eq!(titles(&invoke(&app, "reopen_task", json!({ "id": base })).unwrap()["queue"]), ["Base"]);

    let deleted = invoke(&app, "delete_task", json!({ "id": base })).unwrap();
    assert!(deleted["queue"].as_array().unwrap().is_empty());
    assert_eq!(titles(&deleted["extras"]), ["Artigo 1 revisado"]);
    assert_eq!(deleted["extras"][0]["task"]["prerequisites"], json!([]));
}

#[test]
fn command_errors_arrive_as_portuguese_messages() {
    let app = app();
    let err = invoke(&app, "create_task", json!({ "draft": { "title": " ", "urgency": 1, "importance": 1 } })).unwrap_err();
    assert_eq!(err, json!("O título não pode ficar vazio."));
    let missing = invoke(&app, "start_task", json!({ "id": "00000000-0000-0000-0000-0000000000ff" })).unwrap_err();
    assert_eq!(missing, json!("Essa tarefa não existe mais."));
}

#[test]
fn snapshot_json_matches_the_ui_contract() {
    let app = app();
    let s = invoke(&app, "create_task", json!({ "draft": { "title": "T", "urgency": 3, "importance": 2, "pages": 10 } })).unwrap();
    for key in ["inProgress", "queue", "extras", "done"] {
        assert!(s[key].is_array(), "{key}");
    }
    let ranked = &s["queue"][0];
    assert!(ranked["task"]["id"].is_string());
    assert_eq!((ranked["task"]["urgency"].clone(), ranked["task"]["status"].clone()), (json!(3), json!("pending")));
    assert_eq!((ranked["estimatedMinutes"].clone(), ranked["queuePosition"].clone()), (json!(50), json!(1)));
    assert!(ranked["task"]["createdAt"].is_string());
}
