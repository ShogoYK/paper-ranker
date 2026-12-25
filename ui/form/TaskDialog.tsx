import type { Task } from "@/api/types";
import { TaskDialogFrame } from "./TaskDialogFrame";
import { TaskForm } from "./TaskForm";

export function TaskDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  return (
    <TaskDialogFrame onDismiss={onClose}>
      <TaskForm task={task} detailsInitiallyOpen={false} onSaved={onClose} onCancel={onClose} />
    </TaskDialogFrame>
  );
}
