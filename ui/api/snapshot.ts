import { EXTRA_TAG_ID, type RankedTask, type Snapshot, type Task, type TaskId } from "./types";

export function openTasks(snapshot: Snapshot): RankedTask[] {
  return [...snapshot.inProgress, ...snapshot.queue, ...snapshot.extras];
}

export function allTasks(snapshot: Snapshot): RankedTask[] {
  return [...openTasks(snapshot), ...snapshot.done];
}

export function titleOf(snapshot: Snapshot): (id: TaskId) => string {
  const titles = new Map(allTasks(snapshot).map((ranked) => [ranked.task.id, ranked.task.title]));
  return (id) => titles.get(id) ?? "tarefa removida";
}

export function taskLabel(task: Task): string {
  return task.status === "done" ? `${task.title} (concluída)` : task.title;
}

export function prerequisiteLabelOf(snapshot: Snapshot): (id: TaskId) => string {
  const labels = new Map(allTasks(snapshot).map((ranked) => [ranked.task.id, taskLabel(ranked.task)]));
  return (id) => labels.get(id) ?? "tarefa removida";
}

export function dependentsOf(snapshot: Snapshot, id: TaskId): RankedTask[] {
  return allTasks(snapshot).filter((ranked) => ranked.task.prerequisites.includes(id));
}

export function isExtra(task: Task): boolean {
  return task.tags.includes(EXTRA_TAG_ID);
}
