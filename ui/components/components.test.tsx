import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LibraryProvider, useLibrary } from "@/library/LibraryProvider";
import { DialogsProvider } from "@/dialogs/DialogsProvider";
import { allTasks } from "@/api/snapshot";
import type { Snapshot } from "@/api/types";
import { mockCommands, type Handlers } from "@/test/ipc";
import { setPrimaryPointerCoarse } from "@/test/media";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted } from "@/test/fixtures";
import { TaskRow } from "@/views/recommendation/TaskRow";
import { TagBadges } from "./TagBadges";
import type { Tag } from "@/api/types";
import { chooseFromTaskMenu, openTaskMenu } from "@/test/menu";
import { Notice } from "./Notice";
import { Button } from "@/components/ui/button";

function Board() {
  const { snapshot } = useLibrary();
  return allTasks(snapshot).map((ranked) => (
    <section key={ranked.task.id} aria-label={ranked.task.title}>
      <TaskRow ranked={ranked} />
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
  expect(card("Artigo paralelo 1").queryByText(/herdad/)).not.toBeInTheDocument();
  expect(card("Artigo 1").getByLabelText("Urgência 5")).toHaveTextContent(/^U5$/);
  expect(card("Curiosidade Foucault").getByLabelText("Tag Conhecimento extra")).toHaveTextContent("Conhecimento extra");
  expect(card("Artigo 1").queryByLabelText("Tag Conhecimento extra")).not.toBeInTheDocument();
});

test("a badge is an image named with its value and origin, so screen readers announce the origin", async () => {
  await renderBoard(monday);
  expect(card("Artigo paralelo 1").getByRole("img", { name: "Urgência 5, herdada de Artigo 1" })).toHaveTextContent("U5*");
  expect(card("Artigo paralelo 1").getByRole("img", { name: "Importância 4, herdada de Artigo 1" })).toBeInTheDocument();
  expect(card("Curiosidade Foucault").getByRole("img", { name: "Tag Conhecimento extra" })).toHaveTextContent("Conhecimento extra");
});

test("every filled attribute is visible", async () => {
  await renderBoard(monday);
  const artigo = card("Artigo 1");
  expect(artigo.getByText("30 pág. · dif. 3 · sex 25/12")).toBeInTheDocument();
  expect(artigo.getByTitle("depois de Artigo paralelo 1 · Ler com o caderno ao lado")).toHaveTextContent(/^depois de Artigo paralelo 1 · Ler com o caderno ao lado$/);
  expect(card("Assunto X").queryByText(/pág\.|dif\.|depois de|~/)).not.toBeInTheDocument();
  expect(card("Curiosidade Foucault").getByText("12 pág. · dif. 3")).toBeInTheDocument();
});

test("actions follow the task status", async () => {
  await renderBoard(mondayRelatorioStarted);
  const relatorio = card("Relatório mensal");
  expect(relatorio.getByRole("button", { name: "Pausar “Relatório mensal”" })).toBeInTheDocument();
  expect(relatorio.queryByRole("button", { name: /^Começar/ })).not.toBeInTheDocument();
  expect(card("Assunto X").getByRole("button", { name: "Começar “Assunto X”" })).toBeInTheDocument();
  const names = card("Fichamento antigo").getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);
  expect(names).toEqual(["Fichamento antigo", "Reabrir “Fichamento antigo”", "Mais ações para “Fichamento antigo”"]);
});

test("Editar e Excluir ficam no menu ⋯ da tarefa", async () => {
  const { user } = await renderBoard(monday);
  await openTaskMenu(user, "Artigo 1");
  expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Editar", "Excluir"]);
  await user.click(screen.getByRole("menuitem", { name: "Editar" }));
  const edit = await screen.findByRole("dialog", { name: "Editar tarefa" });
  expect(within(edit).getByLabelText("Título")).toHaveValue("Artigo 1");
  await user.click(within(edit).getByRole("button", { name: "Cancelar" }));
  await chooseFromTaskMenu(user, "Artigo 1", "Excluir");
  const confirm = await screen.findByRole("alertdialog", { name: "Excluir “Artigo 1”?" });
  expect(within(confirm).getByRole("heading", { name: "Excluir “Artigo 1”?" })).toHaveClass("font-title");
  expect(confirm).toHaveAccessibleDescription("Isso não pode ser desfeito.");
  expect(within(confirm).getByRole("button", { name: "Excluir" })).toHaveAttribute("data-variant", "destructive");
});

