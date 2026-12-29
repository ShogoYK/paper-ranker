use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use paper_ranker_lib::desktop::{Desktop, FileDialog};

use crate::support::{app_with, App};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum DesktopCall {
    OpenUrl(String),
    OpenPath(PathBuf),
    PickFile(Dialog),
    PickSaveFile { dialog: Dialog, suggested_name: String },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Dialog {
    pub title: Option<String>,
    pub filter: String,
    pub extensions: Vec<String>,
}

impl From<&FileDialog<'_>> for Dialog {
    fn from(dialog: &FileDialog) -> Self {
        Dialog {
            title: dialog.title.map(str::to_string),
            filter: dialog.filter.to_string(),
            extensions: dialog.extensions.iter().map(|e| e.to_string()).collect(),
        }
    }
}

#[derive(Clone, Default)]
pub struct RecordingDesktop {
    calls: Arc<Mutex<Vec<DesktopCall>>>,
    choice: Arc<Mutex<Option<PathBuf>>>,
}

impl RecordingDesktop {
    fn record(&self, call: DesktopCall) {
        self.calls.lock().unwrap().push(call);
    }

    pub fn choose(&self, path: Option<PathBuf>) {
        *self.choice.lock().unwrap() = path;
    }

    fn chosen(&self) -> Option<PathBuf> {
        self.choice.lock().unwrap().clone()
    }

    pub fn calls(&self) -> Vec<DesktopCall> {
        self.calls.lock().unwrap().clone()
    }
}

impl Desktop for RecordingDesktop {
    fn open_url(&self, url: &str) -> Result<(), String> {
        self.record(DesktopCall::OpenUrl(url.to_string()));
        Ok(())
    }

    fn open_path(&self, path: &Path) -> Result<(), String> {
        self.record(DesktopCall::OpenPath(path.to_path_buf()));
        Ok(())
    }

    fn pick_file(&self, dialog: &FileDialog) -> Result<Option<PathBuf>, String> {
        self.record(DesktopCall::PickFile(dialog.into()));
        Ok(self.chosen())
    }

    fn pick_save_file(&self, dialog: &FileDialog, suggested_name: &str) -> Result<Option<PathBuf>, String> {
        self.record(DesktopCall::PickSaveFile { dialog: dialog.into(), suggested_name: suggested_name.to_string() });
        Ok(self.chosen())
    }
}

pub fn recorded() -> (App, RecordingDesktop) {
    let desktop = RecordingDesktop::default();
    (app_with(tempfile::tempdir().unwrap(), Box::new(desktop.clone())), desktop)
}
