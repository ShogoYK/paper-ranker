import type { ColumnDef } from "@tanstack/react-table";
import type { RankedTask, Tag, Task, TaskId } from "@/api/types";
import { ArticleIconButton } from "@/components/ArticleLink";
import { ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { TagBadges } from "@/components/TagBadges";
import { TaskActions } from "@/components/TaskActions";
import { isExtra } from "@/api/snapshot";
import { formatDeadline, formatMinutes } from "@/format";
import type { ColumnId } from "./viewState";

interface ColumnContext {
  titleOf: (id: TaskId) => string;
  prerequisiteLabel: (id: TaskId) => string;
  onEdit: (id: TaskId) => void;
  tagsOf: (task: Task) => Tag[];
}

type Column = ColumnDef<RankedTask, unknown> & { id: ColumnId | "prerequisites" | "actions"; header: string };

export function taskColumns({ titleOf, prerequisiteLabel, onEdit, tagsOf }: ColumnContext): Column[] {
  return [
    {
      id: "title",
      header: "Título",
      accessorFn: (r) => r.task.title,
      sortingFn: (a, b) => a.original.task.title.localeCompare(b.original.task.title, "pt-BR"),
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <button
            title={row.original.task.title}
            className="block min-w-0 truncate text-left font-medium hover:underline"
            onClick={() => onEdit(row.original.task.id)}
          >
            {row.original.task.title}
          </button>
          <ArticleIconButton ranked={row.original} />
        </div>
      ),
    },
    {
      id: "urgency",
      header: "Urg",
      accessorFn: (r) => r.effective.urgency,
      cell: ({ row }) => <UrgencyBadge ranked={row.original} titleOf={titleOf} compact />,
    },
    {
      id: "importance",
      header: "Imp",
      accessorFn: (r) => r.effective.importance,
      cell: ({ row }) => <ImportanceBadge ranked={row.original} titleOf={titleOf} compact />,
    },
    {
      id: "tag",
      header: "Tag",
      accessorFn: (r) => (isExtra(r.task) ? 1 : 0),
      cell: ({ row }) => <TagBadges tags={tagsOf(row.original.task)} limit={2} />,
    },
    { id: "pages", header: "Pág", accessorFn: (r) => r.task.pages ?? undefined, sortUndefined: "last" },
    { id: "difficulty", header: "Dif.", accessorFn: (r) => r.task.difficulty ?? undefined, sortUndefined: "last" },
    {
      id: "time",
      header: "Tempo",
      accessorFn: (r) => r.task.minutes ?? undefined,
      sortUndefined: "last",
      cell: ({ row }) => (row.original.task.minutes === null ? null : formatMinutes(row.original.task.minutes)),
    },
    {
      id: "deadline",
      header: "Prazo",
      accessorFn: (r) => r.task.deadline ?? undefined,
      sortUndefined: "last",
      sortingFn: "basic",
      cell: ({ row }) => (row.original.task.deadline ? formatDeadline(row.original.task.deadline, new Date()) : null),
    },
    {
      id: "prerequisites",
      header: "Pré-requisitos",
      enableSorting: false,
      cell: ({ row }) => {
        const labels = row.original.task.prerequisites.map(prerequisiteLabel).join(", ");
        return (
          <span title={labels || undefined} className="block max-w-[240px] truncate text-muted-foreground">
            {labels}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "Ações",
      enableSorting: false,
      cell: ({ row }) => <TaskActions ranked={row.original} layout="row" />,
    },
  ];
}
