CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    urgency INTEGER NOT NULL,
    importance INTEGER NOT NULL,
    pages INTEGER,
    difficulty INTEGER,
    minutes INTEGER,
    deadline TEXT,
    notes TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'inProgress', 'done')),
    created_at TEXT NOT NULL,
    completed_at TEXT
) STRICT;

CREATE TABLE tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    is_system INTEGER NOT NULL
) STRICT;

INSERT INTO tags (id, name, is_system) VALUES ('00000000-0000-0000-0000-000000000001', 'Conhecimento extra', 1);

CREATE TABLE task_tags (
    task_id TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags (id),
    PRIMARY KEY (task_id, tag_id)
) STRICT;

CREATE TABLE task_prerequisites (
    task_id TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    prerequisite_id TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    PRIMARY KEY (task_id, prerequisite_id)
) STRICT;
