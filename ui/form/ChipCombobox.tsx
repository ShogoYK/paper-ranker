import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ExtraOption {
  label: string;
  onChoose(): void;
}

interface ChipComboboxProps<T> {
  inputId: string;
  placeholder: string;
  listLabel: string;
  emptyText: string;
  options: T[];
  chosen: T[];
  keyOf: (item: T) => string;
  nameOf: (item: T) => string;
  chipOf: (item: T, removeButton: ReactNode) => ReactNode;
  removeClassName?: string;
  optionOf: (item: T) => ReactNode;
  query: string;
  onQuery: (query: string) => void;
  onChoose: (item: T) => void;
  onRemove: (item: T) => void;
  extraOption?: ExtraOption;
  invalid?: boolean;
  describedBy?: string;
}

type Entry<T> = { kind: "item"; item: T } | { kind: "extra"; option: ExtraOption };

export function ChipCombobox<T>({
  inputId,
  placeholder,
  listLabel,
  emptyText,
  options,
  chosen,
  keyOf,
  nameOf,
  chipOf,
  removeClassName,
  optionOf,
  query,
  onQuery,
  onChoose,
  onRemove,
  extraOption,
  invalid = false,
  describedBy,
}: ChipComboboxProps<T>) {
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const entries: Entry<T>[] = [...options.map((item) => ({ kind: "item" as const, item })), ...(extraOption ? [{ kind: "extra" as const, option: extraOption }] : [])];
  const activeIndex = Math.min(active, entries.length - 1);

  const show = (next: boolean) => {
    setOpen(next);
    setActive(0);
  };

  const pick = (entry: Entry<T>) => {
    if (entry.kind === "item") onChoose(entry.item);
    else entry.option.onChoose();
    onQuery("");
    show(false);
    input.current?.focus();
  };

  const remove = (item: T) => {
    onRemove(item);
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + entries.length) % Math.max(entries.length, 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (entries[activeIndex]) pick(entries[activeIndex]);
    } else if (event.key === "Backspace" && query === "" && chosen.length > 0) {
      onRemove(chosen[chosen.length - 1]);
    }
  };

  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverAnchor asChild>
        <div
          ref={field}
          data-chip-field
          className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border bg-background px-2.5 py-[5px] text-sm focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
          onClick={() => input.current?.focus()}
        >
          {chosen.map((item) => (
            <span key={keyOf(item)} className="contents">
              {chipOf(item, <RemoveChipButton name={nameOf(item)} className={removeClassName} onRemove={() => remove(item)} />)}
            </span>
          ))}
          <input
            ref={input}
            id={inputId}
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && entries[activeIndex] ? optionId(activeIndex) : undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            placeholder={placeholder}
            className="min-w-24 flex-1 bg-transparent py-0.5 outline-none placeholder:text-muted-foreground"
            value={query}
            onChange={(event) => {
              onQuery(event.target.value);
              show(true);
            }}
            onFocus={() => show(true)}
            onClick={() => {
              if (!open) show(true);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (field.current?.contains(event.target as Node)) event.preventDefault();
        }}
      >
        <ul id={listId} role="listbox" aria-label={listLabel} className="flex max-h-60 flex-col overflow-y-auto">
          {entries.map((entry, index) => (
            <li
              key={entry.kind === "item" ? keyOf(entry.item) : "extra-option"}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              className={cn("cursor-default rounded-md px-2 py-1.5 text-sm", index === activeIndex && "bg-muted")}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => pick(entry)}
            >
              {entry.kind === "item" ? optionOf(entry.item) : entry.option.label}
            </li>
          ))}
        </ul>
        {entries.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">{emptyText}</p>}
      </PopoverContent>
    </Popover>
  );
}

function RemoveChipButton({ name, onRemove, className = "text-muted-foreground hover:text-foreground" }: { name: string; onRemove: () => void; className?: string | undefined }) {
  return (
    <button
      type="button"
      aria-label={`Remover “${name}”`}
      className={cn("grid w-[18px] place-items-center rounded-sm focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none", className)}
      onClick={(event) => {
        event.stopPropagation();
        onRemove();
      }}
    >
      <X aria-hidden className="size-3" />
    </button>
  );
}
