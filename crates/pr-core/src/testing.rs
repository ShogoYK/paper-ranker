use std::cell::RefCell;
use std::fmt;
use std::rc::Rc;

use chrono::{DateTime, Duration, NaiveDate, TimeZone, Utc};
use uuid::Uuid;

use crate::backup::Backup;
use crate::library::Library;
use crate::snapshot::{RankedTask, Snapshot};
use crate::store::{Changes, Store, Stored};
use crate::tag::{Tag, TagDraft, TagId, EXTRA_TAG_COLOR};
use crate::task::{Task, TaskDraft, TaskId};

pub fn draft(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft { title: title.to_string(), urgency, importance, ..TaskDraft::default() }
}

pub fn extra(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft { tags: [TagId::EXTRA].into(), ..draft(title, urgency, importance) }
}

pub fn tag(name: &str, color: &str) -> TagDraft {
    TagDraft { name: name.to_string(), color: color.to_string() }
}

pub fn at(minute: i64) -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 12, 21, 8, 0, 0).unwrap() + Duration::minutes(minute)
}

pub fn make(draft: TaskDraft, minute: i64) -> Task {
    Task::create(draft, TaskId::new(), at(minute)).unwrap()
}

pub fn fixed(n: u8, draft: TaskDraft) -> Task {
    Task::create(draft, TaskId(Uuid::from_u128(0x101 + u128::from(n))), at(i64::from(n))).unwrap()
}

pub fn monday() -> Vec<Task> {
    let day = |d| NaiveDate::from_ymd_opt(2026, 12, d);
    let paralelo = fixed(0, TaskDraft { pages: Some(8), ..draft("Artigo paralelo 1", 1, 3) });
    let artigo = fixed(
        1,
        TaskDraft { deadline: day(25), pages: Some(30), difficulty: Some(3), prerequisites: [paralelo.id].into(), ..draft("Artigo 1", 5, 4) },
    );
    let relatorio = fixed(2, TaskDraft { deadline: day(30), ..draft("Relatório mensal", 3, 5) });
    let assunto_x = fixed(3, draft("Assunto X", 1, 5));
    let assunto_y = fixed(4, draft("Assunto Y", 1, 4));
    vec![paralelo, artigo, relatorio, assunto_x, assunto_y]
}

pub fn every_field() -> Vec<Task> {
    let mut tasks = monday();
    let foucault = fixed(
        5,
        TaskDraft { pages: Some(12), difficulty: Some(3), minutes: Some(90), notes: r"Ler com **calma** e \*cuidado\*".to_string(), ..extra("Curiosidade Foucault", 1, 3) },
    );
    let mut livro = fixed(6, draft("Livro Y", 1, 5));
    livro.start().unwrap();
    let mut antiga = fixed(7, draft("Leitura antiga", 1, 2));
    antiga.complete(at(30)).unwrap();
    tasks.extend([foucault, livro, antiga]);
    tasks
}

pub fn exported_backup(tags: Vec<Tag>, tasks: Vec<Task>, now: DateTime<Utc>) -> Backup {
    let store = MemoryStore::default();
    {
        let mut state = store.state.borrow_mut();
        state.tags = tags;
        state.tasks = tasks;
    }
    Library::new(store).export(now).expect("o MemoryStore sem falhas sempre exporta")
}

pub fn parsed_backup(tags: Vec<Tag>, tasks: Vec<Task>, now: DateTime<Utc>) -> Backup {
    Backup::parse(&exported_backup(tags, tasks, now).to_json()).expect("o backup do teste passa na validação")
}

pub fn extra_tag_only() -> Vec<Tag> {
    vec![Tag::extra(EXTRA_TAG_COLOR).expect("a cor padrão é válida")]
}

pub fn titles(items: &[RankedTask]) -> Vec<&str> {
    items.iter().map(|r| r.task.title.as_str()).collect()
}

fn every(snapshot: &Snapshot) -> impl Iterator<Item = &RankedTask> {
    snapshot.in_progress.iter().chain(&snapshot.queue).chain(&snapshot.extras).chain(&snapshot.done)
}

pub fn only_id(snapshot: &Snapshot) -> TaskId {
    let all: Vec<&RankedTask> = every(snapshot).collect();
    assert_eq!(all.len(), 1);
    all[0].task.id
}

pub fn id_of(snapshot: &Snapshot, title: &str) -> TaskId {
    every(snapshot).find(|r| r.task.title == title).unwrap().task.id
}

pub struct MemoryState {
    pub tasks: Vec<Task>,
    pub tags: Vec<Tag>,
    pub commits: usize,
    pub fail_next_commit: bool,
    pub fail_loads_after_next_commit: bool,
    failing_loads: bool,
}

impl Default for MemoryState {
    fn default() -> Self {
        Self {
            tasks: Vec::new(),
            tags: extra_tag_only(),
            commits: 0,
            fail_next_commit: false,
            fail_loads_after_next_commit: false,
            failing_loads: false,
        }
    }
}

#[derive(Clone, Default)]
pub struct MemoryStore {
    pub state: Rc<RefCell<MemoryState>>,
}

#[derive(Debug, PartialEq)]
pub struct MemoryError;

impl fmt::Display for MemoryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "falha simulada")
    }
}

impl std::error::Error for MemoryError {}

impl MemoryStore {
    pub fn heal(&self) {
        self.state.borrow_mut().failing_loads = false;
    }
}

impl Store for MemoryStore {
    type Error = MemoryError;

    fn load(&self) -> Result<Stored, MemoryError> {
        let state = self.state.borrow();
        if state.failing_loads {
            return Err(MemoryError);
        }
        Ok(Stored { tasks: state.tasks.clone(), tags: state.tags.clone() })
    }

    fn commit(&mut self, changes: Changes) -> Result<(), MemoryError> {
        let mut state = self.state.borrow_mut();
        if std::mem::take(&mut state.fail_next_commit) {
            return Err(MemoryError);
        }
        state.tags.retain(|t| !changes.tag_upserts.iter().any(|u| u.id == t.id));
        state.tags.extend(changes.tag_upserts);
        state.tasks.retain(|t| !changes.deletes.contains(&t.id) && !changes.upserts.iter().any(|u| u.id == t.id));
        state.tasks.extend(changes.upserts);
        state.tags.retain(|t| !changes.tag_deletes.contains(&t.id));
        state.commits += 1;
        state.failing_loads = std::mem::take(&mut state.fail_loads_after_next_commit);
        Ok(())
    }
}
