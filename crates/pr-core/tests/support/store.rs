use std::cell::RefCell;
use std::fmt;
use std::rc::Rc;

use pr_core::{Changes, Store, Task};

#[derive(Default)]
pub struct MemoryState {
    pub tasks: Vec<Task>,
    pub commits: usize,
    pub fail_next_commit: bool,
}

#[derive(Clone, Default)]
pub struct MemoryStore {
    pub state: Rc<RefCell<MemoryState>>,
}

#[derive(Debug, PartialEq)]
pub struct MemoryError;

impl fmt::Display for MemoryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "falha simulada")
    }
}

impl std::error::Error for MemoryError {}

impl Store for MemoryStore {
    type Error = MemoryError;

    fn load(&self) -> Result<Vec<Task>, MemoryError> {
        Ok(self.state.borrow().tasks.clone())
    }

    fn commit(&mut self, changes: Changes) -> Result<(), MemoryError> {
        let mut state = self.state.borrow_mut();
        if std::mem::take(&mut state.fail_next_commit) {
            return Err(MemoryError);
        }
        state.tasks.retain(|t| !changes.deletes.contains(&t.id) && !changes.upserts.iter().any(|u| u.id == t.id));
        state.tasks.extend(changes.upserts);
        state.commits += 1;
        Ok(())
    }
}
