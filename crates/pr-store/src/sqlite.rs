use std::path::Path;
use std::time::Duration;

use chrono::{DateTime, Utc};
use pr_core::{Changes, Store, Stored};
use rusqlite::Connection;

use crate::error::StoreError;
use crate::migrate::{migrate, schema_version, MIGRATIONS};
use crate::rows::{delete_tag, delete_task, read_tags, read_tasks, write_tag, write_task};
use crate::safety_copy;

pub struct SqliteStore {
    conn: Connection,
}

impl SqliteStore {
    pub fn open(path: &Path) -> Result<SqliteStore, StoreError> {
        Self::migrate_and_open(path, MIGRATIONS, Utc::now())
    }

    #[cfg(feature = "testing")]
    pub fn open_migrating(path: &Path, migrations: &[&str], now: DateTime<Utc>) -> Result<SqliteStore, StoreError> {
        Self::migrate_and_open(path, migrations, now)
    }

    fn migrate_and_open(path: &Path, migrations: &[&str], now: DateTime<Utc>) -> Result<SqliteStore, StoreError> {
        let mut conn = Connection::open(path)?;
        conn.busy_timeout(Duration::from_secs(5))?;
        conn.pragma_update(None, "foreign_keys", true)?;
        let found = schema_version(&conn)?;
        if (1..migrations.len() as u32).contains(&found) {
            safety_copy::save(&conn, path, found, now)?;
        }
        migrate(&mut conn, migrations)?;
        Ok(SqliteStore { conn })
    }

    pub fn schema_version(&self) -> Result<u32, StoreError> {
        schema_version(&self.conn)
    }
}

impl Store for SqliteStore {
    type Error = StoreError;

    fn load(&self) -> Result<Stored, StoreError> {
        let tx = self.conn.unchecked_transaction()?;
        let stored = Stored { tasks: read_tasks(&tx)?, tags: read_tags(&tx)? };
        tx.commit()?;
        Ok(stored)
    }

    fn commit(&mut self, changes: Changes) -> Result<(), StoreError> {
        let tx = self.conn.transaction()?;
        for tag in &changes.tag_upserts {
            write_tag(&tx, tag)?;
        }
        for task in &changes.upserts {
            write_task(&tx, task)?;
        }
        for id in changes.deletes {
            delete_task(&tx, id)?;
        }
        for id in changes.tag_deletes {
            delete_tag(&tx, id)?;
        }
        tx.commit()?;
        Ok(())
    }
}
