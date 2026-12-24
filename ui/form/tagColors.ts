import { EXTRA_TAG_ID, type Tag } from "@/api/types";

export const TAG_ROTATION = ["#7FA7D9", "#8CC5A3", "#E8A87C", "#D98FB0", "#E4CF7A", "#9FD0D6", "#B39DDB", "#C9A27E"] as const;

export function nextTagColor(existing: Tag[]): string {
  const used = existing.filter((tag) => tag.id !== EXTRA_TAG_ID).map((tag) => tag.color.toUpperCase());
  const uses = (color: string) => used.filter((c) => c === color).length;
  return TAG_ROTATION.reduce((best, color) => (uses(color) < uses(best) ? color : best));
}
