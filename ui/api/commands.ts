import { invoke, type InvokeArgs } from "@tauri-apps/api/core";
import type { BackupSummary, CommandError, Snapshot, TagDraft, TagId, TaskDraft, TaskId } from "./types";

function isCommandError(reason: unknown): reason is CommandError {
  return typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string";
}

function call<T>(command: string, args?: InvokeArgs): Promise<T> {
  return invoke<T>(command, args).catch((reason: unknown) => {
    throw isCommandError(reason) ? reason : ({ message: String(reason) } satisfies CommandError);
  });
}

export const commands = {
  getSnapshot: () => call<Snapshot>("get_snapshot"),
  createTask: (draft: TaskDraft) => call<Snapshot>("create_task", { draft }),
  updateTask: (id: TaskId, draft: TaskDraft) => call<Snapshot>("update_task", { id, draft }),
  pickArticle: () => call<string | null>("pick_article"),
  openArticle: (id: TaskId) => call<null>("open_article", { id }),
  startTask: (id: TaskId) => call<Snapshot>("start_task", { id }),
  pauseTask: (id: TaskId) => call<Snapshot>("pause_task", { id }),
  completeTask: (id: TaskId) => call<Snapshot>("complete_task", { id }),
  reopenTask: (id: TaskId) => call<Snapshot>("reopen_task", { id }),
  deleteTask: (id: TaskId) => call<Snapshot>("delete_task", { id }),
  createTag: (draft: TagDraft) => call<Snapshot>("create_tag", { draft }),
  updateTag: (id: TagId, draft: TagDraft) => call<Snapshot>("update_tag", { id, draft }),
  deleteTag: (id: TagId) => call<Snapshot>("delete_tag", { id }),
  exportBackup: () => call<string | null>("export_backup"),
  inspectBackup: () => call<BackupSummary | null>("inspect_backup"),
  importBackup: () => call<Snapshot>("import_backup"),
  cancelImport: () => call<null>("cancel_import"),
  damagedDatabase: () => call<string | null>("damaged_database"),
  setAsideDamagedDatabase: () => call<Snapshot>("set_aside_damaged_database"),
};
