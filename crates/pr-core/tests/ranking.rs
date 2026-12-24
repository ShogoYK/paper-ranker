use chrono::NaiveDate;
use pr_core::testing::*;
use pr_core::*;

fn queue(tasks: &[Task]) -> Vec<String> {
    titles(&snapshot(tasks).queue).into_iter().map(String::from).collect()
}

#[test]
fn immediate_urgency_always_on_top() {
    let tasks = [make(draft("A", 1, 5), 0), make(draft("B", 5, 1), 1)];
    assert_eq!(queue(&tasks), ["B", "A"]);
}

#[test]
fn below_immediate_importance_beats_urgency() {
    let tasks = [make(draft("U3 I4", 3, 4), 0), make(draft("U1 I5", 1, 5), 1)];
    assert_eq!(queue(&tasks), ["U1 I5", "U3 I4"]);
}

#[test]
fn same_importance_breaks_by_urgency() {
    let tasks = [make(draft("U1 I3", 1, 3), 0), make(draft("U3 I3", 3, 3), 1)];
    assert_eq!(queue(&tasks), ["U3 I3", "U1 I3"]);
}

#[test]
fn then_by_nearest_deadline_with_none_last() {
    let d = |s: &str| NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap();
    let tasks = [
        make(draft("Sem prazo", 1, 3), 0),
        make(TaskDraft { deadline: Some(d("2026-12-30")), ..draft("Quarta", 1, 3) }, 1),
        make(TaskDraft { deadline: Some(d("2026-12-25")), ..draft("Sexta", 1, 3) }, 2),
    ];
    assert_eq!(queue(&tasks), ["Sexta", "Quarta", "Sem prazo"]);
}

#[test]
fn then_by_shortest_informed_time_with_none_last() {
    let tasks = [
        make(draft("Sem tempo", 1, 3), 0),
        make(TaskDraft { minutes: Some(60), ..draft("Uma hora", 1, 3) }, 1),
        make(TaskDraft { minutes: Some(30), ..draft("Meia hora", 1, 3) }, 2),
    ];
    assert_eq!(queue(&tasks), ["Meia hora", "Uma hora", "Sem tempo"]);
}

#[test]
fn pages_and_difficulty_never_fill_in_the_time() {
    let tasks = [
        make(TaskDraft { pages: Some(1), difficulty: Some(1), ..draft("Só páginas", 1, 3) }, 0),
        make(TaskDraft { minutes: Some(500), ..draft("Tempo informado", 1, 3) }, 1),
    ];
    assert_eq!(queue(&tasks), ["Tempo informado", "Só páginas"]);
    assert_eq!(snapshot(&tasks).queue[1].task.minutes, None);
}

#[test]
fn then_by_oldest_creation() {
    let with_id = |title, id, minute| Task::create(draft(title, 1, 3), TaskId(uuid::Uuid::from_u128(id)), at(minute)).unwrap();
    let tasks = [with_id("Nova", 1, 5), with_id("Antiga", 2, 1)];
    assert_eq!(queue(&tasks), ["Antiga", "Nova"]);
}

#[test]
fn prerequisite_comes_before_dependent_even_when_criteria_prefer_dependent() {
    let p = make(draft("Paralelo", 1, 3), 0);
    let d = make(
        TaskDraft { prerequisites: [p.id].into(), deadline: Some(NaiveDate::from_ymd_opt(2026, 12, 25).unwrap()), ..draft("Artigo 1", 5, 4) },
        1,
    );
    assert_eq!(queue(&[d, p]), ["Paralelo", "Artigo 1"]);
}

#[test]
fn prerequisite_jumps_ahead_of_unrelated_tasks_through_inheritance() {
    let p = make(draft("Base", 1, 1), 0);
    let d = make(TaskDraft { prerequisites: [p.id].into(), ..draft("Principal", 1, 5) }, 1);
    let other = make(draft("Outra", 1, 4), 2);
    assert_eq!(queue(&[other, d, p]), ["Base", "Principal", "Outra"]);
}

#[test]
fn swapping_the_criteria_list_changes_the_order() {
    let tasks = [make(draft("U3 I4", 3, 4), 0), make(draft("U1 I5", 1, 5), 1)];
    let s = snapshot_with(&tasks, &[Criterion::Urgency, Criterion::Importance]);
    assert_eq!(titles(&s.queue), ["U3 I4", "U1 I5"]);
}

#[test]
fn default_criteria_are_the_spec_rule() {
    use Criterion::*;
    assert_eq!(DEFAULT_CRITERIA, [ImmediateFirst, Importance, Urgency, Deadline, EstimatedTime, CreatedAt]);
    assert_eq!(EXTRAS_CRITERIA, [Importance, CreatedAt]);
}

#[test]
fn unknown_prerequisite_is_ignored() {
    let ghost = TaskId::new();
    let tasks = [make(TaskDraft { prerequisites: [ghost].into(), ..draft("A", 1, 5) }, 0), make(draft("B", 1, 4), 1)];
    assert_eq!(queue(&tasks), ["A", "B"]);
}

#[test]
fn stored_cycle_still_returns_every_task() {
    let mut a = make(draft("A", 1, 1), 0);
    let mut b = make(draft("B", 3, 2), 1);
    a.prerequisites.insert(b.id);
    b.prerequisites.insert(a.id);
    let mut got = queue(&[a, b]);
    got.sort();
    assert_eq!(got, ["A", "B"]);
}

#[test]
fn dependent_keeps_its_rank_and_pulls_its_prerequisite_up_to_it() {
    let d = |day| NaiveDate::from_ymd_opt(2026, 12, day).unwrap();
    let p = make(draft("Paralelo", 1, 3), 0);
    let artigo = make(TaskDraft { prerequisites: [p.id].into(), deadline: Some(d(25)), ..draft("Artigo 1", 5, 4) }, 1);
    let z = make(TaskDraft { deadline: Some(d(26)), ..draft("Z", 5, 4) }, 2);
    assert_eq!(queue(&[z, artigo, p]), ["Paralelo", "Artigo 1", "Z"]);
}

#[test]
fn prerequisite_reached_through_an_in_progress_task_still_comes_first() {
    let base = make(draft("Base", 1, 1), 0);
    let mut middle = make(TaskDraft { prerequisites: [base.id].into(), ..draft("Meio", 1, 1) }, 1);
    middle.start().unwrap();
    let top = make(
        TaskDraft { prerequisites: [middle.id].into(), deadline: Some(NaiveDate::from_ymd_opt(2026, 12, 22).unwrap()), ..draft("Topo", 1, 5) },
        2,
    );
    assert_eq!(queue(&[top, middle, base]), ["Base", "Topo"]);
}
