import type { RankedTask } from "@/api/types";
import { isExtra, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { useLibrary } from "@/library/LibraryProvider";
import { formatDeadline, formatMinutes } from "@/format";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "./Badges";
import { inheritanceNote } from "./inheritance";

export function TaskAttributes({ ranked }: { ranked: RankedTask }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const prerequisiteLabel = prerequisiteLabelOf(snapshot);
  const { task, estimatedMinutes } = ranked;
  const note = inheritanceNote(ranked.effective, titles);
  const details = [
    estimatedMinutes !== null && formatMinutes(estimatedMinutes),
    task.deadline && `prazo: ${formatDeadline(task.deadline, new Date())}`,
    task.pages !== null && `${task.pages} pág.`,
    task.difficulty !== null && `dif. ${task.difficulty}`,
    task.prerequisites.length > 0 && `pré-requisitos: ${task.prerequisites.map(prerequisiteLabel).join(", ")}`,
  ].filter((detail): detail is string => Boolean(detail));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <UrgencyBadge ranked={ranked} titleOf={titles} />
          <ImportanceBadge ranked={ranked} titleOf={titles} />
          {isExtra(task) && <ExtraBadge />}
        </span>
        {details.map((detail) => (
          <span key={detail}>{detail}</span>
        ))}
      </div>
      {task.notes.trim() !== "" && (
        <p aria-label="Notas" className="text-sm whitespace-pre-line wrap-anywhere">
          {task.notes}
        </p>
      )}
      {note && (
        <p className="text-xs text-muted-foreground">
          <span aria-hidden="true">* </span>
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}
