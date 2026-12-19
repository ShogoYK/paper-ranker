import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { DialogsProvider } from "@/dialogs/DialogsProvider";
import { allTasks } from "@/api/snapshot";
import type { Snapshot } from "@/api/types";
import { mockCommands, type Handlers } from "@/test/ipc";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted } from "@/test/fixtures";
import { TaskAttributes } from "./TaskAttributes";
import { TaskActions } from "./TaskActions";

function Board() {
  const { snapshot } = useLibrary();
  return allTasks(snapshot).map((ranked) => (
    <section key={ranked.task.id} aria-label={ranked.task.title}>
      <TaskAttributes ranked={ranked} />
      <TaskActions ranked={ranked} />
    </section>
  ));
}

async function renderBoard(snapshot: Snapshot, handlers: Handlers = {}) {
  const { calls } = mockCommands({ get_snapshot: () => snapshot, ...handlers });
  const user = userEvent.setup();
  render(
    <LibraryProvider>
      <DialogsProvider>
        <Board />
      </DialogsProvider>
    </LibraryProvider>,
  );
  await screen.findAllByRole("region");
  return { user, calls };
}

const card = (title: string) => within(screen.getByRole("region", { name: title }));

test("badges show effective values and mark inherited ones with their source", async () => {
  await renderBoard(monday);
  const urgency = card("Artigo paralelo 1").getByLabelText("Urgência 5, herdada de Artigo 1");
  expect(urgency).toHaveTextContent("U5*");
  expect(urgency).toHaveAttribute("title", "Urgência 5, herdada de Artigo 1");
  expect(card("Artigo paralelo 1").getByLabelText("Importância 4, herdada de Artigo 1")).toHaveTextContent("I4*");
  expect(card("Artigo paralelo 1").getByText("U5 e I4 herdados de Artigo 1")).toBeInTheDocument();
  expect(card("Artigo 1").getByLabelText("Urgência 5")).toHaveTextContent(/^U5$/);
  expect(card("Curiosidade Foucault").getByLabelText("Conhecimento extra")).toHaveTextContent("extra");
  expect(card("Artigo 1").queryByLabelText("Conhecimento extra")).not.toBeInTheDocument();
});

test("every filled attribute is visible", async () => {
  await renderBoard(monday);
  const artigo = card("Artigo 1");
  for (const text of ["~4h", "prazo: sex 25/12", "30 pág.", "dif. 3", "pré-requisitos: Artigo paralelo 1"]) {
    expect(artigo.getByText(text)).toBeInTheDocument();
  }
  expect(card("Assunto X").queryByText(/pág\.|dif\.|prazo|~/)).not.toBeInTheDocument();
  expect(card("Curiosidade Foucault").getByText("~1h36")).toBeInTheDocument();
});

test("actions follow the task status", async () => {
  await renderBoard(mondayRelatorioStarted);
  const relatorio = card("Relatório mensal");
  expect(relatorio.getByRole("button", { name: "Pausar “Relatório mensal”" })).toBeInTheDocument();
  expect(relatorio.queryByRole("button", { name: /^Começar/ })).not.toBeInTheDocument();
  expect(card("Assunto X").getByRole("button", { name: "Começar “Assunto X”" })).toBeInTheDocument();
  const names = card("Fichamento antigo").getAllByRole("button").map((b) => b.getAttribute("aria-label"));
  expect(names).toEqual(["Reabrir “Fichamento antigo”", "Editar “Fichamento antigo”", "Excluir “Fichamento antigo”"]);
});

test("an action sends its command with the task id", async () => {
  const { user, calls } = await renderBoard(monday, { complete_task: () => monday });
  await user.click(screen.getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } });
});

test("delete asks inside the app and names dependents", async () => {
  const confirm = vi.spyOn(window, "confirm");
  const { user, calls } = await renderBoard(monday, { delete_task: () => monday });
  await user.click(screen.getByRole("button", { name: "Excluir “Artigo paralelo 1”" }));
  const dialog = screen.getByRole("alertdialog", { name: "Excluir “Artigo paralelo 1”?" });
  expect(within(dialog).getByText("Isso não pode ser desfeito.")).toBeInTheDocument();
  expect(within(dialog).getByText("Ela deixa de ser pré-requisito de: Artigo 1.")).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "delete_task")).toBe(false);

  await user.click(screen.getByRole("button", { name: "Excluir “Artigo paralelo 1”" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
  expect(calls).toContainEqual({ cmd: "delete_task", args: { id: idOf(monday, "Artigo paralelo 1") } });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
});

test("deleting a task without dependents does not mention prerequisites", async () => {
  const { user } = await renderBoard(monday);
  await user.click(screen.getByRole("button", { name: "Excluir “Assunto X”" }));
  expect(within(screen.getByRole("alertdialog")).queryByText(/pré-requisito/)).not.toBeInTheDocument();
});

test("a done prerequisite is marked as done", async () => {
  await renderBoard(mondayNextDone);
  expect(card("Artigo 1").getByText("pré-requisitos: Artigo paralelo 1 (concluída)")).toBeInTheDocument();
});
