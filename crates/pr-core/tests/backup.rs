use std::path::PathBuf;

use pr_core::testing::*;
use pr_core::*;
use serde_json::{json, Value};

fn fixed_tag(n: u128, name: &str, color: &str) -> Tag {
    Tag::create(tag(name, color), TagId(uuid::Uuid::from_u128(n))).unwrap()
}

fn sample_v2() -> Backup {
    exported_backup(extra_tag_only(), every_field(), at(60))
}

fn sample_v2_with_articles() -> Backup {
    exported_backup(extra_tag_only(), with_articles(every_field()), at(60))
}

fn sample_tags_and_tasks() -> (Vec<Tag>, Vec<Task>) {
    let teoria = fixed_tag(0x301, "Teoria", "#B39DDB");
    let metodologia = fixed_tag(0x302, "Metodologia", "#8CC5A3");
    let mut tasks = every_field();
    for (title, tag) in [("Curiosidade Foucault", &teoria), ("Leitura antiga", &teoria), ("Artigo 1", &metodologia)] {
        tasks.iter_mut().find(|t| t.title == title).unwrap().tags.insert(tag.id);
    }
    (vec![Tag::extra("#2F5D8A").unwrap(), teoria, metodologia], tasks)
}

fn sample() -> Backup {
    let (tags, tasks) = sample_tags_and_tasks();
    exported_backup(tags, tasks, at(60))
}

fn sample_with_articles() -> Backup {
    let (tags, tasks) = sample_tags_and_tasks();
    exported_backup(tags, with_articles(tasks), at(60))
}

fn with_articles(mut tasks: Vec<Task>) -> Vec<Task> {
    for (title, article) in [("Artigo 1", r"C:\Artigos\Artigo 1.pdf"), ("Curiosidade Foucault", "https://example.org/foucault")] {
        tasks.iter_mut().find(|t| t.title == title).unwrap().article = Some(article.to_string());
    }
    tasks
}

fn sample_json() -> Value {
    serde_json::from_str(&sample().to_json()).unwrap()
}

fn parse_value(value: &Value) -> Result<Backup, BackupError> {
    Backup::parse(&value.to_string())
}

fn with_task_field(position: usize, field: &str, value: Value) -> Value {
    let mut backup = sample_json();
    backup["tasks"][position][field] = value;
    backup
}

fn fixture_path(version: u32) -> PathBuf {
    PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures")).join(format!("backup-v{version}.json"))
}

#[test]
fn every_field_covers_each_status_and_optional_field() {
    let tasks = every_field();
    assert_eq!(tasks.len(), 8);
    for status in [Status::Pending, Status::InProgress, Status::Done] {
        assert!(tasks.iter().any(|t| t.status == status), "{status:?}");
    }
    let foucault = tasks.iter().find(|t| t.title == "Curiosidade Foucault").unwrap();
    assert!(foucault.is_extra());
    assert_eq!((foucault.pages, foucault.difficulty, foucault.minutes), (Some(12), Some(Difficulty::Dense), Some(90)));
    assert_eq!(foucault.notes, r"Ler com **calma** e \*cuidado\*");
}

#[test]
fn round_trip_keeps_every_field() {
    let backup = sample_with_articles();
    assert_eq!(Backup::parse(&backup.to_json()).unwrap(), backup);
}

#[test]
fn format_3_fixture_matches_export() {
    let path = fixture_path(3);
    let actual = sample_with_articles().to_json() + "\n";
    let stored = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{} não pôde ser lido ({e})", path.display()));
    assert_eq!(actual.replace("\r\n", "\n"), stored.replace("\r\n", "\n"));
}

#[test]
fn format_1_fixture_still_parses() {
    let parsed = Backup::parse(&std::fs::read_to_string(fixture_path(1)).unwrap()).unwrap();
    assert_eq!(parsed, sample_v2());
    assert!(parsed.tasks().iter().all(|t| t.article.is_none()));
}

#[test]
fn format_2_fixture_parses_with_articles() {
    let parsed = Backup::parse(&std::fs::read_to_string(fixture_path(2)).unwrap()).unwrap();
    assert_eq!(parsed, sample_v2_with_articles());
}

#[test]
fn format_3_fixture_parses_with_tags() {
    let parsed = Backup::parse(&std::fs::read_to_string(fixture_path(3)).unwrap()).unwrap();
    assert_eq!(parsed, sample_with_articles());
}

