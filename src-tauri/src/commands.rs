use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use chrono::{Local, Utc};
use pr_core::{classify_article, Article, BackupSummary, Snapshot, TagDraft, TagId, TaskDraft, TaskId, ARTICLE_EXTENSIONS};
use tauri::State;

use crate::backend::{backup_file_name, AppLibrary, Backend, Outcome};
use crate::backup_file;
use crate::desktop::{FileDialog, SharedDesktop};

const ARTICLE_FILTER: &str = "Artigo";
const BACKUP_FILTER: &str = "Backup do Paper Ranker";
const BACKUP_EXTENSIONS: [&str; 1] = ["json"];

fn backup_dialog(title: &str) -> FileDialog<'_> {
    FileDialog { title: Some(title), filter: BACKUP_FILTER, extensions: &BACKUP_EXTENSIONS }
}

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
pub async fn check_article(text: String) -> Result<Option<String>, String> {
    pr_core::normalize_article(&text).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn open_article(state: Shared<'_>, desktop: State<'_, SharedDesktop>, id: TaskId) -> Result<(), String> {
    let task = backend(&state).run(|lib| lib.task(id))?;
    let stored = task.article.ok_or_else(|| "Essa tarefa não tem artigo.".to_string())?;
    match classify_article(&stored).map_err(|e| e.to_string())? {
        Article::Link(url) => desktop.open_url(url),
        Article::File(path) if Path::new(path).is_file() => desktop.open_path(Path::new(path)),
        Article::File(path) => Err(format!(
            "Arquivo não encontrado: {path}. Ele pode ter sido movido ou apagado. Edite a tarefa para apontar o novo lugar."
        )),
    }
}

#[tauri::command]
pub async fn pick_article(desktop: State<'_, SharedDesktop>) -> Result<Option<PathBuf>, String> {
    desktop.pick_file(&FileDialog { title: None, filter: ARTICLE_FILTER, extensions: &ARTICLE_EXTENSIONS })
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
pub async fn create_tag(state: Shared<'_>, draft: TagDraft) -> Result<Snapshot, String> {
    run(&state, |lib| lib.create_tag(draft))
}

#[tauri::command]
pub async fn update_tag(state: Shared<'_>, id: TagId, draft: TagDraft) -> Result<Snapshot, String> {
    run(&state, |lib| lib.update_tag(id, draft))
}

#[tauri::command]
pub async fn delete_tag(state: Shared<'_>, id: TagId) -> Result<Snapshot, String> {
    run(&state, |lib| lib.delete_tag(id))
}

#[tauri::command]
pub async fn export_backup(state: Shared<'_>, desktop: State<'_, SharedDesktop>) -> Result<Option<PathBuf>, String> {
    let dialog = backup_dialog("Exportar dados do Paper Ranker");
    let Some(path) = desktop.pick_save_file(&dialog, &backup_file_name(Local::now()))? else {
        return Ok(None);
    };
    let backup = backend(&state).export(Utc::now())?;
    backup_file::write(&path, &backup)?;
    Ok(Some(path))
}

#[tauri::command]
pub async fn inspect_backup(state: Shared<'_>, desktop: State<'_, SharedDesktop>) -> Result<Option<BackupSummary>, String> {
    backend(&state).forget_import();
    let Some(path) = desktop.pick_file(&backup_dialog("Importar backup do Paper Ranker"))? else {
        return Ok(None);
    };
    let backup = backup_file::read(&path)?;
    let summary = backup.summary();
    backend(&state).await_confirmation(path, backup)?;
    Ok(Some(summary))
}

#[tauri::command]
pub async fn import_backup(state: Shared<'_>) -> Result<Snapshot, String> {
    backend(&state).confirm_import(Utc::now())
}

#[tauri::command]
pub async fn damaged_database(state: Shared<'_>) -> Result<Option<PathBuf>, String> {
    Ok(backend(&state).damaged_database())
}

#[tauri::command]
pub async fn set_aside_damaged_database(state: Shared<'_>) -> Result<Snapshot, String> {
    backend(&state).set_aside_damaged_database(Utc::now())
}
