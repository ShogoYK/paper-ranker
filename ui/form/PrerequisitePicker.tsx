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

interface Choice {
  id: TaskId;
  label: string;
}

export function PrerequisitePicker({ inputId, candidates, chosen, labelOf, onChange }: PrerequisitePickerProps) {
  const [query, setQuery] = useState("");
  return (
    <ChipCombobox<Choice>
      inputId={inputId}
      placeholder="Buscar tarefa…"
      listLabel="Tarefas que combinam com a busca"
      emptyText="Nenhuma tarefa encontrada."
      options={matching(candidates, chosen, query).map(({ task }) => ({ id: task.id, label: taskLabel(task) }))}
      chosen={chosen.map((id) => ({ id, label: labelOf(id) }))}
      keyOf={(choice) => choice.id}
      nameOf={(choice) => choice.label}
      chipOf={(choice, removeButton) => (
        <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted py-px pr-1 pl-2 text-[12.5px] font-medium">
          {choice.label}
          {removeButton}
        </span>
      )}
      optionOf={(choice) => choice.label}
      query={query}
      onQuery={setQuery}
      onChoose={(choice) => onChange([...chosen, choice.id])}
      onRemove={(choice) => onChange(chosen.filter((id) => id !== choice.id))}
    />
  );
}
