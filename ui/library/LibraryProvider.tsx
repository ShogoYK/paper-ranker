import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { commands } from "@/api/commands";
import type { Snapshot, TaskDraft, TaskId } from "@/api/types";
import { Button } from "@/components/ui/button";

export type Outcome = { kind: "done" } | { kind: "ignored" } | { kind: "failed"; message: string };

interface Actions {
  start(id: TaskId): Promise<void>;
  pause(id: TaskId): Promise<void>;
  complete(id: TaskId): Promise<void>;
  reopen(id: TaskId): Promise<void>;
  remove(id: TaskId): Promise<void>;
  save(id: TaskId | null, draft: TaskDraft): Promise<Outcome>;
  dismissError(): void;
}

export interface Library extends Actions {
  snapshot: Snapshot;
  busy: boolean;
  error: string | null;
}

type Load = { kind: "loading" } | { kind: "failed"; message: string } | { kind: "ready"; snapshot: Snapshot };

interface Setters {
  setLoad(load: Load): void;
  setBusy(busy: boolean): void;
  setError(error: string | null): void;
}

const LibraryContext = createContext<Library | null>(null);

function messageOf(reason: unknown): string {
  return typeof reason === "string" ? reason : String(reason);
}

function requestSnapshot(setLoad: Setters["setLoad"]) {
  commands.getSnapshot().then(
    (snapshot) => setLoad({ kind: "ready", snapshot }),
    (reason) => setLoad({ kind: "failed", message: messageOf(reason) }),
  );
}

function createActions({ setLoad, setBusy, setError }: Setters): Actions {
  let inFlight = false;
  const exclusive = async (command: () => Promise<Snapshot>): Promise<Outcome> => {
    if (inFlight) return { kind: "ignored" };
    inFlight = true;
    setBusy(true);
    try {
      setLoad({ kind: "ready", snapshot: await command() });
      return { kind: "done" };
    } catch (reason) {
      return { kind: "failed", message: messageOf(reason) };
    } finally {
      inFlight = false;
      setBusy(false);
    }
  };
  const act = async (command: () => Promise<Snapshot>) => {
    const outcome = await exclusive(command);
    if (outcome.kind === "done") setError(null);
    if (outcome.kind === "failed") setError(outcome.message);
  };
  return {
    start: (id) => act(() => commands.startTask(id)),
    pause: (id) => act(() => commands.pauseTask(id)),
    complete: (id) => act(() => commands.completeTask(id)),
    reopen: (id) => act(() => commands.reopenTask(id)),
    remove: (id) => act(() => commands.deleteTask(id)),
    save: (id, draft) => exclusive(() => (id === null ? commands.createTask(draft) : commands.updateTask(id, draft))),
    dismissError: () => setError(null),
  };
}

function LoadFailed({ message, onRetry }: { message: string; onRetry(): void }) {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="font-title text-2xl">Não foi possível abrir os dados</h1>
      <p className="mt-3">{message}</p>
      <Button className="mt-6" onClick={onRetry}>
        Tentar de novo
      </Button>
    </main>
  );
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actions] = useState(() => createActions({ setLoad, setBusy, setError }));

  useEffect(() => requestSnapshot(setLoad), []);

  const snapshot = load.kind === "ready" ? load.snapshot : null;
  const library = useMemo(() => snapshot && { ...actions, snapshot, busy, error }, [actions, snapshot, busy, error]);

  if (load.kind === "loading") return <p className="p-8 text-muted-foreground">Carregando…</p>;
  if (load.kind === "failed") {
    const retry = () => {
      setLoad({ kind: "loading" });
      requestSnapshot(setLoad);
    };
    return <LoadFailed message={load.message} onRetry={retry} />;
  }
  return <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext);
  if (!library) throw new Error("useLibrary precisa estar dentro de LibraryProvider");
  return library;
}
