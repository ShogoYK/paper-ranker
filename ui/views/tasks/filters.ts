import { EXTRA_TAG_ID, type RankedTask, type Status } from "@/api/types";
import { normalizeForSearch } from "@/format";

export const URGENCY_OPTIONS = [1, 3, 5] as const;
export const IMPORTANCE_OPTIONS = [1, 2, 3, 4, 5] as const;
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

export function isExtra(ranked: RankedTask): boolean {
  return ranked.task.tags.includes(EXTRA_TAG_ID);
}

const allowsAny = <T>(chosen: readonly T[], value: T) => chosen.length === 0 || chosen.includes(value);

export function matchesFilters(ranked: RankedTask, filters: TaskFilters, search: string): boolean {
  const extraMatches = filters.extra === "all" || (filters.extra === "only") === isExtra(ranked);
  return (
    allowsAny(filters.urgency, ranked.effective.urgency) &&
    allowsAny(filters.importance, ranked.effective.importance) &&
    allowsAny(filters.status, ranked.task.status) &&
    extraMatches &&
    normalizeForSearch(ranked.task.title).includes(normalizeForSearch(search.trim()))
  );
}
