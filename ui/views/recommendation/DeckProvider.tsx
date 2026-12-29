import { createContext, useContext, useState, type ReactNode } from "react";
import type { RankedTask, TaskId } from "@/api/types";
import { useLibrary } from "@/library/LibraryProvider";
import { bringToFront, reconcileDeck } from "./deck";

export interface Deck {
  tasks: RankedTask[];
  bringToFront(id: TaskId): void;
}

const DeckContext = createContext<Deck | null>(null);

function sameOrder(a: readonly TaskId[], b: readonly TaskId[]) {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

export function DeckProvider({ children }: { children: ReactNode }) {
  const { snapshot } = useLibrary();
  const inProgress = snapshot.inProgress.map((ranked) => ranked.task.id);
  const [order, setOrder] = useState<TaskId[]>(inProgress);
  const reconciled = reconcileDeck(order, inProgress);
  if (!sameOrder(order, reconciled)) setOrder(reconciled);

  const position = (ranked: RankedTask) => reconciled.indexOf(ranked.task.id);
  const deck: Deck = {
    tasks: [...snapshot.inProgress].sort((a, b) => position(a) - position(b)),
    bringToFront: (id) => setOrder(bringToFront(reconciled, id)),
  };
  return <DeckContext.Provider value={deck}>{children}</DeckContext.Provider>;
}

export function useDeck(): Deck {
  const deck = useContext(DeckContext);
  if (!deck) throw new Error("useDeck precisa estar dentro de DeckProvider");
  return deck;
}
