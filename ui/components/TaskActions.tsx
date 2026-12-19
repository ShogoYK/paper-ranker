import type { RankedTask } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";

export function TaskActions({ ranked }: { ranked: RankedTask }) {
  const library = useLibrary();
  const dialogs = useDialogs();
  const { id, title, status } = ranked.task;
  const named = (verb: string) => `${verb} “${title}”`;
  const action = (verb: string, run: () => void, variant: "default" | "outline" | "ghost" = "outline") => (
    <Button key={verb} size="sm" variant={variant} aria-label={named(verb)} disabled={library.busy} onClick={run}>
      {verb}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === "pending" && action("Começar", () => void library.start(id))}
      {status === "inProgress" && action("Pausar", () => void library.pause(id))}
      {status !== "done" && action("Concluir", () => void library.complete(id), "default")}
      {status === "done" && action("Reabrir", () => void library.reopen(id))}
      {action("Editar", () => dialogs.edit(id), "ghost")}
      {action("Excluir", () => dialogs.confirmDelete(id), "ghost")}
    </div>
  );
}
