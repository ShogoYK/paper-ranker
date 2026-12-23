import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { IMPORTANCE_LEVELS, URGENCY_LEVELS } from "@/api/types";
import { TAG_LABELS, TAG_OPTIONS, type TaskFilters } from "./filters";

const chosenText = (count: number) => (count === 1 ? "1 marcado" : `${count} marcados`);

function FilterPopover({ label, active, chosenName, children }: { label: string; active: number; chosenName?: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={active > 0 ? `${label}, ${chosenName ?? chosenText(active)}` : label}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-[13px] font-medium focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
            active > 0 && "border-foreground font-semibold",
          )}
        >
          {label}
          {active > 0 && <span className="rounded-full bg-foreground px-1.5 text-[11px] font-bold text-card">{active}</span>}
          <span aria-hidden="true" className="text-[10px] text-muted-foreground">
            ▾
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56" aria-label={label}>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{label}</legend>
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
        className="size-4 accent-primary"
        checked={chosen.includes(option)}
        onChange={(event) => onChange(event.target.checked ? [...chosen, option] : chosen.filter((c) => c !== option))}
      />
      {labelOf(option)}
    </label>
  ));
}

interface FilterBarProps {
  filters: TaskFilters;
  search: string;
  onFilters: (filters: TaskFilters) => void;
  onSearch: (search: string) => void;
}

export function FilterBar({ filters, search, onFilters, onSearch }: FilterBarProps) {
  const set = <K extends keyof TaskFilters>(key: K) => (value: TaskFilters[K]) => onFilters({ ...filters, [key]: value });
  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
      <FilterPopover label="Urgência" active={filters.urgency.length}>
        <Choices options={URGENCY_LEVELS} chosen={filters.urgency} labelOf={String} onChange={set("urgency")} />
      </FilterPopover>
      <FilterPopover label="Importância" active={filters.importance.length}>
        <Choices options={IMPORTANCE_LEVELS} chosen={filters.importance} labelOf={String} onChange={set("importance")} />
      </FilterPopover>
      <FilterPopover label="Tag" active={filters.tag === "all" ? 0 : 1} chosenName={TAG_LABELS[filters.tag]}>
        {TAG_OPTIONS.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input type="radio" name="tag-filter" className="size-4 accent-primary" checked={filters.tag === option} onChange={() => set("tag")(option)} />
            {TAG_LABELS[option]}
          </label>
        ))}
      </FilterPopover>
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
