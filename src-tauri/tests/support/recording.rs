use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use paper_ranker_lib::desktop::Desktop;

use crate::support::{app_with, App};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum DesktopCall {
    OpenUrl(String),
    OpenPath(PathBuf),
    PickFile { filter: String, extensions: Vec<String> },
}

#[derive(Clone, Default)]
pub struct RecordingDesktop {
    calls: Arc<Mutex<Vec<DesktopCall>>>,
    pub choice: Arc<Mutex<Option<PathBuf>>>,
}

impl RecordingDesktop {
    fn record(&self, call: DesktopCall) {
        self.calls.lock().unwrap().push(call);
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

    fn pick_file(&self, filter: &str, extensions: &[&str]) -> Result<Option<PathBuf>, String> {
        self.record(DesktopCall::PickFile { filter: filter.to_string(), extensions: extensions.iter().map(|e| e.to_string()).collect() });
        Ok(self.choice.lock().unwrap().clone())
    }
}

pub fn recorded() -> (App, RecordingDesktop) {
    let desktop = RecordingDesktop::default();
    (app_with(tempfile::tempdir().unwrap(), Box::new(desktop.clone())), desktop)
}
