use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_dialog::{DialogExt, FilePath};
use tauri_plugin_opener::OpenerExt;

pub trait Desktop: Send + Sync {
    fn open_url(&self, url: &str) -> Result<(), String>;

    fn open_path(&self, path: &Path) -> Result<(), String>;

    fn pick_file(&self, filter: &str, extensions: &[&str]) -> Result<Option<PathBuf>, String>;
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

    fn pick_file(&self, filter: &str, extensions: &[&str]) -> Result<Option<PathBuf>, String> {
        let mut dialog = self.app.dialog().file().add_filter(filter, extensions);
        if let Some(window) = self.app.get_webview_window("main") {
            dialog = dialog.set_parent(&window);
        }
        dialog
            .blocking_pick_file()
            .map(FilePath::into_path)
            .transpose()
            .map_err(|e| format!("Não foi possível usar o arquivo escolhido: {e}"))
    }
}

fn could_not_open(error: tauri_plugin_opener::Error) -> String {
    format!("Não foi possível abrir o artigo: {error}")
}
