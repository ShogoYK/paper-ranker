import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { commands } from "@/api/commands";
import type { CommandError, Snapshot, TagDraft, TagId, TaskDraft, TaskId } from "@/api/types";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";

export type Outcome = { kind: "done"; snapshot: Snapshot } | ({ kind: "failed" } & CommandError);

interface Actions {
  start(id: TaskId): Promise<void>;
  pause(id: TaskId): Promise<void>;
  complete(id: TaskId): Promise<void>;
  reopen(id: TaskId): Promise<void>;
  remove(id: TaskId): Promise<void>;
  openArticle(id: TaskId): Promise<void>;
  save(id: TaskId | null, draft: TaskDraft): Promise<Outcome>;
  importBackup(): Promise<Outcome>;
  createTag(draft: TagDraft): Promise<Outcome>;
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

function requestSnapshot(setLoad: Setters["setLoad"]) {
  commands.getSnapshot().then(
    (snapshot) => setLoad({ kind: "ready", snapshot }),
    (refusal: CommandError) => setLoad({ kind: "failed", message: refusal.message }),
  );
}

function createCommandQueue({ setLoad, setBusy }: Setters) {
  let pending = 0;
  let last: { key: string; outcome: Promise<Outcome> } | null = null;
  const settle = (outcome: Outcome) => {
    pending -= 1;
    if (pending === 0) {
      last = null;
      setBusy(false);
    }
    return outcome;
  };
  return (intent: unknown[], command: () => Promise<Snapshot>): Promise<Outcome> => {
    const key = JSON.stringify(intent);
    if (last?.key === key) return last.outcome;
    const previous: Promise<unknown> = last?.outcome ?? Promise.resolve();
    const outcome = previous.then(command).then(
      (snapshot) => {
        setLoad({ kind: "ready", snapshot });
        return settle({ kind: "done", snapshot });
      },
      (refusal: CommandError) => settle({ kind: "failed", ...refusal }),
    );
    last = { key, outcome };
    pending += 1;
    setBusy(true);
    return outcome;
  };
}

function createActions(setters: Setters): Actions {
  const { setError } = setters;
  const enqueue = createCommandQueue(setters);
  let refusals = 0;
  const act = async (intent: unknown[], command: () => Promise<Snapshot>) => {
    const refusalsWhenAsked = refusals;
    const outcome = await enqueue(intent, command);
    if (outcome.kind === "failed") {
      refusals += 1;
      setError(outcome.message);
    } else if (refusals === refusalsWhenAsked) {
      setError(null);
    }
  };
  return {
    start: (id) => act(["start", id], () => commands.startTask(id)),
    pause: (id) => act(["pause", id], () => commands.pauseTask(id)),
    complete: (id) => act(["complete", id], () => commands.completeTask(id)),
    reopen: (id) => act(["reopen", id], () => commands.reopenTask(id)),
    remove: (id) => act(["remove", id], () => commands.deleteTask(id)),
    openArticle: (id) => commands.openArticle(id).then(() => setError(null), (refusal: CommandError) => setError(refusal.message)),
    save: (id, draft) => enqueue(["save", id, draft], () => (id === null ? commands.createTask(draft) : commands.updateTask(id, draft))),
    importBackup: () => enqueue(["importBackup"], () => commands.importBackup()),
    createTag: (draft) => enqueue(["createTag", draft], () => commands.createTag(draft)),
    updateTag: (id, draft) => enqueue(["updateTag", id, draft], () => commands.updateTag(id, draft)),
    deleteTag: (id) => enqueue(["deleteTag", id], () => commands.deleteTag(id)),
    reportError: (message) => setError(message),
    dismissError: () => setError(null),
  };
}

function StartFresh({ path, onStarted }: { path: string; onStarted(snapshot: Snapshot): void }) {
  const [failure, setFailure] = useState<string | null>(null);
  const startFresh = () =>
    commands.setAsideDamagedDatabase().then(onStarted, (refusal: CommandError) => setFailure(refusal.message));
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
