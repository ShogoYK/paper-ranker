import { useState } from "react";
import { Download, Settings, Tag, Upload } from "lucide-react";
import { commands } from "@/api/commands";
import { allTasks } from "@/api/snapshot";
import type { BackupSummary, CommandError } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { countTasks } from "@/format";
import { useLibrary } from "@/library/LibraryProvider";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { ConfirmImport } from "./ConfirmImport";

export function BackupMenu() {
  const library = useLibrary();
  const dialogs = useDialogs();
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<BackupSummary | null>(null);
  const [importing, setImporting] = useState(false);

  const reportRefusal = (refusal: CommandError) => library.reportError(refusal.message);

  const exportData = () => {
    setNotice(null);
    return commands.exportBackup().then((path) => {
      if (path !== null) setNotice(`Backup salvo em ${path}.`);
    }, reportRefusal);
  };

  const chooseImport = () => {
    setNotice(null);
    return commands.inspectBackup().then(setPending, reportRefusal);
  };

  const cancelImport = () => {
    setPending(null);
    return commands.cancelImport().catch(reportRefusal);
  };

  const confirmImport = async (summary: BackupSummary) => {
    setImporting(true);
    const outcome = await library.importBackup();
    setImporting(false);
    setPending(null);
    if (outcome.kind === "done") {
      library.dismissError();
      setNotice(`Backup importado: ${countTasks(summary.taskCount)}.`);
    } else {
      library.reportError(outcome.message);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {notice && (
        <p role="status" className="max-w-xs text-sm text-muted-foreground wrap-anywhere">
          {notice}
        </p>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-[34px] text-muted-foreground" aria-label="Mais opções" title="Mais opções">
            <Settings aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={dialogs.openTags}>
            <Tag aria-hidden />
            Tags
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void exportData()}>
            <Upload aria-hidden />
            Exportar dados
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void chooseImport()}>
            <Download aria-hidden />
            Importar dados
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {pending && (
        <ConfirmImport
          summary={pending}
          currentCount={allTasks(library.snapshot).length}
          importing={importing}
          locked={library.busy}
          onCancel={() => void cancelImport()}
          onConfirm={() => void confirmImport(pending)}
        />
      )}
    </div>
  );
}
