import { fireEvent, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted } from "@/test/fixtures";
import type { Snapshot } from "@/api/types";
import type { Handlers } from "@/test/ipc";
import { found } from "@/test/found";

async function openTasks(snapshot: Snapshot = monday, handlers: Handlers = {}) {
  const rendered = renderApp({ snapshot, handlers });
  await rendered.user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  await screen.findByRole("table");
  return rendered;
}

const table = () => within(screen.getByRole("table"));
const rowTitles = () => table().getAllByRole("rowheader").map((cell) => cell.textContent);
const rowOf = (title: string) => table().getByRole("rowheader", { name: title }).closest("tr") as HTMLTableRowElement;
const headerIndex = (name: string) => table().getAllByRole("columnheader").findIndex((th) => th.textContent === name);
const cell = (title: string, header: string) => rowOf(title).children[headerIndex(header)] as HTMLElement;

const filters = () => within(screen.getByRole("group", { name: "Filtros" }));

async function chooseExtras(user: UserEvent, option: string) {
  await user.click(filters().getByRole("button", { name: /^Extras/ }));
  await user.click(within(screen.getByRole("dialog")).getByRole("radio", { name: option }));
  await user.keyboard("{Escape}");
}

async function markTags(user: UserEvent, names: string[], mode?: string) {
  await user.click(filters().getByRole("button", { name: /^Tag/ }));
  const popover = within(screen.getByRole("dialog"));
  if (mode) await user.click(popover.getByRole("radio", { name: mode }));
  for (const name of names) await user.click(popover.getByRole("checkbox", { name }));
  await user.keyboard("{Escape}");
}

async function toggle(user: UserEvent, filter: RegExp, option: string) {
  await user.click(filters().getByRole("button", { name: filter }));
  await user.click(within(screen.getByRole("dialog")).getByRole("checkbox", { name: option }));
  await user.keyboard("{Escape}");
}

test("all attributes of every task appear without opening any", async () => {
  await openTasks();
  const headers = table().getAllByRole("columnheader").map((th) => th.textContent);
  expect(headers).toEqual(["Título", "Urg", "Imp", "Tags", "Pág", "Dif.", "Tempo", "Prazo", "Pré-requisitos", "Ações"]);
  expect(within(table().getAllByRole("columnheader")[9]).getByText("Ações")).toHaveClass("sr-only");
  const expected = { Urg: "5", Imp: "4", Pág: "30", "Dif.": "3", Tempo: "", Prazo: "sex 25/12", "Pré-requisitos": "Artigo paralelo 1" };
  for (const [header, text] of Object.entries(expected)) expect(cell("Artigo 1", header)).toHaveTextContent(new RegExp(`^${text}$`));
  expect(cell("Assunto Y", "Tempo")).toHaveTextContent(/^~1h$/);
  expect(cell("Artigo paralelo 1", "Urg")).toHaveTextContent(/^5\*$/);
  expect(within(cell("Artigo paralelo 1", "Urg")).getByRole("img", { name: "Urgência 5, herdada de Artigo 1" })).toBeInTheDocument();
  expect(within(cell("Artigo paralelo 1", "Imp")).getByRole("img", { name: "Importância 4, herdada de Artigo 1" })).toBeInTheDocument();
  expect(within(cell("Curiosidade Foucault", "Tags")).getAllByRole("img").map((badge) => badge.textContent)).toEqual(["Conhecimento extra", "Teoria"]);
  expect(within(cell("Artigo 1", "Tags")).getAllByRole("img").map((badge) => badge.textContent)).toEqual(["Fichamento", "Metodologia", "+1"]);
  expect(within(table().getAllByRole("columnheader")[headerIndex("Tags")]).queryByRole("button")).not.toBeInTheDocument();
});

test("done tasks never appear in the table", async () => {
  await openTasks(mondayNextDone);
  expect(rowTitles()).not.toContain("Artigo paralelo 1");
  expect(rowTitles()).not.toContain("Fichamento antigo");
  expect(filters().queryByRole("button", { name: /^Status/ })).not.toBeInTheDocument();
});

test("an in-progress task appears with no status mark", async () => {
  await openTasks(mondayRelatorioStarted);
  expect(rowTitles()).toContain("Relatório mensal");
  expect(rowOf("Relatório mensal")).not.toHaveTextContent(/em andamento|pendente/);
});

