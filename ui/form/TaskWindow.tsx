import { useEffect, useRef, useState } from "react";
import type { RankedTask } from "@/api/types";
import { TaskDialogFrame } from "./TaskDialogFrame";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";

type Mode = "view" | "edit" | "backFromEdit";

export function TaskWindow({ ranked, onClose }: { ranked: RankedTask; onClose(): void }) {
  const [mode, setMode] = useState<Mode>("view");
  const editButton = useRef<HTMLButtonElement>(null);
  const toView = () => setMode("backFromEdit");
  useEffect(() => {
    if (mode === "backFromEdit") editButton.current?.focus();
  }, [mode]);
  return (
    <TaskDialogFrame onDismiss={mode === "edit" ? toView : onClose}>
      {mode === "edit" ? (
        <TaskForm task={ranked.task} detailsInitiallyOpen onSaved={toView} onCancel={toView} />
      ) : (
        <TaskView ref={editButton} ranked={ranked} onEdit={() => setMode("edit")} onClose={onClose} />
      )}
    </TaskDialogFrame>
  );
}
