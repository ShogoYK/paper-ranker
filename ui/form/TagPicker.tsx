import { useState } from "react";
import type { Tag, TagId } from "@/api/types";
import { extraTag, sameTagName, tagByName, userTags } from "@/api/snapshot";
import { TagBadge } from "@/components/TagBadges";
import { useLibrary } from "@/library/LibraryProvider";
import { readableTextOn } from "@/theme/contrast";
import { ChipCombobox } from "./ChipCombobox";
import { FieldMessage } from "./FieldMessage";
import { nextTagColor } from "@/tags/tagColors";

interface TagPickerProps {
  inputId: string;
  chosen: TagId[];
  error?: string | undefined;
  onChange: (chosen: TagId[]) => void;
}

const containsIgnoringCase = (name: string, query: string) => name.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));

export function TagPicker({ inputId, chosen, error: refusal, onChange }: TagPickerProps) {
  const library = useLibrary();
  const [query, setQuery] = useState("");
  const [creationError, setCreationError] = useState<string | null>(null);
  const tags = userTags(library.snapshot);
  const typed = query.trim();
  const options = tags.filter((tag) => !chosen.includes(tag.id) && containsIgnoringCase(tag.name, typed));
  const exists = typed === "" || tagByName(library.snapshot, typed) !== undefined || sameTagName(typed, extraTag(library.snapshot).name);

  const create = async (name: string) => {
    const outcome = await library.createTag({ name, color: nextTagColor(library.snapshot.tags) });
    if (outcome.kind === "failed") return setCreationError(outcome.message);
    const created = tagByName(outcome.snapshot, name);
    if (created && !chosen.includes(created.id)) onChange([...chosen, created.id]);
  };

  const error = creationError ?? refusal;
  const errorId = `${inputId}-error`;
  return (
    <>
      <ChipCombobox<Tag>
        inputId={inputId}
        placeholder="Buscar ou criar tag…"
        listLabel="Tags que combinam com a busca"
        emptyText="Nenhuma tag encontrada."
        options={options}
        chosen={tags.filter((tag) => chosen.includes(tag.id))}
        keyOf={(tag) => tag.id}
        nameOf={(tag) => tag.name}
        removeClassName="opacity-75 hover:opacity-100"
        chipOf={(tag, removeButton) => (
          <span
            className="inline-flex h-5 items-center gap-0.5 rounded-full pr-0.5 pl-2 text-[11.5px] font-semibold ring-1 ring-(--badge-edge) ring-inset"
            style={{ background: tag.color, color: readableTextOn(tag.color) }}
          >
            <span role="img" aria-label={`Tag ${tag.name}`}>
              {tag.name}
            </span>
            {removeButton}
          </span>
        )}
        optionOf={(tag) => <TagBadge tag={tag} />}
        query={query}
        onQuery={(next) => {
          setQuery(next);
          setCreationError(null);
        }}
        onChoose={(tag) => onChange([...chosen, tag.id])}
        onRemove={(tag) => onChange(chosen.filter((id) => id !== tag.id))}
        extraOption={exists ? undefined : { label: `+ Criar tag “${typed}”`, onChoose: () => void create(typed) }}
        invalid={Boolean(error)}
        describedBy={error ? errorId : undefined}
      />
      <FieldMessage id={errorId} message={error} />
    </>
  );
}
