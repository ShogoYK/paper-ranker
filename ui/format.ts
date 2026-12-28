const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const FULL_WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const twoDigits = (value: number | string) => String(value).padStart(2, "0");

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `~${minutes}min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `~${hours}h` : `~${hours}h${twoDigits(rest)}`;
}

function deadlineParts(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return { year, dayMonth: `${twoDigits(day)}/${twoDigits(month)}`, weekday: new Date(year, month - 1, day).getDay() };
}

export function formatDeadline(isoDate: string, today: Date): string {
  const { year, dayMonth, weekday } = deadlineParts(isoDate);
  const shown = year === today.getFullYear() ? dayMonth : `${dayMonth}/${year}`;
  return `${WEEKDAYS[weekday]} ${shown}`;
}

export function formatFullDeadline(isoDate: string): string {
  const { year, dayMonth, weekday } = deadlineParts(isoDate);
  return `${FULL_WEEKDAYS[weekday]} ${dayMonth}/${year}`;
}

export function normalizeForSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function formatDateTime(iso: string): string {
  const at = new Date(iso);
  const date = `${twoDigits(at.getDate())}/${twoDigits(at.getMonth() + 1)}/${at.getFullYear()}`;
  return `${date} ${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}`;
}

export function countTasks(count: number): string {
  return count === 0 ? "nenhuma tarefa" : plural(count, "tarefa", "tarefas");
}
