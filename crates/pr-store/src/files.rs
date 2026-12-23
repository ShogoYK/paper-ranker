use std::ffi::OsString;
use std::path::{Path, PathBuf};

use chrono::{DateTime, Local, Utc};

pub fn file_stamp(now: DateTime<Utc>) -> String {
    now.with_timezone(&Local).format("%Y%m%d-%H%M%S-%3f").to_string()
}

pub fn sibling_with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name = OsString::from(path.as_os_str());
    name.push(suffix);
    PathBuf::from(name)
}