test("a long prerequisite list is cut on one line instead of widening the table", async () => {
  await openTasks(mondayNextDone);
  const prerequisites = cell("Artigo 1", "Pré-requisitos").firstElementChild!;
  expect(prerequisites).toHaveClass("truncate");
  expect(prerequisites.className).toMatch(/(^|\s)max-w-\[/);
  expect(prerequisites).toHaveAttribute("title", "Artigo paralelo 1 (concluída)");
});

test("a long title is cut on one line instead of widening the table", async () => {
  await openTasks();
  const title = within(rowOf("Artigo 1")).getByRole("button", { name: "Artigo 1" });
  expect(title).toHaveClass("truncate");
  expect(title).not.toHaveClass("font-title");
  expect(title).toHaveAttribute("title", "Artigo 1");
});

test.each([
  ["Título", "Artigo 1", "Relatório mensal"],
  ["Urg", "Assunto X", "Artigo paralelo 1"],
  ["Imp", "Curiosidade Foucault", "Relatório mensal"],
  ["Pág", "Artigo paralelo 1", "Artigo 1"],
  ["Prazo", "Artigo 1", "Relatório mensal"],
])("sorting by %s orders the rows both ways", async (header, ascendingFirst, descendingFirst) => {
  const { user } = await openTasks();
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex(header)]).getByRole("button");
  await user.click(sortButton());
  expect(table().getAllByRole("columnheader")[headerIndex(header)]).toHaveAttribute("aria-sort", "ascending");
  expect(rowTitles()[0]).toBe(ascendingFirst);
  await user.click(sortButton());
  expect(table().getAllByRole("columnheader")[headerIndex(header)]).toHaveAttribute("aria-sort", "descending");
  expect(rowTitles()[0]).toBe(descendingFirst);
  expect(within(table().getAllByRole("columnheader")[headerIndex(header)]).getByRole("button").querySelector("svg")).toHaveClass("text-brand");
});

test("sorting by Dif. orders the rows both ways", async () => {
  const withEasyTask: Snapshot = {
    ...monday,
    queue: monday.queue.map((ranked) => (ranked.task.title === "Assunto X" ? { ...ranked, task: { ...ranked.task, difficulty: 1 } } : ranked)),
  };
  const { user } = await openTasks(withEasyTask);
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex("Dif.")]).getByRole("button");
  await user.click(sortButton());
  expect(rowTitles().slice(0, 3)).toEqual(["Assunto X", "Artigo 1", "Curiosidade Foucault"]);
  await user.click(sortButton());
  expect(rowTitles().slice(0, 3)).toEqual(["Artigo 1", "Curiosidade Foucault", "Assunto X"]);
});

test("sorting by Tempo orders the rows both ways, by the informed time only", async () => {
  const withQuickTask: Snapshot = {
    ...monday,
    queue: monday.queue.map((ranked) => (ranked.task.title === "Assunto X" ? { ...ranked, task: { ...ranked.task, minutes: 20 } } : ranked)),
  };
  const { user } = await openTasks(withQuickTask);
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex("Tempo")]).getByRole("button");
  await user.click(sortButton());
  expect(rowTitles().slice(0, 2)).toEqual(["Assunto X", "Assunto Y"]);
  await user.click(sortButton());
  expect(rowTitles().slice(0, 2)).toEqual(["Assunto Y", "Assunto X"]);
});

test("a view saved before V5 opens the table with the default, without error", async () => {
  localStorage.setItem("paper-ranker:tasks-view", JSON.stringify({ version: 1, sorting: [{ id: "queue", desc: false }], filters: { status: ["done"], extra: "only", urgency: [5] } }));
  await openTasks();
  expect(rowTitles()).toHaveLength(6);
  expect(table().getAllByRole("columnheader").some((th) => th.hasAttribute("aria-sort"))).toBe(false);
  expect(filters().getByRole("button", { name: "Urgência" })).toBeInTheDocument();
});

