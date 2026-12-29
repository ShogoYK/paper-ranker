import { mockIPC } from "@tauri-apps/api/mocks";
import { EMPTY_SNAPSHOT } from "@/api/types";

export type CommandName =
  | "get_snapshot"
  | "create_task"
  | "update_task"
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
  | "cancel_import"
  | "damaged_database"
  | "set_aside_damaged_database";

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

export function argsOf(calls: Call[], command: CommandName): unknown {
  const found = calls.find((call) => call.cmd === command);
  if (!found) throw new Error(`Comando ${command} não foi chamado`);
  return found.args;
}
