import type { RankedTask, TagId } from "@/api/types";
import { isExtra } from "@/api/snapshot";
import { normalizeForSearch } from "@/format";

export const EXTRA_OPTIONS = ["all", "only", "none"] as const;

export type ExtraFilter = (typeof EXTRA_OPTIONS)[number];

export const TAG_MODES = ["any", "all"] as const;

export type TagMode = (typeof TAG_MODES)[number];

export interface TaskFilters {
  urgency: number[];
  importance: number[];
  extra: ExtraFilter;
  tags: TagId[];
  tagMode: TagMode;
}

export const EXTRA_LABELS: Record<ExtraFilter, string> = {
  all: "Todas",
  only: "Só extras",
  none: "Sem extras",
};

export const TAG_MODE_LABELS: Record<TagMode, string> = {
  any: "Qualquer uma (OU)",
  all: "Todas (E)",
};

const allowsAny = <T>(chosen: readonly T[], value: T) => chosen.length === 0 || chosen.includes(value);

function matchesTags(tags: TagId[], filters: TaskFilters): boolean {
  if (filters.tags.length === 0) return true;
  const has = (tag: TagId) => tags.includes(tag);
  return filters.tagMode === "all" ? filters.tags.every(has) : filters.tags.some(has);
}

export function matchesFilters(ranked: RankedTask, filters: TaskFilters, search: string): boolean {
  const extraMatches = filters.extra === "all" || (filters.extra === "only") === isExtra(ranked.task);
  return (
    allowsAny(filters.urgency, ranked.effective.urgency) &&
    allowsAny(filters.importance, ranked.effective.importance) &&
    extraMatches &&
    matchesTags(ranked.task.tags, filters) &&
    normalizeForSearch(ranked.task.title).includes(normalizeForSearch(search.trim()))
  );
}

export function withoutUnknownTags(filters: TaskFilters, known: readonly TagId[]): TaskFilters {
  const tags = filters.tags.filter((tag) => known.includes(tag));
  return tags.length === filters.tags.length ? filters : { ...filters, tags };
}
