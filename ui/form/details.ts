import { formatDeadline, formatMinutes } from "@/format";
import type { FormValues } from "./draft";

export const DETAIL_FIELDS = ["difficulty", "pages", "minutes", "deadline"] as const satisfies readonly (keyof FormValues)[];

const WHOLE_NUMBER = /^\d+$/;
const COMPLETE_DATE = /^\d{4}-\d{2}-\d{2}$/;

function pagesSummary(text: string): string {
  if (!WHOLE_NUMBER.test(text)) return `${text} páginas`;
  return Number(text) === 1 ? "1 página" : `${Number(text)} páginas`;
}

const minutesSummary = (text: string) => (WHOLE_NUMBER.test(text) ? formatMinutes(Number(text)) : `${text} min`);

export function detailsSummary(values: FormValues, today: Date): string {
  const difficulty = values.difficulty.trim();
  const pages = values.pages.trim();
  const minutes = values.minutes.trim();
  const deadline = values.deadline.trim();
  const parts = [
    difficulty && `dificuldade ${difficulty}`,
    pages && pagesSummary(pages),
    minutes && minutesSummary(minutes),
    COMPLETE_DATE.test(deadline) && `prazo ${formatDeadline(deadline, today)}`,
  ];
  return parts.filter(Boolean).join(", ");
}
