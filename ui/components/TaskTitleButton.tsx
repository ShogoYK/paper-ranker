import type { RankedTask } from "@/api/types";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { cn } from "@/lib/utils";

export function TaskTitleButton({ ranked, className }: { ranked: RankedTask; className?: string }) {
  const dialogs = useDialogs();
  return (
    <button
      type="button"
      className={cn("rounded-sm text-left outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring", className)}
      onClick={() => dialogs.view(ranked.task.id)}
    >
      {ranked.task.title}
    </button>
  );
}
