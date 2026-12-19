use std::path::{Path, PathBuf};

use pr_core::{Library, LibraryError, Snapshot};
use pr_store::{SqliteStore, StoreError};

pub const DATABASE_FILE: &str = "paper-ranker.db";

pub type AppLibrary = Library<SqliteStore>;
pub type Outcome = Result<Snapshot, LibraryError<StoreError>>;

pub struct Backend {
    data_dir: Option<PathBuf>,
    library: Result<AppLibrary, String>,
}

impl Backend {
    pub fn open(data_dir: &Path) -> Backend {
        Backend { data_dir: Some(data_dir.to_path_buf()), library: connect(data_dir) }
    }

    pub fn unavailable(message: String) -> Backend {
        Backend { data_dir: None, library: Err(message) }
    }

    pub fn run(&mut self, command: impl FnOnce(&mut AppLibrary) -> Outcome) -> Result<Snapshot, String> {
        if let (Err(_), Some(data_dir)) = (&self.library, &self.data_dir) {
            self.library = connect(data_dir);
        }
        match &mut self.library {
            Ok(library) => command(library).map_err(|e| e.to_string()),
            Err(message) => Err(message.clone()),
        }
    }
}

fn connect(data_dir: &Path) -> Result<AppLibrary, String> {
    std::fs::create_dir_all(data_dir)
        .map_err(|e| e.to_string())
        .and_then(|()| SqliteStore::open(&data_dir.join(DATABASE_FILE)).map_err(|e| e.to_string()))
        .map(Library::new)
        .map_err(|e| format!("Não foi possível abrir os dados do Paper Ranker: {e}"))
}