test("não há botões Editar e Excluir soltos", async () => {
  await renderBoard(monday);
  const loose = screen.getAllByRole("button").filter((b) => /^(Editar|Excluir) “/.test(b.getAttribute("aria-label") ?? ""));
  expect(loose).toEqual([]);
});

test("an action sends its command with the task id", async () => {
  const { user, calls } = await renderBoard(monday, { complete_task: () => monday });
  await user.click(screen.getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } });
});

test("delete asks inside the app and names dependents", async () => {
  const confirm = vi.spyOn(window, "confirm");
  const { user, calls } = await renderBoard(monday, { delete_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo paralelo 1", "Excluir");
  const dialog = screen.getByRole("alertdialog", { name: "Excluir “Artigo paralelo 1”?" });
  expect(within(dialog).getByText("Isso não pode ser desfeito.")).toBeInTheDocument();
  expect(within(dialog).getByText("Ela deixa de ser pré-requisito de: Artigo 1.")).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "delete_task")).toBe(false);

  await chooseFromTaskMenu(user, "Artigo paralelo 1", "Excluir");
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
  expect(calls).toContainEqual({ cmd: "delete_task", args: { id: idOf(monday, "Artigo paralelo 1") } });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
});

test("deleting a task without dependents does not mention prerequisites", async () => {
  const { user } = await renderBoard(monday);
  await chooseFromTaskMenu(user, "Assunto X", "Excluir");
  expect(within(screen.getByRole("alertdialog")).queryByText(/pré-requisito/)).not.toBeInTheDocument();
});

test("a done prerequisite is marked as done", async () => {
  await renderBoard(mondayNextDone);
  expect(card("Artigo 1").getByText(/^depois de Artigo paralelo 1 \(concluída\)/)).toBeInTheDocument();
});

test("Notice anuncia o aviso e mostra a ação ao lado do texto", async () => {
  const onRetry = vi.fn();
  const user = userEvent.setup();
  render(<Notice action={<Button onClick={onRetry}>Tentar de novo</Button>}>Não deu para salvar.</Notice>);
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("Não deu para salvar.");
  await user.click(within(alert).getByRole("button", { name: "Tentar de novo" }));
  expect(onRetry).toHaveBeenCalledOnce();
});

const row = (title: string) => screen.getByRole("heading", { name: title }).closest("[data-task]") as HTMLElement;

test("the mouse over a row reveals its buttons, and leaving hides them", async () => {
  const { user } = await renderBoard(monday);
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "false");
  await user.hover(row("Assunto Y"));
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "true");
  await user.unhover(row("Assunto Y"));
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "false");
});

test("the whole row stays revealed while its ⋯ menu is open, and a click outside hides it", async () => {
  const { user } = await renderBoard(monday);
  const assuntoY = row("Assunto Y");
  await user.hover(assuntoY);
  await user.click(screen.getByRole("button", { name: "Mais ações para “Assunto Y”" }));
  expect(await screen.findByRole("menu")).toBeInTheDocument();
  fireEvent.pointerLeave(assuntoY);
  expect(assuntoY).toHaveAttribute("data-revealed", "true");
  fireEvent.pointerDown(document.body);
  await vi.waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Mais ações para “Assunto Y”" })).toHaveFocus());
  expect(assuntoY).toHaveAttribute("data-revealed", "false");
});

test("closing the ⋯ menu with Esc keeps the row revealed by the keyboard focus", async () => {
  const { user } = await renderBoard(monday);
  const more = screen.getByRole("button", { name: "Mais ações para “Assunto Y”" });
  act(() => more.focus());
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("menu")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  await vi.waitFor(() => expect(more).toHaveFocus());
  expect(more.closest("[data-task]")).toHaveAttribute("data-revealed", "true");
});

test("the keyboard reaches the hidden buttons, and focus reveals them", async () => {
  const { user, calls } = await renderBoard(monday, { complete_task: () => monday });
  const button = screen.getByRole("button", { name: "Concluir “Assunto Y”" });
  act(() => button.focus());
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "true");
  await user.keyboard("{Enter}");
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } });
});

