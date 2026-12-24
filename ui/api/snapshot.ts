import { EXTRA_TAG_ID, type RankedTask, type Snapshot, type Tag, type Task, type TaskId } from "./types";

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

export const tagCollator = new Intl.Collator("pt-BR", { sensitivity: "accent" });

function byName(a: Tag, b: Tag): number {
  return tagCollator.compare(a.name, b.name);
}

export function userTags(snapshot: Snapshot): Tag[] {
  return snapshot.tags.filter((tag) => tag.id !== EXTRA_TAG_ID).sort(byName);
}

export function extraTag(snapshot: Snapshot): Tag {
  const extra = snapshot.tags.find((tag) => tag.id === EXTRA_TAG_ID);
  if (!extra) throw new Error("o retrato não traz a tag Conhecimento extra");
  return extra;
}

export function tagsOfTask(snapshot: Snapshot, task: Task): Tag[] {
  const own = snapshot.tags.filter((tag) => task.tags.includes(tag.id));
  const extra = own.filter((tag) => tag.id === EXTRA_TAG_ID);
  return [...extra, ...own.filter((tag) => tag.id !== EXTRA_TAG_ID).sort(byName)];
}

export function tagByName(snapshot: Snapshot, name: string): Tag | undefined {
  const wanted = name.trim();
  return userTags(snapshot).find((tag) => tagCollator.compare(tag.name, wanted) === 0);
}
