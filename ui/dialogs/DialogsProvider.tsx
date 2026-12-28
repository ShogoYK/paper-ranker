import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { TaskId } from "@/api/types";
import { allTasks, titleOf } from "@/api/snapshot";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { TaskDialog } from "@/form/TaskDialog";
import { TaskWindow } from "@/form/TaskWindow";
import { TagsDialog } from "@/tags/TagsDialog";
import { useLibrary } from "@/library/LibraryProvider";

type OpenDialog =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "view"; id: TaskId }
  | { kind: "edit"; id: TaskId }
  | { kind: "delete"; id: TaskId }
  | { kind: "tags" };

export interface Dialogs {
  create(): void;
  view(id: TaskId): void;
  edit(id: TaskId): void;
  confirmDelete(id: TaskId): void;
  openTags(): void;
}

const DialogsContext = createContext<Dialogs | null>(null);

export function DialogsProvider({ children }: { children: ReactNode }) {
  const library = useLibrary();
  const [open, setOpen] = useState<OpenDialog>({ kind: "none" });
  const close = () => setOpen({ kind: "none" });
  const target = open.kind === "view" || open.kind === "edit" || open.kind === "delete" ? allTasks(library.snapshot).find((r) => r.task.id === open.id) : undefined;
  const dialogs = useMemo<Dialogs>(
    () => ({
      create: () => setOpen({ kind: "create" }),
      view: (id) => setOpen({ kind: "view", id }),
      edit: (id) => setOpen({ kind: "edit", id }),
      confirmDelete: (id) => setOpen({ kind: "delete", id }),
      openTags: () => setOpen({ kind: "tags" }),
    }),
    [],
  );
  return (
    <DialogsContext.Provider value={dialogs}>
      {children}
      {open.kind === "create" && <TaskDialog task={null} onClose={close} />}
      {open.kind === "tags" && <TagsDialog onClose={close} />}
      {open.kind === "view" && target && <TaskWindow key={target.task.id} ranked={target} onClose={close} />}
      {open.kind === "edit" && target && <TaskDialog key={target.task.id} task={target.task} onClose={close} />}
      {open.kind === "delete" && target && (
        <ConfirmDelete
          title={target.task.title}
          affectedTitles={target.affectedByDeletion.map(titleOf(library.snapshot))}
          onCancel={close}
          onConfirm={() => {
            close();
            void library.remove(target.task.id);
          }}
        />
      )}
    </DialogsContext.Provider>
  );
}

export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogsContext);
  if (!dialogs) throw new Error("useDialogs precisa estar dentro de DialogsProvider");
  return dialogs;
}
