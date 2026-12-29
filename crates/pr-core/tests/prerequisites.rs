use pr_core::testing::*;
use pr_core::*;

#[test]
fn self_reference_is_rejected() {
    let mut a = make(draft("A", 1, 1), 0);
    a.prerequisites.insert(a.id);
    assert_eq!(validate_prerequisites(&[], &a), Err(GraphError::SelfReference));
}

#[test]
fn unknown_prerequisite_is_rejected() {
    let ghost = TaskId::new();
    let a = make(TaskDraft { prerequisites: [ghost].into(), ..draft("A", 1, 1) }, 0);
    assert_eq!(validate_prerequisites(&[], &a), Err(GraphError::UnknownPrerequisite(ghost)));
}

#[test]
fn editing_a_task_into_a_cycle_is_rejected() {
    let b = make(draft("B", 1, 1), 0);
    let a = make(TaskDraft { prerequisites: [b.id].into(), ..draft("A", 1, 1) }, 1);
    let mut b_edit = b.clone();
    b_edit.prerequisites.insert(a.id);
    assert_eq!(validate_prerequisites(&[a.clone(), b], &b_edit), Err(GraphError::Cycle(vec![b_edit.id, a.id, b_edit.id])));
}

#[test]
fn indirect_cycle_is_rejected() {
    let c = make(draft("C", 1, 1), 0);
    let b = make(TaskDraft { prerequisites: [c.id].into(), ..draft("B", 1, 1) }, 1);
    let a = make(TaskDraft { prerequisites: [b.id].into(), ..draft("A", 1, 1) }, 2);
    let mut c_edit = c.clone();
    c_edit.prerequisites.insert(a.id);
    assert_eq!(
        validate_prerequisites(&[a.clone(), b.clone(), c], &c_edit),
        Err(GraphError::Cycle(vec![c_edit.id, a.id, b.id, c_edit.id]))
    );
}

#[test]
fn valid_chain_and_done_prerequisite_are_accepted() {
    let mut done = make(draft("Feito", 1, 1), 0);
    done.complete(at(5)).unwrap();
    let c = make(draft("C", 1, 1), 1);
    let b = make(TaskDraft { prerequisites: [c.id].into(), ..draft("B", 1, 1) }, 1);
    let a = make(TaskDraft { prerequisites: [b.id, c.id, done.id].into(), ..draft("A", 1, 1) }, 2);
    assert_eq!(validate_prerequisites(&[done, b, c], &a), Ok(()));
}

#[test]
fn graph_errors_explain_in_portuguese() {
    assert_eq!(GraphError::SelfReference.to_string(), "Uma tarefa não pode ser pré-requisito dela mesma.");
    assert_eq!(GraphError::UnknownPrerequisite(TaskId::new()).to_string(), "Um dos pré-requisitos escolhidos não existe mais.");
    assert_eq!(GraphError::Cycle(vec![]).to_string(), "Esses pré-requisitos criariam uma dependência circular.");
}
