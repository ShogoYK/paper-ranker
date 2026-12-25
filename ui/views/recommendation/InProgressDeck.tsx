import { useId, useRef } from "react";
import type { RankedTask, TaskId } from "@/api/types";
import { opensTask } from "@/components/opensTask";
import { TaskActions } from "@/components/TaskActions";
import { useDialogs } from "@/dialogs/DialogsProvider";
import type { NonEmpty } from "@/lib/utils";
import { SectionLabel } from "./SectionLabel";
import { TaskSummary } from "./TaskSummary";

const MAX_EDGES = 2;

export function InProgressDeck({ tasks, onBringToFront }: { tasks: NonEmpty<RankedTask>; onBringToFront(id: TaskId): void }) {
  const [front, ...behind] = tasks;
  const edges = behind.slice(0, MAX_EDGES).reverse();
  const headingId = useId();
  const dialogs = useDialogs();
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
    <section aria-labelledby={headingId} className="flex flex-col">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <SectionLabel id={headingId}>Em andamento</SectionLabel>
        {tasks.length > 1 && <span className="text-[12.5px] text-muted-foreground">{`1 de ${tasks.length}`}</span>}
      </div>
      {edges.map((ranked, index) => (
        <button
          key={ranked.task.id}
          type="button"
          aria-label={`Trazer “${ranked.task.title}” para a frente`}
          style={{ marginInline: `${(edges.length - index) * 8}px` }}
          className="deck-motion truncate rounded-t-lg border border-b-0 px-2.5 py-[5px] text-left text-[12.5px] text-muted-foreground hover:text-foreground"
          onClick={() => bringForward(ranked.task.id)}
        >
          {ranked.task.title}
        </button>
      ))}
      <article
        key={front.task.id}
        ref={focusIfBroughtForward}
        tabIndex={-1}
        aria-label={front.task.title}
        data-task
        onClick={(event) => {
          if (opensTask(event)) dialogs.view(front.task.id);
        }}
        className="deck-motion flex cursor-pointer flex-col gap-2.5 rounded-lg border bg-card px-3 py-2.5"
      >
        <TaskSummary ranked={front} size="card" />
        <TaskActions ranked={front} />
      </article>
    </section>
  );
}
