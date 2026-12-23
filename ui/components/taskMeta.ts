import type { RankedTask, Task, TaskId } from "@/api/types";
import { formatDeadline, formatMinutes } from "@/format";

export function taskMeta({ task, estimatedMinutes }: RankedTask, today: Date): string[] {
  return [
    estimatedMinutes !== null && formatMinutes(estimatedMinutes),
    task.pages !== null && `${task.pages} pág.`,
    task.difficulty !== null && `dif. ${task.difficulty}`,
    task.deadline !== null && formatDeadline(task.deadline, today),
  ].filter((item): item is string => item !== false);
}

export function prerequisitesText(task: Task, labelOf: (id: TaskId) => string): string | null {
  return task.prerequisites.length > 0 ? `depois de ${task.prerequisites.map(labelOf).join(", ")}` : null;
}
