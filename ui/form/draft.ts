import { EXTRA_TAG_ID, type Task, type TaskDraft, type TaskId } from "@/api/types";
import { isExtra } from "@/api/snapshot";
import { DURATION_MESSAGE, durationText, minutesOfDuration } from "./duration";

export interface FormValues {
  title: string;
  urgency: string;
  importance: string;
  extra: boolean;
  otherTags: string[];
  pages: string;
  difficulty: string;
  minutes: string;
  deadline: string;
  prerequisites: TaskId[];
  notes: string;
  article: string;
}

export type FormDraft = Omit<TaskDraft, "article">;
export type DraftResult = { draft: FormDraft } | { field: keyof FormValues; message: string };

const NOT_A_WHOLE_NUMBER = "Use um número inteiro, sem vírgula.";
const LARGEST_STORED_NUMBER = 4_294_967_295;

export function emptyForm(): FormValues {
  return {
    title: "",
    urgency: "",
    importance: "",
    extra: false,
    otherTags: [],
    pages: "",
    difficulty: "",
    minutes: "",
    deadline: "",
    prerequisites: [],
    notes: "",
    article: "",
  };
}

const textOf = (value: number | null) => (value === null ? "" : String(value));

export function formFromTask(task: Task): FormValues {
  return {
    title: task.title,
    urgency: String(task.urgency),
    importance: String(task.importance),
    extra: isExtra(task),
    otherTags: task.tags.filter((tag) => tag !== EXTRA_TAG_ID),
    pages: textOf(task.pages),
    difficulty: textOf(task.difficulty),
    minutes: task.minutes === null ? "" : durationText(task.minutes),
    deadline: task.deadline ?? "",
    prerequisites: task.prerequisites,
    notes: task.notes,
    article: task.article ?? "",
  };
}

class FieldError {
  constructor(
    readonly field: keyof FormValues,
    readonly message: string,
  ) {}
}

export const WHOLE_NUMBER = /^\d+$/;
export const COMPLETE_DATE = /^\d{4}-\d{2}-\d{2}$/;

function wholeNumber(values: FormValues, field: "pages" | "difficulty"): number | null {
  const text = values[field].trim();
  if (text === "") return null;
  if (!WHOLE_NUMBER.test(text)) throw new FieldError(field, NOT_A_WHOLE_NUMBER);
  const value = Number(text);
  if (value > LARGEST_STORED_NUMBER) throw new FieldError(field, "Número grande demais.");
  return value;
}

function duration(values: FormValues): number | null {
  const text = values.minutes.trim();
  if (text === "") return null;
  const minutes = minutesOfDuration(text);
  if (minutes === null) throw new FieldError("minutes", DURATION_MESSAGE);
  if (minutes > LARGEST_STORED_NUMBER) throw new FieldError("minutes", "Número grande demais.");
  return minutes;
}

function calendarDate(values: FormValues, dateFieldIncomplete: boolean): string | null {
  if (values.deadline === "" && !dateFieldIncomplete) return null;
  if (dateFieldIncomplete || !COMPLETE_DATE.test(values.deadline)) throw new FieldError("deadline", "Use uma data completa, com ano de 4 dígitos.");
  return values.deadline;
}

function chosen(values: FormValues, field: "urgency" | "importance", message: string): number {
  if (values[field] === "") throw new FieldError(field, message);
  return Number(values[field]);
}

export function toDraft(values: FormValues, dateFieldIncomplete = false): DraftResult {
  try {
    return {
      draft: {
        title: values.title,
        urgency: chosen(values, "urgency", "Escolha a urgência."),
        importance: chosen(values, "importance", "Escolha a importância."),
        tags: values.extra ? [EXTRA_TAG_ID, ...values.otherTags] : values.otherTags,
        pages: wholeNumber(values, "pages"),
        difficulty: wholeNumber(values, "difficulty"),
        minutes: duration(values),
        deadline: calendarDate(values, dateFieldIncomplete),
        prerequisites: values.prerequisites,
        notes: values.notes,
      },
    };
  } catch (error) {
    if (error instanceof FieldError) return { field: error.field, message: error.message };
    throw error;
  }
}
