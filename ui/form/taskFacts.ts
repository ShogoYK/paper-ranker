import { isExtra } from "@/api/snapshot";
import type { RankedTask, TaskId } from "@/api/types";
import { formatDateTime } from "@/format";

function statusFacts({ task, queuePosition }: RankedTask): string[] {
  if (task.status === "inProgress") return ["Em andamento"];
  if (task.status === "done") return task.completedAt ? [`Concluída em ${formatDateTime(task.completedAt)}`] : ["Concluída"];
  if (queuePosition !== null) return ["Pendente", `nº ${queuePosition} na fila`];
  return isExtra(task) ? ["Pendente", "fora da fila"] : ["Pendente"];
}

export function taskFooter(ranked: RankedTask): string {
  return [...statusFacts(ranked), `criada em ${formatDateTime(ranked.task.createdAt)}`].join(" · ");
}

export function inheritedFrom(source: TaskId | null, own: number, titleOf: (id: TaskId) => string): string | null {
  return source === null ? null : `herdada de ${titleOf(source)} · própria: ${own}`;
}
