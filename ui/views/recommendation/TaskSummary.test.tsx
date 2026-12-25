import { render, screen } from "@testing-library/react";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { DialogsProvider } from "@/dialogs/DialogsProvider";
import { mockCommands } from "@/test/ipc";
import { monday } from "@/test/fixtures";
import type { RankedTask } from "@/api/types";
import { TaskSummary } from "./TaskSummary";

const artigo = monday.queue.find((candidate) => candidate.task.title === "Artigo 1")!;

function Summary({ ranked }: { ranked: RankedTask }) {
  const { snapshot } = useLibrary();
  return snapshot.queue.length > 0 && <TaskSummary ranked={ranked} size="card" />;
}

function renderSummary(ranked: RankedTask) {
  mockCommands({ get_snapshot: () => monday });
  render(
    <LibraryProvider>
      <DialogsProvider>
        <Summary ranked={ranked} />
      </DialogsProvider>
    </LibraryProvider>,
  );
}

const withNotes = (notes: string): RankedTask => ({ ...artigo, task: { ...artigo.task, notes } });
const marked = (element: HTMLElement, selector: string) => [...element.querySelectorAll(selector)].map((node) => node.textContent);

test("a card shows the whole notes and carries no tooltip", async () => {
  renderSummary(artigo);
  const notes = await screen.findByLabelText("Notas");
  expect(notes).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(marked(notes, "strong")).toEqual(["caderno"]);
  expect(marked(notes, "em")).toEqual(["lado"]);
  expect(notes).not.toHaveAttribute("title");
  expect(screen.getByText("30 pág. · dif. 3 · sex 25/12 · depois de Artigo paralelo 1")).toBeInTheDocument();
});

test("notes keep their lines, combine both marks and show escaped characters as typed", async () => {
  renderSummary(withNotes("***Vigiar e punir***\n\n2 \\* 3 em C:\\notas"));
  const notes = await screen.findByLabelText("Notas");
  expect(notes.textContent).toBe("Vigiar e punir\n\n2 * 3 em C:\\notas");
  expect(notes).toHaveClass("whitespace-pre-line");
  expect(marked(notes, "strong em")).toEqual(["Vigiar e punir"]);
});

test("HTML written in the notes is shown as text", async () => {
  renderSummary(withNotes('<b>forte</b> <img src="x" onerror="alert(1)">'));
  const notes = await screen.findByLabelText("Notas");
  expect(notes.textContent).toBe('<b>forte</b> <img src="x" onerror="alert(1)">');
  expect(notes.querySelector("b, img")).toBeNull();
});

test("notes that are only marked blank space are not shown", async () => {
  renderSummary(withNotes("** **"));
  await screen.findByRole("heading", { name: "Artigo 1" });
  expect(screen.queryByLabelText("Notas")).not.toBeInTheDocument();
});
