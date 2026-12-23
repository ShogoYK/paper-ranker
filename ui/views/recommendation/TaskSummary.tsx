import type { RankedTask } from "@/api/types";
import { isExtra, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { inheritanceNote } from "@/components/inheritance";
import { TaskAttributes } from "@/components/TaskAttributes";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";

type SummarySize = "hero" | "card" | "row";
type SummaryNotes = "full" | "clamped";

const TITLE_SIZE: Record<SummarySize, string> = {
  hero: "text-[30px] leading-tight font-semibold",
  card: "text-[17px] font-semibold",
  row: "text-base",
};

function BlockMeta({ ranked }: { ranked: RankedTask }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const note = inheritanceNote(ranked.effective, titles);
  const meta = [
    ...taskMeta(ranked, new Date()),
    prerequisitesText(ranked.task, prerequisiteLabelOf(snapshot)),
    note && `* ${note}`,
  ].filter((item): item is string => Boolean(item));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <UrgencyBadge ranked={ranked} titleOf={titles} />
      <ImportanceBadge ranked={ranked} titleOf={titles} />
      {isExtra(ranked.task) && <ExtraBadge />}
      {meta.length > 0 && <span className="text-[12.5px] text-muted-foreground">{meta.join(" · ")}</span>}
    </div>
  );
}

export function TaskSummary({ ranked, size, notes }: { ranked: RankedTask; size: SummarySize; notes: SummaryNotes }) {
  const text = ranked.task.notes;
  return (
    <div className={cn("flex min-w-0 flex-col", size === "row" ? "gap-1.5" : "gap-2")}>
      <h3 className={cn("font-title wrap-anywhere", TITLE_SIZE[size])}>{ranked.task.title}</h3>
      {size === "row" ? <TaskAttributes ranked={ranked} /> : <BlockMeta ranked={ranked} />}
      {text.trim() !== "" && (
        <p
          aria-label="Notas"
          title={notes === "clamped" ? text : undefined}
          className={cn("text-[13.5px] wrap-anywhere", notes === "clamped" ? "line-clamp-1" : "whitespace-pre-line")}
        >
          {text}
        </p>
      )}
    </div>
  );
}
