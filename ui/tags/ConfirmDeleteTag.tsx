import type { Tag } from "@/api/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function usageText(count: number): string {
  if (count === 0) return "Nenhuma tarefa usa esta tag.";
  return `Ela sai de ${count === 1 ? "1 tarefa" : `${count} tarefas`}. As tarefas continuam.`;
}

interface ConfirmDeleteTagProps {
  tag: Tag;
  usage: number;
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDeleteTag({ tag, usage, onCancel, onConfirm }: ConfirmDeleteTagProps) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir a tag “{tag.name}”?</AlertDialogTitle>
          <AlertDialogDescription>{usageText(usage)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
