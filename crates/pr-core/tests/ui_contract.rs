mod support;

use std::path::PathBuf;

use chrono::NaiveDate;
use serde_json::Value;
use support::*;
use uuid::Uuid;

fn fixed(n: u128, draft: TaskDraft) -> Task {
    Task::create(draft, TaskId(Uuid::from_u128(0x101 + n)), at(n as i64)).unwrap()
}

fn day(text: &str) -> Option<NaiveDate> {
    Some(text.parse().unwrap())
}

struct Monday {
    tasks: Vec<Task>,
}

impl Monday {
    fn new() -> Self {
        let paralelo = fixed(0, TaskDraft { pages: Some(8), ..draft("Artigo paralelo 1", 1, 3) });
        let artigo = fixed(
            1,
            TaskDraft {
                deadline: day("2026-12-25"),
                pages: Some(30),
                difficulty: Some(3),
                notes: "Ler com o caderno ao lado".to_string(),
                prerequisites: [paralelo.id].into(),
                ..draft("Artigo 1", 5, 4)
            },
        );
        let relatorio = fixed(2, TaskDraft { deadline: day("2026-12-30"), ..draft("Relatório mensal", 3, 5) });
        let assunto_x = fixed(3, draft("Assunto X", 1, 5));
        let assunto_y = fixed(4, TaskDraft { minutes: Some(60), ..draft("Assunto Y", 1, 4) });
        let foucault = fixed(5, TaskDraft { pages: Some(12), difficulty: Some(3), ..extra("Curiosidade Foucault", 1, 3) });
        let mut fichamento = fixed(6, draft("Fichamento antigo", 1, 2));
        fichamento.complete(at(50)).unwrap();
        Self { tasks: vec![paralelo, artigo, relatorio, assunto_x, assunto_y, foucault, fichamento] }
    }

    fn with(mut self, title: &str, change: impl FnOnce(&mut Task)) -> Self {
        change(self.tasks.iter_mut().find(|t| t.title == title).unwrap());
        self
    }

    fn snapshot(&self) -> Snapshot {
        snapshot(&self.tasks)
    }
}

fn fixture_path(name: &str) -> PathBuf {
    PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/../../ui/fixtures/")).join(name)
}

fn assert_fixture(name: &str, snapshot: &Snapshot) {
    let actual = serde_json::to_value(snapshot).unwrap();
    let path = fixture_path(name);
    if std::env::var_os("UPDATE_UI_FIXTURES").is_some() {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(&path, serde_json::to_string_pretty(&actual).unwrap() + "\n").unwrap();
        return;
    }
    let stored = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{} não pôde ser lido ({e}); gere com UPDATE_UI_FIXTURES=1", path.display()));
    let expected: Value = serde_json::from_str(&stored).unwrap();
    assert_eq!(actual, expected, "{name} não bate com o que o core produz");
}

#[test]
fn monday_fixture_matches_the_core() {
    let s = Monday::new().snapshot();
    assert_eq!(titles(&s.queue), ["Artigo paralelo 1", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
    assert_fixture("monday.json", &s);
}

#[test]
fn monday_after_completing_the_next_task_matches_the_core() {
    let s = Monday::new().with("Artigo paralelo 1", |t| t.complete(at(100)).unwrap()).snapshot();
    assert_eq!(titles(&s.queue)[0], "Artigo 1");
    assert_fixture("monday-next-done.json", &s);
}

#[test]
fn monday_with_relatorio_started_matches_the_core() {
    let s = Monday::new().with("Relatório mensal", |t| t.start().unwrap()).snapshot();
    assert_eq!(titles(&s.in_progress), ["Relatório mensal"]);
    assert_fixture("monday-relatorio-started.json", &s);
}