test("missing values stay last in both directions", async () => {
  const { user } = await openTasks();
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex("Pág")]).getByRole("button");
  await user.click(sortButton());
  expect(rowTitles()).toEqual(["Artigo paralelo 1", "Curiosidade Foucault", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
  await user.click(sortButton());
  expect(rowTitles()).toEqual(["Artigo 1", "Curiosidade Foucault", "Artigo paralelo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
});

test("filters combine with each other and with search", async () => {
  const { user } = await openTasks();
  await toggle(user, /^Importância/, "5");
  expect(rowTitles()).toEqual(["Relatório mensal", "Assunto X"]);
  await toggle(user, /^Urgência/, "1");
  expect(rowTitles()).toEqual(["Assunto X"]);
  await toggle(user, /^Importância/, "5");
  await toggle(user, /^Urgência/, "1");
  await user.type(screen.getByRole("searchbox", { name: "Buscar" }), "relatorio");
  expect(rowTitles()).toEqual(["Relatório mensal"]);
  await user.clear(screen.getByRole("searchbox", { name: "Buscar" }));
  await chooseExtras(user, "Só extras");
  expect(rowTitles()).toEqual(["Curiosidade Foucault"]);
  await chooseExtras(user, "Sem extras");
  expect(rowTitles()).not.toContain("Curiosidade Foucault");
});

test("an active filter shows how many options are chosen", async () => {
  const { user } = await openTasks();
  expect(filters().getByRole("button", { name: "Urgência" })).toBeInTheDocument();
  await toggle(user, /^Urgência/, "1");
  await toggle(user, /^Urgência/, "5");
  const urgency = filters().getByRole("button", { name: "Urgência, 2 marcados" });
  expect(within(urgency).getByText("2")).toBeInTheDocument();
  await chooseExtras(user, "Sem extras");
  expect(filters().getByRole("button", { name: "Extras, Sem extras" })).toBeInTheDocument();
  await markTags(user, ["Fichamento", "Teoria"]);
  const tags = filters().getByRole("button", { name: "Tag, 2 marcadas" });
  expect(within(tags).getByText("2")).toBeInTheDocument();
  expect(filters().getAllByRole("button").map((b) => b.textContent?.replace(/[▾\d]/g, "").trim())).toEqual(["Urgência", "Importância", "Sem extras", "Tag"]);
});

test("inherited values are what the filters see", async () => {
  const { user } = await openTasks();
  await toggle(user, /^Urgência/, "5");
  expect(rowTitles()).toEqual(["Artigo paralelo 1", "Artigo 1"]);
});

test("a search with no match says so", async () => {
  const { user } = await openTasks();
  await user.type(screen.getByRole("searchbox", { name: "Buscar" }), "zzz");
  expect(screen.getByText("Nenhuma tarefa com esses filtros.")).toBeInTheDocument();
});

test("starting a non-recommended task pins it on the Recomendação tab", async () => {
  const { user, calls } = await openTasks(monday, { start_task: () => mondayRelatorioStarted, pause_task: () => monday });
  await user.click(within(rowOf("Relatório mensal")).getByRole("button", { name: "Começar “Relatório mensal”" }));
  expect(calls).toContainEqual({ cmd: "start_task", args: { id: idOf(monday, "Relatório mensal") } });
  await user.click(screen.getByRole("tab", { name: "Recomendação" }));
  const pinned = await screen.findByRole("region", { name: "Em andamento" });
  expect(within(pinned).getByRole("heading", { name: "Relatório mensal" })).toBeInTheDocument();
  await user.click(within(pinned).getByRole("button", { name: "Pausar “Relatório mensal”" }));
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
});

test("completing any task sends its id", async () => {
  const { user, calls } = await openTasks(monday, { complete_task: () => monday });
  await user.click(within(rowOf("Assunto Y")).getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } });
});

test("sorting and filters survive reopening", async () => {
  const first = await openTasks();
  await first.user.click(within(table().getAllByRole("columnheader")[headerIndex("Prazo")]).getByRole("button"));
  await toggle(first.user, /^Importância/, "5");
  expect(rowTitles()).toEqual(["Relatório mensal", "Assunto X"]);
  first.unmount();
  await openTasks();
  expect(table().getAllByRole("columnheader")[headerIndex("Prazo")]).toHaveAttribute("aria-sort", "ascending");
  expect(rowTitles()).toEqual(["Relatório mensal", "Assunto X"]);
});

test("a done prerequisite is marked in the table", async () => {
  await openTasks(mondayNextDone);
  expect(cell("Artigo 1", "Pré-requisitos")).toHaveTextContent(/^Artigo paralelo 1 \(concluída\)$/);
});

