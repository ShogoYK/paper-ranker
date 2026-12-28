import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { commands } from "@/api/commands";
import type { CommandError, Snapshot, TagDraft, TagId, TaskDraft, TaskId } from "@/api/types";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";

type Failed = { kind: "failed" } & CommandError;

export type Outcome = { kind: "done" } | { kind: "ignored" } | Failed;

export type SnapshotOutcome = { kind: "done"; snapshot: Snapshot } | { kind: "ignored" } | Failed;

interface Actions {
  start(id: TaskId): Promise<void>;
  pause(id: TaskId): Promise<void>;
  complete(id: TaskId): Promise<void>;
  reopen(id: TaskId): Promise<void>;
  remove(id: TaskId): Promise<void>;
  openArticle(id: TaskId): Promise<void>;
  save(id: TaskId | null, draft: TaskDraft): Promise<Outcome>;
  importBackup(): Promise<Outcome>;
  createTag(draft: TagDraft): Promise<SnapshotOutcome>;
  updateTag(id: TagId, draft: TagDraft): Promise<Outcome>;
  deleteTag(id: TagId): Promise<Outcome>;
  reportError(message: string): void;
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

function isCommandError(reason: unknown): reason is CommandError {
  return typeof reason === "object" && reason !== null && "message" in reason && typeof reason.message === "string";
}

function errorOf(reason: unknown): CommandError {
  return isCommandError(reason) ? reason : { message: String(reason) };
}

export function messageOf(reason: unknown): string {
  return errorOf(reason).message;
}

function requestSnapshot(setLoad: Setters["setLoad"]) {
  commands.getSnapshot().then(
    (snapshot) => setLoad({ kind: "ready", snapshot }),
    (reason) => setLoad({ kind: "failed", message: messageOf(reason) }),
  );
}

function createActions({ setLoad, setBusy, setError }: Setters): Actions {
  let inFlight = false;
  let running: Promise<unknown> = Promise.resolve();
  const exclusiveSnapshot = async (command: () => Promise<Snapshot>): Promise<SnapshotOutcome> => {
    if (inFlight) return { kind: "ignored" };
    inFlight = true;
    setBusy(true);
    const pending = command();
    running = pending.catch(() => undefined);
    try {
      const snapshot = await pending;
      setLoad({ kind: "ready", snapshot });
      return { kind: "done", snapshot };
    } catch (reason) {
      return { kind: "failed", ...errorOf(reason) };
    } finally {
      inFlight = false;
      setBusy(false);
    }
  };
  const afterRunning = async (command: () => Promise<Snapshot>): Promise<SnapshotOutcome> => {
    while (inFlight) await running;
    return exclusiveSnapshot(command);
  };
  const exclusive = async (command: () => Promise<Snapshot>, wait = false): Promise<Outcome> => {
    const outcome = await (wait ? afterRunning : exclusiveSnapshot)(command);
    return outcome.kind === "done" ? { kind: "done" } : outcome;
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
    openArticle: (id) => commands.openArticle(id).then(() => setError(null), (reason) => setError(messageOf(reason))),
    save: (id, draft) => exclusive(() => (id === null ? commands.createTask(draft) : commands.updateTask(id, draft))),
    importBackup: () => exclusive(() => commands.importBackup()),
    createTag: (draft) => afterRunning(() => commands.createTag(draft)),
    updateTag: (id, draft) => exclusive(() => commands.updateTag(id, draft), true),
    deleteTag: (id) => exclusive(() => commands.deleteTag(id), true),
    reportError: (message) => setError(message),
    dismissError: () => setError(null),
  };
}

function StartFresh({ path, onStarted }: { path: string; onStarted(snapshot: Snapshot): void }) {
  const [failure, setFailure] = useState<string | null>(null);
  const startFresh = () =>
    commands.setAsideDamagedDatabase().then(onStarted, (reason) => setFailure(messageOf(reason)));
  return (
    <section className="mt-6 flex flex-col gap-3 border-t pt-6">
      <p>O arquivo está em:</p>
      <p className="font-mono text-sm wrap-anywhere">{path}</p>
      <p>O arquivo danificado é guardado ao lado, com outro nome; nada é apagado.</p>
      <p>Se você tiver um backup, importe-o depois pelo menu Mais opções (engrenagem).</p>
      {failure && <Notice>{failure}</Notice>}
      <Button className="self-start" variant="destructive" onClick={() => void startFresh()}>
        Começar do zero
      </Button>
    </section>
  );
}

function LoadFailed({ message, onRetry, onStarted }: { message: string; onRetry(): void; onStarted(snapshot: Snapshot): void }) {
  const [damagedPath, setDamagedPath] = useState<string | null>(null);
  useEffect(() => {
    commands.damagedDatabase().then(setDamagedPath, () => setDamagedPath(null));
  }, []);
  return (
    <main className="mx-auto max-w-xl p-8">
      <div className="rounded-xl border bg-card p-6">
        <h1 className="font-title text-2xl text-brand">Não foi possível abrir os dados</h1>
        <p className="mt-3 wrap-anywhere">{message}</p>
        <Button className="mt-6" onClick={onRetry}>
          Tentar de novo
        </Button>
        {damagedPath && <StartFresh path={damagedPath} onStarted={onStarted} />}
      </div>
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
    return <LoadFailed message={load.message} onRetry={retry} onStarted={(started) => setLoad({ kind: "ready", snapshot: started })} />;
  }
  return <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext);
  if (!library) throw new Error("useLibrary precisa estar dentro de LibraryProvider");
  return library;
}
