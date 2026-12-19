import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Status } from "@/api/types";
import {
  EXTRA_LABELS,
  EXTRA_OPTIONS,
  IMPORTANCE_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  URGENCY_OPTIONS,
  type TaskFilters,
} from "./filters";

function FilterPopover({ label, active, children }: { label: string; active: number; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          {active > 0 ? `${label} (${active})` : label}
        </Button>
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
        <Choices options={URGENCY_OPTIONS} chosen={filters.urgency} labelOf={String} onChange={set("urgency")} />
      </FilterPopover>
      <FilterPopover label="Importância" active={filters.importance.length}>
        <Choices options={IMPORTANCE_OPTIONS} chosen={filters.importance} labelOf={String} onChange={set("importance")} />
      </FilterPopover>
      <FilterPopover label="Extra" active={filters.extra === "all" ? 0 : 1}>
        {EXTRA_OPTIONS.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="extra-filter"
              className="size-4 accent-primary"
              checked={filters.extra === option}
              onChange={() => set("extra")(option)}
            />
            {EXTRA_LABELS[option]}
          </label>
        ))}
      </FilterPopover>
      <FilterPopover label="Status" active={filters.status.length}>
        <Choices<Status> options={STATUS_OPTIONS} chosen={filters.status} labelOf={(s) => STATUS_LABELS[s]} onChange={set("status")} />
      </FilterPopover>
      <Input
        type="search"
        aria-label="Buscar"
        placeholder="Buscar pelo título"
        className="ml-auto h-8 w-64"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />
    </div>
  );
}
