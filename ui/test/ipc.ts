import { mockIPC } from "@tauri-apps/api/mocks";
import { EMPTY_SNAPSHOT } from "@/api/types";

export type CommandName =
  | "get_snapshot"
  | "create_task"
  | "update_task"
  | "check_article"
  | "pick_article"
  | "open_article"
  | "start_task"
  | "pause_task"
  | "complete_task"
  | "reopen_task"
  | "delete_task"
  | "create_tag"
  | "update_tag"
  | "delete_tag"
  | "export_backup"
  | "inspect_backup"
  | "import_backup"
  | "damaged_database"
  | "set_aside_damaged_database"
  | "plugin:dialog|save"
  | "plugin:dialog|open";

export type Handler = (args: Record<string, unknown>) => unknown;
export type Handlers = Partial<Record<CommandName, Handler>>;
export interface Call {
  cmd: string;
  args: unknown;
}

export function mockCommands(handlers: Handlers): { calls: Call[] } {
  const calls: Call[] = [];
  mockIPC((cmd, payload) => {
    const args = (payload ?? {}) as Record<string, unknown>;
    calls.push({ cmd, args });
    const handler = handlers[cmd as CommandName];
    if (handler) return handler(args);
    if (cmd === "get_snapshot") return EMPTY_SNAPSHOT;
    if (cmd === "damaged_database") return null;
    throw `Comando sem handler no teste: ${cmd}`;
  });
  return { calls };
}
