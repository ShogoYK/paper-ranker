import type { ColumnDef } from "@tanstack/react-table";
import type { RankedTask, Status, TaskId } from "@/api/types";
import { ExtraBadge, ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { TaskActions } from "@/components/TaskActions";
import { isExtra } from "@/api/snapshot";
import { formatDeadline, formatMinutes } from "@/format";
import { STATUS_LABELS } from "./filters";
import type { ColumnId } from "./viewState";

const STATUS_ORDER: Record<Status, number> = { inProgress: 0, pending: 1, done: 2 };

interface ColumnContext {
  titleOf: (id: TaskId) => string;
  prerequisiteLabel: (id: TaskId) => string;
  onEdit: (id: TaskId) => void;
}

type Column = ColumnDef<RankedTask, unknown> & { id: ColumnId | "prerequisites" | "actions"; header: string };

function queueLabel(ranked: RankedTask): string {
  if (ranked.task.status === "inProgress") return "em andamento";
  return ranked.queuePosition === null ? "—" : `${ranked.queuePosition}º`;
}

export function taskColumns({ titleOf, prerequisiteLabel, onEdit }: ColumnContext): Column[] {
  return [
    {
      id: "title",
      header: "Título",
      accessorFn: (r) => r.task.title,
      sortingFn: (a, b) => a.original.task.title.localeCompare(b.original.task.title, "pt-BR"),
      cell: ({ row }) => (
        <button className="text-left block max-w-36 font-title text-base break-words hover:underline" onClick={() => onEdit(row.original.task.id)}>
          {row.original.task.title}
        </button>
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
      id: "extra",
      header: "Extra",
      accessorFn: (r) => (isExtra(r.task) ? 1 : 0),
      cell: ({ row }) => (isExtra(row.original.task) ? <ExtraBadge /> : null),
    },
    { id: "pages", header: "Pág", accessorFn: (r) => r.task.pages ?? undefined, sortUndefined: "last" },
    { id: "difficulty", header: "Dif.", accessorFn: (r) => r.task.difficulty ?? undefined, sortUndefined: "last" },
    {
      id: "time",
      header: "Tempo",
      accessorFn: (r) => r.estimatedMinutes ?? undefined,
      sortUndefined: "last",
      cell: ({ row }) => (row.original.estimatedMinutes === null ? null : formatMinutes(row.original.estimatedMinutes)),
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
      cell: ({ row }) => (
        <span className="block max-w-56 break-words whitespace-normal">{row.original.task.prerequisites.map(prerequisiteLabel).join(", ")}</span>
      ),
    },
    {
      id: "queue",
      header: "Fila",
      accessorFn: (r) => (r.task.status === "inProgress" ? 0 : (r.queuePosition ?? undefined)),
      sortUndefined: "last",
      cell: ({ row }) => <span className="whitespace-normal">{queueLabel(row.original)}</span>,
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (r) => STATUS_ORDER[r.task.status],
      cell: ({ row }) => <span className="whitespace-normal">{STATUS_LABELS[row.original.task.status]}</span>,
    },
    {
      id: "actions",
      header: "Ações",
      enableSorting: false,
      cell: ({ row }) => <TaskActions ranked={row.original} layout="row" />,
    },
  ];
}
