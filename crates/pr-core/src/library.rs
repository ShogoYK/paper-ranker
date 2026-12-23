use std::collections::HashSet;
use std::fmt;

use chrono::{DateTime, Utc};

use crate::backup::Backup;
use crate::graph::{validate_prerequisites, GraphError};
use crate::snapshot::{snapshot, Snapshot};
use crate::status::TransitionError;
use crate::store::{Changes, Store};
use crate::task::{Task, TaskDraft, TaskId, ValidationError};

#[derive(Debug)]
pub enum LibraryError<E> {
    Validation(ValidationError),
    Transition(TransitionError),
    Graph(GraphError),
    NotFound(TaskId),
    Storage(E),
    SavedButNotReloaded(E),
}

impl<E> From<ValidationError> for LibraryError<E> {
    fn from(e: ValidationError) -> Self {
        Self::Validation(e)
    }
}

impl<E> From<TransitionError> for LibraryError<E> {
    fn from(e: TransitionError) -> Self {
        Self::Transition(e)
    }
}

impl<E> From<GraphError> for LibraryError<E> {
    fn from(e: GraphError) -> Self {
        Self::Graph(e)
    }
}

pub struct Library<S: Store> {
    store: S,
}

type Outcome<S> = Result<Snapshot, LibraryError<<S as Store>::Error>>;

impl<S: Store> Library<S> {
    pub fn new(store: S) -> Self {
        Self { store }
    }

    pub fn snapshot(&self) -> Outcome<S> {
        Ok(snapshot(&self.load()?))
    }

    pub fn task(&self, id: TaskId) -> Result<Task, LibraryError<S::Error>> {
        find(&self.load()?, id)
    }

    pub fn create(&mut self, draft: TaskDraft, now: DateTime<Utc>) -> Outcome<S> {
        let tasks = self.load()?;
        let task = Task::create(draft, TaskId::new(), now)?;
        validate_prerequisites(&tasks, &task)?;
        self.save(Changes { upserts: vec![task], deletes: vec![] })
    }

    pub fn update(&mut self, id: TaskId, draft: TaskDraft) -> Outcome<S> {
        let tasks = self.load()?;
        let mut task = find(&tasks, id)?;
        task.update(draft)?;
        validate_prerequisites(&tasks, &task)?;
        self.save(Changes { upserts: vec![task], deletes: vec![] })
    }

    pub fn start(&mut self, id: TaskId) -> Outcome<S> {
        self.change_status(id, Task::start)
    }

    pub fn pause(&mut self, id: TaskId) -> Outcome<S> {
        self.change_status(id, Task::pause)
    }

    pub fn complete(&mut self, id: TaskId, now: DateTime<Utc>) -> Outcome<S> {
        self.change_status(id, |task| task.complete(now))
    }

    pub fn reopen(&mut self, id: TaskId) -> Outcome<S> {
        self.change_status(id, Task::reopen)
    }

    pub fn delete(&mut self, id: TaskId) -> Outcome<S> {
        let tasks = self.load()?;
        find(&tasks, id)?;
        let freed_dependents = tasks
            .into_iter()
            .filter(|t| t.prerequisites.contains(&id))
            .map(|mut t| {
                t.prerequisites.remove(&id);
                t
            })
            .collect();
        self.save(Changes { upserts: freed_dependents, deletes: vec![id] })
    }

    pub fn export(&self, now: DateTime<Utc>) -> Result<Backup, LibraryError<S::Error>> {
        Ok(Backup { exported_at: now, tasks: self.load()? })
    }

    pub fn import(&mut self, backup: Backup) -> Outcome<S> {
        let kept: HashSet<TaskId> = backup.tasks.iter().map(|t| t.id).collect();
        let deletes = self.load()?.into_iter().map(|t| t.id).filter(|id| !kept.contains(id)).collect();
        self.save(Changes { upserts: backup.tasks, deletes })
    }

    fn change_status(
        &mut self,
        id: TaskId,
        transition: impl FnOnce(&mut Task) -> Result<(), TransitionError>,
    ) -> Outcome<S> {
        let mut task = find(&self.load()?, id)?;
        transition(&mut task)?;
        self.save(Changes { upserts: vec![task], deletes: vec![] })
    }

    fn save(&mut self, changes: Changes) -> Outcome<S> {
        self.store.commit(changes).map_err(LibraryError::Storage)?;
        let saved = self.store.load().map_err(LibraryError::SavedButNotReloaded)?;
        Ok(snapshot(&saved))
    }

    fn load(&self) -> Result<Vec<Task>, LibraryError<S::Error>> {
        self.store.load().map_err(LibraryError::Storage)
    }
}

fn find<E>(tasks: &[Task], id: TaskId) -> Result<Task, LibraryError<E>> {
    tasks.iter().find(|t| t.id == id).cloned().ok_or(LibraryError::NotFound(id))
}

impl<E: fmt::Display> fmt::Display for LibraryError<E> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Validation(e) => e.fmt(f),
            Self::Transition(e) => e.fmt(f),
            Self::Graph(e) => e.fmt(f),
            Self::NotFound(_) => write!(f, "Essa tarefa não existe mais."),
            Self::Storage(e) => write!(f, "Não foi possível acessar os dados: {e}"),
            Self::SavedButNotReloaded(e) => write!(f, "A alteração foi gravada, mas não foi possível recarregar os dados: {e}"),
        }
    }
}

impl<E: std::error::Error + 'static> std::error::Error for LibraryError<E> {}
