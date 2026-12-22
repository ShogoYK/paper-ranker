import { useState, type ReactNode } from "react";
import type { RankedTask } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import { Button } from "@/components/ui/button";
import { TaskActions } from "@/components/TaskActions";
import { TaskAttributes } from "@/components/TaskAttributes";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { cn } from "@/lib/utils";

function TaskItem({ ranked, position, large = false }: { ranked: RankedTask; position?: number; large?: boolean }) {
  return (
    <article data-task className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div className="flex min-w-0 flex-1 gap-3">
        {position !== undefined && (
          <span data-position className="w-6 shrink-0 pt-0.5 text-right text-muted-foreground">
            {position}.
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className={cn("font-title wrap-anywhere", large ? "text-3xl leading-tight" : "text-lg")}>{ranked.task.title}</h3>
          <TaskAttributes ranked={ranked} />
        </div>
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

function NextCard({ ranked }: { ranked: RankedTask }) {
  return (
    <section aria-labelledby="next-title" className="rounded-xl border-l-8 border-primary bg-card px-6 py-5 shadow-sm">
      <h2 id="next-title" className="mb-2 text-sm font-semibold text-primary">
        Próxima
      </h2>
      <TaskItem ranked={ranked} large />
    </section>
  );
}

export function RecommendationView() {
  const { snapshot } = useLibrary();
  const dialogs = useDialogs();
  const [showDone, setShowDone] = useState(false);
  const [first, ...rest] = snapshot.queue;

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
      {snapshot.inProgress.length > 0 && (
        <Section title="Em andamento">
          <Rows tasks={snapshot.inProgress} />
        </Section>
      )}
      {first ? <NextCard ranked={first} /> : <p className="text-muted-foreground">A fila está vazia.</p>}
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
