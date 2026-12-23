import type { RankedTask } from "@/api/types";
import { isExtra, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { inheritanceNote } from "@/components/inheritance";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";

type SummarySize = "hero" | "card";

const TITLE_SIZE: Record<SummarySize, string> = {
  hero: "text-[30px] leading-tight font-semibold",
  card: "text-[17px] font-semibold",
};

function BlockMeta({ ranked }: { ranked: RankedTask }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const note = inheritanceNote(ranked.effective, titles);
  const facts = [...taskMeta(ranked, new Date()), prerequisitesText(ranked.task, prerequisiteLabelOf(snapshot))].filter(
    (item): item is string => item !== null,
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <UrgencyBadge ranked={ranked} titleOf={titles} />
      <ImportanceBadge ranked={ranked} titleOf={titles} />
      {isExtra(ranked.task) && <ExtraBadge />}
      {(facts.length > 0 || note) && (
        <span data-meta className="text-[12.5px] text-muted-foreground">
          {facts.join(" · ")}
          {facts.length > 0 && note && " · "}
          {note && (
            <>
              <span aria-hidden="true">*</span> {note}
            </>
          )}
        </span>
      )}
    </div>
  );
}

export function TaskSummary({ ranked, size }: { ranked: RankedTask; size: SummarySize }) {
  const text = ranked.task.notes;
  return (
    <div className={cn("flex min-w-0 flex-col", size === "hero" ? "gap-2" : "gap-[5px]")}>
      <h3 className={cn("font-title wrap-anywhere", TITLE_SIZE[size])}>{ranked.task.title}</h3>
      <BlockMeta ranked={ranked} />
      {text.trim() !== "" && (
        <p aria-label="Notas" className="text-[13.5px] whitespace-pre-line wrap-anywhere">
          {text}
        </p>
      )}
    </div>
  );
}
