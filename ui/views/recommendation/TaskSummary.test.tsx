import { render, screen } from "@testing-library/react";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { mockCommands } from "@/test/ipc";
import { monday } from "@/test/fixtures";
import type { RankedTask } from "@/api/types";
import { TaskSummary } from "./TaskSummary";

function Summary({ notes }: { notes: "full" | "clamped" }) {
  const { snapshot } = useLibrary();
  const ranked: RankedTask = snapshot.queue.find((candidate) => candidate.task.title === "Artigo 1")!;
  return <TaskSummary ranked={ranked} size="row" notes={notes} />;
}

async function renderSummary(notes: "full" | "clamped") {
  mockCommands({ get_snapshot: () => monday });
  render(
    <LibraryProvider>
      <Summary notes={notes} />
    </LibraryProvider>,
  );
  return screen.findByLabelText("Notas");
}

test("clamped notes expose the whole text as title", async () => {
  const notes = await renderSummary("clamped");
  expect(notes).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(notes).toHaveAttribute("title", "Ler com o caderno ao lado");
});

test("full notes show the whole text and carry no title", async () => {
  const notes = await renderSummary("full");
  expect(notes).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(notes).not.toHaveAttribute("title");
});
