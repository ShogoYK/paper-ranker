import { invoke } from "@tauri-apps/api/core";
import type { BackupSummary, Snapshot, TagDraft, TagId, TaskDraft, TaskId } from "./types";

export const commands = {
  getSnapshot: () => invoke<Snapshot>("get_snapshot"),
  createTask: (draft: TaskDraft) => invoke<Snapshot>("create_task", { draft }),
  updateTask: (id: TaskId, draft: TaskDraft) => invoke<Snapshot>("update_task", { id, draft }),
  checkArticle: (text: string) => invoke<string | null>("check_article", { text }),
  pickArticle: () => invoke<string | null>("pick_article"),
  openArticle: (id: TaskId) => invoke<null>("open_article", { id }),
  startTask: (id: TaskId) => invoke<Snapshot>("start_task", { id }),
  pauseTask: (id: TaskId) => invoke<Snapshot>("pause_task", { id }),
  completeTask: (id: TaskId) => invoke<Snapshot>("complete_task", { id }),
  reopenTask: (id: TaskId) => invoke<Snapshot>("reopen_task", { id }),
  deleteTask: (id: TaskId) => invoke<Snapshot>("delete_task", { id }),
  createTag: (draft: TagDraft) => invoke<Snapshot>("create_tag", { draft }),
  updateTag: (id: TagId, draft: TagDraft) => invoke<Snapshot>("update_tag", { id, draft }),
  deleteTag: (id: TagId) => invoke<Snapshot>("delete_tag", { id }),
  exportBackup: () => invoke<string | null>("export_backup"),
  inspectBackup: () => invoke<BackupSummary | null>("inspect_backup"),
  importBackup: () => invoke<Snapshot>("import_backup"),
  cancelImport: () => invoke<null>("cancel_import"),
  damagedDatabase: () => invoke<string | null>("damaged_database"),
  setAsideDamagedDatabase: () => invoke<Snapshot>("set_aside_damaged_database"),
};