#[test]
fn v3_round_trip_keeps_tags_colors_and_done_tasks() {
    let parsed = Backup::parse(&sample().to_json()).unwrap();
    assert_eq!(parsed.tags()[0], Tag::extra("#2F5D8A").unwrap());
    let antiga = parsed.tasks().iter().find(|t| t.title == "Leitura antiga").unwrap();
    assert_eq!(antiga.status, Status::Done);
    assert_eq!(antiga.tags, [TagId(uuid::Uuid::from_u128(0x301))].into());
    assert_eq!(parsed, sample());
}

fn with_tags(tags: Value) -> Value {
    let mut backup = sample_json();
    backup["tags"] = tags;
    backup
}

#[test]
fn task_with_tag_missing_from_file_is_refused() {
    let without_teoria = with_tags(json!([sample_json()["tags"][0], sample_json()["tags"][2]]));
    assert!(matches!(parse_value(&without_teoria), Err(BackupError::InvalidTask { reason: Some(ValidationError::UnknownTag(_)), .. })));
}

#[test]
fn repeated_tag_name_is_refused() {
    let mut tags = sample_json()["tags"].clone();
    tags[2]["name"] = json!("TEORIA");
    assert_eq!(parse_value(&with_tags(tags)), Err(BackupError::DuplicateTag { number: 3 }));
}

#[test]
fn user_tag_with_extra_id_is_refused() {
    let mut tags = sample_json()["tags"].clone();
    tags[1]["id"] = json!(TagId::EXTRA);
    assert_eq!(parse_value(&with_tags(tags)), Err(BackupError::DuplicateTag { number: 2 }));
}

#[test]
fn invalid_tag_is_named_by_position() {
    let mut tags = sample_json()["tags"].clone();
    tags[1]["color"] = json!("#abc");
    assert_eq!(parse_value(&with_tags(tags.clone())), Err(BackupError::InvalidTag { number: 2, reason: Some(TagError::InvalidColor) }));
    tags[1] = json!("não é uma tag");
    assert_eq!(parse_value(&with_tags(tags)), Err(BackupError::InvalidTag { number: 2, reason: None }));
}

#[test]
fn file_without_extra_is_refused() {
    let tags = json!([sample_json()["tags"][1], sample_json()["tags"][2]]);
    let mut backup = with_tags(tags);
    for task in backup["tasks"].as_array_mut().unwrap() {
        let kept: Vec<Value> = task["tags"].as_array().unwrap().iter().filter(|id| **id != json!(TagId::EXTRA)).cloned().collect();
        task["tags"] = json!(kept);
    }
    assert_eq!(parse_value(&backup), Err(BackupError::MissingExtraTag));
}

#[test]
fn extra_name_from_file_is_ignored() {
    let mut tags = sample_json()["tags"].clone();
    tags[0]["name"] = json!("Outro nome");
    assert_eq!(parse_value(&with_tags(tags)).unwrap().tags()[0], Tag::extra("#2F5D8A").unwrap());
}

#[test]
fn envelope_names_app_and_version() {
    let value = sample_json();
    assert_eq!(value["app"], json!("paper-ranker"));
    assert_eq!(value["version"], json!(3));
    assert_eq!(value["tags"].as_array().unwrap().len(), 3);
    assert_eq!(value["tags"][0], json!({ "id": TagId::EXTRA, "name": "Conhecimento extra", "color": "#2F5D8A" }));
    assert!(value["exportedAt"].is_string());
    assert_eq!(value["tasks"].as_array().unwrap().len(), 8);
    assert_eq!(value["tasks"][0]["urgency"], json!(1));
}

#[test]
fn accepts_utf8_bom() {
    let with_bom = format!("\u{feff}{}", sample().to_json());
    assert_eq!(Backup::parse(&with_bom), Ok(sample()));
}

#[test]
fn refuses_what_is_not_a_backup() {
    let mut other_app = sample_json();
    other_app["app"] = json!("outro");
    let mut version_zero = sample_json();
    version_zero["version"] = json!(0);
    let mut tasks_not_a_list = sample_json();
    tasks_not_a_list["tasks"] = json!("nada");
    for text in ["", "{}", "[]", "texto", &other_app.to_string(), &version_zero.to_string(), &tasks_not_a_list.to_string()] {
        assert_eq!(Backup::parse(text), Err(BackupError::NotABackup), "{text}");
    }
}

#[test]
fn refuses_newer_version_even_with_unknown_shape() {
    let newer = json!({ "app": "paper-ranker", "version": 4, "coisas": [] });
    assert_eq!(parse_value(&newer), Err(BackupError::NewerVersion { found: 4 }));
}

