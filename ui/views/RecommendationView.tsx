import { useState } from "react";
import type { RankedTask } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { useDeck } from "./recommendation/DeckProvider";
import { InProgressDeck } from "./recommendation/InProgressDeck";
import { NextBlock } from "./recommendation/NextBlock";
import { Panel } from "./recommendation/Panel";
import { TaskRow } from "./recommendation/TaskRow";

function TaskList({ tasks }: { tasks: RankedTask[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {tasks.map((ranked) => (
        <li key={ranked.task.id}>
          <TaskRow ranked={ranked} />
        </li>
      ))}
    </ul>
  );
}

export function RecommendationView() {
  const { snapshot } = useLibrary();
  const dialogs = useDialogs();
  const deck = useDeck();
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
      <NextBlock next={first ?? null} inProgressSlot={deck.tasks.length > 0 ? <InProgressDeck tasks={deck.tasks} onBringToFront={deck.bringToFront} /> : null} />
      {(rest.length > 0 || snapshot.extras.length > 0) && (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          {rest.length > 0 && (
            <Panel title="Depois" className="flex-[3]">
              <ol aria-label="Fila" className="flex flex-col divide-y">
                {rest.map((ranked) => (
                  <li key={ranked.task.id}>
                    <TaskRow ranked={ranked} position={ranked.queuePosition ?? undefined} />
                  </li>
                ))}
              </ol>
            </Panel>
          )}
          {snapshot.extras.length > 0 && (
            <Panel title="Conhecimento extra" className="flex-[2]">
              <TaskList tasks={snapshot.extras} />
            </Panel>
          )}
        </div>
      )}
      {snapshot.done.length > 0 && (
        <div className="flex flex-col gap-3">
          <Button variant="ghost" className="self-start" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            Concluídas ({snapshot.done.length})
          </Button>
          {showDone && (
            <Panel title="Concluídas">
              <TaskList tasks={snapshot.done} />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
