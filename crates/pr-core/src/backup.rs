use std::collections::HashSet;
use std::fmt;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::graph::{validate_prerequisites, GraphError};
use crate::tag::{refuse_duplicate_name, refuse_unknown_tags, Tag, TagDraft, TagError, TagId, EXTRA_TAG_COLOR};
use crate::task::{Task, ValidationError};

pub const BACKUP_VERSION: u32 = 3;
const FIRST_VERSION_WITH_TAGS: u32 = 3;
const BACKUP_APP: &str = "paper-ranker";
const BYTE_ORDER_MARK: char = '\u{feff}';

#[derive(Clone, Debug, PartialEq)]
pub struct Backup {
    pub(crate) exported_at: DateTime<Utc>,
    pub(crate) tags: Vec<Tag>,
    pub(crate) tasks: Vec<Task>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupSummary {
    pub exported_at: DateTime<Utc>,
    pub task_count: usize,
}

#[derive(Clone, Debug, PartialEq)]
pub enum BackupError {
    NotABackup,
    NewerVersion { found: u32 },
    InvalidTask { number: usize, reason: Option<ValidationError> },
    DuplicateTask { number: usize },
    InvalidTag { number: usize, reason: Option<TagError> },
    DuplicateTag { number: usize },
    MissingExtraTag,
    Prerequisites(GraphError),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EnvelopeOut<'a> {
    app: &'static str,
    version: u32,
    exported_at: DateTime<Utc>,
    tags: &'a [Tag],
    tasks: &'a [Task],
}

#[derive(Deserialize)]
struct Header {
    app: String,
    version: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnvelopeIn {
    exported_at: DateTime<Utc>,
    tags: Option<Vec<Value>>,
    tasks: Vec<Value>,
}

impl Backup {
    pub fn to_json(&self) -> String {
        let envelope = EnvelopeOut { app: BACKUP_APP, version: BACKUP_VERSION, exported_at: self.exported_at, tags: &self.tags, tasks: &self.tasks };
        serde_json::to_string_pretty(&envelope).expect("um backup sempre vira JSON")
    }

    pub fn parse(json: &str) -> Result<Backup, BackupError> {
        let json = json.strip_prefix(BYTE_ORDER_MARK).unwrap_or(json);
        let header: Header = serde_json::from_str(json).map_err(|_| BackupError::NotABackup)?;
        if header.app != BACKUP_APP || header.version == 0 {
            return Err(BackupError::NotABackup);
        }
        if header.version > BACKUP_VERSION {
            return Err(BackupError::NewerVersion { found: header.version });
        }
        let envelope: EnvelopeIn = serde_json::from_str(json).map_err(|_| BackupError::NotABackup)?;
        let tags = match (header.version >= FIRST_VERSION_WITH_TAGS, envelope.tags) {
            (true, Some(raw)) => tags_from(raw)?,
            (true, None) => return Err(BackupError::NotABackup),
            (false, _) => vec![Tag::extra(EXTRA_TAG_COLOR).expect("a cor padrão é válida")],
        };
        let tasks = envelope.tasks.into_iter().enumerate().map(|(index, raw)| task_from(index + 1, raw, &tags)).collect::<Result<Vec<_>, _>>()?;
        refuse_duplicates(&tasks)?;
        for task in &tasks {
            validate_prerequisites(&tasks, task).map_err(BackupError::Prerequisites)?;
        }
        Ok(Backup { exported_at: envelope.exported_at, tags, tasks })
    }

    pub fn tags(&self) -> &[Tag] {
        &self.tags
    }

    pub fn tasks(&self) -> &[Task] {
        &self.tasks
    }

    pub fn summary(&self) -> BackupSummary {
        BackupSummary { exported_at: self.exported_at, task_count: self.tasks.len() }
    }
}

fn tags_from(raw: Vec<Value>) -> Result<Vec<Tag>, BackupError> {
    let mut tags: Vec<Tag> = Vec::new();
    for (number, value) in (1..).zip(raw) {
        let stored: Tag = serde_json::from_value(value).map_err(|_| BackupError::InvalidTag { number, reason: None })?;
        let tag = if stored.id == TagId::EXTRA { Tag::extra(&stored.color) } else { Tag::create(TagDraft { name: stored.name, color: stored.color }, stored.id) };
        let tag = tag.map_err(|reason| BackupError::InvalidTag { number, reason: Some(reason) })?;
        if tags.iter().any(|t| t.id == tag.id) || refuse_duplicate_name(&tags, &tag.name, None).is_err() {
            return Err(BackupError::DuplicateTag { number });
        }
        tags.push(tag);
    }
    if !tags.iter().any(Tag::is_system) {
        return Err(BackupError::MissingExtraTag);
    }
    Ok(tags)
}

fn task_from(number: usize, raw: Value, tags: &[Tag]) -> Result<Task, BackupError> {
    let task: Task = serde_json::from_value(raw).map_err(|_| BackupError::InvalidTask { number, reason: None })?;
    let invalid = |reason| BackupError::InvalidTask { number, reason: Some(reason) };
    let task = task.validated_keeping_article_as_given().map_err(invalid)?;
    refuse_unknown_tags(&task, tags).map_err(invalid)?;
    Ok(task)
}

fn refuse_duplicates(tasks: &[Task]) -> Result<(), BackupError> {
    let mut seen = HashSet::new();
    match tasks.iter().position(|task| !seen.insert(task.id)) {
        Some(index) => Err(BackupError::DuplicateTask { number: index + 1 }),
        None => Ok(()),
    }
}

impl fmt::Display for BackupError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotABackup => write!(f, "Este arquivo não é um backup do Paper Ranker, ou está danificado."),
            Self::NewerVersion { found } => write!(
                f,
                "Este backup foi criado por uma versão mais nova do Paper Ranker (formato {found}; esta aceita até {BACKUP_VERSION}). Instale a versão mais recente."
            ),
            Self::InvalidTask { number, reason: None } => write!(f, "A tarefa nº {number} do backup tem dados inválidos."),
            Self::InvalidTask { number, reason: Some(reason) } => write!(f, "A tarefa nº {number} do backup tem dados inválidos. {reason}"),
            Self::DuplicateTask { number } => write!(f, "A tarefa nº {number} do backup repete o identificador de outra tarefa."),
            Self::InvalidTag { number, reason: None } => write!(f, "A tag nº {number} do backup tem dados inválidos."),
            Self::InvalidTag { number, reason: Some(reason) } => write!(f, "A tag nº {number} do backup tem dados inválidos. {reason}"),
            Self::DuplicateTag { number } => write!(f, "A tag nº {number} do backup repete o nome ou o identificador de outra tag."),
            Self::MissingExtraTag => write!(f, "O backup não traz a tag Conhecimento extra."),
            Self::Prerequisites(error) => write!(f, "O backup tem pré-requisitos inválidos. {error}"),
        }
    }
}

impl std::error::Error for BackupError {}
