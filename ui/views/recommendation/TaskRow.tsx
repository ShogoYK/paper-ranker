import type { RankedTask } from "@/api/types";
import { prerequisiteLabelOf, tagsOfTask, titleOf } from "@/api/snapshot";
import { EXTRA_TAG_ID } from "@/api/types";
import { ArticleIconButton } from "@/components/ArticleLink";
import { ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { opensTask } from "@/components/opensTask";
import { TagBadges } from "@/components/TagBadges";
import { TaskActions } from "@/components/TaskActions";
import { prerequisitesText, taskMeta } from "@/components/taskMeta";
import { TaskTitleButton } from "@/components/TaskTitleButton";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { plainNotes } from "@/notes/format";
import { FormattedNotes } from "@/notes/FormattedNotes";
import { ROW_ACTIONS_HIDDEN_UNTIL_REVEALED, RowMenuOpenChange, useRowReveal } from "@/components/useRowReveal";

const CONCEALED = "group-data-[layout=overlay]:group-data-[revealed=true]:invisible";

export function TaskRow({ ranked, position, hideExtra = false }: { ranked: RankedTask; position?: number; hideExtra?: boolean }) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const prerequisites = prerequisitesText(ranked.task, prerequisiteLabelOf(snapshot));
  const notes = plainNotes(ranked.task.notes).trim();
  const plainRowNote = [prerequisites, notes].filter(Boolean).join(" · ");
  const meta = taskMeta(ranked, new Date()).join(" · ");
  const tags = tagsOfTask(snapshot, ranked.task).filter((tag) => !hideExtra || tag.id !== EXTRA_TAG_ID);
  const { rowProps, actionsProps, onMenuOpenChange, spendTapOnReveal } = useRowReveal<HTMLElement>();
  const dialogs = useDialogs();
  return (
    <article
      {...rowProps}
      data-task
      onClick={(event) => {
        if (!spendTapOnReveal() && opensTask(event)) dialogs.view(ranked.task.id);
      }}
      className="group relative flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-1 py-2 data-[revealed=true]:bg-muted"
    >
      {position !== undefined && (
        <span data-position className="w-[18px] shrink-0 text-right text-[12.5px] text-muted-foreground">
          {position}
        </span>
      )}
      <h3 title={ranked.task.title} className="flex max-w-[60%] min-w-0 text-sm font-medium">
        <TaskTitleButton ranked={ranked} className="min-w-0 truncate" />
      </h3>
      <ArticleIconButton ranked={ranked} />
      {tags.length > 0 && (
        <span data-row-tags className="flex shrink-0">
          <TagBadges tags={tags} limit={2} />
        </span>
      )}
      {plainRowNote === "" ? (
        <span className="flex-1" />
      ) : (
        <span data-row-note title={plainRowNote} className="min-w-0 flex-[1_1_0] truncate text-[12.5px] text-muted-foreground">
          {prerequisites}
          {prerequisites && notes && " · "}
          {notes && <FormattedNotes text={ranked.task.notes} />}
        </span>
      )}
      <div data-row-trailing className={`ml-auto flex shrink-0 items-center gap-1.5 ${CONCEALED}`}>
        <UrgencyBadge ranked={ranked} titleOf={titles} />
        <ImportanceBadge ranked={ranked} titleOf={titles} />
        {meta && <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">{meta}</span>}
      </div>
      <div
        {...actionsProps}
        className={`absolute inset-y-0 right-1 flex items-center rounded-r-lg bg-muted pl-2 group-data-[layout=touch]:static group-data-[layout=touch]:bg-transparent group-data-[layout=touch]:pl-0 ${ROW_ACTIONS_HIDDEN_UNTIL_REVEALED}`}
      >
        <RowMenuOpenChange.Provider value={onMenuOpenChange}>
          <TaskActions ranked={ranked} layout="row" />
        </RowMenuOpenChange.Provider>
      </div>
    </article>
  );
}
