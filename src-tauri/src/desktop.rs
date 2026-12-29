use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder, FilePath};
use tauri_plugin_opener::OpenerExt;

pub trait Desktop: Send + Sync {
    fn open_url(&self, url: &str) -> Result<(), String>;

    fn open_path(&self, path: &Path) -> Result<(), String>;

    fn pick_file(&self, dialog: &FileDialog) -> Result<Option<PathBuf>, String>;

    fn pick_save_file(&self, dialog: &FileDialog, suggested_name: &str) -> Result<Option<PathBuf>, String>;
}

pub struct FileDialog<'a> {
    pub title: Option<&'a str>,
    pub filter: &'a str,
    pub extensions: &'a [&'a str],
}

pub type SharedDesktop = Box<dyn Desktop>;

pub struct SystemDesktop<R: Runtime> {
    app: AppHandle<R>,
}

impl<R: Runtime> SystemDesktop<R> {
    pub fn new(app: AppHandle<R>) -> Self {
        Self { app }
    }
}

impl<R: Runtime> Desktop for SystemDesktop<R> {
    fn open_url(&self, url: &str) -> Result<(), String> {
        self.app.opener().open_url(url, None::<&str>).map_err(could_not_open)
    }

    fn open_path(&self, path: &Path) -> Result<(), String> {
        self.app.opener().open_path(path.to_string_lossy(), None::<&str>).map_err(could_not_open)
    }

    fn pick_file(&self, dialog: &FileDialog) -> Result<Option<PathBuf>, String> {
        chosen_path(self.native_dialog(dialog).blocking_pick_file())
    }

    fn pick_save_file(&self, dialog: &FileDialog, suggested_name: &str) -> Result<Option<PathBuf>, String> {
        chosen_path(self.native_dialog(dialog).set_file_name(suggested_name).blocking_save_file())
    }
}

impl<R: Runtime> SystemDesktop<R> {
    fn native_dialog(&self, request: &FileDialog) -> FileDialogBuilder<R> {
        let mut dialog = self.app.dialog().file().add_filter(request.filter, request.extensions);
        if let Some(title) = request.title {
            dialog = dialog.set_title(title);
        }
        if let Some(window) = self.app.get_webview_window("main") {
            dialog = dialog.set_parent(&window);
        }
        dialog
    }
}

fn chosen_path(choice: Option<FilePath>) -> Result<Option<PathBuf>, String> {
    choice.map(FilePath::into_path).transpose().map_err(|e| format!("Não foi possível usar o arquivo escolhido: {e}"))
}

fn could_not_open(error: tauri_plugin_opener::Error) -> String {
    format!("Não foi possível abrir o artigo: {error}")
}
