import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { IMPORTANCE_LEVELS, URGENCY_LEVELS, type Tag, type TagId } from "@/api/types";
import { TagBadge } from "@/components/TagBadges";
import { SegmentedChoice } from "@/form/SegmentedChoice";
import { EXTRA_LABELS, EXTRA_OPTIONS, TAG_MODE_LABELS, TAG_MODES, type TagMode, type TaskFilters } from "./filters";

const markedOptions = (count: number) => (count === 1 ? "1 marcado" : `${count} marcados`);
const markedTags = (count: number) => (count === 1 ? "1 marcada" : `${count} marcadas`);

const CHECKBOX = "size-4 accent-foreground";

interface FilterPopoverProps {
  label: string;
  active: boolean;
  chosenName: string;
  count?: number;
  shownLabel?: string;
  width?: string;
  children: ReactNode;
}

function FilterPopover({ label, active, chosenName, count, shownLabel, width = "w-56", children }: FilterPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={active ? `${label}, ${chosenName}` : label}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-[13px] font-medium focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
            active && "border-foreground font-semibold",
          )}
        >
          {active && shownLabel ? shownLabel : label}
          {active && count !== undefined && <span className="rounded-full bg-foreground px-1.5 text-[11px] font-bold text-card">{count}</span>}
          <span aria-hidden="true" className="text-[10px] text-muted-foreground">
            ▾
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className={width} aria-label={label}>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{label}</legend>
          {children}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}

function Choices<T extends string | number>({
  options,
  chosen,
  labelOf,
  onChange,
}: {
  options: readonly T[];
  chosen: T[];
  labelOf: (option: T) => string;
  onChange: (chosen: T[]) => void;
}) {
  return options.map((option) => (
    <label key={option} className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className={CHECKBOX}
        checked={chosen.includes(option)}
        onChange={(event) => onChange(event.target.checked ? [...chosen, option] : chosen.filter((c) => c !== option))}
      />
      {labelOf(option)}
    </label>
  ));
}

function LevelFilter({ label, levels, chosen, onChange }: { label: string; levels: readonly number[]; chosen: number[]; onChange: (chosen: number[]) => void }) {
  return (
    <FilterPopover label={label} active={chosen.length > 0} count={chosen.length} chosenName={markedOptions(chosen.length)}>
      <Choices options={levels} chosen={chosen} labelOf={String} onChange={onChange} />
    </FilterPopover>
  );
}

function ExtrasFilter({ filters, onChange }: { filters: TaskFilters; onChange: (extra: TaskFilters["extra"]) => void }) {
  const chosen = EXTRA_LABELS[filters.extra];
  return (
    <FilterPopover label="Extras" active={filters.extra !== "all"} chosenName={chosen} shownLabel={chosen} width="w-[170px]">
      {EXTRA_OPTIONS.map((option) => (
        <label key={option} className="flex items-center gap-2 text-sm">
          <input type="radio" name="extra-filter" className={CHECKBOX} checked={filters.extra === option} onChange={() => onChange(option)} />
          {EXTRA_LABELS[option]}
        </label>
      ))}
    </FilterPopover>
  );
}

function TagFilter({ tags, filters, onChange }: { tags: Tag[]; filters: TaskFilters; onChange: (change: Pick<TaskFilters, "tags" | "tagMode">) => void }) {
  const marked = filters.tags;
  const setTags = (next: TagId[]) => onChange({ tags: next, tagMode: filters.tagMode });
  return (
    <FilterPopover label="Tag" active={marked.length > 0} count={marked.length} chosenName={markedTags(marked.length)} width="w-[300px]">
      <SegmentedChoice
        legend="Critério"
        name="tag-mode"
        hideLegend
        choices={TAG_MODES.map((mode) => ({ value: mode, label: TAG_MODE_LABELS[mode] }))}
        value={filters.tagMode}
        onChange={(mode) => onChange({ tags: marked, tagMode: mode as TagMode })}
      />
      {tags.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma tag criada.</p>}
      {tags.map((tag) => (
        <label key={tag.id} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            aria-label={tag.name}
            className={CHECKBOX}
            checked={marked.includes(tag.id)}
            onChange={(event) => setTags(event.target.checked ? [...marked, tag.id] : marked.filter((id) => id !== tag.id))}
          />
          <TagBadge tag={tag} />
        </label>
      ))}
      <button
        type="button"
        className="mt-1 border-t pt-2 text-left text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
        disabled={marked.length === 0}
        onClick={() => setTags([])}
      >
        Limpar
      </button>
    </FilterPopover>
  );
}

interface FilterBarProps {
  filters: TaskFilters;
  tags: Tag[];
  search: string;
  onFilters: (filters: TaskFilters) => void;
  onSearch: (search: string) => void;
}

export function FilterBar({ filters, tags, search, onFilters, onSearch }: FilterBarProps) {
  const set = <K extends keyof TaskFilters>(key: K) => (value: TaskFilters[K]) => onFilters({ ...filters, [key]: value });
  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
      <LevelFilter label="Urgência" levels={URGENCY_LEVELS} chosen={filters.urgency} onChange={set("urgency")} />
      <LevelFilter label="Importância" levels={IMPORTANCE_LEVELS} chosen={filters.importance} onChange={set("importance")} />
      <ExtrasFilter filters={filters} onChange={set("extra")} />
      <TagFilter tags={tags} filters={filters} onChange={(change) => onFilters({ ...filters, ...change })} />
      <label className="ml-auto flex h-[34px] w-[260px] items-center gap-2 rounded-lg border bg-card px-2.5 text-[13px] text-muted-foreground focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          aria-label="Buscar"
          placeholder="Buscar pelo título"
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
    </div>
  );
}
