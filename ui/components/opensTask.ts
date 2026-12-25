import type { MouseEvent } from "react";

export function opensTask(event: MouseEvent<HTMLElement>): boolean {
  const target = event.target as Element;
  const selectingText = window.getSelection()?.isCollapsed === false;
  return event.currentTarget.contains(target) && target.closest("button, a") === null && !selectingText;
}
