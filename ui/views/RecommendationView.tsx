import { useState } from "react";
import type { RankedTask } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import { Button } from "@/components/ui/button";
import { cn, isNonEmpty } from "@/lib/utils";
import { useDialogs } from "@/dialogs/DialogsProvider";
import { useLibrary } from "@/library/LibraryProvider";
import { useDeck } from "./recommendation/DeckProvider";
import { InProgressDeck } from "./recommendation/InProgressDeck";
import { NextBlock } from "./recommendation/NextBlock";
import { Panel } from "./recommendation/Panel";
import { TaskRow } from "./recommendation/TaskRow";

function TaskList({ tasks, numbered = false, label, showExtraBadge = true }: { tasks: RankedTask[]; numbered?: boolean; label?: string; showExtraBadge?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List aria-label={label} className="flex flex-col">
      {tasks.map((ranked) => (
        <li key={ranked.task.id} className="border-t border-muted first:border-t-0">
          <TaskRow ranked={ranked} position={numbered ? (ranked.queuePosition ?? undefined) : undefined} showExtraBadge={showExtraBadge} />
        </li>
      ))}
    </List>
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
    <div className="flex flex-col gap-4">
      <NextBlock next={first ?? null} inProgressSlot={isNonEmpty(deck.tasks) ? <InProgressDeck tasks={deck.tasks} onBringToFront={deck.bringToFront} /> : null} />
      {(rest.length > 0 || snapshot.extras.length > 0) && (
        <div className={cn("grid items-start gap-4", rest.length > 0 && snapshot.extras.length > 0 && "lg:grid-cols-[1.7fr_1fr]")}>
          {rest.length > 0 && (
            <Panel title="Depois">
              <TaskList tasks={rest} numbered label="Fila" />
            </Panel>
          )}
          {snapshot.extras.length > 0 && (
            <Panel title="Conhecimento extra">
              <TaskList tasks={snapshot.extras} showExtraBadge={false} />
            </Panel>
          )}
        </div>
      )}
      {snapshot.done.length > 0 && (
        <div className="flex flex-col gap-3">
          <Button variant="ghost" className="self-start px-2 text-muted-foreground" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            <span aria-hidden="true">{showDone ? "▾" : "▸"}</span>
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
