import type { RankedTask } from "@/api/types";
import { TaskAttributes } from "@/components/TaskAttributes";
import { cn } from "@/lib/utils";

type SummarySize = "hero" | "card" | "row";
type SummaryNotes = "full" | "clamped";

const TITLE_SIZE: Record<SummarySize, string> = {
  hero: "text-3xl leading-tight",
  card: "text-lg",
  row: "text-base",
};

export function TaskSummary({ ranked, size, notes }: { ranked: RankedTask; size: SummarySize; notes: SummaryNotes }) {
  const text = ranked.task.notes;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h3 className={cn("font-title wrap-anywhere", TITLE_SIZE[size])}>{ranked.task.title}</h3>
      <TaskAttributes ranked={ranked} />
      {text.trim() !== "" && (
        <p
          aria-label="Notas"
          title={notes === "clamped" ? text : undefined}
          className={cn("text-sm wrap-anywhere", notes === "clamped" ? "line-clamp-1" : "whitespace-pre-line")}
        >
          {text}
        </p>
      )}
    </div>
  );
}
