use crate::task::{Difficulty, Task};

impl Difficulty {
    pub fn minutes_per_page(self) -> u32 {
        match self {
            Self::Simple => 3,
            Self::Normal => 5,
            Self::Dense => 8,
        }
    }
}

pub fn estimated_minutes(task: &Task) -> Option<u32> {
    task.minutes.or_else(|| {
        let rate = task.difficulty.unwrap_or(Difficulty::Normal).minutes_per_page();
        task.pages.map(|pages| pages.saturating_mul(rate))
    })
}
