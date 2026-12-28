use pr_core::testing::*;
use pr_core::*;

fn create(draft: TaskDraft) -> Result<Task, ValidationError> {
    Task::create(draft, TaskId::new(), at(0))
}

#[test]
fn minimal_task_is_pending_with_creation_time() {
    let t = make(draft("Artigo 1", 5, 4), 0);
    assert_eq!(t.status, Status::Pending);
    assert_eq!(t.created_at, at(0));
    assert_eq!(t.completed_at, None);
    assert!(!t.is_extra());
}

#[test]
fn title_is_trimmed_and_blank_title_is_rejected() {
    assert_eq!(make(draft("  Artigo 1  ", 1, 1), 0).title, "Artigo 1");
    assert_eq!(create(draft("   ", 1, 1)).unwrap_err(), ValidationError::EmptyTitle);
}

#[test]
fn urgency_accepts_only_one_three_five() {
    for ok in [1, 3, 5] {
        assert_eq!(create(draft("t", ok, 1)).unwrap().urgency.value(), ok);
    }
    for bad in [0, 2, 4, 6] {
        assert_eq!(create(draft("t", bad, 1)).unwrap_err(), ValidationError::InvalidUrgency(bad));
    }
}

#[test]
fn importance_accepts_one_to_five() {
    for ok in 1..=5 {
        assert_eq!(create(draft("t", 1, ok)).unwrap().importance.value(), ok);
    }
    for bad in [0, 6] {
        assert_eq!(create(draft("t", 1, bad)).unwrap_err(), ValidationError::InvalidImportance(bad));
    }
}

#[test]
fn difficulty_accepts_one_to_three() {
    let with = |difficulty| create(TaskDraft { difficulty: Some(difficulty), ..draft("t", 1, 1) });
    for ok in 1..=3 {
        assert_eq!(with(ok).unwrap().difficulty.map(Difficulty::value), Some(ok));
    }
    for bad in [0, 4] {
        assert_eq!(with(bad).unwrap_err(), ValidationError::InvalidDifficulty(bad));
    }
    assert_eq!(create(draft("t", 1, 1)).unwrap().difficulty, None);
}

#[test]
fn zero_pages_and_zero_minutes_are_rejected() {
    assert_eq!(create(TaskDraft { pages: Some(0), ..draft("t", 1, 1) }).unwrap_err(), ValidationError::ZeroPages);
    assert_eq!(create(TaskDraft { minutes: Some(0), ..draft("t", 1, 1) }).unwrap_err(), ValidationError::ZeroMinutes);
    let t = create(TaskDraft { pages: Some(1), minutes: Some(1), ..draft("t", 1, 1) }).unwrap();
    assert_eq!((t.pages, t.minutes), (Some(1), Some(1)));
    let empty = create(draft("t", 1, 1)).unwrap();
    assert_eq!((empty.pages, empty.minutes), (None, None));
}

#[test]
fn extra_tag_marks_task_as_extra() {
    let t = make(TaskDraft { tags: [TagId::EXTRA].into(), ..draft("Foucault", 1, 3) }, 0);
    assert!(t.is_extra());
}

#[test]
fn update_keeps_identity_status_and_dates_and_is_atomic_on_error() {
    let mut t = make(draft("Artigo 1", 1, 1), 0);
    let before = t.clone();
    t.update(draft("Artigo 1 revisado", 5, 4)).unwrap();
    assert_eq!((t.id, t.created_at, t.status), (before.id, before.created_at, before.status));
    assert_eq!((t.title.as_str(), t.urgency.value(), t.importance.value()), ("Artigo 1 revisado", 5, 4));
    let unchanged = t.clone();
    assert_eq!(t.update(draft("x", 2, 1)), Err(ValidationError::InvalidUrgency(2)));
    assert_eq!(t, unchanged);
}

#[test]
fn task_serializes_in_camel_case() {
    let json = serde_json::to_value(make(draft("t", 1, 1), 0)).unwrap();
    assert!(json.get("createdAt").is_some() && json.get("completedAt").is_some());
}

#[test]
fn validation_errors_explain_in_portuguese() {
    let cases = [
        (ValidationError::EmptyTitle, "O título não pode ficar vazio."),
        (ValidationError::InvalidUrgency(2), "Urgência deve ser 1, 3 ou 5 (recebido 2)."),
        (ValidationError::InvalidImportance(6), "Importância deve ser de 1 a 5 (recebido 6)."),
        (ValidationError::InvalidDifficulty(4), "Dificuldade deve ser de 1 a 3 (recebido 4)."),
        (ValidationError::ZeroPages, "O número de páginas deve ser maior que zero."),
        (ValidationError::ZeroMinutes, "O tempo estimado deve ser maior que zero."),
        (ValidationError::UnknownTag(TagId::new()), "Uma das etiquetas escolhidas não existe."),
        (ValidationError::CompletionMismatch, "A data de conclusão não combina com o status da tarefa."),
    ];
    for (error, message) in cases {
        assert_eq!(error.to_string(), message);
    }
    let article = ArticleError::UnsupportedType;
    assert_eq!(ValidationError::InvalidArticle(article).to_string(), article.to_string());
}
