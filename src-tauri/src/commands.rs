use std::sync::{Mutex, PoisonError};

use chrono::Utc;
use pr_core::{Library, LibraryError, Snapshot, TaskDraft, TaskId};
use pr_store::{SqliteStore, StoreError};
use tauri::State;

use crate::backend::Backend;

type Shared<'a> = State<'a, Mutex<Backend>>;

fn run(
    state: &Shared<'_>,
    command: impl FnOnce(&mut Library<SqliteStore>) -> Result<Snapshot, LibraryError<StoreError>>,
) -> Result<Snapshot, String> {
    state.lock().unwrap_or_else(PoisonError::into_inner).run(command)
}

#[tauri::command]
pub async fn get_snapshot(state: Shared<'_>) -> Result<Snapshot, String> {
    run(&state, |lib| lib.snapshot())
}

#[tauri::command]
pub async fn create_task(state: Shared<'_>, draft: TaskDraft) -> Result<Snapshot, String> {
    run(&state, |lib| lib.create(draft, Utc::now()))
}

#[tauri::command]
pub async fn update_task(state: Shared<'_>, id: TaskId, draft: TaskDraft) -> Result<Snapshot, String> {
    run(&state, |lib| lib.update(id, draft))
}

#[tauri::command]
pub async fn start_task(state: Shared<'_>, id: TaskId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.start(id))
}

#[tauri::command]
pub async fn pause_task(state: Shared<'_>, id: TaskId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.pause(id))
}

#[tauri::command]
pub async fn complete_task(state: Shared<'_>, id: TaskId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.complete(id, Utc::now()))
}

#[tauri::command]
pub async fn reopen_task(state: Shared<'_>, id: TaskId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.reopen(id))
}

#[tauri::command]
pub async fn delete_task(state: Shared<'_>, id: TaskId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.delete(id))
}
