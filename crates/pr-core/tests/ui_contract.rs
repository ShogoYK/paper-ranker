use std::path::PathBuf;

use serde_json::Value;
use pr_core::testing::*;
use pr_core::*;
use uuid::Uuid;

const USER_TAGS: [(u128, &str, &str); 5] = [
    (0x201, "Metodologia", "#8CC5A3"),
    (0x202, "Sociologia", "#7FA7D9"),
    (0x203, "Fichamento", "#E8A87C"),
    (0x204, "Orientação", "#2F5D8A"),
    (0x205, "Teoria", "#B39DDB"),
];

struct Monday {
    tasks: Vec<Task>,
    tags: Vec<Tag>,
}

fn tag_id(name: &str) -> TagId {
    let (n, _, _) = USER_TAGS.iter().find(|(_, tag_name, _)| *tag_name == name).unwrap();
    TagId(Uuid::from_u128(*n))
}

fn monday_tags() -> Vec<Tag> {
    let user = USER_TAGS.iter().map(|(n, name, color)| Tag::create(tag(name, color), TagId(Uuid::from_u128(*n))).unwrap());
    std::iter::once(Tag::extra(EXTRA_TAG_COLOR).unwrap()).chain(user).collect()
}

fn tagged(names: &[&str]) -> impl FnOnce(&mut Task) {
    let ids: Vec<TagId> = names.iter().map(|name| tag_id(name)).collect();
    move |t| t.tags.extend(ids)
}

impl Monday {
    fn new() -> Self {
        let mut tasks = monday();
        let foucault = fixed(5, TaskDraft { pages: Some(12), difficulty: Some(3), ..extra("Curiosidade Foucault", 1, 3) });
        let mut fichamento = fixed(6, draft("Fichamento antigo", 1, 2));
        fichamento.complete(at(50)).unwrap();
        tasks.extend([foucault, fichamento]);
        Self { tasks, tags: monday_tags() }
            .with("Artigo 1", |t| t.notes = "Ler com o **caderno** ao *lado*".to_string())
            .with("Relatório mensal", |t| t.notes = "Mandar para a **orientadora** até *quarta*".to_string())
            .with("Artigo 1", |t| t.article = Some(r"C:\Users\Shogo\Downloads\artigo-1.pdf".to_string()))
            .with("Artigo paralelo 1", |t| t.article = Some("https://doi.org/10.1590/s0102-311x2024000101".to_string()))
            .with("Curiosidade Foucault", |t| t.article = Some(r"C:\Users\Shogo\Downloads\foucault-vigiar-e-punir.epub".to_string()))
            .with("Assunto Y", |t| t.minutes = Some(60))
            .with("Artigo paralelo 1", tagged(&["Metodologia", "Sociologia"]))
            .with("Artigo 1", tagged(&["Fichamento", "Metodologia", "Sociologia"]))
            .with("Relatório mensal", tagged(&["Orientação"]))
            .with("Curiosidade Foucault", tagged(&["Teoria"]))
            .with("Fichamento antigo", tagged(&["Teoria"]))
    }

    fn with(mut self, title: &str, change: impl FnOnce(&mut Task)) -> Self {
        change(self.tasks.iter_mut().find(|t| t.title == title).unwrap());
        self
    }

    fn snapshot(&self) -> Snapshot {
        Snapshot { tags: self.tags.clone(), ..snapshot(&self.tasks) }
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

#[test]
fn monday_with_two_started_matches_the_core() {
    let s = Monday::new()
        .with("Relatório mensal", |t| t.start().unwrap())
        .with("Relatório mensal", |t| t.article = Some(r"C:\Users\Shogo\Documents\relatorio-novembro.docx".to_string()))
        .with("Assunto X", |t| t.start().unwrap())
        .snapshot();
    assert_eq!(titles(&s.in_progress), ["Relatório mensal", "Assunto X"]);
    assert_fixture("monday-two-started.json", &s);
}

#[test]
fn monday_with_three_started_matches_the_core() {
    let s = Monday::new()
        .with("Relatório mensal", |t| t.start().unwrap())
        .with("Assunto X", |t| t.start().unwrap())
        .with("Assunto Y", |t| t.start().unwrap())
        .snapshot();
    assert_eq!(titles(&s.in_progress), ["Relatório mensal", "Assunto X", "Assunto Y"]);
    assert_fixture("monday-three-started.json", &s);
}
