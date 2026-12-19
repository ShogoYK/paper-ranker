#![allow(dead_code)]

use std::path::PathBuf;

use chrono::{DateTime, Duration, TimeZone, Utc};
use pr_core::{Task, TaskDraft, TaskId};

pub fn draft(title: &str, urgency: u8, importance: u8) -> TaskDraft {
    TaskDraft { title: title.to_string(), urgency, importance, ..TaskDraft::default() }
}

pub fn at(minute: i64) -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 12, 21, 8, 0, 0).unwrap() + Duration::minutes(minute)
}

pub fn make(draft: TaskDraft, minute: i64) -> Task {
    Task::create(draft, TaskId::new(), at(minute)).unwrap()
}

pub fn db_path(dir: &tempfile::TempDir) -> PathBuf {
    dir.path().join("paper-ranker.db")
}
