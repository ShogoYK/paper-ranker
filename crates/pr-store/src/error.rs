use std::fmt;
use std::path::PathBuf;

use rusqlite::ErrorCode;

#[derive(Debug)]
pub enum StoreError {
    Sqlite(rusqlite::Error),
    NewerSchema { found: u32, supported: u32 },
    NotADatabase,
    Locked,
    ReadOnly,
    DiskFull,
    InvalidData(String),
    SafetyCopy { target: PathBuf, reason: String },
}

impl From<rusqlite::Error> for StoreError {
    fn from(error: rusqlite::Error) -> Self {
        match error.sqlite_error_code() {
            Some(ErrorCode::NotADatabase | ErrorCode::DatabaseCorrupt) => Self::NotADatabase,
            Some(ErrorCode::DatabaseBusy | ErrorCode::DatabaseLocked) => Self::Locked,
            Some(ErrorCode::ReadOnly | ErrorCode::PermissionDenied) => Self::ReadOnly,
            Some(ErrorCode::DiskFull) => Self::DiskFull,
            _ => Self::Sqlite(error),
        }
    }
}

impl fmt::Display for StoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Sqlite(e) => write!(f, "Erro no banco de dados: {e}"),
            Self::NewerSchema { found, supported } => write!(
                f,
                "Este arquivo de dados foi criado por uma versão mais nova do Paper Ranker (versão {found}; esta aceita até {supported}). Instale a versão mais recente."
            ),
            Self::NotADatabase => write!(
                f,
                "O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado."
            ),
            Self::Locked => write!(f, "Os dados do Paper Ranker estão em uso por outro programa. Feche esse programa e tente de novo."),
            Self::ReadOnly => write!(f, "O Paper Ranker não tem permissão para gravar o arquivo de dados."),
            Self::DiskFull => write!(f, "O disco está cheio. Libere espaço e tente de novo."),
            Self::InvalidData(detail) => write!(f, "Dado inválido no banco: {detail}"),
            Self::SafetyCopy { target, reason } => write!(
                f,
                "Não foi possível guardar uma cópia dos dados antes de atualizá-los. Nada foi alterado. Cópia: {}. Motivo: {reason}",
                target.display()
            ),
        }
    }
}

impl std::error::Error for StoreError {}
