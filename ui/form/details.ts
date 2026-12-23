import { formatDeadline, formatMinutes } from "@/format";
import { COMPLETE_DATE, WHOLE_NUMBER, type FormValues } from "./draft";

export const DETAILS_PLACEHOLDER = "dificuldade, páginas, tempo, prazo";

export const DETAIL_FIELDS = ["difficulty", "pages", "minutes", "deadline"] as const satisfies readonly (keyof FormValues)[];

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
  return parts.filter(Boolean).join(", ") || DETAILS_PLACEHOLDER;
}
