import { useId, useRef } from "react";
import type { RankedTask, TaskId } from "@/api/types";
import { TaskActions } from "@/components/TaskActions";
import type { NonEmpty } from "@/lib/utils";
import { TaskSummary } from "./TaskSummary";

const MAX_EDGES = 2;

export function InProgressDeck({ tasks, onBringToFront }: { tasks: NonEmpty<RankedTask>; onBringToFront(id: TaskId): void }) {
  const [front, ...behind] = tasks;
  const edges = behind.slice(0, MAX_EDGES).reverse();
  const headingId = useId();
  const broughtForward = useRef<TaskId | null>(null);
  const focusIfBroughtForward = (card: HTMLElement | null) => {
    if (card === null || broughtForward.current !== front.task.id) return;
    broughtForward.current = null;
    card.focus();
  };
  const bringForward = (id: TaskId) => {
    broughtForward.current = id;
    onBringToFront(id);
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-sm font-semibold text-muted-foreground">
          Em andamento
        </h2>
        {tasks.length > 1 && <span className="text-xs text-muted-foreground">{`1 de ${tasks.length}`}</span>}
      </div>
      {edges.map((ranked) => (
        <button
          key={ranked.task.id}
          type="button"
          aria-label={`Trazer “${ranked.task.title}” para a frente`}
          className="deck-motion truncate rounded-md border bg-card px-3 py-1.5 text-left text-sm text-muted-foreground hover:text-foreground"
          onClick={() => bringForward(ranked.task.id)}
        >
          {ranked.task.title}
        </button>
      ))}
      <article key={front.task.id} ref={focusIfBroughtForward} tabIndex={-1} aria-label={front.task.title} data-task className="deck-motion flex flex-col gap-3">
        <TaskSummary ranked={front} size="card" notes="full" />
        <TaskActions ranked={front} />
      </article>
    </section>
  );
}