#[test]
fn names_the_bad_task_by_position() {
    assert_eq!(parse_value(&with_task_field(2, "urgency", json!(7))), Err(BackupError::InvalidTask { number: 3, reason: None }));
    assert_eq!(
        parse_value(&with_task_field(2, "title", json!("  "))),
        Err(BackupError::InvalidTask { number: 3, reason: Some(ValidationError::EmptyTitle) })
    );
    let mut done_without_date = with_task_field(2, "status", json!("done"));
    done_without_date["tasks"][2]["completedAt"] = Value::Null;
    assert_eq!(
        parse_value(&done_without_date),
        Err(BackupError::InvalidTask { number: 3, reason: Some(ValidationError::CompletionMismatch) })
    );
    let pending_with_date = with_task_field(0, "completedAt", json!("2026-12-21T09:00:00Z"));
    assert_eq!(
        parse_value(&pending_with_date),
        Err(BackupError::InvalidTask { number: 1, reason: Some(ValidationError::CompletionMismatch) })
    );
    let unknown_tag = with_task_field(1, "tags", json!(["00000000-0000-0000-0000-0000000000aa"]));
    assert!(matches!(
        parse_value(&unknown_tag),
        Err(BackupError::InvalidTask { number: 2, reason: Some(ValidationError::UnknownTag(_)) })
    ));
}

#[test]
fn trims_titles_like_the_form() {
    let padded = with_task_field(2, "title", json!("  Relatório mensal  "));
    assert_eq!(parse_value(&padded).unwrap().tasks()[2].title, "Relatório mensal");
}

#[test]
fn refuses_duplicate_ids() {
    let first_id = sample_json()["tasks"][0]["id"].clone();
    let mut duplicated = with_task_field(3, "id", first_id);
    duplicated["tasks"][3]["prerequisites"] = json!([]);
    assert_eq!(parse_value(&duplicated), Err(BackupError::DuplicateTask { number: 4 }));
}

#[test]
fn refuses_bad_prerequisites() {
    let outside = with_task_field(2, "prerequisites", json!(["00000000-0000-0000-0000-0000000000ff"]));
    assert!(matches!(parse_value(&outside), Err(BackupError::Prerequisites(GraphError::UnknownPrerequisite(_)))));

    let mut cycle = sample_json();
    let artigo_id = cycle["tasks"][1]["id"].clone();
    cycle["tasks"][0]["prerequisites"] = json!([artigo_id]);
    assert!(matches!(parse_value(&cycle), Err(BackupError::Prerequisites(GraphError::Cycle(_)))));
}

#[test]
fn messages_are_portuguese() {
    let cases = [
        (BackupError::NotABackup, "Este arquivo não é um backup do Paper Ranker, ou está danificado."),
        (
            BackupError::NewerVersion { found: 4 },
            "Este backup foi criado por uma versão mais nova do Paper Ranker (formato 4; esta aceita até 3). Instale a versão mais recente.",
        ),
        (BackupError::InvalidTag { number: 2, reason: None }, "A tag nº 2 do backup tem dados inválidos."),
        (
            BackupError::InvalidTag { number: 2, reason: Some(TagError::EmptyName) },
            "A tag nº 2 do backup tem dados inválidos. Dê um nome à tag.",
        ),
        (BackupError::DuplicateTag { number: 3 }, "A tag nº 3 do backup repete o nome ou o identificador de outra tag."),
        (BackupError::MissingExtraTag, "O backup não traz a tag Conhecimento extra."),
        (BackupError::InvalidTask { number: 3, reason: None }, "A tarefa nº 3 do backup tem dados inválidos."),
        (
            BackupError::InvalidTask { number: 3, reason: Some(ValidationError::EmptyTitle) },
            "A tarefa nº 3 do backup tem dados inválidos. O título não pode ficar vazio.",
        ),
        (BackupError::DuplicateTask { number: 4 }, "A tarefa nº 4 do backup repete o identificador de outra tarefa."),
        (
            BackupError::Prerequisites(GraphError::Cycle(vec![])),
            "O backup tem pré-requisitos inválidos. Esses pré-requisitos criariam uma dependência circular.",
        ),
    ];
    for (error, message) in cases {
        assert_eq!(error.to_string(), message);
    }
    assert_eq!(ValidationError::CompletionMismatch.to_string(), "A data de conclusão não combina com o status da tarefa.");
}

#[test]
fn summary_counts_tasks() {
    assert_eq!(sample().summary(), BackupSummary { exported_at: at(60), task_count: 8 });
}
