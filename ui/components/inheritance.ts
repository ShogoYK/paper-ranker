import type { Effective, TaskId } from "@/api/types";

export function inheritedFrom(source: TaskId | null, titleOf: (id: TaskId) => string): string | null {
  return source === null ? null : `herdada de ${titleOf(source)}`;
}

export function inheritanceNote(effective: Effective, titleOf: (id: TaskId) => string): string | null {
  const { urgency, urgencySource, importance, importanceSource } = effective;
  const fromUrgency = inheritedFrom(urgencySource, titleOf);
  const fromImportance = inheritedFrom(importanceSource, titleOf);
  if (fromUrgency && fromImportance && urgencySource !== importanceSource) {
    return `U${urgency} ${fromUrgency} · I${importance} ${fromImportance}`;
  }
  return fromUrgency ?? fromImportance;
}
