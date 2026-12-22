import { useState, type ReactNode } from "react";
import type { RankedTask } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import { Button } from "@/components/ui/button";
import { TaskActions } from "@/components/TaskActions";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";
import { NextBlock } from "./recommendation/NextBlock";
import { TaskSummary } from "./recommendation/TaskSummary";

function TaskItem({ ranked, position }: { ranked: RankedTask; position?: number }) {
  return (
    <article data-task className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div className="flex min-w-0 flex-1 gap-3">
        {position !== undefined && (
          <span data-position className="w-6 shrink-0 pt-0.5 text-right text-muted-foreground">
            {position}.
          </span>
        )}
        <TaskSummary ranked={ranked} size="card" notes="full" />
      </div>
      <TaskActions ranked={ranked} />
    </article>
  );
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const id = `section-${title.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <h2 id={id} className="border-b pb-1 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Rows({ tasks }: { tasks: RankedTask[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {tasks.map((ranked) => (
        <li key={ranked.task.id} className="py-3">
          <TaskItem ranked={ranked} />
        </li>
      ))}
    </ul>
  );
}

function InProgressCard({ ranked }: { ranked: RankedTask }) {
  return (
    <section aria-labelledby="in-progress-title" className="flex flex-col gap-3">
      <h2 id="in-progress-title" className="text-sm font-semibold text-muted-foreground">
        Em andamento
      </h2>
      <article data-task className="flex flex-col gap-3">
        <TaskSummary ranked={ranked} size="card" notes="full" />
        <TaskActions ranked={ranked} />
      </article>
    </section>
  );
}

export function RecommendationView() {
  const { snapshot } = useLibrary();
  const dialogs = useDialogs();
  const [showDone, setShowDone] = useState(false);
  const [first, ...rest] = snapshot.queue;
  const [inProgress] = snapshot.inProgress;

  if (allTasks(snapshot).length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 py-16">
        <p className="font-title text-2xl">Nenhuma tarefa ainda.</p>
        <Button onClick={dialogs.create}>+ Nova tarefa</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <NextBlock next={first ?? null} inProgressSlot={inProgress ? <InProgressCard ranked={inProgress} /> : null} />
      {rest.length > 0 && (
        <ol aria-label="Fila" className="flex flex-col divide-y">
          {rest.map((ranked) => (
            <li key={ranked.task.id} className="py-3">
              <TaskItem ranked={ranked} position={ranked.queuePosition ?? undefined} />
            </li>
          ))}
        </ol>
      )}
      {snapshot.extras.length > 0 && (
        <Section title="Conhecimento extra">
          <Rows tasks={snapshot.extras} />
        </Section>
      )}
      {snapshot.done.length > 0 && (
        <div className="flex flex-col gap-3">
          <Button variant="ghost" className="self-start" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            Concluídas ({snapshot.done.length})
          </Button>
          {showDone && (
            <Section title="Concluídas">
              <Rows tasks={snapshot.done} />
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
