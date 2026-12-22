import type { TaskId } from "@/api/types";

export function reconcileDeck(previous: readonly TaskId[], inProgress: readonly TaskId[]): TaskId[] {
  const stillStarted = previous.filter((id) => inProgress.includes(id));
  const startedNow = inProgress.filter((id) => !previous.includes(id));
  return [...stillStarted, ...startedNow];
}

export function bringToFront(order: readonly TaskId[], id: TaskId): TaskId[] {
  const index = order.indexOf(id);
  if (index < 0) return [...order];
  const swapped = [...order];
  [swapped[0], swapped[index]] = [swapped[index], swapped[0]];
  return swapped;
}
