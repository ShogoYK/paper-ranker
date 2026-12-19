export type TaskId = string;
export type Status = "pending" | "inProgress" | "done";

export interface Task {
  id: TaskId;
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
  status: Status;
  createdAt: string;
  completedAt: string | null;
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
  estimatedMinutes: number | null;
  queuePosition: number | null;
}

export interface Snapshot {
  inProgress: RankedTask[];
  queue: RankedTask[];
  extras: RankedTask[];
  done: RankedTask[];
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
}

export const EXTRA_TAG_ID = "00000000-0000-0000-0000-000000000001";

export const EMPTY_SNAPSHOT: Snapshot = { inProgress: [], queue: [], extras: [], done: [] };
