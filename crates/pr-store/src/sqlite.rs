use std::path::Path;
use std::time::Duration;

use chrono::{DateTime, Utc};
use pr_core::{Changes, Store, Task};
use rusqlite::Connection;

use crate::error::StoreError;
use crate::migrate::{migrate, schema_version, MIGRATIONS};
use crate::rows::{delete_task, read_tasks, write_task};
use crate::safety_copy;

pub struct SqliteStore {
    conn: Connection,
}

impl SqliteStore {
    pub fn open(path: &Path) -> Result<SqliteStore, StoreError> {
        Self::open_migrating(path, MIGRATIONS, Utc::now())
    }

    pub fn open_migrating(path: &Path, migrations: &[&str], now: DateTime<Utc>) -> Result<SqliteStore, StoreError> {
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

    fn load(&self) -> Result<Vec<Task>, StoreError> {
        let tx = self.conn.unchecked_transaction()?;
        let tasks = read_tasks(&tx)?;
        tx.commit()?;
        Ok(tasks)
    }

    fn commit(&mut self, changes: Changes) -> Result<(), StoreError> {
        let tx = self.conn.transaction()?;
        for task in &changes.upserts {
            write_task(&tx, task)?;
        }
        for id in changes.deletes {
            delete_task(&tx, id)?;
        }
        tx.commit()?;
        Ok(())
    }
}
