use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};

use serde::Serialize;

use crate::graph::{affected_by_deleting, dependents_of, reachable_dependents};
use crate::inherit::{effective_attributes, Effective};
use crate::rank::{order_with_prerequisites_first, sort_by_criteria, Criterion, DEFAULT_CRITERIA, EXTRAS_CRITERIA};
use crate::status::Action;
use crate::tag::Tag;
use crate::task::{Status, Task, TaskId};

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankedTask {
    pub task: Task,
    pub effective: Effective,
    pub queue_position: Option<u32>,
    pub actions: Vec<Action>,
    pub affected_by_deletion: Vec<TaskId>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub in_progress: Vec<RankedTask>,
    pub queue: Vec<RankedTask>,
    pub extras: Vec<RankedTask>,
    pub done: Vec<RankedTask>,
    pub tags: Vec<Tag>,
}

impl Snapshot {
    fn ranked(&self) -> impl Iterator<Item = &RankedTask> {
        self.in_progress.iter().chain(&self.queue).chain(&self.extras).chain(&self.done)
    }

    fn ranked_mut(&mut self) -> impl Iterator<Item = &mut RankedTask> {
        self.in_progress.iter_mut().chain(&mut self.queue).chain(&mut self.extras).chain(&mut self.done)
    }

    fn fill_affected_by_deletion(&mut self) {
        let affected: Vec<Vec<TaskId>> =
            self.ranked().map(|r| affected_by_deleting(r.task.id, self.ranked().map(|other| &other.task))).collect();
        for (ranked, affected) in self.ranked_mut().zip(affected) {
            ranked.affected_by_deletion = affected;
        }
    }
}

pub fn snapshot(tasks: &[Task], tags: &[Tag]) -> Snapshot {
    snapshot_with(tasks, tags, DEFAULT_CRITERIA)
}

pub(crate) fn snapshot_with(tasks: &[Task], tags: &[Tag], criteria: &[Criterion]) -> Snapshot {
    let effective = effective_attributes(tasks);
    let unlocks_main = extras_unlocking_main_tasks(tasks);
    let mut sections = Snapshot {
        in_progress: Vec::new(),
        queue: Vec::new(),
        extras: Vec::new(),
        done: Vec::new(),
        tags: tags.to_vec(),
    };
    for task in tasks {
        let ranked = RankedTask {
            task: task.clone(),
            effective: effective[&task.id],
            queue_position: None,
            actions: task.available_actions(),
            affected_by_deletion: Vec::new(),
        };
        let section = match task.status {
            Status::InProgress => &mut sections.in_progress,
            Status::Done => &mut sections.done,
            Status::Pending if task.is_extra() && !unlocks_main.contains(&task.id) => &mut sections.extras,
            Status::Pending => &mut sections.queue,
        };
        section.push(ranked);
    }
    sort_by_criteria(&mut sections.in_progress, criteria);
    sections.queue = order_with_prerequisites_first(sections.queue, criteria, tasks);
    for (position, ranked) in (1..).zip(sections.queue.iter_mut()) {
        ranked.queue_position = Some(position);
    }
    sections.extras = order_with_prerequisites_first(sections.extras, EXTRAS_CRITERIA, tasks);
    sections.done.sort_by_key(|r| (Reverse(r.task.completed_at), r.task.id));
    sections.fill_affected_by_deletion();
    sections
}

fn extras_unlocking_main_tasks(tasks: &[Task]) -> HashSet<TaskId> {
    let main_tasks: HashSet<TaskId> = tasks.iter().filter(|t| t.is_active() && !t.is_extra()).map(|t| t.id).collect();
    let dependents: HashMap<TaskId, Vec<TaskId>> = dependents_of(tasks);
    tasks
        .iter()
        .filter(|t| t.is_extra() && t.is_active())
        .filter(|t| reachable_dependents(t.id, &dependents).iter().any(|d| main_tasks.contains(d)))
        .map(|t| t.id)
        .collect()
}