test("a touch on hidden buttons only reveals them; the next touch acts", async () => {
  const { calls } = await renderBoard(monday, { complete_task: () => monday });
  const button = screen.getByRole("button", { name: "Concluir “Assunto Y”" });
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  expect(calls.some((c) => c.cmd === "complete_task")).toBe(false);
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "true");
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  await vi.waitFor(() => expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } }));
});

test("a touch on a hidden ⋯ does not open the menu", async () => {
  await renderBoard(monday);
  const more = screen.getByRole("button", { name: "Mais ações para “Assunto Y”" });
  fireEvent.pointerDown(more, { pointerType: "touch", button: 0 });
  fireEvent.click(more);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "true");
});

test("a first touch on a row only reveals its buttons, and the next one opens the task", async () => {
  await renderBoard(monday);
  const touched = row("Assunto Y");
  const attributes = touched.querySelector("[data-row-trailing]") as HTMLElement;
  fireEvent.pointerDown(attributes, { pointerType: "touch" });
  fireEvent.click(attributes);
  expect(touched).toHaveAttribute("data-revealed", "true");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.pointerDown(attributes, { pointerType: "touch" });
  fireEvent.click(attributes);
  expect(await screen.findByRole("dialog", { name: "Assunto Y" })).toBeInTheDocument();
});

test("on a tablet the first touch on a row already opens the task", async () => {
  setPrimaryPointerCoarse(true);
  await renderBoard(monday);
  const attributes = row("Assunto Y").querySelector("[data-row-trailing]") as HTMLElement;
  fireEvent.pointerDown(attributes, { pointerType: "touch" });
  fireEvent.click(attributes);
  expect(await screen.findByRole("dialog", { name: "Assunto Y" })).toBeInTheDocument();
});

test("selecting text in a row does not open the task", async () => {
  await renderBoard(monday);
  const title = within(row("Artigo 1")).getByRole("button", { name: "Artigo 1" });
  const note = row("Artigo 1").querySelector("[data-row-note]") as HTMLElement;
  window.getSelection()!.selectAllChildren(note);
  fireEvent.click(note);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  window.getSelection()!.removeAllRanges();
  fireEvent.click(title);
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
});

test("touching elsewhere hides a row revealed by touch", async () => {
  await renderBoard(monday);
  const button = screen.getByRole("button", { name: "Concluir “Assunto Y”" });
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  fireEvent.pointerDown(document.body, { pointerType: "touch" });
  expect(row("Assunto Y")).toHaveAttribute("data-revealed", "false");
});

test("with touch as the main pointer the buttons are always shown and one touch acts", async () => {
  setPrimaryPointerCoarse(true);
  const { calls } = await renderBoard(monday, { complete_task: () => monday });
  expect(row("Assunto Y")).toHaveAttribute("data-layout", "touch");
  const button = screen.getByRole("button", { name: "Concluir “Assunto Y”" });
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  await vi.waitFor(() => expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } }));
});

test("TagBadges shows two and +N with the hidden names", () => {
  const tags: Tag[] = [
    { id: "a", name: "Fichamento", color: "#E8A87C" },
    { id: "b", name: "Metodologia", color: "#8CC5A3" },
    { id: "c", name: "Sociologia", color: "#7FA7D9" },
    { id: "d", name: "Orientação", color: "#2F5D8A" },
  ];
  render(<TagBadges tags={tags} limit={2} />);
  expect(screen.getAllByRole("img").map((badge) => badge.textContent)).toEqual(["Fichamento", "Metodologia", "+2"]);
  const more = screen.getByRole("img", { name: "Mais 2 tags: Sociologia, Orientação" });
  expect(more).toHaveAttribute("title", "Sociologia, Orientação");
  const orientacao = render(<TagBadges tags={[tags[3]]} />).getByRole("img", { name: "Tag Orientação" });
  expect(orientacao).toHaveStyle({ background: "#2F5D8A", color: "#FFFFFF" });
  expect(orientacao).toHaveAttribute("title", "Tag Orientação");
});

test("TagBadges without a limit shows every tag and no +N", () => {
  const tags: Tag[] = ["A", "B", "C"].map((name) => ({ id: name, name, color: "#CDC3E6" }));
  render(<TagBadges tags={tags} />);
  expect(screen.getAllByRole("img").map((badge) => badge.textContent)).toEqual(["A", "B", "C"]);
});
