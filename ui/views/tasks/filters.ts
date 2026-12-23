import type { RankedTask } from "@/api/types";
import { isExtra } from "@/api/snapshot";
import { normalizeForSearch } from "@/format";

export const TAG_OPTIONS = ["all", "only", "none"] as const;

export type TagFilter = (typeof TAG_OPTIONS)[number];

export interface TaskFilters {
  urgency: number[];
  importance: number[];
  tag: TagFilter;
}

export const TAG_LABELS: Record<TagFilter, string> = {
  all: "Todas",
  only: "Só extras",
  none: "Sem extras",
};

const allowsAny = <T>(chosen: readonly T[], value: T) => chosen.length === 0 || chosen.includes(value);

export function matchesFilters(ranked: RankedTask, filters: TaskFilters, search: string): boolean {
  const tagMatches = filters.tag === "all" || (filters.tag === "only") === isExtra(ranked.task);
  return (
    allowsAny(filters.urgency, ranked.effective.urgency) &&
    allowsAny(filters.importance, ranked.effective.importance) &&
    tagMatches &&
    normalizeForSearch(ranked.task.title).includes(normalizeForSearch(search.trim()))
  );
}
