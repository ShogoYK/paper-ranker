import { useId, type ReactNode } from "react";
import type { RankedTask } from "@/api/types";
import { TaskActions } from "@/components/TaskActions";
import { TaskSummary } from "./TaskSummary";

export function NextBlock({ next, inProgressSlot }: { next: RankedTask | null; inProgressSlot: ReactNode | null }) {
  const headingId = useId();
  return (
    <div className="hero-surface grid gap-6 rounded-xl p-6 shadow-sm md:grid-cols-[minmax(0,1fr)_auto]">
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
        <h2 id={headingId} className="text-sm font-semibold text-brand">
          Próxima tarefa
        </h2>
        {next ? (
          <article data-task className="flex flex-col gap-4">
            <TaskSummary ranked={next} size="hero" notes="full" />
            <TaskActions ranked={next} />
          </article>
        ) : (
          <p className="text-muted-foreground">A fila está vazia.</p>
        )}
      </section>
      {inProgressSlot !== null && <div className="flex flex-col border-t pt-6 md:w-80 md:border-t-0 md:border-l md:pt-0 md:pl-6">{inProgressSlot}</div>}
    </div>
  );
}
