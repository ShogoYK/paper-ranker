import type { RankedTask } from "@/api/types";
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

interface ConfirmDeleteProps {
  ranked: RankedTask;
  dependents: RankedTask[];
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDelete({ ranked, dependents, onCancel, onConfirm }: ConfirmDeleteProps) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir “{ranked.task.title}”?</AlertDialogTitle>
          <AlertDialogDescription>Isso não pode ser desfeito.</AlertDialogDescription>
        </AlertDialogHeader>
        {dependents.length > 0 && (
          <p className="text-sm">Ela deixa de ser pré-requisito de: {dependents.map((d) => d.task.title).join(", ")}.</p>
        )}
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
