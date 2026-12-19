import type { RankedTask, Status } from "@/api/types";
import { isExtra } from "@/api/snapshot";
import { normalizeForSearch } from "@/format";

export const EXTRA_OPTIONS = ["all", "only", "none"] as const;
export const STATUS_OPTIONS: readonly Status[] = ["pending", "inProgress", "done"];

export type ExtraFilter = (typeof EXTRA_OPTIONS)[number];

export interface TaskFilters {
  urgency: number[];
  importance: number[];
  extra: ExtraFilter;
  status: Status[];
}

export const STATUS_LABELS: Record<Status, string> = {
  pending: "pendente",
  inProgress: "em andamento",
  done: "concluída",
};

export const EXTRA_LABELS: Record<ExtraFilter, string> = {
  all: "Todas",
  only: "Só extras",
  none: "Sem extras",
};

const allowsAny = <T>(chosen: readonly T[], value: T) => chosen.length === 0 || chosen.includes(value);

export function matchesFilters(ranked: RankedTask, filters: TaskFilters, search: string): boolean {
  const extraMatches = filters.extra === "all" || (filters.extra === "only") === isExtra(ranked.task);
  return (
    allowsAny(filters.urgency, ranked.effective.urgency) &&
    allowsAny(filters.importance, ranked.effective.importance) &&
    allowsAny(filters.status, ranked.task.status) &&
    extraMatches &&
    normalizeForSearch(ranked.task.title).includes(normalizeForSearch(search.trim()))
  );
}
