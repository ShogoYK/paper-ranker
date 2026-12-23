import type { Effective, TaskId } from "@/api/types";

export function inheritanceNote(effective: Effective, titleOf: (id: TaskId) => string): string | null {
  const { urgency, urgencySource, importance, importanceSource } = effective;
  if (urgencySource && importanceSource && urgencySource !== importanceSource) {
    return `U${urgency} herdado de ${titleOf(urgencySource)} · I${importance} herdado de ${titleOf(importanceSource)}`;
  }
  const source = urgencySource ?? importanceSource;
  return source ? `herdado de ${titleOf(source)}` : null;
}
