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
