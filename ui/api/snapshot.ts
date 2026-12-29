import { EXTRA_TAG_ID, type RankedTask, type Snapshot, type Tag, type Task, type TaskId } from "./types";

export function openTasks(snapshot: Snapshot): RankedTask[] {
  return [...snapshot.inProgress, ...snapshot.queue, ...snapshot.extras];
}

export function allTasks(snapshot: Snapshot): RankedTask[] {
  return [...openTasks(snapshot), ...snapshot.done];
}

function oncePerSnapshot<T>(build: (snapshot: Snapshot) => T): (snapshot: Snapshot) => T {
  const built = new WeakMap<Snapshot, T>();
  return (snapshot) => {
    const known = built.get(snapshot);
    if (known !== undefined) return known;
    const value = build(snapshot);
    built.set(snapshot, value);
    return value;
  };
}

function taskTexts(snapshot: Snapshot, textOf: (task: Task) => string): (id: TaskId) => string {
  const texts = new Map(allTasks(snapshot).map((ranked) => [ranked.task.id, textOf(ranked.task)]));
  return (id) => texts.get(id) ?? "tarefa removida";
}

export const titleOf = oncePerSnapshot((snapshot) => taskTexts(snapshot, (task) => task.title));

export function taskLabel(task: Task): string {
  return task.status === "done" ? `${task.title} (concluída)` : task.title;
}

export const prerequisiteLabelOf = oncePerSnapshot((snapshot) => taskTexts(snapshot, taskLabel));

export function isExtra(task: Task): boolean {
  return task.tags.includes(EXTRA_TAG_ID);
}

const tagCollator = new Intl.Collator("pt-BR", { sensitivity: "accent" });

export function sameTagName(a: string, b: string): boolean {
  return tagCollator.compare(a, b) === 0;
}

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
  return userTags(snapshot).find((tag) => sameTagName(tag.name, wanted));
}
