use std::path::{Path, PathBuf};

use chrono::{DateTime, TimeZone, Utc};
use pr_core::{Backup, Library, LibraryError, Snapshot};
pub use pr_store::file_stamp;
use pr_store::{sibling_with_suffix, SqliteStore, StoreError};

use crate::backup_file;

pub const DATABASE_FILE: &str = "paper-ranker.db";
pub const SAFETY_COPIES_DIR: &str = "backups";

pub type AppLibrary = Library<SqliteStore>;
pub type Outcome<T = Snapshot> = Result<T, LibraryError<StoreError>>;

const NOTHING_CHOSEN: &str = "Escolha um arquivo de backup antes de importar.";
const CHANGED_SINCE_CONFIRMATION: &str =
    "O arquivo mudou depois da confirmação. Escolha-o de novo. Os dados atuais não foram alterados.";

pub fn backup_file_name<Tz: TimeZone>(now: DateTime<Tz>) -> String {
    format!("paper-ranker-backup-{}.json", now.date_naive().format("%Y-%m-%d"))
}

pub struct PendingImport {
    path: PathBuf,
    backup: Backup,
}

pub struct OpenFailure {
    message: String,
    damaged: bool,
}

pub enum Backend {
    Unavailable(String),
    Located { data_dir: PathBuf, library: Result<AppLibrary, OpenFailure>, pending_import: Option<Box<PendingImport>> },
}

impl Backend {
    pub fn open(data_dir: &Path) -> Backend {
        Backend::Located { data_dir: data_dir.to_path_buf(), library: connect(data_dir), pending_import: None }
    }

    pub fn unavailable(message: String) -> Backend {
        Backend::Unavailable(message)
    }

    pub fn run<T>(&mut self, command: impl FnOnce(&mut AppLibrary) -> Outcome<T>) -> Result<T, String> {
        self.with_data(|_, library| command(library).map_err(|e| e.to_string()))
    }

    pub fn export(&mut self, now: DateTime<Utc>) -> Result<Backup, String> {
        self.run(|library| library.export(now))
    }

    pub fn forget_import(&mut self) {
        if let Backend::Located { pending_import, .. } = self {
            *pending_import = None;
        }
    }

    pub fn await_confirmation(&mut self, path: PathBuf, backup: Backup) -> Result<(), String> {
        match self {
            Backend::Unavailable(message) => Err(message.clone()),
            Backend::Located { pending_import, .. } => {
                *pending_import = Some(Box::new(PendingImport { path, backup }));
                Ok(())
            }
        }
    }

    pub fn confirm_import(&mut self, now: DateTime<Utc>) -> Result<Snapshot, String> {
        let backup = self.take_confirmed_backup()?;
        self.import(backup, now)
    }

    fn take_confirmed_backup(&mut self) -> Result<Backup, String> {
        let pending = match self {
            Backend::Unavailable(message) => return Err(message.clone()),
            Backend::Located { pending_import, .. } => pending_import.take().ok_or_else(|| NOTHING_CHOSEN.to_string())?,
        };
        if backup_file::read(&pending.path)? != pending.backup {
            return Err(CHANGED_SINCE_CONFIRMATION.to_string());
        }
        Ok(pending.backup)
    }

    fn import(&mut self, backup: Backup, now: DateTime<Utc>) -> Result<Snapshot, String> {
        self.with_data(|data_dir, library| {
            let current = library.export(now).map_err(|e| e.to_string())?;
            let stem = format!("antes-de-importar-{}", file_stamp(now));
            backup_file::write_new(&data_dir.join(SAFETY_COPIES_DIR), &stem, &current)
                .map_err(|e| format!("Não foi possível guardar uma cópia dos dados atuais antes de importar. Nada foi importado. {e}"))?;
            library.import(backup).map_err(|e| e.to_string())
        })
    }

    pub fn damaged_database(&self) -> Option<PathBuf> {
        match self {
            Backend::Located { data_dir, library: Err(OpenFailure { damaged: true, .. }), .. } => Some(data_dir.join(DATABASE_FILE)),
            _ => None,
        }
    }

    pub fn set_aside_damaged_database(&mut self, now: DateTime<Utc>) -> Result<Snapshot, String> {
        let Some(database) = self.damaged_database() else {
            return Err("Os dados abriram normalmente; nada foi movido.".to_string());
        };
        set_aside(&database, now)?;
        if let Backend::Located { data_dir, library, .. } = self {
            *library = connect(data_dir);
        }
        self.run(|library| library.snapshot())
    }

    fn with_data<T>(&mut self, command: impl FnOnce(&Path, &mut AppLibrary) -> Result<T, String>) -> Result<T, String> {
        match self {
            Backend::Unavailable(message) => Err(message.clone()),
            Backend::Located { data_dir, library, .. } => {
                if library.is_err() {
                    *library = connect(data_dir);
                }
                match library {
                    Ok(library) => command(data_dir, library),
                    Err(failure) => Err(failure.message.clone()),
                }
            }
        }
    }
}

const SQLITE_COMPANIONS: [&str; 3] = ["-journal", "-wal", "-shm"];

fn set_aside(database: &Path, now: DateTime<Utc>) -> Result<(), String> {
    let target = sibling_with_suffix(database, &format!(".danificado-{}", file_stamp(now)));
    let moves: Vec<(PathBuf, PathBuf)> = SQLITE_COMPANIONS
        .iter()
        .map(|suffix| (sibling_with_suffix(database, suffix), sibling_with_suffix(&target, suffix)))
        .chain(std::iter::once((database.to_path_buf(), target.clone())))
        .filter(|(from, _)| from.exists())
        .collect();
    if let Some((_, taken)) = moves.iter().find(|(_, to)| to.exists()) {
        return Err(format!("Já existe um arquivo em {}; nada foi movido.", taken.display()));
    }
    for (done, (from, to)) in moves.iter().enumerate() {
        if let Err(e) = std::fs::rename(from, to) {
            let undone = moves[..done].iter().rev().all(|(back, here)| std::fs::rename(here, back).is_ok());
            let state = if undone { "Nada foi movido." } else { "Alguns arquivos ficaram com o nome novo, ao lado do original." };
            return Err(format!("Não foi possível guardar o arquivo danificado {}: {e}. {state}", from.display()));
        }
    }
    Ok(())
}

fn connect(data_dir: &Path) -> Result<AppLibrary, OpenFailure> {
    std::fs::create_dir_all(data_dir).map_err(|e| OpenFailure { message: opening_failed(e), damaged: false })?;
    SqliteStore::open(&data_dir.join(DATABASE_FILE))
        .map(Library::new)
        .map_err(|e| OpenFailure { damaged: matches!(e, StoreError::NotADatabase), message: opening_failed(e) })
}

fn opening_failed(error: impl std::fmt::Display) -> String {
    format!("Não foi possível abrir os dados do Paper Ranker: {error}")
}
