use crate::tag::{Tag, TagId};
use crate::task::{Task, TaskId};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Stored {
    pub tasks: Vec<Task>,
    pub tags: Vec<Tag>,
}

#[derive(Clone, Debug, Default)]
pub struct Changes {
    pub tag_upserts: Vec<Tag>,
    pub upserts: Vec<Task>,
    pub deletes: Vec<TaskId>,
    pub tag_deletes: Vec<TagId>,
}

pub trait Store {
    type Error: std::error::Error + Send + Sync + 'static;

    fn load(&self) -> Result<Stored, Self::Error>;

    fn commit(&mut self, changes: Changes) -> Result<(), Self::Error>;
}