test("Excluir no menu da linha abre só a confirmação, sem o editor", async () => {
  const { user } = await openTasks();
  await chooseFromTaskMenu(user, "Assunto X", "Excluir");
  expect(await screen.findByRole("alertdialog", { name: "Excluir “Assunto X”?" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog", { name: "Editar tarefa" })).not.toBeInTheDocument();
});

test("Editar no menu da linha abre um único editor com a tarefa da linha", async () => {
  const { user } = await openTasks();
  await chooseFromTaskMenu(user, "Assunto X", "Editar");
  const editors = await screen.findAllByRole("dialog", { name: "Editar tarefa" });
  expect(editors).toHaveLength(1);
  expect(within(editors[0]).getByLabelText("Título")).toHaveValue("Assunto X");
});

test("a touch on the hidden buttons of a row only reveals them", async () => {
  const { calls } = await openTasks(monday, { complete_task: () => monday });
  const button = within(rowOf("Assunto Y")).getByRole("button", { name: "Concluir “Assunto Y”" });
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  expect(calls.some((c) => c.cmd === "complete_task")).toBe(false);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(rowOf("Assunto Y")).toHaveAttribute("data-revealed", "true");
  fireEvent.pointerDown(button, { pointerType: "touch" });
  fireEvent.click(button);
  await vi.waitFor(() => expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Assunto Y") } }));
});

test("a first touch on a table row only reveals its buttons, and the next one opens the task", async () => {
  await openTasks();
  const pages = cell("Artigo 1", "Pág");
  fireEvent.pointerDown(pages, { pointerType: "touch" });
  fireEvent.click(pages);
  expect(rowOf("Artigo 1")).toHaveAttribute("data-revealed", "true");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.pointerDown(pages, { pointerType: "touch" });
  fireEvent.click(pages);
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
});

test("the mouse over a row reveals its buttons", async () => {
  const { user } = await openTasks();
  expect(rowOf("Assunto Y")).toHaveAttribute("data-revealed", "false");
  await user.hover(rowOf("Assunto Y"));
  expect(rowOf("Assunto Y")).toHaveAttribute("data-revealed", "true");
});

test("a row's buttons start hidden and show only when the row is revealed", async () => {
  await openTasks();
  const actions = found(rowOf("Assunto Y").querySelector("[data-row-actions]"));
  expect(actions).toHaveClass("opacity-0", "group-data-[revealed=true]:opacity-100");
});

test("tabbing to a row's button reveals that row", async () => {
  const { user } = await openTasks();
  const complete = within(rowOf("Assunto Y")).getByRole("button", { name: "Concluir “Assunto Y”" });
  while (document.activeElement !== complete) await user.tab();
  expect(rowOf("Assunto Y")).toHaveAttribute("data-revealed", "true");
});

test("completing a task takes it out of the table", async () => {
  const { user } = await openTasks(monday, { complete_task: () => mondayNextDone });
  await user.hover(rowOf("Artigo paralelo 1"));
  await user.click(within(rowOf("Artigo paralelo 1")).getByRole("button", { name: "Concluir “Artigo paralelo 1”" }));
  await vi.waitFor(() => expect(rowTitles()).not.toContain("Artigo paralelo 1"));
  expect(rowTitles()).toContain("Artigo 1");
});

test("OU shows tasks with any marked tag", async () => {
  const { user } = await openTasks();
  await markTags(user, ["Fichamento", "Teoria"]);
  expect(rowTitles()).toEqual(["Artigo 1", "Curiosidade Foucault"]);
});

test("E shows only tasks with every marked tag", async () => {
  const { user } = await openTasks();
  await markTags(user, ["Fichamento", "Metodologia"], "Todas (E)");
  expect(rowTitles()).toEqual(["Artigo 1"]);
  await markTags(user, [], "Qualquer uma (OU)");
  expect(rowTitles()).toEqual(["Artigo paralelo 1", "Artigo 1"]);
});

test("Sem extras with OU Teoria shows no extra", async () => {
  const { user } = await openTasks();
  await chooseExtras(user, "Sem extras");
  await markTags(user, ["Teoria"]);
  expect(table().queryAllByRole("rowheader")).toHaveLength(0);
  expect(screen.getByText("Nenhuma tarefa com esses filtros.")).toBeInTheDocument();
});

test("the tag filter lists user tags in pt-BR order, without extra, and Limpar unmarks all", async () => {
  const { user } = await openTasks();
  await markTags(user, ["Teoria", "Sociologia"]);
  await user.click(filters().getByRole("button", { name: /^Tag/ }));
  const popover = within(screen.getByRole("dialog"));
  expect(popover.getAllByRole("checkbox").map((box) => box.getAttribute("aria-label"))).toEqual(["Fichamento", "Metodologia", "Orientação", "Sociologia", "Teoria"]);
  expect(popover.getByRole("img", { name: "Tag Orientação" })).toBeInTheDocument();
  await user.click(popover.getByRole("button", { name: "Limpar" }));
  await user.keyboard("{Escape}");
  expect(filters().getByRole("button", { name: "Tag" })).toBeInTheDocument();
  expect(rowTitles()).toHaveLength(6);
});

test("deleting a marked tag drops it from the filter and the table shows everything again", async () => {
  const withoutTeoria: Snapshot = { ...monday, tags: monday.tags.filter((tag) => tag.name !== "Teoria") };
  const { user } = await openTasks(monday, { complete_task: () => withoutTeoria });
  await markTags(user, ["Teoria"]);
  expect(rowTitles()).toEqual(["Curiosidade Foucault"]);
  await user.click(within(rowOf("Curiosidade Foucault")).getByRole("button", { name: "Concluir “Curiosidade Foucault”" }));
  expect(await screen.findByRole("button", { name: "Tag" })).toBeInTheDocument();
  expect(rowTitles()).toHaveLength(6);
  expect(JSON.parse(localStorage.getItem("paper-ranker:tasks-view")!).filters.tags).toEqual([]);
});

test("marked tags survive reopening", async () => {
  const first = await openTasks();
  await markTags(first.user, ["Fichamento", "Metodologia"], "Todas (E)");
  first.unmount();
  await openTasks();
  expect(rowTitles()).toEqual(["Artigo 1"]);
});
