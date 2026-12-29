use std::collections::BTreeSet;
use std::fmt;

use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::article::{normalize_article, ArticleError};
use crate::tag::TagId;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct TaskId(pub Uuid);

impl TaskId {
    pub fn new() -> Self {
        Self(Uuid::new_v4())
    }
}

impl Default for TaskId {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(try_from = "u8", into = "u8")]
pub enum Urgency {
    Low = 1,
    Next = 3,
    Immediate = 5,
}

impl Urgency {
    pub fn value(self) -> u8 {
        self as u8
    }
}

impl TryFrom<u8> for Urgency {
    type Error = ValidationError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            1 => Ok(Self::Low),
            3 => Ok(Self::Next),
            5 => Ok(Self::Immediate),
            other => Err(ValidationError::InvalidUrgency(other)),
        }
    }
}

impl From<Urgency> for u8 {
    fn from(urgency: Urgency) -> Self {
        urgency.value()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(try_from = "u8", into = "u8")]
pub struct Importance(u8);

impl Importance {
    pub fn value(self) -> u8 {
        self.0
    }
}

impl TryFrom<u8> for Importance {
    type Error = ValidationError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            1..=5 => Ok(Self(value)),
            other => Err(ValidationError::InvalidImportance(other)),
        }
    }
}

impl From<Importance> for u8 {
    fn from(importance: Importance) -> Self {
        importance.value()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(try_from = "u8", into = "u8")]
pub enum Difficulty {
    Simple = 1,
    Normal = 2,
    Dense = 3,
}

impl Difficulty {
    pub fn value(self) -> u8 {
        self as u8
    }
}

impl TryFrom<u8> for Difficulty {
    type Error = ValidationError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            1 => Ok(Self::Simple),
            2 => Ok(Self::Normal),
            3 => Ok(Self::Dense),
            other => Err(ValidationError::InvalidDifficulty(other)),
        }
    }
}

