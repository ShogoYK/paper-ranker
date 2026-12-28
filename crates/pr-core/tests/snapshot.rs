use std::collections::HashSet;

use pr_core::testing::*;
use pr_core::*;

#[test]
fn in_progress_is_pinned_apart_including_extras() {
    let mut low = make(draft("Livro Y", 1, 1), 0);
    low.start().unwrap();
    let mut foucault = make(extra("Foucault", 1, 3), 1);
    foucault.start().unwrap();
    let s = snapshot(&[low, foucault, make(draft("Artigo 1", 5, 5), 2)], &[]);
    assert_eq!(titles(&s.in_progress), ["Foucault", "Livro Y"]);
    assert_eq!(titles(&s.queue), ["Artigo 1"]);
}

#[test]
fn in_progress_task_still_passes_inheritance_to_its_prerequisites() {
    let p = make(draft("Base", 1, 1), 0);
    let mut d = make(TaskDraft { prerequisites: [p.id].into(), ..draft("Livro", 5, 5) }, 1);
    d.start().unwrap();
    let s = snapshot(&[p, d.clone()], &[]);
    assert_eq!(s.queue[0].effective.urgency_source, Some(d.id));
}

#[test]
fn extras_live_in_their_own_section_by_importance_then_creation() {
    let tasks = [make(extra("I2", 5, 2), 0), make(extra("I4 antiga", 1, 4), 1), make(extra("I4 nova", 1, 4), 2)];
    let s = snapshot(&tasks, &[]);
    assert_eq!(titles(&s.extras), ["I4 antiga", "I4 nova", "I2"]);
    assert!(s.queue.is_empty());
}

#[test]
fn extra_that_unlocks_a_main_task_joins_the_queue() {
    let base = make(extra("Base", 1, 1), 0);
    let main = make(TaskDraft { prerequisites: [base.id].into(), ..draft("Artigo", 3, 4) }, 1);
    let s = snapshot(&[base, main], &[]);
    assert_eq!(titles(&s.queue), ["Base", "Artigo"]);
    assert!(s.extras.is_empty());
}

#[test]
fn extra_that_unlocks_a_main_task_through_another_extra_joins_the_queue() {
    let first = make(extra("Primeiro", 1, 1), 0);
    let second = make(TaskDraft { prerequisites: [first.id].into(), ..extra("Segundo", 1, 1) }, 1);
    let main = make(TaskDraft { prerequisites: [second.id].into(), ..draft("Artigo", 3, 4) }, 2);
    let s = snapshot(&[first, second, main], &[]);
    assert_eq!(titles(&s.queue), ["Primeiro", "Segundo", "Artigo"]);
}

#[test]
fn extra_that_only_unlocks_extras_or_done_tasks_stays_in_extras() {
    let base = make(extra("Base", 1, 1), 0);
    let other = make(TaskDraft { prerequisites: [base.id].into(), ..extra("Outro extra", 1, 2) }, 1);
    let lonely = make(extra("Solta", 1, 1), 2);
    let mut finished = make(TaskDraft { prerequisites: [lonely.id].into(), ..draft("Feita", 5, 5) }, 3);
    finished.complete(at(9)).unwrap();
    let s = snapshot(&[base, other, lonely, finished], &[]);
    assert!(s.queue.is_empty());
    assert_eq!(titles(&s.extras), ["Base", "Outro extra", "Solta"]);
}

#[test]
fn done_tasks_leave_the_queue_newest_first() {
    let mut first = make(draft("Primeira", 5, 5), 0);
    first.complete(at(10)).unwrap();
    let mut second = make(draft("Segunda", 1, 1), 1);
    second.complete(at(20)).unwrap();
    let s = snapshot(&[first, second, make(draft("Aberta", 1, 1), 2)], &[]);
    assert_eq!(titles(&s.done), ["Segunda", "Primeira"]);
    assert_eq!(titles(&s.queue), ["Aberta"]);
}

