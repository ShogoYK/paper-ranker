import { open, save } from "@tauri-apps/plugin-dialog";
import { localIsoDate } from "@/format";

const BACKUP_FILTERS = [{ name: "Backup do Paper Ranker", extensions: ["json"] }];

export function backupFileName(today: Date): string {
  return `paper-ranker-backup-${localIsoDate(today)}.json`;
}

export function chooseExportPath(today: Date): Promise<string | null> {
  return save({ title: "Exportar dados do Paper Ranker", defaultPath: backupFileName(today), filters: BACKUP_FILTERS });
}

export function chooseBackupFile(): Promise<string | null> {
  return open({ title: "Importar backup do Paper Ranker", multiple: false, directory: false, filters: BACKUP_FILTERS });
}
