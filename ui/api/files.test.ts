import { backupFileName, chooseBackupFile, chooseExportPath } from "./files";
import { mockCommands } from "@/test/ipc";

test("backupFileName uses the local date", () => {
  expect(backupFileName(new Date(2026, 11, 21, 23, 30))).toBe("paper-ranker-backup-2026-12-21.json");
  expect(backupFileName(new Date(2027, 0, 5, 0, 10))).toBe("paper-ranker-backup-2027-01-05.json");
});

test("the file dialogs suggest the name and only show JSON files", async () => {
  const { calls } = mockCommands({ "plugin:dialog|save": () => "C:\\b.json", "plugin:dialog|open": () => null });
  expect(await chooseExportPath(new Date(2026, 11, 21))).toBe("C:\\b.json");
  expect(await chooseBackupFile()).toBeNull();
  const [save, open] = calls.map((c) => (c.args as { options: Record<string, unknown> }).options);
  expect(save.defaultPath).toBe("paper-ranker-backup-2026-12-21.json");
  expect(save.filters).toEqual([{ name: "Backup do Paper Ranker", extensions: ["json"] }]);
  expect(open.filters).toEqual(save.filters);
  expect(open.multiple).toBe(false);
  expect(open.directory).toBe(false);
});
