export type TaskId = string;
export type TagId = string;
export type Status = "pending" | "inProgress" | "done";
export type Action = "start" | "pause" | "complete" | "reopen";

export const URGENCY_LEVELS = [1, 3, 5] as const;
export const IMPORTANCE_LEVELS = [1, 2, 3, 4, 5] as const;
export const DIFFICULTY_LEVELS = [1, 2, 3] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];
export type ImportanceLevel = (typeof IMPORTANCE_LEVELS)[number];
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export const URGENCY_MEANINGS: Record<number, string> = { 1: "não é urgente", 3: "preciso para a próxima etapa", 5: "urgente imediato" } satisfies Record<UrgencyLevel, string>;
export const DIFFICULTY_MEANINGS: Record<number, string> = { 1: "simples ou conhecido", 2: "normal", 3: "denso ou novo" } satisfies Record<DifficultyLevel, string>;

export interface Task {
  id: TaskId;
  title: string;
  urgency: number;
  importance: number;
  tags: TagId[];
  pages: number | null;
  difficulty: number | null;
  minutes: number | null;
  deadline: string | null;
  prerequisites: TaskId[];
  notes: string;
  article: string | null;
  status: Status;
  createdAt: string;
  completedAt: string | null;
}

export interface Tag {
  id: TagId;
  name: string;
  color: string;
}

export interface TagDraft {
  name: string;
  color: string;
}

export interface Effective {
  urgency: number;
  urgencySource: TaskId | null;
  importance: number;
  importanceSource: TaskId | null;
}

export interface RankedTask {
  task: Task;
  effective: Effective;
  queuePosition: number | null;
  actions: Action[];
  affectedByDeletion: TaskId[];
}

export interface Snapshot {
  inProgress: RankedTask[];
  queue: RankedTask[];
  extras: RankedTask[];
  done: RankedTask[];
  tags: Tag[];
}

export interface TaskDraft {
  title: string;
  urgency: number;
  importance: number;
  tags: string[];
  pages: number | null;
  difficulty: number | null;
  minutes: number | null;
  deadline: string | null;
  prerequisites: TaskId[];
  notes: string;
  article: string | null;
}

export interface BackupSummary {
  exportedAt: string;
  taskCount: number;
}

export const EXTRA_TAG_ID = "00000000-0000-0000-0000-000000000001";

export const EMPTY_SNAPSHOT: Snapshot = { inProgress: [], queue: [], extras: [], done: [], tags: [] };

export type DraftField = "title" | "urgency" | "importance" | "tags" | "pages" | "difficulty" | "minutes" | "article";

export interface CommandError {
  field?: DraftField;
  message: string;
}
