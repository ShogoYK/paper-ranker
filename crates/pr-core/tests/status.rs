mod support;
use support::*;

#[test]
fn full_lifecycle() {
    let mut t = make(draft("t", 1, 1), 0);
    t.start().unwrap();
    assert_eq!(t.status, Status::InProgress);
    t.pause().unwrap();
    assert_eq!(t.status, Status::Pending);
    t.start().unwrap();
    t.complete(at(30)).unwrap();
    assert_eq!((t.status, t.completed_at), (Status::Done, Some(at(30))));
    t.reopen().unwrap();
    assert_eq!((t.status, t.completed_at), (Status::Pending, None));
}

#[test]
fn pending_task_can_be_completed_directly() {
    let mut t = make(draft("t", 1, 1), 0);
    t.complete(at(5)).unwrap();
    assert_eq!((t.status, t.completed_at), (Status::Done, Some(at(5))));
}

#[test]
fn invalid_transitions_are_rejected_without_change() {
    let mut pending = make(draft("t", 1, 1), 0);
    assert_eq!(pending.pause().unwrap_err(), TransitionError { from: Status::Pending, action: Action::Pause });
    assert_eq!(pending.reopen().unwrap_err().action, Action::Reopen);
    let mut in_progress = make(draft("t", 1, 1), 0);
    in_progress.start().unwrap();
    assert_eq!(in_progress.start().unwrap_err(), TransitionError { from: Status::InProgress, action: Action::Start });
    let mut done = make(draft("t", 1, 1), 0);
    done.complete(at(1)).unwrap();
    let before = done.clone();
    assert_eq!(done.start().unwrap_err().from, Status::Done);
    assert_eq!(done.pause().unwrap_err().action, Action::Pause);
    assert_eq!(done.complete(at(2)).unwrap_err().action, Action::Complete);
    assert_eq!(done, before);
}

#[test]
fn transition_error_explains_in_portuguese() {
    let err = TransitionError { from: Status::Done, action: Action::Start };
    assert_eq!(err.to_string(), "Não é possível começar uma tarefa concluída.");
}
