import { forwardRef, useId, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { prerequisiteLabelOf, tagsOfTask, titleOf } from "@/api/snapshot";
import { URGENCY_MEANINGS, type RankedTask } from "@/api/types";
import { ArticleAddressButton } from "@/components/ArticleLink";
import { ImportanceBadge, UrgencyBadge } from "@/components/Badges";
import { inheritedFrom } from "@/components/inheritance";
import { TagBadge } from "@/components/TagBadges";
import { Button } from "@/components/ui/button";
import { DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatFullDeadline, formatMinutes } from "@/format";
import { useLibrary } from "@/library/LibraryProvider";
import { plainNotes } from "@/notes/format";
import { FormattedNotes } from "@/notes/FormattedNotes";
import { cn } from "@/lib/utils";
import { DETAILS_BOX } from "./MoreDetails";
import { taskFooter } from "./taskFacts";

const EMPTY = "—";

const VALUE_BOX = "flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-transparent px-3 py-1 text-sm";

function ReadField({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const labelId = useId();
  return (
    <dl className="flex min-w-0 flex-col gap-1.5">
      <dt id={labelId} className="text-[13px] leading-none font-semibold">
        {label}
      </dt>
      <dd aria-labelledby={labelId} className={cn(VALUE_BOX, className)}>
        {children}
      </dd>
    </dl>
  );
}

function Faded({ children }: { children: ReactNode }) {
  return <span className="text-[12.5px] text-muted-foreground">{children}</span>;
}

function Empty() {
  return <span className="text-muted-foreground">{EMPTY}</span>;
}

const besideOwnValue = (inheritance: string | null, own: number) => inheritance && `${inheritance} · própria: ${own}`;

interface TaskViewProps {
  ranked: RankedTask;
  onEdit(): void;
  onClose(): void;
}

export const TaskView = forwardRef<HTMLButtonElement, TaskViewProps>(function TaskView({ ranked, onEdit, onClose }, editButton) {
  const { snapshot } = useLibrary();
  const titles = titleOf(snapshot);
  const { task, effective } = ranked;
  const urgencyInheritance = besideOwnValue(inheritedFrom(effective.urgencySource, titles), task.urgency);
  const importanceInheritance = besideOwnValue(inheritedFrom(effective.importanceSource, titles), task.importance);
  const prerequisiteLabel = prerequisiteLabelOf(snapshot);
  const tags = tagsOfTask(snapshot, task);
  const detailsHeadingId = useId();
  return (
    <>
      <DialogHeader className="flex-row items-start justify-between gap-3 text-left">
        <DialogTitle className="min-w-0 font-title text-[22px] font-semibold wrap-anywhere">{task.title}</DialogTitle>
        <Button ref={editButton} type="button" variant="outline" size="sm" className="mt-0.5 shrink-0" onClick={onEdit}>
          <Pencil aria-hidden />
          Editar
        </Button>
      </DialogHeader>
      <div className="mt-1.5 flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-x-3.5">
          <ReadField label="Urgência">
            <UrgencyBadge ranked={ranked} titleOf={titles} />
            <Faded>{urgencyInheritance ?? URGENCY_MEANINGS[effective.urgency]}</Faded>
          </ReadField>
          <ReadField label="Importância">
            <ImportanceBadge ranked={ranked} titleOf={titles} />
            {importanceInheritance && <Faded>{importanceInheritance}</Faded>}
          </ReadField>
        </div>
        <ReadField label="Pré-requisitos">
          {task.prerequisites.length === 0 ? (
            <Empty />
          ) : (
            task.prerequisites.map((id) => (
              <span key={id} className="inline-flex items-center rounded-md border bg-muted px-2 py-px text-[12.5px] font-medium">
                {prerequisiteLabel(id)}
              </span>
            ))
          )}
        </ReadField>
        <ReadField label="Notas" className="block py-[7px] whitespace-pre-line wrap-anywhere">
          {plainNotes(task.notes).trim() === "" ? <Empty /> : <FormattedNotes text={task.notes} />}
        </ReadField>
        <ReadField label="Artigo" className="flex-nowrap">
          {task.article === null ? <Empty /> : <ArticleAddressButton ranked={ranked} />}
        </ReadField>
        <ReadField label="Tags">{tags.length === 0 ? <Empty /> : tags.map((tag) => <TagBadge key={tag.id} tag={tag} />)}</ReadField>
        <section aria-labelledby={detailsHeadingId} className="mt-0.5 flex flex-col border-t border-muted pt-3">
          <h3 id={detailsHeadingId} className="text-sm font-semibold">
            Mais detalhes
          </h3>
          <div className={DETAILS_BOX}>
            <div className="grid grid-cols-[minmax(0,1fr)_5.5em] items-start gap-x-3.5">
              <ReadField label="Dificuldade">{task.difficulty ?? <Empty />}</ReadField>
              <ReadField label="Páginas">{task.pages ?? <Empty />}</ReadField>
            </div>
            <div className="grid grid-cols-2 items-start gap-x-3.5">
              <ReadField label="Tempo estimado">{task.minutes === null ? <Empty /> : formatMinutes(task.minutes)}</ReadField>
              <ReadField label="Prazo">{task.deadline === null ? <Empty /> : formatFullDeadline(task.deadline)}</ReadField>
            </div>
          </div>
        </section>
        <DialogFooter className="mt-1.5 flex-row items-center justify-between gap-3 sm:justify-between">
          <p className="text-[12.5px] text-muted-foreground">{taskFooter(ranked)}</p>
          <Button type="button" variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </div>
    </>
  );
});
