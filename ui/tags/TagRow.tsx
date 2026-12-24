import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Trash2 } from "lucide-react";
import type { Tag, TagDraft } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldMessage } from "@/form/FieldMessage";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";

const HEX = /^#[0-9a-f]{6}$/i;

export const EDITING_FIELD = "[data-editing=true]";

const SWATCH =
  "size-7 shrink-0 cursor-pointer appearance-none rounded-md border bg-transparent p-0 [&::-moz-color-swatch]:rounded-[5px] [&::-moz-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-[5px] [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch-wrapper]:p-0";

function useTagSave(tag: Tag) {
  const library = useLibrary();
  const [error, setError] = useState<string | null>(null);
  const save = async (draft: TagDraft): Promise<boolean> => {
    if (draft.name === tag.name && draft.color === tag.color) return true;
    const outcome = await library.updateTag(tag.id, draft);
    if (outcome.kind === "failed") setError(outcome.message);
    if (outcome.kind === "done") setError(null);
    return outcome.kind === "done";
  };
  return { error, setError, save };
}

interface EditableProps {
  label: string;
  saved: string;
  className?: string;
  invalid: boolean;
  describedBy?: string;
  draft: string | null;
  onDraft(draft: string | null): void;
  onCommit(value: string): void;
  onRevert(): void;
}

function EditableField({ label, saved, className, invalid, describedBy, draft, onDraft, onCommit, onRevert }: EditableProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      onCommit(event.currentTarget.value);
    } else if (event.key === "Escape" && draft !== null) {
      onRevert();
    }
  };
  return (
    <Input
      aria-label={label}
      className={cn("h-9", className)}
      value={draft ?? saved}
      data-editing={draft !== null}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={(event) => onDraft(event.target.value)}
      onBlur={(event) => draft !== null && onCommit(event.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}

interface TagRowProps {
  tag: Tag;
  system: boolean;
  onDelete?(): void;
}

export function TagRow({ tag, system, onDelete }: TagRowProps) {
  const { error, setError, save } = useTagSave(tag);
  const [name, setName] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [failed, setFailed] = useState<"name" | "color" | null>(null);
  const swatch = useRef<HTMLInputElement>(null);

  const errorId = `tag-${tag.id}-error`;
  const commit = async (field: "name" | "color", draft: TagDraft) => {
    const done = await save(draft);
    if (done) {
      if (field === "name") setName(null);
      else setColor(null);
      setFailed(null);
    } else {
      setFailed(field);
    }
  };
  const revert = (field: "name" | "color") => {
    if (field === "name") setName(null);
    else setColor(null);
    setFailed(null);
    setError(null);
  };
  const shownColor = color ?? tag.color;

  const commitPicked = useRef(commit);
  useEffect(() => {
    commitPicked.current = commit;
  });
  useEffect(() => {
    const input = swatch.current;
    if (!input) return;
    const onPickerClosed = () => void commitPicked.current("color", { name: tag.name, color: input.value });
    input.addEventListener("change", onPickerClosed);
    return () => input.removeEventListener("change", onPickerClosed);
  }, [tag.name]);

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 py-1.5">
        <input
          ref={swatch}
          type="color"
          aria-label={`Cor de ${tag.name}`}
          className={SWATCH}
          value={(HEX.test(shownColor) ? shownColor : tag.color).toLowerCase()}
          onChange={(event) => setColor(event.target.value)}
        />
        <EditableField
          label={`Código da cor de ${tag.name}`}
          saved={tag.color}
          className="w-24 shrink-0 tabular-nums md:text-[13px]"
          invalid={failed === "color"}
          describedBy={failed === "color" ? errorId : undefined}
          draft={color}
          onDraft={setColor}
          onCommit={(value) => void commit("color", { name: tag.name, color: value })}
          onRevert={() => revert("color")}
        />
        {system ? (
          <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border bg-background px-3 text-sm text-muted-foreground">
            <span className="truncate">{tag.name}</span>
            <span className="ml-auto pl-2 text-xs">tag do sistema</span>
          </div>
        ) : (
          <EditableField
            label={`Nome de ${tag.name}`}
            saved={tag.name}
            className="min-w-0 flex-1"
            invalid={failed === "name"}
            describedBy={failed === "name" ? errorId : undefined}
            draft={name}
            onDraft={setName}
            onCommit={(value) => void commit("name", { name: value, color: tag.color })}
            onRevert={() => revert("name")}
          />
        )}
        {system ? (
          <span aria-hidden="true" className="size-8 shrink-0" />
        ) : (
          <Button type="button" variant="destructive" size="icon" className="size-8 shrink-0" aria-label={`Excluir tag ${tag.name}`} title="Excluir" onClick={onDelete}>
            <Trash2 aria-hidden className="size-[15px]" />
          </Button>
        )}
      </div>
      <div className="pl-[140px]">
        <FieldMessage id={errorId} message={error ?? undefined} />
      </div>
    </div>
  );
}
