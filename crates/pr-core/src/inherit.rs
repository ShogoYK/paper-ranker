use std::cmp::Reverse;
use std::collections::HashMap;

use serde::Serialize;

use crate::graph::{dependents_of, reachable_dependents};
use crate::task::{Importance, Task, TaskId, Urgency};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Effective {
    pub urgency: Urgency,
    pub urgency_source: Option<TaskId>,
    pub importance: Importance,
    pub importance_source: Option<TaskId>,
}

impl Effective {
    fn own(task: &Task) -> Self {
        Self { urgency: task.urgency, urgency_source: None, importance: task.importance, importance_source: None }
    }
}

pub fn effective_attributes(tasks: &[Task]) -> HashMap<TaskId, Effective> {
    let by_id: HashMap<TaskId, &Task> = tasks.iter().map(|t| (t.id, t)).collect();
    let dependents = dependents_of(tasks);
    tasks
        .iter()
        .map(|task| {
            let effective = if task.is_active() {
                let donors: Vec<&Task> = reachable_dependents(task.id, &dependents).iter().map(|id| by_id[id]).collect();
                inherited(task, &donors)
            } else {
                Effective::own(task)
            };
            (task.id, effective)
        })
        .collect()
}

fn inherited(task: &Task, donors: &[&Task]) -> Effective {
    let (urgency, urgency_source) = strongest(task.urgency, donors, |t| t.urgency);
    let (importance, importance_source) = strongest(task.importance, donors, |t| t.importance);
    Effective { urgency, urgency_source, importance, importance_source }
}

fn strongest<V: Ord + Copy>(own: V, donors: &[&Task], value: impl Fn(&Task) -> V) -> (V, Option<TaskId>) {
    donors
        .iter()
        .filter(|donor| value(donor) > own)
        .max_by_key(|donor| (value(donor), Reverse(donor.created_at), Reverse(donor.id)))
        .map_or((own, None), |donor| (value(donor), Some(donor.id)))
}
