use std::fmt;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::task::{Task, ValidationError};

pub const EXTRA_TAG_NAME: &str = "Conhecimento extra";
pub const EXTRA_TAG_COLOR: &str = "#CDC3E6";
const MAX_NAME_CHARS: usize = 40;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct TagId(pub Uuid);

impl TagId {
    pub const EXTRA: TagId = TagId(Uuid::from_u128(1));

    pub fn new() -> Self {
        Self(Uuid::new_v4())
    }
}

impl Default for TagId {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub id: TagId,
    pub name: String,
    pub color: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TagDraft {
    pub name: String,
    pub color: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TagError {
    EmptyName,
    NameTooLong,
    DuplicateName,
    InvalidColor,
    SystemTag,
    NotFound(TagId),
}

impl Tag {
    pub fn extra(color: &str) -> Result<Tag, TagError> {
        Ok(Tag { id: TagId::EXTRA, name: EXTRA_TAG_NAME.to_string(), color: normalize_color(color)? })
    }

    pub fn create(draft: TagDraft, id: TagId) -> Result<Tag, TagError> {
        Ok(Tag { id, name: normalize_name(&draft.name)?, color: normalize_color(&draft.color)? })
    }

    pub fn is_system(&self) -> bool {
        self.id == TagId::EXTRA
    }
}

pub fn normalize_name(raw: &str) -> Result<String, TagError> {
    let name = raw.trim();
    if name.is_empty() {
        return Err(TagError::EmptyName);
    }
    if name.chars().count() > MAX_NAME_CHARS {
        return Err(TagError::NameTooLong);
    }
    Ok(name.to_string())
}

pub fn normalize_color(raw: &str) -> Result<String, TagError> {
    let digits = raw.strip_prefix('#').ok_or(TagError::InvalidColor)?;
    if digits.len() != 6 || !digits.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(TagError::InvalidColor);
    }
    Ok(format!("#{}", digits.to_ascii_uppercase()))
}

pub fn refuse_duplicate_name(tags: &[Tag], name: &str, except: Option<TagId>) -> Result<(), TagError> {
    let wanted = name.to_lowercase();
    let taken = tags.iter().filter(|tag| Some(tag.id) != except).any(|tag| tag.name.to_lowercase() == wanted);
    if taken {
        Err(TagError::DuplicateName)
    } else {
        Ok(())
    }
}

pub fn refuse_unknown_tags(task: &Task, tags: &[Tag]) -> Result<(), ValidationError> {
    match task.tags.iter().find(|id| !tags.iter().any(|tag| tag.id == **id)) {
        Some(unknown) => Err(ValidationError::UnknownTag(*unknown)),
        None => Ok(()),
    }
}

impl fmt::Display for TagError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyName => write!(f, "Dê um nome à tag."),
            Self::NameTooLong => write!(f, "O nome da tag pode ter até {MAX_NAME_CHARS} caracteres."),
            Self::DuplicateName => write!(f, "Já existe uma tag com esse nome."),
            Self::InvalidColor => write!(f, "A cor precisa estar no formato #RRGGBB."),
            Self::SystemTag => write!(f, "A tag {EXTRA_TAG_NAME} não pode ser renomeada nem excluída."),
            Self::NotFound(_) => write!(f, "Essa tag não existe mais."),
        }
    }
}

impl std::error::Error for TagError {}
