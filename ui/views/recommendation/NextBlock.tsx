import { useId, type ReactNode } from "react";
import type { RankedTask } from "@/api/types";
import { opensTask } from "@/components/opensTask";
import { TaskActions } from "@/components/TaskActions";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { cn } from "@/lib/utils";
import { SectionLabel } from "./SectionLabel";
import { TaskSummary } from "./TaskSummary";

export function NextBlock({ next, inProgressSlot }: { next: RankedTask | null; inProgressSlot: ReactNode | null }) {
  const headingId = useId();
  const dialogs = useDialogs();
  return (
    <div className={cn("hero-surface grid gap-[22px] rounded-xl px-[22px] py-[18px]", inProgressSlot !== null && "md:grid-cols-[minmax(0,1fr)_300px]")}>
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-1">
        <SectionLabel id={headingId}>Próxima tarefa</SectionLabel>
        {next ? (
          <article
            data-task
            className="flex cursor-pointer flex-col gap-3.5"
            onClick={(event) => {
              if (opensTask(event)) dialogs.view(next.task.id);
            }}
          >
            <TaskSummary ranked={next} size="hero" />
            <TaskActions ranked={next} order="primaryFirst" size="default" withArticleButton />
          </article>
        ) : (
          <p className="text-muted-foreground">A fila está vazia.</p>
        )}
      </section>
      {inProgressSlot !== null && <div className="flex flex-col border-t pt-[22px] md:border-t-0 md:border-l md:pt-0 md:pl-[22px]">{inProgressSlot}</div>}
    </div>
  );
}