impl From<Difficulty> for u8 {
    fn from(difficulty: Difficulty) -> Self {
        difficulty.value()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Pending,
    InProgress,
    Done,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TaskDraft {
    pub title: String,
    pub urgency: u8,
    pub importance: u8,
    pub tags: BTreeSet<TagId>,
    pub pages: Option<u32>,
    pub difficulty: Option<u8>,
    pub minutes: Option<u32>,
    pub deadline: Option<NaiveDate>,
    pub prerequisites: BTreeSet<TaskId>,
    pub notes: String,
    pub article: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: TaskId,
    pub title: String,
    pub urgency: Urgency,
    pub importance: Importance,
    pub tags: BTreeSet<TagId>,
    pub pages: Option<u32>,
    pub difficulty: Option<Difficulty>,
    pub minutes: Option<u32>,
    pub deadline: Option<NaiveDate>,
    pub prerequisites: BTreeSet<TaskId>,
    pub notes: String,
    pub article: Option<String>,
    pub status: Status,
    pub created_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
}

struct ValidFields {
    title: String,
    urgency: Urgency,
    importance: Importance,
    tags: BTreeSet<TagId>,
    pages: Option<u32>,
    difficulty: Option<Difficulty>,
    minutes: Option<u32>,
    deadline: Option<NaiveDate>,
    prerequisites: BTreeSet<TaskId>,
    notes: String,
    article: Option<String>,
}

impl TryFrom<TaskDraft> for ValidFields {
    type Error = ValidationError;

    fn try_from(draft: TaskDraft) -> Result<Self, Self::Error> {
        let title = draft.title.trim();
        if title.is_empty() {
            return Err(ValidationError::EmptyTitle);
        }
        Ok(Self {
            title: title.to_string(),
            urgency: Urgency::try_from(draft.urgency)?,
            importance: Importance::try_from(draft.importance)?,
            tags: draft.tags,
            pages: positive(draft.pages, ValidationError::ZeroPages)?,
            difficulty: draft.difficulty.map(Difficulty::try_from).transpose()?,
            minutes: positive(draft.minutes, ValidationError::ZeroMinutes)?,
            deadline: draft.deadline,
            prerequisites: draft.prerequisites,
            notes: draft.notes,
            article: normalized_article(draft.article)?,
        })
    }
}

fn positive(value: Option<u32>, zero: ValidationError) -> Result<Option<u32>, ValidationError> {
    match value {
        Some(0) => Err(zero),
        other => Ok(other),
    }
}

fn normalized_article(raw: Option<String>) -> Result<Option<String>, ValidationError> {
    let article = raw.as_deref().map(normalize_article).transpose().map_err(ValidationError::InvalidArticle)?;
    Ok(article.flatten())
}

impl Task {
    pub fn create(draft: TaskDraft, id: TaskId, now: DateTime<Utc>) -> Result<Task, ValidationError> {
        let fields = ValidFields::try_from(draft)?;
        Ok(Task {
            id,
            title: fields.title,
            urgency: fields.urgency,
            importance: fields.importance,
            tags: fields.tags,
            pages: fields.pages,
            difficulty: fields.difficulty,
            minutes: fields.minutes,
            deadline: fields.deadline,
            prerequisites: fields.prerequisites,
            notes: fields.notes,
            article: fields.article,
            status: Status::Pending,
            created_at: now,
            completed_at: None,
        })
    }

    pub fn update(&mut self, draft: TaskDraft) -> Result<(), ValidationError> {
        let fields = ValidFields::try_from(draft)?;
        self.title = fields.title;
        self.urgency = fields.urgency;
        self.importance = fields.importance;
        self.tags = fields.tags;
        self.pages = fields.pages;
        self.difficulty = fields.difficulty;
        self.minutes = fields.minutes;
        self.deadline = fields.deadline;
        self.prerequisites = fields.prerequisites;
        self.notes = fields.notes;
        self.article = fields.article;
        Ok(())
    }

    pub fn validated_keeping_article_as_given(self) -> Result<Task, ValidationError> {
        if (self.status == Status::Done) != self.completed_at.is_some() {
            return Err(ValidationError::CompletionMismatch);
        }
        let mut task = self;
        let stored_article = task.article.take();
        let draft = TaskDraft {
            title: task.title.clone(),
            urgency: task.urgency.value(),
            importance: task.importance.value(),
            tags: task.tags.clone(),
            pages: task.pages,
            difficulty: task.difficulty.map(Difficulty::value),
            minutes: task.minutes,
            deadline: task.deadline,
            prerequisites: task.prerequisites.clone(),
            notes: task.notes.clone(),
            article: None,
        };
        task.update(draft)?;
        task.article = stored_article.filter(|article| !matches!(normalize_article(article), Ok(None)));
        Ok(task)
    }

    pub fn is_extra(&self) -> bool {
        self.tags.contains(&TagId::EXTRA)
    }

    pub fn is_active(&self) -> bool {
        self.status != Status::Done
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DraftField {
    Title,
    Urgency,
    Importance,
    Tags,
    Pages,
    Difficulty,
    Minutes,
    Article,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ValidationError {
    EmptyTitle,
    InvalidUrgency(u8),
    InvalidImportance(u8),
    InvalidDifficulty(u8),
    ZeroPages,
    ZeroMinutes,
    UnknownTag(TagId),
    CompletionMismatch,
    InvalidArticle(ArticleError),
}

impl ValidationError {
    pub fn field(&self) -> Option<DraftField> {
        match self {
            Self::EmptyTitle => Some(DraftField::Title),
            Self::InvalidUrgency(_) => Some(DraftField::Urgency),
            Self::InvalidImportance(_) => Some(DraftField::Importance),
            Self::InvalidDifficulty(_) => Some(DraftField::Difficulty),
            Self::ZeroPages => Some(DraftField::Pages),
            Self::ZeroMinutes => Some(DraftField::Minutes),
            Self::UnknownTag(_) => Some(DraftField::Tags),
            Self::InvalidArticle(_) => Some(DraftField::Article),
            Self::CompletionMismatch => None,
        }
    }
}

impl fmt::Display for ValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyTitle => write!(f, "O título não pode ficar vazio."),
            Self::InvalidUrgency(v) => write!(f, "Urgência deve ser 1, 3 ou 5 (recebido {v})."),
            Self::InvalidImportance(v) => write!(f, "Importância deve ser de 1 a 5 (recebido {v})."),
            Self::InvalidDifficulty(v) => write!(f, "Dificuldade deve ser de 1 a 3 (recebido {v})."),
            Self::ZeroPages => write!(f, "O número de páginas deve ser maior que zero."),
            Self::ZeroMinutes => write!(f, "O tempo estimado deve ser maior que zero."),
            Self::UnknownTag(_) => write!(f, "Uma das etiquetas escolhidas não existe."),
            Self::CompletionMismatch => write!(f, "A data de conclusão não combina com o status da tarefa."),
            Self::InvalidArticle(error) => error.fmt(f),
        }
    }
}

impl std::error::Error for ValidationError {}
