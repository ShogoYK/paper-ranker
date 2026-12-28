use pr_core::{ArticleError, DraftField, LibraryError, ValidationError};
use serde::Serialize;

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct CommandError {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub field: Option<DraftField>,
    pub message: String,
}

impl From<String> for CommandError {
    fn from(message: String) -> Self {
        Self { field: None, message }
    }
}

impl From<&str> for CommandError {
    fn from(message: &str) -> Self {
        message.to_string().into()
    }
}

impl From<ArticleError> for CommandError {
    fn from(error: ArticleError) -> Self {
        let refused = ValidationError::InvalidArticle(error);
        Self { field: refused.field(), message: refused.to_string() }
    }
}

impl<E: std::fmt::Display> From<LibraryError<E>> for CommandError {
    fn from(error: LibraryError<E>) -> Self {
        Self { field: error.field(), message: error.to_string() }
    }
}
