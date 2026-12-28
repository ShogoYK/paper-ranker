import type { Tag } from "@/api/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { countTasks } from "@/format";

function usageText(count: number): string {
  return count === 0 ? "Nenhuma tarefa usa esta tag." : `Ela sai de ${countTasks(count)}. As tarefas continuam.`;
}

interface ConfirmDeleteTagProps {
  tag: Tag;
  usage: number;
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDeleteTag({ tag, usage, onCancel, onConfirm }: ConfirmDeleteTagProps) {
  return (
    <ConfirmDialog title={<>Excluir a tag “{tag.name}”?</>} confirmLabel="Excluir" onCancel={onCancel} onConfirm={onConfirm}>
      <p>{usageText(usage)}</p>
    </ConfirmDialog>
  );
}
