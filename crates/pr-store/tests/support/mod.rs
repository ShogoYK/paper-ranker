use std::path::PathBuf;

pub fn db_path(dir: &tempfile::TempDir) -> PathBuf {
    dir.path().join("paper-ranker.db")
}
