import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted } from "@/test/fixtures";
import type { Snapshot } from "@/api/types";
import type { Handlers } from "@/test/ipc";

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

async function toggle(user: UserEvent, filter: RegExp, option: string) {
  await user.click(filters().getByRole("button", { name: filter }));
  await user.click(within(screen.getByRole("dialog")).getByRole("checkbox", { name: option }));
  await user.keyboard("{Escape}");
}

test("all attributes of every task appear without opening any", async () => {
  await openTasks();
  const headers = table().getAllByRole("columnheader").map((th) => th.textContent);
  expect(headers).toEqual(["Título", "Urg", "Imp", "Extra", "Pág", "Dif.", "Tempo", "Prazo", "Pré-requisitos", "Fila", "Status", "Ações"]);
  const expected = { Urg: "5", Imp: "4", Pág: "30", "Dif.": "3", Tempo: "~4h", Prazo: "sex 25/12", "Pré-requisitos": "Artigo paralelo 1", Fila: "2º", Status: "pendente" };
  for (const [header, text] of Object.entries(expected)) expect(cell("Artigo 1", header)).toHaveTextContent(new RegExp(`^${text}$`));
  expect(cell("Artigo paralelo 1", "Urg")).toHaveTextContent(/^5\*$/);
  expect(within(cell("Artigo paralelo 1", "Urg")).getByTitle("Urgência 5, herdada de Artigo 1")).toBeInTheDocument();
  expect(within(cell("Artigo paralelo 1", "Imp")).getByTitle("Importância 4, herdada de Artigo 1")).toBeInTheDocument();
  expect(cell("Artigo paralelo 1", "Fila")).toHaveTextContent("1º");
  expect(cell("Curiosidade Foucault", "Extra")).toHaveTextContent("extra");
  expect(cell("Curiosidade Foucault", "Fila")).toHaveTextContent("—");
  expect(rowTitles()).not.toContain("Fichamento antigo");
});

test("the Fila column matches the recommendation", async () => {
  await openTasks();
  for (const ranked of monday.queue) expect(cell(ranked.task.title, "Fila")).toHaveTextContent(`${ranked.queuePosition}º`);
});

test("an in-progress task reads as such in the Fila column", async () => {
  await openTasks(mondayRelatorioStarted);
  expect(cell("Relatório mensal", "Fila")).toHaveTextContent("em andamento");
  expect(cell("Relatório mensal", "Status")).toHaveTextContent("em andamento");
});

test.each([
  ["Título", "Artigo 1", "Relatório mensal"],
  ["Urg", "Assunto X", "Artigo paralelo 1"],
  ["Imp", "Curiosidade Foucault", "Relatório mensal"],
  ["Extra", "Artigo paralelo 1", "Curiosidade Foucault"],
  ["Pág", "Artigo paralelo 1", "Artigo 1"],
  ["Dif.", "Artigo 1", "Artigo 1"],
  ["Tempo", "Artigo paralelo 1", "Artigo 1"],
  ["Prazo", "Artigo 1", "Relatório mensal"],
  ["Fila", "Artigo paralelo 1", "Assunto Y"],
])("sorting by %s orders the rows both ways", async (header, ascendingFirst, descendingFirst) => {
  const { user } = await openTasks();
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex(header)]).getByRole("button");
  await user.click(sortButton());
  expect(table().getAllByRole("columnheader")[headerIndex(header)]).toHaveAttribute("aria-sort", "ascending");
  expect(rowTitles()[0]).toBe(ascendingFirst);
  await user.click(sortButton());
  expect(table().getAllByRole("columnheader")[headerIndex(header)]).toHaveAttribute("aria-sort", "descending");
  expect(rowTitles()[0]).toBe(descendingFirst);
});

test("missing values stay last in both directions", async () => {
  const { user } = await openTasks();
  const sortButton = () => within(table().getAllByRole("columnheader")[headerIndex("Pág")]).getByRole("button");
  await user.click(sortButton());
  expect(rowTitles()).toEqual(["Artigo paralelo 1", "Curiosidade Foucault", "Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
  await user.click(sortButton());
  expect(rowTitles()).toEqual(["Artigo 1", "Curiosidade Foucault", "Artigo paralelo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
});

test("sorting by status puts in-progress first", async () => {
  const { user } = await openTasks(mondayRelatorioStarted);
  await user.click(within(table().getAllByRole("columnheader")[headerIndex("Status")]).getByRole("button"));
  expect(rowTitles()[0]).toBe("Relatório mensal");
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
  await toggle(user, /^Status/, "concluída");
  expect(rowTitles()).toContain("Fichamento antigo");
  await user.click(filters().getByRole("button", { name: /^Extra/ }));
  await user.click(within(screen.getByRole("dialog")).getByRole("radio", { name: "Só extras" }));
  await user.keyboard("{Escape}");
  expect(rowTitles()).toEqual(["Curiosidade Foucault"]);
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
  const { user } = await openTasks(mondayNextDone);
  await toggle(user, /^Status/, "concluída");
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
