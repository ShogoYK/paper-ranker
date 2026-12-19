import { mockIPC } from "@tauri-apps/api/mocks";
import { EMPTY_SNAPSHOT, type Snapshot } from "@/api/types";

export type CommandName =
  | "get_snapshot"
  | "create_task"
  | "update_task"
  | "start_task"
  | "pause_task"
  | "complete_task"
  | "reopen_task"
  | "delete_task";

export type Handler = (args: Record<string, unknown>) => Snapshot | Promise<Snapshot>;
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
    throw `Comando sem handler no teste: ${cmd}`;
  });
  return { calls };
}
