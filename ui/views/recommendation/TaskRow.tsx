import type { RankedTask, TaskId } from "@/api/types";
import { isExtra, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { TaskActions } from "@/components/TaskActions";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { useLibrary } from "@/library/LibraryProvider";

export function rowNote(ranked: RankedTask, labelOf: (id: TaskId) => string): string {
  return [prerequisitesText(ranked.task, labelOf), ranked.task.notes.trim()].filter(Boolean).join(" · ");
}

const REVEALED = "group-hover:opacity-100 group-focus-within:opacity-100 group-has-[[data-state=open]]:opacity-100";
const CONCEALED = "group-hover:invisible group-focus-within:invisible group-has-[[data-state=open]]:invisible";

export function TaskRow({ ranked, position, showExtraBadge = true }: { ranked: RankedTask; position?: number; showExtraBadge?: boolean }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const note = rowNote(ranked, prerequisiteLabelOf(snapshot));
  const meta = taskMeta(ranked, new Date()).join(" · ");
  return (
    <article data-task className="group relative flex min-h-10 items-center gap-2.5 rounded-lg px-1 py-2 hover:bg-muted">
      {position !== undefined && (
        <span data-position className="w-[18px] shrink-0 text-right text-[12.5px] text-muted-foreground">
          {position}
        </span>
      )}
      <h3 title={ranked.task.title} className="min-w-0 truncate text-sm font-medium">{ranked.task.title}</h3>
      {note === "" ? (
        <span className="flex-1" />
      ) : (
        <span data-row-note title={note} className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">
          {note}
        </span>
      )}
      <div data-row-trailing className={`ml-auto flex shrink-0 items-center gap-1.5 [@media(hover:none)]:visible ${CONCEALED}`}>
        <UrgencyBadge ranked={ranked} titleOf={titles} />
        <ImportanceBadge ranked={ranked} titleOf={titles} />
        {showExtraBadge && isExtra(ranked.task) && <ExtraBadge />}
        {meta && <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">{meta}</span>}
      </div>
      <div
        data-row-actions
        className={`absolute inset-y-0 right-1 flex items-center rounded-r-lg bg-muted pl-2 opacity-0 [@media(hover:none)]:static [@media(hover:none)]:bg-transparent [@media(hover:none)]:opacity-100 ${REVEALED}`}
      >
        <TaskActions ranked={ranked} layout="row" />
      </div>
    </article>
  );
}
