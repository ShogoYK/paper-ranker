use std::ffi::OsString;
use std::fs::OpenOptions;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use pr_core::{Backup, BackupError};

const UNCHANGED: &str = "Os dados atuais não foram alterados.";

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

pub fn sibling_with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name = OsString::from(path.as_os_str());
    name.push(suffix);
    PathBuf::from(name)
}
