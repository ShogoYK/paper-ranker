use std::fmt;

use chrono::{DateTime, Utc};

use crate::task::{Status, Task};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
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

impl Task {
    pub fn start(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Start, &[Status::Pending])?;
        self.status = Status::InProgress;
        Ok(())
    }

    pub fn pause(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Pause, &[Status::InProgress])?;
        self.status = Status::Pending;
        Ok(())
    }

    pub fn complete(&mut self, now: DateTime<Utc>) -> Result<(), TransitionError> {
        self.require(Action::Complete, &[Status::Pending, Status::InProgress])?;
        self.status = Status::Done;
        self.completed_at = Some(now);
        Ok(())
    }

    pub fn reopen(&mut self) -> Result<(), TransitionError> {
        self.require(Action::Reopen, &[Status::Done])?;
        self.status = Status::Pending;
        self.completed_at = None;
        Ok(())
    }

    fn require(&self, action: Action, allowed: &[Status]) -> Result<(), TransitionError> {
        if allowed.contains(&self.status) {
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
