import { render, screen } from "@testing-library/react";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { mockCommands } from "@/test/ipc";
import { monday } from "@/test/fixtures";
import type { RankedTask } from "@/api/types";
import { TaskSummary } from "./TaskSummary";

function Summary() {
  const { snapshot } = useLibrary();
  const ranked: RankedTask = snapshot.queue.find((candidate) => candidate.task.title === "Artigo 1")!;
  return <TaskSummary ranked={ranked} size="card" />;
}

test("a card shows the whole notes and carries no tooltip", async () => {
  mockCommands({ get_snapshot: () => monday });
  render(
    <LibraryProvider>
      <Summary />
    </LibraryProvider>,
  );
  const notes = await screen.findByLabelText("Notas");
  expect(notes).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(notes).not.toHaveAttribute("title");
  expect(screen.getByText("~4h · 30 pág. · dif. 3 · sex 25/12 · depois de Artigo paralelo 1")).toBeInTheDocument();
});
