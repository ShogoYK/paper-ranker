import type { RankedTask, TaskId } from "@/api/types";
import { isExtra, prerequisiteLabelOf, titleOf } from "@/api/snapshot";
import { ArticleIconButton } from "@/components/ArticleLink";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { TaskActions } from "@/components/TaskActions";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { useLibrary } from "@/library/LibraryProvider";
import { ROW_ACTIONS_HIDDEN_UNTIL_REVEALED, useRowReveal } from "@/components/useRowReveal";

export function rowNote(ranked: RankedTask, labelOf: (id: TaskId) => string): string {
  return [prerequisitesText(ranked.task, labelOf), ranked.task.notes.trim()].filter(Boolean).join(" · ");
}

const CONCEALED = "group-data-[layout=overlay]:group-data-[revealed=true]:invisible group-data-[layout=overlay]:group-has-[[data-state=open]]:invisible";

export function TaskRow({ ranked, position, showExtraBadge = true }: { ranked: RankedTask; position?: number; showExtraBadge?: boolean }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const note = rowNote(ranked, prerequisiteLabelOf(snapshot));
  const meta = taskMeta(ranked, new Date()).join(" · ");
  const { rowProps, actionsProps } = useRowReveal<HTMLElement>();
  return (
    <article
      {...rowProps}
      data-task
      className="group relative flex min-h-10 items-center gap-2.5 rounded-lg px-1 py-2 data-[revealed=true]:bg-muted"
    >
      {position !== undefined && (
        <span data-position className="w-[18px] shrink-0 text-right text-[12.5px] text-muted-foreground">
          {position}
        </span>
      )}
      <h3 title={ranked.task.title} className="max-w-[60%] min-w-0 truncate text-sm font-medium">{ranked.task.title}</h3>
      <ArticleIconButton ranked={ranked} />
      {note === "" ? (
        <span className="flex-1" />
      ) : (
        <span data-row-note title={note} className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">
          {note}
        </span>
      )}
      <div data-row-trailing className={`ml-auto flex shrink-0 items-center gap-1.5 ${CONCEALED}`}>
        <UrgencyBadge ranked={ranked} titleOf={titles} />
        <ImportanceBadge ranked={ranked} titleOf={titles} />
        {showExtraBadge && isExtra(ranked.task) && <ExtraBadge />}
        {meta && <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">{meta}</span>}
      </div>
      <div
        {...actionsProps}
        className={`absolute inset-y-0 right-1 flex items-center rounded-r-lg bg-muted pl-2 group-data-[layout=touch]:static group-data-[layout=touch]:bg-transparent group-data-[layout=touch]:pl-0 ${ROW_ACTIONS_HIDDEN_UNTIL_REVEALED}`}
      >
        <TaskActions ranked={ranked} layout="row" />
      </div>
    </article>
  );
}
