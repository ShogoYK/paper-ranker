import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { RankedTask, TaskId } from "@/api/types";
import { allTasks, dependentsOf } from "@/api/snapshot";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { TaskDialog } from "@/form/TaskDialog";
import { useLibrary } from "@/library/LibraryProvider";

type OpenDialog =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; id: TaskId; confirmingDelete: boolean }
  | { kind: "delete"; id: TaskId };

export interface Dialogs {
  create(): void;
  edit(id: TaskId): void;
  confirmDelete(id: TaskId): void;
}

const DialogsContext = createContext<Dialogs | null>(null);

export function DialogsProvider({ children }: { children: ReactNode }) {
  const library = useLibrary();
  const [open, setOpen] = useState<OpenDialog>({ kind: "none" });
  const close = () => setOpen({ kind: "none" });
  const target = open.kind === "edit" || open.kind === "delete" ? allTasks(library.snapshot).find((r) => r.task.id === open.id) : undefined;
  const dialogs = useMemo<Dialogs>(
    () => ({
      create: () => setOpen({ kind: "create" }),
      edit: (id) => setOpen({ kind: "edit", id, confirmingDelete: false }),
      confirmDelete: (id) => setOpen({ kind: "delete", id }),
    }),
    [],
  );
  const confirmation = (ranked: RankedTask, onCancel: () => void) => (
    <ConfirmDelete
      ranked={ranked}
      dependents={dependentsOf(library.snapshot, ranked.task.id)}
      onCancel={onCancel}
      onConfirm={() => {
        close();
        void library.remove(ranked.task.id);
      }}
    />
  );
  return (
    <DialogsContext.Provider value={dialogs}>
      {children}
      {open.kind === "create" && <TaskDialog task={null} onClose={close} />}
      {open.kind === "edit" && target && (
        <>
          <TaskDialog
            key={target.task.id}
            task={target.task}
            onClose={close}
            onDelete={(task) => setOpen({ kind: "edit", id: task.id, confirmingDelete: true })}
          />
          {open.confirmingDelete && confirmation(target, () => setOpen({ kind: "edit", id: target.task.id, confirmingDelete: false }))}
        </>
      )}
      {open.kind === "delete" && target && confirmation(target, close)}
    </DialogsContext.Provider>
  );
}

export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogsContext);
  if (!dialogs) throw new Error("useDialogs precisa estar dentro de DialogsProvider");
  return dialogs;
}
