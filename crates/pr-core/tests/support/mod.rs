#![allow(dead_code)]

pub mod store;

use chrono::{DateTime, Duration, TimeZone, Utc};
pub use pr_core::*;

pub fn draft(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft {
        title: title.to_string(),
        urgency,
        importance,
        ..TaskDraft::default()
    }
}

pub fn at(minute: i64) -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 12, 21, 8, 0, 0).unwrap() + Duration::minutes(minute)
}

pub fn make(draft: TaskDraft, minute: i64) -> Task {
    Task::create(draft, TaskId::new(), at(minute)).unwrap()
}

pub fn titles(items: &[RankedTask]) -> Vec<&str> {
    items.iter().map(|r| r.task.title.as_str()).collect()
}

pub fn extra(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft { tags: [TagId::EXTRA].into(), ..draft(title, urgency, importance) }
}

pub fn only_id(snapshot: &Snapshot) -> TaskId {
    let all: Vec<&RankedTask> = snapshot.in_progress.iter().chain(&snapshot.queue).chain(&snapshot.extras).chain(&snapshot.done).collect();
    assert_eq!(all.len(), 1);
    all[0].task.id
}

pub fn id_of(snapshot: &Snapshot, title: &str) -> TaskId {
    snapshot.in_progress.iter().chain(&snapshot.queue).chain(&snapshot.extras).chain(&snapshot.done).find(|r| r.task.title == title).unwrap().task.id
}
