import { invoke } from "@tauri-apps/api/core";
import type { Snapshot, TaskDraft, TaskId } from "./types";

export const commands = {
  getSnapshot: () => invoke<Snapshot>("get_snapshot"),
  createTask: (draft: TaskDraft) => invoke<Snapshot>("create_task", { draft }),
  updateTask: (id: TaskId, draft: TaskDraft) => invoke<Snapshot>("update_task", { id, draft }),
  startTask: (id: TaskId) => invoke<Snapshot>("start_task", { id }),
  pauseTask: (id: TaskId) => invoke<Snapshot>("pause_task", { id }),
  completeTask: (id: TaskId) => invoke<Snapshot>("complete_task", { id }),
  reopenTask: (id: TaskId) => invoke<Snapshot>("reopen_task", { id }),
  deleteTask: (id: TaskId) => invoke<Snapshot>("delete_task", { id }),
};
