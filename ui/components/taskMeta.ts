import type { RankedTask, Task, TaskId } from "@/api/types";
import { formatDeadline, formatMinutes } from "@/format";

export function taskMeta({ task }: RankedTask, today: Date): string[] {
  return [
    task.minutes !== null && formatMinutes(task.minutes),
    task.pages !== null && `${task.pages} pág.`,
    task.difficulty !== null && `dif. ${task.difficulty}`,
    task.deadline !== null && formatDeadline(task.deadline, today),
  ].filter((item): item is string => item !== false);
}

export function prerequisitesText(task: Task, labelOf: (id: TaskId) => string): string | null {
  return task.prerequisites.length > 0 ? `depois de ${task.prerequisites.map(labelOf).join(", ")}` : null;
}
