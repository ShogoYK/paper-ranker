import { useState } from "react";
import { Download, Settings, Tag, Upload } from "lucide-react";
import { commands } from "@/api/commands";
import { chooseBackupFile, chooseExportPath } from "@/api/files";
import { allTasks } from "@/api/snapshot";
import type { BackupSummary } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { countTasks } from "@/format";
import { messageOf, useLibrary } from "@/library/LibraryProvider";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { ConfirmImport } from "./ConfirmImport";

interface PendingImport {
  path: string;
  summary: BackupSummary;
}

export function BackupMenu() {
  const library = useLibrary();
  const dialogs = useDialogs();
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [importing, setImporting] = useState(false);

  const exportData = async () => {
    setNotice(null);
    try {
      const path = await chooseExportPath(new Date());
      if (path === null) return;
      await commands.exportBackup(path);
      setNotice(`Backup salvo em ${path}.`);
    } catch (reason) {
      library.reportError(messageOf(reason));
    }
  };

  const chooseImport = async () => {
    setNotice(null);
    try {
      const path = await chooseBackupFile();
      if (path === null) return;
      setPending({ path, summary: await commands.inspectBackup(path) });
    } catch (reason) {
      library.reportError(messageOf(reason));
    }
  };

  const confirmImport = async ({ path, summary }: PendingImport) => {
    setImporting(true);
    const outcome = await library.importBackup(path);
    setImporting(false);
    if (outcome.kind === "ignored") return;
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
          summary={pending.summary}
          currentCount={allTasks(library.snapshot).length}
          importing={importing}
          locked={library.busy}
          onCancel={() => setPending(null)}
          onConfirm={() => void confirmImport(pending)}
        />
      )}
    </div>
  );
}
