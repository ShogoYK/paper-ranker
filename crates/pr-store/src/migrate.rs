use rusqlite::Connection;

use crate::error::StoreError;

pub(crate) const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/0001_initial.sql"), include_str!("../migrations/0002_article.sql"),
    include_str!("../migrations/0003_tag_color.sql"),
];

pub const SCHEMA_VERSION: u32 = MIGRATIONS.len() as u32;

pub(crate) fn schema_version(conn: &Connection) -> Result<u32, StoreError> {
    Ok(conn.pragma_query_value(None, "user_version", |row| row.get(0))?)
}

pub(crate) fn migrate(conn: &mut Connection, migrations: &[&str]) -> Result<(), StoreError> {
    let found = schema_version(conn)?;
    let supported = migrations.len() as u32;
    if found > supported {
        return Err(StoreError::NewerSchema { found, supported });
    }
    for (applied, sql) in (found + 1..).zip(&migrations[found as usize..]) {
        let tx = conn.transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", applied)?;
        tx.commit()?;
    }
    Ok(())
}
