use std::fmt;

use chrono::{DateTime, Utc};
use serde::Serialize;

use crate::task::{Status, Task};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Action {
    Start,
    Pause,
    Complete,
    Reopen,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TransitionError {
    pub from: Status,
    pub action: Action,
}

impl Action {
    pub const ALL: [Action; 4] = [Action::Start, Action::Pause, Action::Complete, Action::Reopen];

    fn allowed_from(self) -> &'static [Status] {
        match self {
            Self::Start => &[Status::Pending],
            Self::Pause => &[Status::InProgress],
            Self::Complete => &[Status::Pending, Status::InProgress],
            Self::Reopen => &[Status::Done],
        }
    }
}

impl Task {
    pub fn available_actions(&self) -> Vec<Action> {
        Action::ALL.into_iter().filter(|action| action.allowed_from().contains(&self.status)).collect()
    }

    pub fn start(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Start)?;
        self.status = Status::InProgress;
        Ok(())
    }

    pub fn pause(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Pause)?;
        self.status = Status::Pending;
        Ok(())
    }

    pub fn complete(&mut self, now: DateTime<Utc>) -> Result<(), TransitionError> {
        self.require(Action::Complete)?;
        self.status = Status::Done;
        self.completed_at = Some(now);
        Ok(())
    }

    pub fn reopen(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Reopen)?;
        self.status = Status::Pending;
        self.completed_at = None;
        Ok(())
    }

    fn require(&self, action: Action) -> Result<(), TransitionError> {
        if action.allowed_from().contains(&self.status) {
            Ok(())
        } else {
            Err(TransitionError { from: self.status, action })
        }
    }
}

impl fmt::Display for TransitionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let action = match self.action {
            Action::Start => "começar",
            Action::Pause => "pausar",
            Action::Complete => "concluir",
            Action::Reopen => "reabrir",
        };
        let from = match self.from {
            Status::Pending => "pendente",
            Status::InProgress => "em andamento",
            Status::Done => "concluída",
        };
        write!(f, "Não é possível {action} uma tarefa {from}.")
    }
}

impl std::error::Error for TransitionError {}
