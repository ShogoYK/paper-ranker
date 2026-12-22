import type { RankedTask } from "@/api/types";
import { TaskActions } from "@/components/TaskActions";
import { TaskSummary } from "./TaskSummary";

export function TaskRow({ ranked, position }: { ranked: RankedTask; position?: number }) {
  return (
    <article data-task className="group flex items-start justify-between gap-x-4 py-2">
      <div className="flex min-w-0 flex-1 gap-3">
        {position !== undefined && (
          <span data-position className="w-6 shrink-0 pt-0.5 text-right text-muted-foreground">
            {position}.
          </span>
        )}
        <TaskSummary ranked={ranked} size="row" notes="clamped" />
      </div>
      <div className="shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100">
        <TaskActions ranked={ranked} />
      </div>
    </article>
  );
}
