import { screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted } from "@/test/fixtures";
import { EMPTY_SNAPSHOT } from "@/api/types";

const next = () => within(screen.getByRole("region", { name: "Próxima tarefa" }));
const queueItems = () => within(screen.getByRole("list", { name: "Fila" })).getAllByRole("listitem");

test("the next task opens the block with its inheritance and the queue follows", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getByRole("heading", { name: "Artigo paralelo 1" })).toBeInTheDocument();
  expect(next().getByText("U5 e I4 herdados de Artigo 1")).toBeInTheDocument();
  expect(next().getByRole("button", { name: "Começar “Artigo paralelo 1”" })).toBeInTheDocument();
  expect(next().getByRole("button", { name: "Concluir “Artigo paralelo 1”" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  const items = queueItems();
  expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual(["Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
  expect(items.map((li) => li.querySelector("[data-position]")?.textContent)).toEqual(["2.", "3.", "4.", "5."]);
});

test("every task shows urgency, importance and extra without opening it", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  for (const ranked of [...monday.queue, ...monday.extras]) {
    const item = screen.getByRole("heading", { name: ranked.task.title }).closest("[data-task]") as HTMLElement;
    expect(within(item).getByLabelText(new RegExp(`^Urgência ${ranked.effective.urgency}`))).toBeInTheDocument();
    expect(within(item).getByLabelText(new RegExp(`^Importância ${ranked.effective.importance}`))).toBeInTheDocument();
  }
  const extras = within(screen.getByRole("region", { name: "Conhecimento extra" }));
  expect(extras.getByRole("heading", { name: "Curiosidade Foucault" })).toBeInTheDocument();
  expect(extras.getByLabelText("Conhecimento extra")).toBeInTheDocument();
  expect(extras.getByText("~1h36")).toBeInTheDocument();
  const artigo = within(queueItems()[0]);
  for (const text of ["prazo: sex 25/12", "30 pág.", "dif. 3"]) expect(artigo.getByText(text)).toBeInTheDocument();
});

test("completing the next task promotes the following one", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { complete_task: () => mondayNextDone } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(next().getByRole("button", { name: "Concluir “Artigo paralelo 1”" }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Artigo paralelo 1") } });
  expect(await next().findByRole("heading", { name: "Artigo 1" })).toBeInTheDocument();
});

test("an in-progress task sits inside the block, to the right of the next one", async () => {
  const { user } = renderApp({
    snapshot: monday,
    handlers: { start_task: () => mondayRelatorioStarted, pause_task: () => monday },
  });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Começar “Relatório mensal”" }));
  const pinned = await screen.findByRole("region", { name: "Em andamento" });
  const block = screen.getByRole("region", { name: "Próxima tarefa" });
  expect(block.contains(pinned)).toBe(true);
  const nextTitle = within(block).getByRole("heading", { name: "Artigo paralelo 1" });
  expect(nextTitle.compareDocumentPosition(pinned) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(pinned).getByRole("heading", { name: "Relatório mensal" })).toBeInTheDocument();
  expect(within(pinned).getByRole("button", { name: "Concluir “Relatório mensal”" })).toBeInTheDocument();
  await user.click(within(pinned).getByRole("button", { name: "Pausar “Relatório mensal”" }));
  expect(await screen.findByText("3.")).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  expect(within(queueItems()[1]).getByRole("heading")).toHaveTextContent("Relatório mensal");
});

test("an empty queue with a task in progress shows the notice in place of the next task", async () => {
  renderApp({ snapshot: { ...mondayRelatorioStarted, queue: [] } });
  const block = within(await screen.findByRole("region", { name: "Próxima tarefa" }));
  expect(block.getByText("A fila está vazia.")).toBeInTheDocument();
  expect(block.getByRole("region", { name: "Em andamento" })).toBeInTheDocument();
});

test("done tasks open in their own list and can be reopened", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { reopen_task: () => monday } });
  await user.click(await screen.findByRole("button", { name: "Concluídas (1)" }));
  const done = within(screen.getByRole("region", { name: "Concluídas" }));
  expect(done.getByRole("heading", { name: "Fichamento antigo" })).toBeInTheDocument();
  await user.click(done.getByRole("button", { name: "Reabrir “Fichamento antigo”" }));
  expect(calls).toContainEqual({ cmd: "reopen_task", args: { id: idOf(monday, "Fichamento antigo") } });
});

test("empty library invites the first task", async () => {
  renderApp({ snapshot: EMPTY_SNAPSHOT });
  expect(await screen.findByText("Nenhuma tarefa ainda.")).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Próxima tarefa" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Concluídas/ })).not.toBeInTheDocument();
});

test("an empty queue says so while other sections remain", async () => {
  renderApp({ snapshot: { ...monday, queue: [] } });
  expect(await screen.findByText("A fila está vazia.")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Conhecimento extra" })).toBeInTheDocument();
});

test("notes appear on the card, and a task without notes shows none", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const artigo = within(queueItems()[0]);
  expect(artigo.getByLabelText("Notas")).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(within(queueItems()[2]).queryByLabelText("Notas")).not.toBeInTheDocument();
});
