import type { Effective, TaskId } from "@/api/types";

export function inheritanceNote(effective: Effective, titleOf: (id: TaskId) => string): string | null {
  const { urgency, urgencySource, importance, importanceSource } = effective;
  if (urgencySource && urgencySource === importanceSource) {
    return `U${urgency} e I${importance} herdados de ${titleOf(urgencySource)}`;
  }
  const parts = [
    urgencySource && `U${urgency} herdado de ${titleOf(urgencySource)}`,
    importanceSource && `I${importance} herdado de ${titleOf(importanceSource)}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}
