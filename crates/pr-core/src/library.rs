use std::collections::HashSet;
use std::fmt;

use chrono::{DateTime, Utc};

use crate::backup::Backup;
use crate::graph::{affected_by_deleting, validate_prerequisites, GraphError};
use crate::snapshot::{snapshot, Snapshot};
use crate::status::TransitionError;
use crate::store::{Changes, Store, Stored};
use crate::tag::{normalize_name, refuse_duplicate_name, refuse_unknown_tags, Tag, TagDraft, TagError, TagId};
use crate::task::{DraftField, Task, TaskDraft, TaskId, ValidationError};

#[derive(Debug)]
pub enum LibraryError<E> {
    Validation(ValidationError),
    Tag(TagError),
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

impl<E> From<TagError> for LibraryError<E> {
    fn from(e: TagError) -> Self {
        Self::Tag(e)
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

impl<E> LibraryError<E> {
    pub fn field(&self) -> Option<DraftField> {
        match self {
            Self::Validation(e) => e.field(),
            _ => None,
        }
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
        let stored = self.load()?;
        Ok(snapshot(&stored.tasks, &stored.tags))
    }

    pub fn task(&self, id: TaskId) -> Result<Task, LibraryError<S::Error>> {
        find(&self.load()?.tasks, id)
    }

    pub fn create(&mut self, draft: TaskDraft, now: DateTime<Utc>) -> Outcome<S> {
        let stored = self.load()?;
        let task = Task::create(draft, TaskId::new(), now)?;
        refuse_unknown_tags(&task, &stored.tags)?;
        validate_prerequisites(&stored.tasks, &task)?;
        self.save(Changes { upserts: vec![task], ..Changes::default() })
    }

    pub fn update(&mut self, id: TaskId, draft: TaskDraft) -> Outcome<S> {
        let stored = self.load()?;
        let mut task = find(&stored.tasks, id)?;
        task.update(draft)?;
        refuse_unknown_tags(&task, &stored.tags)?;
        validate_prerequisites(&stored.tasks, &task)?;
        self.save(Changes { upserts: vec![task], ..Changes::default() })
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
        let tasks = self.load()?.tasks;
        find(&tasks, id)?;
        let affected = affected_by_deleting(id, &tasks);
        let freed_dependents = tasks
            .into_iter()
            .filter(|t| affected.contains(&t.id))
            .map(|mut t| {
                t.prerequisites.remove(&id);
                t
            })
            .collect();
        self.save(Changes { upserts: freed_dependents, deletes: vec![id], ..Changes::default() })
    }

    pub fn export(&self, now: DateTime<Utc>) -> Result<Backup, LibraryError<S::Error>> {
        let stored = self.load()?;
        Ok(Backup { exported_at: now, tags: stored.tags, tasks: stored.tasks })
    }

    pub fn import(&mut self, backup: Backup) -> Outcome<S> {
        let stored = self.load()?;
        let kept_tasks: HashSet<TaskId> = backup.tasks.iter().map(|t| t.id).collect();
        let kept_tags: HashSet<TagId> = backup.tags.iter().map(|t| t.id).collect();
        let deletes = stored.tasks.into_iter().map(|t| t.id).filter(|id| !kept_tasks.contains(id)).collect();
        let tag_deletes = stored.tags.into_iter().map(|t| t.id).filter(|id| !kept_tags.contains(id)).collect();
        self.save(Changes { tag_upserts: backup.tags, upserts: backup.tasks, deletes, tag_deletes })
    }

    pub fn create_tag(&mut self, draft: TagDraft) -> Outcome<S> {
        let stored = self.load()?;
        let tag = Tag::create(draft, TagId::new())?;
        refuse_duplicate_name(&stored.tags, &tag.name, None)?;
        self.save(Changes { tag_upserts: vec![tag], ..Changes::default() })
    }

    pub fn update_tag(&mut self, id: TagId, draft: TagDraft) -> Outcome<S> {
        let stored = self.load()?;
        let current = find_tag(&stored.tags, id)?;
        let tag = if current.is_system() {
            if normalize_name(&draft.name)? != current.name {
                return Err(TagError::SystemTag.into());
            }
            Tag::extra(&draft.color)?
        } else {
            Tag::create(draft, id)?
        };
        refuse_duplicate_name(&stored.tags, &tag.name, Some(id))?;
        self.save(Changes { tag_upserts: vec![tag], ..Changes::default() })
    }

    pub fn delete_tag(&mut self, id: TagId) -> Outcome<S> {
        let stored = self.load()?;
        if find_tag(&stored.tags, id)?.is_system() {
            return Err(TagError::SystemTag.into());
        }
        let untagged = stored
            .tasks
            .into_iter()
            .filter(|t| t.tags.contains(&id))
            .map(|mut t| {
                t.tags.remove(&id);
                t
            })
            .collect();
        self.save(Changes { upserts: untagged, tag_deletes: vec![id], ..Changes::default() })
    }

    fn change_status(
        &mut self,
        id: TaskId,
        transition: impl FnOnce(&mut Task) -> Result<(), TransitionError>,
    ) -> Outcome<S> {
        let mut task = find(&self.load()?.tasks, id)?;
        transition(&mut task)?;
        self.save(Changes { upserts: vec![task], ..Changes::default() })
    }

    fn save(&mut self, changes: Changes) -> Outcome<S> {
        self.store.commit(changes).map_err(LibraryError::Storage)?;
        let saved = self.store.load().map_err(LibraryError::SavedButNotReloaded)?;
        Ok(snapshot(&saved.tasks, &saved.tags))
    }

    fn load(&self) -> Result<Stored, LibraryError<S::Error>> {
        self.store.load().map_err(LibraryError::Storage)
    }
}

fn find_tag<E>(tags: &[Tag], id: TagId) -> Result<Tag, LibraryError<E>> {
    tags.iter().find(|t| t.id == id).cloned().ok_or(LibraryError::Tag(TagError::NotFound(id)))
}

fn find<E>(tasks: &[Task], id: TaskId) -> Result<Task, LibraryError<E>> {
    tasks.iter().find(|t| t.id == id).cloned().ok_or(LibraryError::NotFound(id))
}

impl<E: fmt::Display> fmt::Display for LibraryError<E> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Validation(e) => e.fmt(f),
            Self::Tag(e) => e.fmt(f),
            Self::Transition(e) => e.fmt(f),
            Self::Graph(e) => e.fmt(f),
            Self::NotFound(_) => write!(f, "Essa tarefa não existe mais."),
            Self::Storage(e) => write!(f, "Não foi possível acessar os dados: {e}"),
            Self::SavedButNotReloaded(e) => write!(f, "A alteração foi gravada, mas não foi possível recarregar os dados: {e}"),
        }
    }
}

impl<E: std::error::Error + 'static> std::error::Error for LibraryError<E> {}
