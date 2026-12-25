import { useRef, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { FieldMessage } from "@/form/FieldMessage";
import { useLibrary } from "@/library/LibraryProvider";

const ERROR_ID = "new-tag-error";

interface NewTagRowProps {
  color: string;
  onFinished(): void;
}

export function NewTagRow({ color, onFinished }: NewTagRowProps) {
  const library = useLibrary();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const settling = useRef(false);

  const finish = () => {
    settling.current = true;
    onFinished();
  };

  const commit = async () => {
    if (settling.current) return;
    if (name.trim() === "") {
      finish();
      return;
    }
    settling.current = true;
    const outcome = await library.createTag({ name, color });
    settling.current = false;
    if (outcome.kind === "failed") setError(outcome.message);
    else finish();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void commit();
    } else if (event.key === "Escape") {
      finish();
    }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 py-1.5">
        <span aria-hidden="true" className="size-7 shrink-0 rounded-md border" style={{ backgroundColor: color }} />
        <span className="flex h-9 w-24 shrink-0 items-center px-3 text-sm text-muted-foreground tabular-nums md:text-[13px]">{color}</span>
        <Input
          autoFocus
          aria-label="Nome da nova tag"
          placeholder="Nova tag"
          className="h-9 min-w-0 flex-1"
          value={name}
          data-editing
          aria-invalid={error !== null || undefined}
          aria-describedby={error !== null ? ERROR_ID : undefined}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={onKeyDown}
        />
        <span aria-hidden="true" className="size-8 shrink-0" />
      </div>
      <div className="pl-[140px]">
        <FieldMessage id={ERROR_ID} message={error ?? undefined} />
      </div>
    </div>
  );
}
