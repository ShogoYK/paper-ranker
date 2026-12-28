import type { BackupSummary } from "@/api/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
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
    <ConfirmDialog
      title="Importar backup?"
      confirmLabel={importing ? "Importando…" : "Substituir dados"}
      locked={locked}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <p>
        Backup de {formatDateTime(summary.exportedAt)}, com {countTasks(summary.taskCount)}.{" "}
        {currentCount === 0 ? "Agora não há nenhuma tarefa cadastrada." : `Ele substitui todos os dados atuais (${countTasks(currentCount)}).`}
      </p>
      <p className="text-foreground">Antes, o app guarda uma cópia dos dados atuais na pasta de dados.</p>
    </ConfirmDialog>
  );
}
