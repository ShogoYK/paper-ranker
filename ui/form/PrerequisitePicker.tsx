import { useId, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import type { RankedTask, TaskId } from "@/api/types";
import { taskLabel } from "@/api/snapshot";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { normalizeForSearch } from "@/format";
import { cn } from "@/lib/utils";

interface PrerequisitePickerProps {
  inputId: string;
  candidates: RankedTask[];
  chosen: TaskId[];
  labelOf: (id: TaskId) => string;
  onChange: (chosen: TaskId[]) => void;
}

function matching(candidates: RankedTask[], chosen: TaskId[], query: string): RankedTask[] {
  const needle = normalizeForSearch(query.trim());
  return candidates.filter((ranked) => !chosen.includes(ranked.task.id) && normalizeForSearch(ranked.task.title).includes(needle));
}

export function PrerequisitePicker({ inputId, candidates, chosen, labelOf, onChange }: PrerequisitePickerProps) {
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const options = matching(candidates, chosen, query);
  const activeIndex = Math.min(active, options.length - 1);

  const show = (next: boolean) => {
    setOpen(next);
    setActive(0);
  };

  const choose = (id: TaskId) => {
    onChange([...chosen, id]);
    setQuery("");
    show(false);
    input.current?.focus();
  };

  const remove = (id: TaskId) => {
    onChange(chosen.filter((c) => c !== id));
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + options.length) % Math.max(options.length, 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (options[activeIndex]) choose(options[activeIndex].task.id);
    } else if (event.key === "Backspace" && query === "" && chosen.length > 0) {
      onChange(chosen.slice(0, -1));
    }
  };

  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverAnchor asChild>
        <div
          ref={field}
          className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border bg-background px-2.5 py-[5px] text-sm focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
          onClick={() => input.current?.focus()}
        >
          {chosen.map((id) => (
            <span key={id} className="inline-flex items-center gap-1.5 rounded-md border bg-muted py-px pr-1 pl-2 text-[12.5px] font-medium">
              {labelOf(id)}
              <button
                type="button"
                aria-label={`Remover “${labelOf(id)}”`}
                className="grid w-[18px] place-items-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                onClick={(event) => {
                  event.stopPropagation();
                  remove(id);
                }}
              >
                <X aria-hidden className="size-3" />
              </button>
            </span>
          ))}
          <input
            ref={input}
            id={inputId}
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && options[activeIndex] ? optionId(activeIndex) : undefined}
            placeholder="Buscar tarefa…"
            className="min-w-24 flex-1 bg-transparent py-0.5 outline-none placeholder:text-muted-foreground"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              show(event.target.value.trim() !== "");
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
        <ul id={listId} role="listbox" aria-label="Tarefas que combinam com a busca" className="flex max-h-60 flex-col overflow-y-auto">
          {options.map((ranked, index) => (
            <li
              key={ranked.task.id}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              className={cn("cursor-default rounded-md px-2 py-1.5 text-sm", index === activeIndex && "bg-muted")}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(ranked.task.id)}
            >
              {taskLabel(ranked.task)}
            </li>
          ))}
        </ul>
        {options.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">Nenhuma tarefa encontrada.</p>}
      </PopoverContent>
    </Popover>
  );
}
