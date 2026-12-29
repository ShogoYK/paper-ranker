mod support;

use serde_json::json;
use pr_core::{ArticleError, LibraryError, TagError, TagId, TaskId, ValidationError};
use pr_store::StoreError;
use support::{app, field_refusal, invoke, refusal, titles};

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
fn command_errors_arrive_with_the_field_and_message_of_the_refusal() {
    let app = app();
    let err = invoke(&app, "create_task", json!({ "draft": { "title": " ", "urgency": 1, "importance": 1 } })).unwrap_err();
    assert_eq!(err, field_refusal("title", ValidationError::EmptyTitle));
    let missing = invoke(&app, "start_task", json!({ "id": "00000000-0000-0000-0000-0000000000ff" })).unwrap_err();
    assert_eq!(missing, refusal(LibraryError::<StoreError>::NotFound(TaskId::new())));
}

#[test]
fn a_refused_draft_names_the_field_it_is_about() {
    let app = app();
    let valid = json!({ "title": "T", "urgency": 1, "importance": 1 });
    let cases = [
        ("urgency", json!(2), ValidationError::InvalidUrgency(2)),
        ("importance", json!(6), ValidationError::InvalidImportance(6)),
        ("difficulty", json!(4), ValidationError::InvalidDifficulty(4)),
        ("pages", json!(0), ValidationError::ZeroPages),
        ("minutes", json!(0), ValidationError::ZeroMinutes),
        ("tags", json!(["00000000-0000-0000-0000-0000000000ff"]), ValidationError::UnknownTag(TagId::new())),
        ("article", json!("C:\\virus.exe"), ValidationError::InvalidArticle(ArticleError::UnsupportedType)),
    ];
    for (field, value, error) in cases {
        let mut draft = valid.clone();
        draft[field] = value;
        let err = invoke(&app, "create_task", json!({ "draft": draft })).unwrap_err();
        assert_eq!(err, field_refusal(field, error));
    }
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
    assert_eq!((ranked["task"]["minutes"].clone(), ranked["task"]["pages"].clone(), ranked["queuePosition"].clone()), (json!(null), json!(10), json!(1)));
    assert!(ranked["task"]["createdAt"].is_string());
}

#[test]
fn data_lives_in_the_given_data_folder() {
    let app = app();
    invoke(&app, "create_task", json!({ "draft": { "title": "T", "urgency": 1, "importance": 1 } })).unwrap();
    assert!(app.data_dir().join("paper-ranker.db").is_file());
}


#[test]
fn tag_commands_work_through_ipc() {
    let app = app();
    let created = invoke(&app, "create_tag", json!({ "draft": { "name": "Teoria", "color": "#b39ddb" } })).unwrap();
    let teoria = created["tags"].as_array().unwrap().iter().find(|t| t["name"] == "Teoria").unwrap().clone();
    assert_eq!(teoria["color"], "#B39DDB");
    let updated = invoke(&app, "update_tag", json!({ "id": teoria["id"], "draft": { "name": "Teoria social", "color": "#B39DDB" } })).unwrap();
    assert!(updated["tags"].as_array().unwrap().iter().any(|t| t["name"] == "Teoria social"));
    let deleted = invoke(&app, "delete_tag", json!({ "id": teoria["id"] })).unwrap();
    assert_eq!(deleted["tags"].as_array().unwrap().len(), 1);
    let err = invoke(&app, "delete_tag", json!({ "id": "00000000-0000-0000-0000-000000000001" })).unwrap_err();
    assert_eq!(err, refusal(TagError::SystemTag));
}
