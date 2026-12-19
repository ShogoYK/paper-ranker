import { IMPORTANCE_LEVELS, URGENCY_LEVELS } from "@/api/types";
import { EXTRA_OPTIONS, STATUS_OPTIONS, type TaskFilters } from "./filters";

export const SORTABLE_COLUMNS = ["title", "urgency", "importance", "extra", "pages", "difficulty", "time", "deadline", "queue", "status"] as const;

export type ColumnId = (typeof SORTABLE_COLUMNS)[number];

export interface TasksViewState {
  sorting: { id: ColumnId; desc: boolean }[];
  filters: TaskFilters;
}

const STORAGE_KEY = "paper-ranker:tasks-view";
const VERSION = 1;

export const DEFAULT_VIEW_STATE: TasksViewState = {
  sorting: [],
  filters: { urgency: [], importance: [], extra: "all", status: ["pending", "inProgress"] },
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

function filtersFrom(value: unknown): TaskFilters {
  const defaults = DEFAULT_VIEW_STATE.filters;
  if (!isObject(value)) return defaults;
  return {
    urgency: kept<number>(value.urgency, URGENCY_LEVELS, defaults.urgency),
    importance: kept<number>(value.importance, IMPORTANCE_LEVELS, defaults.importance),
    extra: EXTRA_OPTIONS.find((option) => option === value.extra) ?? defaults.extra,
    status: kept(value.status, STATUS_OPTIONS, defaults.status),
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

export function loadViewState(storage: Storage): TasksViewState {
  const stored = parse(storage.getItem(STORAGE_KEY));
  if (!isObject(stored) || stored.version !== VERSION) return DEFAULT_VIEW_STATE;
  return { sorting: sortingFrom(stored.sorting), filters: filtersFrom(stored.filters) };
}

export function saveViewState(storage: Storage, state: TasksViewState): void {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...state }));
}
