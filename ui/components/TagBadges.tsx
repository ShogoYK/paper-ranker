import type { Tag } from "@/api/types";
import { plural } from "@/format";
import { readableTextOn } from "@/theme/contrast";

const PILL = "inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full px-2 text-[11.5px] font-semibold";

export function TagBadge({ tag }: { tag: Tag }) {
  const label = `Tag ${tag.name}`;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`${PILL} ring-1 ring-(--badge-edge) ring-inset`}
      style={{ background: tag.color, color: readableTextOn(tag.color) }}
    >
      {tag.name}
    </span>
  );
}

function MoreTags({ hidden }: { hidden: Tag[] }) {
  const names = hidden.map((tag) => tag.name).join(", ");
  return (
    <span role="img" aria-label={`Mais ${plural(hidden.length, "tag", "tags")}: ${names}`} title={names} className={`${PILL} border border-border px-1.5 text-muted-foreground`}>
      +{hidden.length}
    </span>
  );
}

export function TagBadges({ tags, limit }: { tags: Tag[]; limit?: number }) {
  const shown = limit === undefined ? tags : tags.slice(0, limit);
  const hidden = tags.slice(shown.length);
  return (
    <span className="inline-flex shrink-0 flex-nowrap items-center gap-1">
      {shown.map((tag) => (
        <TagBadge key={tag.id} tag={tag} />
      ))}
      {hidden.length > 0 && <MoreTags hidden={hidden} />}
    </span>
  );
}
