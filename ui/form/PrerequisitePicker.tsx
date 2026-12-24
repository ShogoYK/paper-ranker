import { useState } from "react";
import type { RankedTask, TaskId } from "@/api/types";
import { taskLabel } from "@/api/snapshot";
import { normalizeForSearch } from "@/format";
import { ChipCombobox } from "./ChipCombobox";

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
  const [query, setQuery] = useState("");
  return (
    <ChipCombobox<TaskId>
      inputId={inputId}
      placeholder="Buscar tarefa…"
      listLabel="Tarefas que combinam com a busca"
      emptyText="Nenhuma tarefa encontrada."
      options={matching(candidates, chosen, query).map((ranked) => ranked.task.id)}
      chosen={chosen}
      keyOf={(id) => id}
      nameOf={labelOf}
      chipOf={(id, removeButton) => (
        <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted py-px pr-1 pl-2 text-[12.5px] font-medium">
          {labelOf(id)}
          {removeButton}
        </span>
      )}
      optionOf={(id) => taskLabel(candidates.find((ranked) => ranked.task.id === id)!.task)}
      query={query}
      onQuery={setQuery}
      onChoose={(id) => onChange([...chosen, id])}
      onRemove={(id) => onChange(chosen.filter((c) => c !== id))}
    />
  );
}
