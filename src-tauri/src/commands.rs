use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard, PoisonError};

use chrono::Utc;
use pr_core::{BackupSummary, Snapshot, TaskDraft, TaskId};
use tauri::State;

use crate::backend::{AppLibrary, Backend, Outcome};
use crate::backup_file;

type Shared<'a> = State<'a, Mutex<Backend>>;

fn backend<'a>(state: &'a Shared<'_>) -> MutexGuard<'a, Backend> {
    state.lock().unwrap_or_else(PoisonError::into_inner)
}

fn run(state: &Shared<'_>, command: impl FnOnce(&mut AppLibrary) -> Outcome) -> Result<Snapshot, String> {
    backend(state).run(command)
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
pub async fn estimate_minutes(pages: u32, difficulty: Option<u8>) -> Result<u32, String> {
    pr_core::page_estimate(pages, difficulty).map_err(|e| e.to_string())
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

#[tauri::command]
pub async fn export_backup(state: Shared<'_>, path: PathBuf) -> Result<(), String> {
    let backup = backend(&state).export(Utc::now())?;
    backup_file::write(&path, &backup)
}

#[tauri::command]
pub async fn inspect_backup(path: PathBuf) -> Result<BackupSummary, String> {
    backup_file::read(&path).map(|backup| backup.summary())
}

#[tauri::command]
pub async fn import_backup(state: Shared<'_>, path: PathBuf) -> Result<Snapshot, String> {
    let backup = backup_file::read(&path)?;
    backend(&state).import(backup, Utc::now())
}

#[tauri::command]
pub async fn damaged_database(state: Shared<'_>) -> Result<Option<PathBuf>, String> {
    Ok(backend(&state).damaged_database())
}

#[tauri::command]
pub async fn set_aside_damaged_database(state: Shared<'_>) -> Result<Snapshot, String> {
    backend(&state).set_aside_damaged_database(Utc::now())
}
