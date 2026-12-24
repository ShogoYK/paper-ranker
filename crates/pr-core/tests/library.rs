use pr_core::testing::*;
use pr_core::*;

fn library() -> (Library<MemoryStore>, MemoryStore) {
    let store = MemoryStore::default();
    (Library::new(store.clone()), store)
}

fn commits(store: &MemoryStore) -> usize {
    store.state.borrow().commits
}

#[test]
fn create_persists_and_returns_the_new_snapshot() {
    let (mut lib, store) = library();
    let s = lib.create(draft("Artigo 1", 5, 4), at(0)).unwrap();
    assert_eq!(titles(&s.queue), ["Artigo 1"]);
    assert_eq!(s.queue[0].task.created_at, at(0));
    assert_eq!(store.state.borrow().tasks.len(), 1);
    assert_eq!(lib.snapshot().unwrap(), s);
}

#[test]
fn invalid_draft_writes_nothing() {
    let (mut lib, store) = library();
    assert!(matches!(lib.create(draft("  ", 1, 1), at(0)), Err(LibraryError::Validation(ValidationError::EmptyTitle))));
    assert_eq!(commits(&store), 0);
}

#[test]
fn create_with_unknown_prerequisite_is_refused() {
    let (mut lib, store) = library();
    let ghost = TaskId::new();
    let result = lib.create(TaskDraft { prerequisites: [ghost].into(), ..draft("A", 1, 1) }, at(0));
    assert!(matches!(result, Err(LibraryError::Graph(GraphError::UnknownPrerequisite(id))) if id == ghost));
    assert_eq!(commits(&store), 0);
}

#[test]
fn update_that_creates_a_cycle_is_refused_and_writes_nothing() {
    let (mut lib, store) = library();
    let a = only_id(&lib.create(draft("A", 1, 1), at(0)).unwrap());
    let before = lib.create(TaskDraft { prerequisites: [a].into(), ..draft("B", 1, 1) }, at(1)).unwrap();
    let b = id_of(&before, "B");
    let result = lib.update(a, TaskDraft { prerequisites: [b].into(), ..draft("A", 1, 1) });
    assert!(matches!(result, Err(LibraryError::Graph(GraphError::Cycle(_)))));
    assert_eq!(commits(&store), 2);
    assert_eq!(lib.snapshot().unwrap(), before);
}

#[test]
fn update_keeps_status_and_creation_date() {
    let (mut lib, _) = library();
    let id = only_id(&lib.create(draft("Livro", 1, 1), at(3)).unwrap());
    lib.start(id).unwrap();
    let s = lib.update(id, draft("Livro revisado", 3, 2)).unwrap();
    assert_eq!(titles(&s.in_progress), ["Livro revisado"]);
    assert_eq!(s.in_progress[0].task.created_at, at(3));
    assert_eq!(s.in_progress[0].task.id, id);
}

#[test]
fn status_actions_move_the_task_between_sections() {
    let (mut lib, _) = library();
    let id = only_id(&lib.create(draft("T", 1, 1), at(0)).unwrap());
    assert_eq!(titles(&lib.start(id).unwrap().in_progress), ["T"]);
    assert_eq!(titles(&lib.pause(id).unwrap().queue), ["T"]);
    let done = lib.complete(id, at(9)).unwrap();
    assert_eq!((titles(&done.done), done.done[0].task.completed_at), (vec!["T"], Some(at(9))));
    assert!(done.queue.is_empty());
    let reopened = lib.reopen(id).unwrap();
    assert_eq!((titles(&reopened.queue), reopened.queue[0].task.completed_at), (vec!["T"], None));
}

#[test]
fn invalid_transition_is_refused_and_writes_nothing() {
    let (mut lib, store) = library();
    let id = only_id(&lib.create(draft("T", 1, 1), at(0)).unwrap());
    assert!(matches!(lib.pause(id), Err(LibraryError::Transition(TransitionError { action: Action::Pause, .. }))));
    assert_eq!(commits(&store), 1);
}

#[test]
fn task_returns_the_stored_task_without_writing() {
    let (mut lib, store) = library();
    let s = lib.create(draft("Artigo 1", 5, 4), at(0)).unwrap();
    let stored = s.queue[0].task.clone();
    assert_eq!(lib.task(stored.id).unwrap(), stored);
    assert_eq!(commits(&store), 1);
}

#[test]
fn unknown_id_is_not_found() {
    let (mut lib, store) = library();
    let ghost = TaskId::new();
    assert!(matches!(lib.start(ghost), Err(LibraryError::NotFound(id)) if id == ghost));
    assert!(matches!(lib.update(ghost, draft("x", 1, 1)), Err(LibraryError::NotFound(_))));
    assert!(matches!(lib.delete(ghost), Err(LibraryError::NotFound(_))));
    assert!(matches!(lib.task(ghost), Err(LibraryError::NotFound(id)) if id == ghost));
    assert_eq!(commits(&store), 0);
}

#[test]
fn delete_removes_the_task_and_its_references_so_dependents_stay_editable() {
    let (mut lib, _) = library();
    let base = only_id(&lib.create(draft("Base", 1, 1), at(0)).unwrap());
    let artigo = id_of(&lib.create(TaskDraft { prerequisites: [base].into(), ..draft("Artigo", 5, 4) }, at(1)).unwrap(), "Artigo");
    let s = lib.delete(base).unwrap();
    assert_eq!(titles(&s.queue), ["Artigo"]);
    assert!(s.queue[0].task.prerequisites.is_empty());
    assert!(lib.update(artigo, draft("Artigo revisado", 5, 4)).is_ok());
}

