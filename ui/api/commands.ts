import { invoke } from "@tauri-apps/api/core";
import type { BackupSummary, Snapshot, TaskDraft, TaskId } from "./types";

export const commands = {
  getSnapshot: () => invoke<Snapshot>("get_snapshot"),
  createTask: (draft: TaskDraft) => invoke<Snapshot>("create_task", { draft }),
  updateTask: (id: TaskId, draft: TaskDraft) => invoke<Snapshot>("update_task", { id, draft }),
  checkArticle: (text: string) => invoke<string | null>("check_article", { text }),
  pickArticle: () => invoke<string | null>("pick_article"),
  openArticle: (id: TaskId) => invoke<null>("open_article", { id }),
  estimateMinutes: (pages: number, difficulty: number | null) => invoke<number>("estimate_minutes", { pages, difficulty }),
  startTask: (id: TaskId) => invoke<Snapshot>("start_task", { id }),
  pauseTask: (id: TaskId) => invoke<Snapshot>("pause_task", { id }),
  completeTask: (id: TaskId) => invoke<Snapshot>("complete_task", { id }),
  reopenTask: (id: TaskId) => invoke<Snapshot>("reopen_task", { id }),
  deleteTask: (id: TaskId) => invoke<Snapshot>("delete_task", { id }),
  exportBackup: (path: string) => invoke<null>("export_backup", { path }),
  inspectBackup: (path: string) => invoke<BackupSummary>("inspect_backup", { path }),
  importBackup: (path: string) => invoke<Snapshot>("import_backup", { path }),
  damagedDatabase: () => invoke<string | null>("damaged_database"),
  setAsideDamagedDatabase: () => invoke<Snapshot>("set_aside_damaged_database"),
};
