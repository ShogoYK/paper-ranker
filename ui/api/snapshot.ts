import type { RankedTask, Snapshot, TaskId } from "./types";

export function allTasks(snapshot: Snapshot): RankedTask[] {
  return [...snapshot.inProgress, ...snapshot.queue, ...snapshot.extras, ...snapshot.done];
}

export function titleOf(snapshot: Snapshot): (id: TaskId) => string {
  const titles = new Map(allTasks(snapshot).map((ranked) => [ranked.task.id, ranked.task.title]));
  return (id) => titles.get(id) ?? "tarefa removida";
}

export function dependentsOf(snapshot: Snapshot, id: TaskId): RankedTask[] {
  return allTasks(snapshot).filter((ranked) => ranked.task.prerequisites.includes(id));
}
