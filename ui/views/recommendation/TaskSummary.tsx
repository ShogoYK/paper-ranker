import type { RankedTask } from "@/api/types";
import { prerequisiteLabelOf, tagsOfTask, titleOf } from "@/api/snapshot";
import { ArticleIconButton } from "@/components/ArticleLink";
import { ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { TagBadges } from "@/components/TagBadges";
import { inheritanceNote } from "@/components/inheritance";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { TaskTitleButton } from "@/components/TaskTitleButton";
import { useLibrary } from "@/library/LibraryProvider";
import { plainNotes } from "@/notes/format";
import { FormattedNotes } from "@/notes/FormattedNotes";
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
      <TagBadges tags={tagsOfTask(snapshot, ranked.task)} />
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
  const { notes } = ranked.task;
  const title = (
    <h3 className={cn("min-w-0 font-title wrap-anywhere", TITLE_SIZE[size])}>
      <TaskTitleButton ranked={ranked} />
    </h3>
  );
  return (
    <div className={cn("flex min-w-0 flex-col", size === "hero" ? "gap-2" : "gap-[5px]")}>
      {size === "card" ? (
        <div className="flex items-center gap-1.5">
          {title}
          <ArticleIconButton ranked={ranked} />
        </div>
      ) : (
        title
      )}
      <BlockMeta ranked={ranked} />
      {plainNotes(notes).trim() !== "" && (
        <p aria-label="Notas" className="text-[13.5px] whitespace-pre-line wrap-anywhere">
          <FormattedNotes text={notes} />
        </p>
      )}
    </div>
  );
}
