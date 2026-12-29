use std::fs::OpenOptions;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use chrono::{DateTime, TimeZone};
use pr_core::{Backup, BackupError};
use pr_store::sibling_with_suffix;

use crate::desktop::FileDialog;

const UNCHANGED: &str = "Os dados atuais não foram alterados.";

pub const EXPORT_DIALOG: FileDialog<'static> = dialog("Exportar dados do Paper Ranker");
pub const IMPORT_DIALOG: FileDialog<'static> = dialog("Importar backup do Paper Ranker");

const fn dialog(title: &'static str) -> FileDialog<'static> {
    FileDialog { title: Some(title), filter: "Backup do Paper Ranker", extensions: &["json"] }
}

pub fn backup_file_name<Tz: TimeZone>(now: DateTime<Tz>) -> String {
    format!("paper-ranker-backup-{}.json", now.date_naive().format("%Y-%m-%d"))
}

pub fn read(path: &Path) -> Result<Backup, String> {
    let bytes = std::fs::read(path).map_err(|e| format!("Não foi possível ler o arquivo {}: {e}. {UNCHANGED}", path.display()))?;
    let text = String::from_utf8(bytes).map_err(|_| refused(BackupError::NotABackup))?;
    Backup::parse(&text).map_err(refused)
}

fn refused(error: BackupError) -> String {
    format!("{error} {UNCHANGED}")
}

pub fn write(path: &Path, backup: &Backup) -> Result<(), String> {
    let temporary = sibling_with_suffix(path, ".tmp");
    let saved = write_synced(&temporary, &backup.to_json(), OpenOptions::new().write(true).create(true).truncate(true))
        .and_then(|()| std::fs::rename(&temporary, path));
    saved.map_err(|e| {
        std::fs::remove_file(&temporary).unwrap_or_default();
        format!("Não foi possível salvar o backup em {}: {e}", path.display())
    })
}

pub fn write_new(dir: &Path, stem: &str, backup: &Backup) -> Result<PathBuf, String> {
    std::fs::create_dir_all(dir).map_err(|e| format!("Não foi possível criar a pasta {}: {e}", dir.display()))?;
    let json = backup.to_json();
    let mut attempt = 1;
    loop {
        let name = if attempt == 1 { format!("{stem}.json") } else { format!("{stem}-{attempt}.json") };
        let path = dir.join(name);
        match write_synced(&path, &json, OpenOptions::new().write(true).create_new(true)) {
            Ok(()) => return Ok(path),
            Err(e) if e.kind() == ErrorKind::AlreadyExists => attempt += 1,
            Err(e) => {
                std::fs::remove_file(&path).unwrap_or_default();
                return Err(format!("Não foi possível gravar {}: {e}", path.display()));
            }
        }
    }
}

fn write_synced(path: &Path, text: &str, options: &OpenOptions) -> std::io::Result<()> {
    let mut file = options.open(path)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()
}