#[test]
fn queue_position_is_one_based_and_only_in_queue() {
    let mut running = make(draft("Rodando", 1, 1), 0);
    running.start().unwrap();
    let mut finished = make(draft("Feita", 1, 1), 1);
    finished.complete(at(5)).unwrap();
    let s = snapshot(&[running, finished, make(extra("Extra", 1, 1), 2), make(draft("A", 1, 5), 3), make(draft("B", 1, 4), 4)], &[]);
    assert_eq!(s.queue.iter().map(|r| r.queue_position).collect::<Vec<_>>(), [Some(1), Some(2)]);
    for other in s.in_progress.iter().chain(&s.extras).chain(&s.done) {
        assert_eq!(other.queue_position, None);
    }
}

#[test]
fn every_task_appears_in_exactly_one_section() {
    let base = make(extra("Base", 1, 1), 0);
    let mut running = make(TaskDraft { prerequisites: [base.id].into(), ..draft("Rodando", 3, 3) }, 1);
    running.start().unwrap();
    let mut finished = make(draft("Feita", 1, 1), 2);
    finished.complete(at(5)).unwrap();
    let tasks = vec![base, running, finished, make(extra("Extra", 1, 1), 3), make(draft("A", 5, 5), 4)];
    let s = snapshot(&tasks, &[]);
    let all: Vec<TaskId> = s.in_progress.iter().chain(&s.queue).chain(&s.extras).chain(&s.done).map(|r| r.task.id).collect();
    assert_eq!(all.len(), tasks.len());
    assert_eq!(all.iter().collect::<HashSet<_>>(), tasks.iter().map(|t| &t.id).collect::<HashSet<_>>());
}

#[test]
fn snapshot_serializes_in_camel_case() {
    let json = serde_json::to_value(snapshot(&[make(TaskDraft { pages: Some(2), ..draft("A", 1, 1) }, 0)], &[])).unwrap();
    assert!(json.get("inProgress").is_some());
    assert_eq!(json["queue"][0]["queuePosition"], 1);
    assert!(json["queue"][0].get("estimatedMinutes").is_none());
    assert_eq!(json["queue"][0]["task"]["minutes"], serde_json::Value::Null);
    assert_eq!(json["queue"][0]["effective"]["urgency"], 1);
}

#[test]
fn monday_scenario_produces_the_expected_order() {
    let mut tasks = monday();
    tasks.reverse();
    let s = snapshot(&tasks, &[]);
    assert_eq!(titles(&s.queue), ["Artigo paralelo 1", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
    let first = &s.queue[0];
    assert_eq!((first.effective.urgency.value(), first.effective.urgency_source, first.task.minutes), (5, Some(id_of(&s, "Artigo 1")), None));
}

#[test]
fn each_task_carries_the_actions_it_allows() {
    let mut running = make(draft("Rodando", 1, 1), 0);
    running.start().unwrap();
    let json = serde_json::to_value(snapshot(&[running, make(draft("Parada", 1, 1), 1)], &[])).unwrap();
    assert_eq!(json["inProgress"][0]["actions"], serde_json::json!(["pause", "complete"]));
    assert_eq!(json["queue"][0]["actions"], serde_json::json!(["start", "complete"]));
}

#[test]
fn the_snapshot_carries_the_tags_it_was_given() {
    let user_tag = |name| Tag::create(tag(name, "#8CC5A3"), TagId::new()).unwrap();
    let tags = [vec![user_tag("Teoria")], extra_tag_only(), vec![user_tag("Metodologia")]].concat();
    assert_eq!(snapshot(&[], &tags).tags, tags);
}

#[test]
fn each_task_carries_the_tasks_its_deletion_affects_in_the_order_they_are_shown() {
    let base = make(draft("Base", 1, 1), 0);
    let depending = |title, offset| make(TaskDraft { prerequisites: [base.id].into(), ..draft(title, 1, 1) }, offset);
    let mut finished = depending("Feita", 1);
    finished.complete(at(5)).unwrap();
    let queued = depending("Na fila", 2);
    let mut running = depending("Rodando", 3);
    running.start().unwrap();
    let expected = vec![running.id, queued.id, finished.id];
    let s = snapshot(&[base.clone(), finished, queued, running, make(draft("Solta", 1, 1), 4)], &[]);
    let affected_by_deleting = |title: &str| s.in_progress.iter().chain(&s.queue).chain(&s.done).find(|r| r.task.title == title).unwrap().affected_by_deletion.clone();
    assert_eq!(affected_by_deleting("Base"), expected);
    assert!(affected_by_deleting("Solta").is_empty());
}
