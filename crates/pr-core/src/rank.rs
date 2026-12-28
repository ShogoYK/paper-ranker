use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};

use crate::snapshot::RankedTask;
use crate::task::{Task, TaskId, Urgency};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Criterion {
    ImmediateFirst,
    Importance,
    Urgency,
    Deadline,
    EstimatedTime,
    CreatedAt,
}

pub(crate) const DEFAULT_CRITERIA: &[Criterion] = &[
    Criterion::ImmediateFirst,
    Criterion::Importance,
    Criterion::Urgency,
    Criterion::Deadline,
    Criterion::EstimatedTime,
    Criterion::CreatedAt,
];

pub(crate) const EXTRAS_CRITERIA: &[Criterion] = &[Criterion::Importance, Criterion::CreatedAt];

impl Criterion {
    fn compare(self, a: &RankedTask, b: &RankedTask) -> Ordering {
        match self {
            Self::ImmediateFirst => is_immediate(b).cmp(&is_immediate(a)),
            Self::Importance => b.effective.importance.cmp(&a.effective.importance),
            Self::Urgency => b.effective.urgency.cmp(&a.effective.urgency),
            Self::Deadline => missing_last(a.task.deadline, b.task.deadline),
            Self::EstimatedTime => missing_last(a.task.minutes, b.task.minutes),
            Self::CreatedAt => a.task.created_at.cmp(&b.task.created_at),
        }
    }
}

fn is_immediate(r: &RankedTask) -> bool {
    r.effective.urgency == Urgency::Immediate
}

fn missing_last<T: Ord>(a: Option<T>, b: Option<T>) -> Ordering {
    match (a, b) {
        (Some(a), Some(b)) => a.cmp(&b),
        (Some(_), None) => Ordering::Less,
        (None, Some(_)) => Ordering::Greater,
        (None, None) => Ordering::Equal,
    }
}

pub(crate) fn sort_by_criteria(items: &mut [RankedTask], criteria: &[Criterion]) {
    items.sort_by(|a, b| {
        criteria
            .iter()
            .map(|c| c.compare(a, b))
            .find(|o| o.is_ne())
            .unwrap_or_else(|| a.task.id.cmp(&b.task.id))
    });
}

pub(crate) fn order_with_prerequisites_first(
    mut pending: Vec<RankedTask>,
    criteria: &[Criterion],
    tasks: &[Task],
) -> Vec<RankedTask> {
    sort_by_criteria(&mut pending, criteria);
    let rank: HashMap<TaskId, usize> = pending.iter().enumerate().map(|(i, r)| (r.task.id, i)).collect();
    let active: HashMap<TaskId, &Task> = tasks.iter().filter(|t| t.is_active()).map(|t| (t.id, t)).collect();
    let mut placement = Placement { rank: &rank, active: &active, visited: HashSet::new(), order: Vec::with_capacity(pending.len()) };
    for ranked in &pending {
        placement.place(ranked.task.id);
    }
    let mut slots: Vec<Option<RankedTask>> = pending.into_iter().map(Some).collect();
    placement.order.into_iter().filter_map(|i| slots[i].take()).collect()
}

struct Placement<'a> {
    rank: &'a HashMap<TaskId, usize>,
    active: &'a HashMap<TaskId, &'a Task>,
    visited: HashSet<TaskId>,
    order: Vec<usize>,
}

impl Placement<'_> {
    fn place(&mut self, id: TaskId) {
        if !self.visited.insert(id) {
            return;
        }
        let Some(task) = self.active.get(&id) else { return };
        let mut prerequisites: Vec<TaskId> = task.prerequisites.iter().copied().collect();
        prerequisites.sort_by_key(|p| self.rank.get(p).copied().unwrap_or(usize::MAX));
        for prerequisite in prerequisites {
            self.place(prerequisite);
        }
        if let Some(index) = self.rank.get(&id) {
            self.order.push(*index);
        }
    }
}
