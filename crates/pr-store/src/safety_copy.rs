use std::path::{Path, PathBuf};

use chrono::{DateTime, Utc};
use rusqlite::Connection;

use crate::error::StoreError;
use crate::files::{file_stamp, sibling_with_suffix};

pub(crate) fn save(conn: &Connection, database: &Path, version: u32, now: DateTime<Utc>) -> Result<(), StoreError> {
    let target = free_name(database, version, now);
    if target.exists() {
        return Err(failed(target, "já existe um arquivo com esse nome.".to_string()));
    }
    let Some(name) = target.to_str() else {
        return Err(failed(target, "o caminho tem caracteres que o banco não aceita.".to_string()));
    };
    let Err(error) = conn.execute("VACUUM INTO ?1", [name]) else {
        return Ok(());
    };
    std::fs::remove_file(&target).unwrap_or_default();
    Err(match StoreError::from(error) {
        StoreError::NotADatabase => StoreError::NotADatabase,
        other => failed(target, other.to_string()),
    })
}

fn free_name(database: &Path, version: u32, now: DateTime<Utc>) -> PathBuf {
    let plain = sibling_with_suffix(database, &format!(".v{version}.bak"));
    if !plain.exists() {
        return plain;
    }
    sibling_with_suffix(database, &format!(".v{version}-{}.bak", file_stamp(now)))
}

fn failed(target: PathBuf, reason: String) -> StoreError {
    StoreError::SafetyCopy { target, reason }
}
