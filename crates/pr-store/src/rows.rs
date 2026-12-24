use std::collections::HashMap;

use chrono::{DateTime, NaiveDate, SecondsFormat, Utc};
use pr_core::{Difficulty, Importance, Status, Tag, TagId, Task, TaskId, Urgency};
use rusqlite::{params, Connection, Row};
use uuid::Uuid;

use crate::error::StoreError;

pub(crate) fn write_task(conn: &Connection, task: &Task) -> Result<(), StoreError> {
    conn.execute(
        "INSERT INTO tasks (id, title, urgency, importance, pages, difficulty, minutes, deadline, notes, status, created_at, completed_at, article)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
         ON CONFLICT (id) DO UPDATE SET
            title = excluded.title, urgency = excluded.urgency, importance = excluded.importance,
            pages = excluded.pages, difficulty = excluded.difficulty, minutes = excluded.minutes,
            deadline = excluded.deadline, notes = excluded.notes, status = excluded.status,
            created_at = excluded.created_at, completed_at = excluded.completed_at, article = excluded.article",
        params![
            task.id.0.to_string(),
            task.title,
            task.urgency.value(),
            task.importance.value(),
            task.pages,
            task.difficulty.map(Difficulty::value),
            task.minutes,
            task.deadline.map(|d| d.to_string()),
            task.notes,
            status_text(task.status),
            timestamp_text(task.created_at),
            task.completed_at.map(timestamp_text),
            task.article,
        ],
    )?;
    let id = task.id.0.to_string();
    conn.execute("DELETE FROM task_tags WHERE task_id = ?1", [&id])?;
    for tag in &task.tags {
        conn.execute("INSERT INTO task_tags (task_id, tag_id) VALUES (?1, ?2)", [&id, &tag.0.to_string()])?;
    }
    conn.execute("DELETE FROM task_prerequisites WHERE task_id = ?1", [&id])?;
    for prerequisite in &task.prerequisites {
        conn.execute(
            "INSERT INTO task_prerequisites (task_id, prerequisite_id) VALUES (?1, ?2)",
            [&id, &prerequisite.0.to_string()],
        )?;
    }
    Ok(())
}

pub(crate) fn write_tag(conn: &Connection, tag: &Tag) -> Result<(), StoreError> {
    conn.execute(
        "INSERT INTO tags (id, name, is_system, color) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, color = excluded.color",
        params![tag.id.0.to_string(), tag.name, tag.is_system(), tag.color],
    )?;
    Ok(())
}

pub(crate) fn delete_tag(conn: &Connection, id: TagId) -> Result<(), StoreError> {
    let id = id.0.to_string();
    conn.execute("DELETE FROM task_tags WHERE tag_id = ?1", [&id])?;
    conn.execute("DELETE FROM tags WHERE id = ?1", [&id])?;
    Ok(())
}

pub(crate) fn read_tags(conn: &Connection) -> Result<Vec<Tag>, StoreError> {
    let mut statement = conn.prepare("SELECT id, name, color FROM tags ORDER BY is_system DESC, name, id")?;
    let raw: Vec<(String, String, String)> = statement.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
    raw.into_iter().map(|(id, name, color)| Ok(Tag { id: TagId(uuid(&id)?), name, color })).collect()
}

pub(crate) fn delete_task(conn: &Connection, id: TaskId) -> Result<(), StoreError> {
    conn.execute("DELETE FROM tasks WHERE id = ?1", [id.0.to_string()])?;
    Ok(())
}

