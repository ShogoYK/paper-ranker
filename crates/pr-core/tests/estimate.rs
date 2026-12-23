use pr_core::testing::*;
use pr_core::*;

#[test]
fn informed_minutes_win_over_pages() {
    let t = make(TaskDraft { minutes: Some(50), pages: Some(10), difficulty: Some(3), ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&t), Some(50));
}

#[test]
fn pages_times_rate_by_difficulty_with_normal_as_default() {
    let with = |difficulty| make(TaskDraft { pages: Some(10), difficulty, ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&with(Some(1))), Some(30));
    assert_eq!(estimated_minutes(&with(Some(2))), Some(50));
    assert_eq!(estimated_minutes(&with(Some(3))), Some(80));
    assert_eq!(estimated_minutes(&with(None)), Some(50));
}

#[test]
fn no_minutes_and_no_pages_means_no_estimate() {
    assert_eq!(estimated_minutes(&make(draft("t", 1, 1), 0)), None);
}

#[test]
fn absurd_page_count_saturates() {
    let t = make(TaskDraft { pages: Some(u32::MAX), difficulty: Some(3), ..draft("t", 1, 1) }, 0);
    assert_eq!(estimated_minutes(&t), Some(u32::MAX));
}

#[test]
fn page_estimate_uses_the_same_rate_as_a_saved_task() {
    assert_eq!(page_estimate(8, Some(2)), Ok(40));
    assert_eq!(page_estimate(8, None), Ok(40));
    assert_eq!(page_estimate(10, Some(3)), Ok(80));
    assert_eq!(page_estimate(10, Some(1)), Ok(30));
    assert_eq!(page_estimate(u32::MAX, Some(3)), Ok(u32::MAX));
    let saved = make(TaskDraft { pages: Some(12), difficulty: Some(3), ..draft("t", 1, 1) }, 0);
    assert_eq!(page_estimate(12, Some(3)).ok(), estimated_minutes(&saved));
}

#[test]
fn page_estimate_refuses_what_a_task_would_refuse() {
    assert_eq!(page_estimate(8, Some(7)), Err(ValidationError::InvalidDifficulty(7)));
    assert_eq!(page_estimate(0, Some(2)), Err(ValidationError::ZeroPages));
}
