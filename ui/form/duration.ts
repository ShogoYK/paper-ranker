import { twoDigits } from "@/format";

export const DURATION_MESSAGE = "Use horas e minutos, como 03:00 para 3 horas.";
export const DURATION_PLACEHOLDER = "hh:mm";

const DURATION = /^(\d+):([0-5]\d)$/;
const PART_DIGITS = 2;

const digitsOf = (text: string) => text.replace(/\D/g, "");

export function maskDuration(typed: string): string {
  const colon = typed.indexOf(":");
  if (colon === -1) {
    const digits = digitsOf(typed).slice(0, PART_DIGITS * 2);
    return digits.length > PART_DIGITS ? `${digits.slice(0, PART_DIGITS)}:${digits.slice(PART_DIGITS)}` : digits;
  }
  const hours = digitsOf(typed.slice(0, colon)).slice(0, PART_DIGITS);
  const minutes = digitsOf(typed.slice(colon + 1)).slice(0, PART_DIGITS);
  return `${hours === "" ? "" : twoDigits(hours)}:${minutes}`;
}

export function minutesOfDuration(text: string): number | null {
  const match = DURATION.exec(text);
  return match === null ? null : Number(match[1]) * 60 + Number(match[2]);
}

export function durationText(minutes: number): string {
  return `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
}