pub(crate) fn read_tasks(conn: &Connection) -> Result<Vec<Task>, StoreError> {
    let mut statement = conn.prepare(
        "SELECT id, title, urgency, importance, pages, difficulty, minutes, deadline, notes, status, created_at, completed_at, article
         FROM tasks ORDER BY created_at, id",
    )?;
    let raw: Vec<RawTask> = statement.query_map([], RawTask::from_row)?.collect::<Result<_, _>>()?;
    let mut tasks = raw.into_iter().map(RawTask::into_task).collect::<Result<Vec<_>, _>>()?;
    let index: HashMap<TaskId, usize> = tasks.iter().enumerate().map(|(i, t)| (t.id, i)).collect();
    let owner = |task_id: Uuid| {
        index.get(&TaskId(task_id)).copied().ok_or_else(|| StoreError::InvalidData(format!("associação aponta para a tarefa inexistente {task_id}")))
    };
    for (task_id, tag_id) in pairs(conn, "SELECT task_id, tag_id FROM task_tags")? {
        tasks[owner(task_id)?].tags.insert(TagId(tag_id));
    }
    for (task_id, prerequisite_id) in pairs(conn, "SELECT task_id, prerequisite_id FROM task_prerequisites")? {
        tasks[owner(task_id)?].prerequisites.insert(TaskId(prerequisite_id));
    }
    Ok(tasks)
}

fn pairs(conn: &Connection, sql: &str) -> Result<Vec<(Uuid, Uuid)>, StoreError> {
    let mut statement = conn.prepare(sql)?;
    let texts: Vec<(String, String)> = statement.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
    texts.into_iter().map(|(a, b)| Ok((uuid(&a)?, uuid(&b)?))).collect()
}

struct RawTask {
    id: String,
    title: String,
    urgency: u8,
    importance: u8,
    pages: Option<u32>,
    difficulty: Option<u8>,
    minutes: Option<u32>,
    deadline: Option<String>,
    notes: String,
    status: String,
    created_at: String,
    completed_at: Option<String>,
    article: Option<String>,
}

impl RawTask {
    fn from_row(row: &Row) -> rusqlite::Result<Self> {
        Ok(Self {
            id: row.get(0)?,
            title: row.get(1)?,
            urgency: row.get(2)?,
            importance: row.get(3)?,
            pages: row.get(4)?,
            difficulty: row.get(5)?,
            minutes: row.get(6)?,
            deadline: row.get(7)?,
            notes: row.get(8)?,
            status: row.get(9)?,
            created_at: row.get(10)?,
            completed_at: row.get(11)?,
            article: row.get(12)?,
        })
    }

    fn into_task(self) -> Result<Task, StoreError> {
        Ok(Task {
            id: TaskId(uuid(&self.id)?),
            title: self.title,
            urgency: Urgency::try_from(self.urgency).map_err(invalid)?,
            importance: Importance::try_from(self.importance).map_err(invalid)?,
            tags: Default::default(),
            pages: self.pages,
            difficulty: self.difficulty.map(Difficulty::try_from).transpose().map_err(invalid)?,
            minutes: self.minutes,
            deadline: self.deadline.as_deref().map(date).transpose()?,
            prerequisites: Default::default(),
            notes: self.notes,
            article: self.article,
            status: status(&self.status)?,
            created_at: timestamp(&self.created_at)?,
            completed_at: self.completed_at.as_deref().map(timestamp).transpose()?,
        })
    }
}

fn invalid(error: impl std::fmt::Display) -> StoreError {
    StoreError::InvalidData(error.to_string())
}

fn uuid(text: &str) -> Result<Uuid, StoreError> {
    Uuid::parse_str(text).map_err(invalid)
}

fn date(text: &str) -> Result<NaiveDate, StoreError> {
    text.parse().map_err(invalid)
}

fn timestamp_text(at: DateTime<Utc>) -> String {
    at.to_rfc3339_opts(SecondsFormat::Nanos, true)
}

fn timestamp(text: &str) -> Result<DateTime<Utc>, StoreError> {
    DateTime::parse_from_rfc3339(text).map(|t| t.with_timezone(&Utc)).map_err(invalid)
}

fn status_text(status: Status) -> &'static str {
    match status {
        Status::Pending => "pending",
        Status::InProgress => "inProgress",
        Status::Done => "done",
    }
}

fn status(text: &str) -> Result<Status, StoreError> {
    match text {
        "pending" => Ok(Status::Pending),
        "inProgress" => Ok(Status::InProgress),
        "done" => Ok(Status::Done),
        other => Err(StoreError::InvalidData(format!("status desconhecido \"{other}\""))),
    }
}
