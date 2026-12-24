import { IMPORTANCE_LEVELS, URGENCY_LEVELS, type TagId } from "@/api/types";
import { EXTRA_OPTIONS, TAG_MODES, type TaskFilters } from "./filters";

export const SORTABLE_COLUMNS = ["title", "urgency", "importance", "pages", "difficulty", "time", "deadline"] as const;

export type ColumnId = (typeof SORTABLE_COLUMNS)[number];

export interface TasksViewState {
  sorting: { id: ColumnId; desc: boolean }[];
  filters: TaskFilters;
}

const STORAGE_KEY = "paper-ranker:tasks-view";
const VERSION = 3;
const VERSION_WITH_EXTRA_AS_TAG = 2;

export const DEFAULT_VIEW_STATE: TasksViewState = {
  sorting: [],
  filters: { urgency: [], importance: [], extra: "all", tags: [], tagMode: "any" },
};

type Unknown = Record<string, unknown>;

const isObject = (value: unknown): value is Unknown => typeof value === "object" && value !== null && !Array.isArray(value);

function kept<T>(value: unknown, allowed: readonly T[], fallback: T[]): T[] {
  if (!Array.isArray(value)) return fallback;
  return value.filter((item): item is T => allowed.includes(item as T));
}

function sortingFrom(value: unknown): TasksViewState["sorting"] {
  if (!Array.isArray(value)) return DEFAULT_VIEW_STATE.sorting;
  return value
    .filter(isObject)
    .filter((entry) => SORTABLE_COLUMNS.includes(entry.id as ColumnId) && typeof entry.desc === "boolean")
    .map((entry) => ({ id: entry.id as ColumnId, desc: entry.desc as boolean }));
}

function filtersFrom(value: unknown, version: number, knownTags: readonly TagId[]): TaskFilters {
  const defaults = DEFAULT_VIEW_STATE.filters;
  if (!isObject(value)) return defaults;
  const extra = version === VERSION_WITH_EXTRA_AS_TAG ? value.tag : value.extra;
  return {
    urgency: kept<number>(value.urgency, URGENCY_LEVELS, defaults.urgency),
    importance: kept<number>(value.importance, IMPORTANCE_LEVELS, defaults.importance),
    extra: EXTRA_OPTIONS.find((option) => option === extra) ?? defaults.extra,
    tags: kept<TagId>(value.tags, knownTags, defaults.tags),
    tagMode: TAG_MODES.find((mode) => mode === value.tagMode) ?? defaults.tagMode,
  };
}

function parse(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function loadViewState(storage: Storage, knownTags: readonly TagId[]): TasksViewState {
  const stored = parse(storage.getItem(STORAGE_KEY));
  if (!isObject(stored) || (stored.version !== VERSION && stored.version !== VERSION_WITH_EXTRA_AS_TAG)) return DEFAULT_VIEW_STATE;
  return { sorting: sortingFrom(stored.sorting), filters: filtersFrom(stored.filters, stored.version, knownTags) };
}

export function saveViewState(storage: Storage, state: TasksViewState): void {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...state }));
}
