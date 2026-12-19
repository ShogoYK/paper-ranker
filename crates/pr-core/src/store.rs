use crate::task::{Task, TaskId};

#[derive(Clone, Debug, Default)]
pub struct Changes {
    pub upserts: Vec<Task>,
    pub deletes: Vec<TaskId>,
}

pub trait Store {
    type Error: std::error::Error + Send + Sync + 'static;

    fn load(&self) -> Result<Vec<Task>, Self::Error>;

    fn commit(&mut self, changes: Changes) -> Result<(), Self::Error>;
}