#[test]
fn storage_failure_is_reported_and_state_is_unchanged() {
    let (mut lib, store) = library();
    let before = lib.create(draft("Antiga", 1, 1), at(0)).unwrap();
    store.state.borrow_mut().fail_next_commit = true;
    assert!(matches!(lib.create(draft("Nova", 1, 1), at(1)), Err(LibraryError::Storage(MemoryError))));
    assert_eq!(lib.snapshot().unwrap(), before);
}

#[test]
fn library_errors_explain_in_portuguese() {
    assert_eq!(LibraryError::<MemoryError>::NotFound(TaskId::new()).to_string(), "Essa tarefa não existe mais.");
    assert_eq!(LibraryError::<MemoryError>::Validation(ValidationError::EmptyTitle).to_string(), "O título não pode ficar vazio.");
    assert_eq!(LibraryError::Storage(MemoryError).to_string(), "Não foi possível acessar os dados: falha simulada");
}

#[test]
fn a_save_whose_reload_fails_says_the_change_was_kept() {
    let (mut lib, store) = library();
    store.state.borrow_mut().fail_loads_after_next_commit = true;
    let err = lib.create(draft("Nova", 1, 1), at(0)).unwrap_err();
    assert!(matches!(err, LibraryError::SavedButNotReloaded(MemoryError)));
    assert_eq!(err.to_string(), "A alteração foi gravada, mas não foi possível recarregar os dados: falha simulada");
    store.heal();
    assert_eq!(titles(&lib.snapshot().unwrap().queue), ["Nova"]);
}

fn library_with(tasks: Vec<Task>) -> (Library<MemoryStore>, MemoryStore) {
    let (lib, store) = library();
    store.state.borrow_mut().tasks = tasks;
    (lib, store)
}

fn stored_by_id(store: &MemoryStore) -> Vec<Task> {
    let mut tasks = store.state.borrow().tasks.clone();
    tasks.sort_by_key(|t| t.id);
    tasks
}

#[test]
fn export_carries_every_task_and_the_time() {
    let (lib, _) = library_with(every_field());
    let backup = lib.export(at(60)).unwrap();
    assert_eq!(backup.exported_at, at(60));
    assert_eq!(backup.tasks.len(), 8);
}

#[test]
fn export_then_wipe_then_import_restores_the_same_snapshot() {
    let (mut lib, store) = library_with(every_field());
    let before = lib.snapshot().unwrap();
    let stored_before = stored_by_id(&store);
    let backup = lib.export(at(60)).unwrap();
    for task in every_field() {
        lib.delete(task.id).unwrap();
    }
    assert!(store.state.borrow().tasks.is_empty());
    assert_eq!(lib.import(backup).unwrap(), before);
    assert_eq!(stored_by_id(&store), stored_before);
}

#[test]
fn reimporting_the_current_data_changes_nothing() {
    let (mut lib, store) = library_with(every_field());
    let before = lib.snapshot().unwrap();
    let stored_before = stored_by_id(&store);
    let backup = lib.export(at(60)).unwrap();
    assert_eq!(lib.import(backup).unwrap(), before);
    assert_eq!(stored_by_id(&store), stored_before);
}

#[test]
fn import_replaces_tasks_that_are_not_in_the_backup() {
    let (mut lib, _) = library_with(monday());
    let foucault = every_field().into_iter().find(|t| t.title == "Curiosidade Foucault").unwrap();
    let s = lib.import(Backup { exported_at: at(60), tags: vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()], tasks: vec![foucault] }).unwrap();
    assert!(s.queue.is_empty());
    assert_eq!(titles(&s.extras), ["Curiosidade Foucault"]);
}

#[test]
fn import_keeps_an_article_outside_the_rule_and_opening_still_refuses_it() {
    let mut foucault = every_field().into_iter().find(|t| t.title == "Curiosidade Foucault").unwrap();
    foucault.article = Some(r"C:\virus.exe".to_string());
    let json = Backup { exported_at: at(60), tags: vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()], tasks: vec![foucault] }.to_json();
    let (mut library, _) = library_with(vec![]);
    library.import(Backup::parse(&json).unwrap()).unwrap();
    let tasks = library.export(at(61)).unwrap().tasks;
    assert_eq!(tasks[0].article.as_deref(), Some(r"C:\virus.exe"));
    assert_eq!(classify_article(tasks[0].article.as_deref().unwrap()), Err(ArticleError::UnsupportedType));
}

#[test]
fn import_is_a_single_commit() {
    let (mut lib, store) = library_with(monday());
    lib.import(Backup { exported_at: at(60), tags: vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()], tasks: every_field() }).unwrap();
    assert_eq!(commits(&store), 1);
}

#[test]
fn failed_import_commit_keeps_current_data() {
    let (mut lib, store) = library_with(monday());
    let stored_before = stored_by_id(&store);
    store.state.borrow_mut().fail_next_commit = true;
    let result = lib.import(Backup { exported_at: at(60), tags: vec![Tag::extra(EXTRA_TAG_COLOR).unwrap()], tasks: every_field() });
    assert!(matches!(result, Err(LibraryError::Storage(MemoryError))));
    assert_eq!(stored_by_id(&store), stored_before);
}
