import { useState } from "react";
import { X } from "lucide-react";
import type { RankedTask, TaskId } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeForSearch } from "@/format";

interface PrerequisitePickerProps {
  candidates: RankedTask[];
  chosen: TaskId[];
  titleOf: (id: TaskId) => string;
  onChange: (chosen: TaskId[]) => void;
}

const labelOf = (ranked: RankedTask) => (ranked.task.status === "done" ? `${ranked.task.title} (concluída)` : ranked.task.title);

function matches(_value: string, search: string, keywords: string[] = []): number {
  return normalizeForSearch(keywords.join(" ")).includes(normalizeForSearch(search)) ? 1 : 0;
}

export function PrerequisitePicker({ candidates, chosen, titleOf, onChange }: PrerequisitePickerProps) {
  const [open, setOpen] = useState(false);
  const available = candidates.filter((ranked) => !chosen.includes(ranked.task.id));
  return (
    <div className="flex flex-col gap-2">
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded-sm border bg-muted py-0.5 pr-0.5 pl-2 text-sm">
              {titleOf(id)}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remover “${titleOf(id)}”`}
                onClick={() => onChange(chosen.filter((c) => c !== id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="self-start">
            Adicionar pré-requisito
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0">
          <Command label="Buscar tarefa" filter={matches}>
            <CommandInput placeholder="Buscar tarefa" />
            <CommandList>
              <CommandEmpty>Nenhuma tarefa encontrada.</CommandEmpty>
              {available.map((ranked) => (
                <CommandItem
                  key={ranked.task.id}
                  value={ranked.task.id}
                  keywords={[ranked.task.title]}
                  onSelect={() => {
                    onChange([...chosen, ranked.task.id]);
                    setOpen(false);
                  }}
                >
                  {labelOf(ranked)}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
