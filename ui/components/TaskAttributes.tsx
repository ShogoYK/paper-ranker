import type { RankedTask } from "@/api/types";
import { EXTRA_TAG_ID } from "@/api/types";
import { titleOf } from "@/api/snapshot";
import { useLibrary } from "@/library/LibraryProvider";
import { formatDeadline, formatMinutes } from "@/format";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "./Badges";
import { inheritanceNote } from "./inheritance";

export function TaskAttributes({ ranked }: { ranked: RankedTask }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const { task, estimatedMinutes } = ranked;
  const note = inheritanceNote(ranked.effective, titles);
  const details = [
    estimatedMinutes !== null && formatMinutes(estimatedMinutes),
    task.deadline && `prazo: ${formatDeadline(task.deadline, new Date())}`,
    task.pages !== null && `${task.pages} pág.`,
    task.difficulty !== null && `dif. ${task.difficulty}`,
    task.prerequisites.length > 0 && `pré-requisitos: ${task.prerequisites.map(titles).join(", ")}`,
  ].filter((detail): detail is string => Boolean(detail));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <UrgencyBadge ranked={ranked} titleOf={titles} />
          <ImportanceBadge ranked={ranked} titleOf={titles} />
          {task.tags.includes(EXTRA_TAG_ID) && <ExtraBadge />}
        </span>
        {details.map((detail) => (
          <span key={detail}>{detail}</span>
        ))}
      </div>
      {note && (
        <p className="text-xs text-muted-foreground">
          <span aria-hidden="true">* </span>
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}
