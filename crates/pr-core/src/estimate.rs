use crate::task::{Difficulty, Task, ValidationError};

impl Difficulty {
    pub fn minutes_per_page(self) -> u32 {
        match self {
            Self::Simple => 3,
            Self::Normal => 5,
            Self::Dense => 8,
        }
    }
}

fn from_pages(pages: u32, difficulty: Option<Difficulty>) -> u32 {
    pages.saturating_mul(difficulty.unwrap_or(Difficulty::Normal).minutes_per_page())
}

pub fn estimated_minutes(task: &Task) -> Option<u32> {
    task.minutes.or_else(|| task.pages.map(|pages| from_pages(pages, task.difficulty)))
}

pub fn page_estimate(pages: u32, difficulty: Option<u8>) -> Result<u32, ValidationError> {
    if pages == 0 {
        return Err(ValidationError::ZeroPages);
    }
    let difficulty = difficulty.map(Difficulty::try_from).transpose()?;
    Ok(from_pages(pages, difficulty))
}
