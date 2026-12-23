import type { BackupSummary } from "@/api/types";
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
import { countTasks, formatDateTime } from "@/format";

interface ConfirmImportProps {
  summary: BackupSummary;
  currentCount: number;
  importing: boolean;
  locked: boolean;
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmImport({ summary, currentCount, importing, locked, onCancel, onConfirm }: ConfirmImportProps) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && !locked && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Importar backup?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-1.5">
              <p>
                Backup de {formatDateTime(summary.exportedAt)}, com {countTasks(summary.taskCount)}.{" "}
                {currentCount === 0 ? "Agora não há nenhuma tarefa cadastrada." : `Ele substitui todos os dados atuais (${countTasks(currentCount)}).`}
              </p>
              <p className="text-foreground">Antes, o app guarda uma cópia dos dados atuais na pasta de dados.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={locked}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={locked}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {importing ? "Importando…" : "Substituir dados"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
