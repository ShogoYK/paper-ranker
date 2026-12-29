import type { Action, RankedTask, Snapshot, Status, TaskId } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import mondayJson from "../fixtures/monday.json";
import mondayNextDoneJson from "../fixtures/monday-next-done.json";
import mondayRelatorioStartedJson from "../fixtures/monday-relatorio-started.json";
import mondayTwoStartedJson from "../fixtures/monday-two-started.json";
import mondayThreeStartedJson from "../fixtures/monday-three-started.json";

type AsJson<T> = T extends string
  ? string
  : T extends (infer Item)[]
    ? AsJson<Item>[]
    : T extends object
      ? { [Key in keyof T]: AsJson<T[Key]> }
      : T;

const STATUSES: readonly string[] = ["pending", "inProgress", "done"] satisfies Status[];
const ACTIONS: readonly string[] = ["start", "pause", "complete", "reopen"] satisfies Action[];

export function snapshotFromJson(json: AsJson<Snapshot>): Snapshot {
  for (const ranked of allTasks(json as Snapshot)) {
    if (!STATUSES.includes(ranked.task.status)) throw new Error(`Status desconhecido na fixture: ${ranked.task.status}`);
    const unknown = ranked.actions.find((action) => !ACTIONS.includes(action));
    if (unknown) throw new Error(`Ação desconhecida na fixture: ${unknown}`);
  }
  return json as Snapshot;
}

export const monday = snapshotFromJson(mondayJson);
export const mondayNextDone = snapshotFromJson(mondayNextDoneJson);
export const mondayRelatorioStarted = snapshotFromJson(mondayRelatorioStartedJson);
export const mondayTwoStarted = snapshotFromJson(mondayTwoStartedJson);
export const mondayThreeStarted = snapshotFromJson(mondayThreeStartedJson);

export function rankedOf(snapshot: Snapshot, title: string): RankedTask {
  const found = allTasks(snapshot).find((ranked) => ranked.task.title === title);
  if (!found) throw new Error(`Tarefa "${title}" não está no retrato`);
  return found;
}

export function idOf(snapshot: Snapshot, title: string): TaskId {
  return rankedOf(snapshot, title).task.id;
}

export function tagIdOf(snapshot: Snapshot, name: string): string {
  const found = snapshot.tags.find((tag) => tag.name === name);
  if (!found) throw new Error(`Tag "${name}" não está no retrato`);
  return found.id;
}
