use std::collections::{HashMap, HashSet, VecDeque};
use std::fmt;

use crate::task::{Task, TaskId};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum GraphError {
    SelfReference,
    UnknownPrerequisite(TaskId),
    Cycle(Vec<TaskId>),
}

pub fn validate_prerequisites(existing: &[Task], candidate: &Task) -> Result<(), GraphError> {
    if candidate.prerequisites.contains(&candidate.id) {
        return Err(GraphError::SelfReference);
    }
    let mut tasks_by_id: HashMap<TaskId, &Task> = existing.iter().map(|t| (t.id, t)).collect();
    tasks_by_id.insert(candidate.id, candidate);
    if let Some(unknown) = candidate.prerequisites.iter().find(|p| !tasks_by_id.contains_key(p)) {
        return Err(GraphError::UnknownPrerequisite(*unknown));
    }
    let mut path = vec![candidate.id];
    let mut visited = HashSet::new();
    if path_back_to(candidate.id, candidate, &tasks_by_id, &mut visited, &mut path) {
        Err(GraphError::Cycle(path))
    } else {
        Ok(())
    }
}

fn path_back_to(
    target: TaskId,
    from: &Task,
    tasks: &HashMap<TaskId, &Task>,
    visited: &mut HashSet<TaskId>,
    path: &mut Vec<TaskId>,
) -> bool {
    for prerequisite in &from.prerequisites {
        path.push(*prerequisite);
        if *prerequisite == target {
            return true;
        }
        if visited.insert(*prerequisite) {
            if let Some(next) = tasks.get(prerequisite) {
                if path_back_to(target, next, tasks, visited, path) {
                    return true;
                }
            }
        }
        path.pop();
    }
    false
}

impl fmt::Display for GraphError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::SelfReference => write!(f, "Uma tarefa não pode ser pré-requisito dela mesma."),
            Self::UnknownPrerequisite(_) => write!(f, "Um dos pré-requisitos escolhidos não existe mais."),
            Self::Cycle(_) => write!(f, "Esses pré-requisitos criariam uma dependência circular."),
        }
    }
}

impl std::error::Error for GraphError {}

pub(crate) fn affected_by_deleting<'a>(id: TaskId, tasks: impl IntoIterator<Item = &'a Task>) -> Vec<TaskId> {
    tasks.into_iter().filter(|t| t.prerequisites.contains(&id)).map(|t| t.id).collect()
}

pub(crate) fn dependents_of(tasks: &[Task]) -> HashMap<TaskId, Vec<TaskId>> {
    let active: HashSet<TaskId> = tasks.iter().filter(|t| t.is_active()).map(|t| t.id).collect();
    let mut dependents: HashMap<TaskId, Vec<TaskId>> = HashMap::new();
    for dependent in tasks.iter().filter(|t| t.is_active()) {
        for prerequisite in dependent.prerequisites.iter().filter(|p| active.contains(p)) {
            dependents.entry(*prerequisite).or_default().push(dependent.id);
        }
    }
    dependents
}

pub(crate) fn reachable_dependents(start: TaskId, dependents: &HashMap<TaskId, Vec<TaskId>>) -> Vec<TaskId> {
    let mut visited = HashSet::from([start]);
    let mut frontier = VecDeque::from([start]);
    let mut found = Vec::new();
    while let Some(current) = frontier.pop_front() {
        for dependent in dependents.get(&current).into_iter().flatten() {
            if visited.insert(*dependent) {
                frontier.push_back(*dependent);
                found.push(*dependent);
            }
        }
    }
    found
}
