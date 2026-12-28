import { screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday, mondayNextDone, mondayRelatorioStarted, mondayThreeStarted, mondayTwoStarted } from "@/test/fixtures";
import { EMPTY_SNAPSHOT } from "@/api/types";
import { found } from "@/test/found";

const next = () => within(screen.getByRole("region", { name: "Próxima tarefa" }));
const queueItems = () => within(screen.getByRole("list", { name: "Fila" })).getAllByRole("listitem");
const marked = (element: HTMLElement, selector: string) => [...element.querySelectorAll(selector)].map((node) => node.textContent);

test("the next task opens the block with its inheritance and the queue follows", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getByRole("heading", { name: "Artigo paralelo 1" })).toBeInTheDocument();
  expect(next().getByText(/herdada de Artigo 1$/).closest("[data-meta]")).toHaveTextContent(/^8 pág\. · \* herdada de Artigo 1$/);
  expect(next().getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
    "Artigo paralelo 1",
    "Concluir “Artigo paralelo 1”",
    "Começar “Artigo paralelo 1”",
    "Abrir artigo de Artigo paralelo 1",
    "Mais ações para “Artigo paralelo 1”",
  ]);
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  const items = queueItems();
  expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual(["Artigo 1", "Relatório mensal", "Assunto X", "Assunto Y"]);
  expect(items.map((li) => li.querySelector("[data-position]")?.textContent)).toEqual(["2", "3", "4", "5"]);
});

test("without tasks in progress the next task takes the whole block", async () => {
  renderApp({ snapshot: monday });
  const region = await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(region.parentElement!.className).not.toMatch(/grid-cols/);
});

test("with a task in progress the block splits into two columns", async () => {
  renderApp({ snapshot: mondayTwoStarted });
  const region = await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(region.parentElement!.className).toMatch(/grid-cols-\[minmax\(0,1fr\)_300px\]/);
});

test("the inheritance asterisk is hidden from screen readers", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getByText("*")).toHaveAttribute("aria-hidden", "true");
});

test("the section labels are headings named in plain case", async () => {
  renderApp({ snapshot: mondayTwoStarted });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  for (const name of ["Próxima tarefa", "Em andamento", "Depois", "Conhecimento extra"]) {
    const heading = screen.getByRole("heading", { level: 2, name });
    expect(heading).toHaveTextContent(new RegExp(`^${name}$`));
    expect(heading).toHaveClass("uppercase");
  }
});

test("the front in-progress card keeps the core order of its actions and a one-line meta", async () => {
  renderApp({ snapshot: mondayTwoStarted });
  const inProgress = within(await screen.findByRole("region", { name: "Em andamento" }));
  const front = within(inProgress.getByRole("article"));
  const title = mondayTwoStarted.inProgress[0].task.title;
  expect(front.getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
  expect(front.getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
    title,
    `Abrir artigo de ${title}`,
    `Pausar “${title}”`,
    `Concluir “${title}”`,
    `Mais ações para “${title}”`,
  ]);
});

test("a task with a deadline and prerequisites shows them in the meta line of the block", async () => {
  renderApp({ snapshot: mondayNextDone });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getByText("30 pág. · dif. 3 · sex 25/12 · depois de Artigo paralelo 1 (concluída)")).toBeInTheDocument();
});

test("every task shows urgency and importance; the extras panel does not repeat the extra badge", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  for (const ranked of [...monday.queue, ...monday.extras]) {
    const item = screen.getByRole("heading", { name: ranked.task.title }).closest("[data-task]") as HTMLElement;
    expect(within(item).getByLabelText(new RegExp(`^Urgência ${ranked.effective.urgency}`))).toBeInTheDocument();
    expect(within(item).getByLabelText(new RegExp(`^Importância ${ranked.effective.importance}`))).toBeInTheDocument();
  }
  const extras = within(screen.getByRole("region", { name: "Conhecimento extra" }));
  expect(extras.getByRole("heading", { name: "Curiosidade Foucault" })).toBeInTheDocument();
  expect(extras.queryByLabelText("Tag Conhecimento extra")).not.toBeInTheDocument();
  expect(extras.getByRole("img", { name: "Tag Teoria" })).toBeInTheDocument();
  expect(extras.getByText("12 pág. · dif. 3")).toBeInTheDocument();
});

test("each row is one line: title, the grey note, then badges and attributes on the right", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const row = queueItems()[0].querySelector("[data-task]") as HTMLElement;
  const artigo = within(row);
  expect(artigo.getByRole("button", { name: "Artigo 1" })).toHaveClass("truncate");
  const note = row.querySelector("[data-row-note]") as HTMLElement;
  expect(note).toHaveTextContent(/^depois de Artigo paralelo 1 · Ler com o caderno ao lado$/);
  expect(note).toHaveAttribute("title", "depois de Artigo paralelo 1 · Ler com o caderno ao lado");
  expect(marked(note, "strong")).toEqual(["caderno"]);
  expect(marked(note, "em")).toEqual(["lado"]);
  expect(note).toHaveClass("truncate", "min-w-0");
  const trailing = row.querySelector("[data-row-trailing]") as HTMLElement;
  expect(trailing).toHaveClass("shrink-0");
  expect(within(trailing).getByLabelText(/^Urgência 5/)).toBeInTheDocument();
  expect(within(trailing).getByLabelText(/^Importância 4/)).toBeInTheDocument();
  expect(within(trailing).getByText("30 pág. · dif. 3 · sex 25/12")).toBeInTheDocument();
  const actions = row.querySelector("[data-row-actions]") as HTMLElement;
  expect(within(actions).getByRole("button", { name: "Começar “Artigo 1”" })).toBeInTheDocument();
  expect(within(actions).getByRole("button", { name: "Mais ações para “Artigo 1”" })).toBeInTheDocument();
});

test("a row without prerequisites or notes has no grey note", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const assuntoX = screen.getByRole("heading", { name: "Assunto X" }).closest("[data-task]") as HTMLElement;
  expect(assuntoX.querySelector("[data-row-note]")).toBeNull();
});

test("the next task block shows the notes formatted", async () => {
  renderApp({ snapshot: mondayNextDone });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const notes = next().getByLabelText("Notas");
  expect(notes).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(marked(notes, "strong")).toEqual(["caderno"]);
  expect(marked(notes, "em")).toEqual(["lado"]);
});

test("the in-progress card shows the notes formatted", async () => {
  renderApp({ snapshot: mondayTwoStarted });
  const inProgress = within(await screen.findByRole("region", { name: "Em andamento" }));
  const notes = within(inProgress.getByRole("article")).getByLabelText("Notas");
  expect(notes).toHaveTextContent(/^Mandar para a orientadora até quarta$/);
  expect(marked(notes, "strong")).toEqual(["orientadora"]);
  expect(marked(notes, "em")).toEqual(["quarta"]);
});

test("a row with several lines of notes stays one cut line and its tooltip has no markers", async () => {
  const queue = monday.queue.map((ranked) =>
    ranked.task.title === "Assunto X" ? { ...ranked, task: { ...ranked.task, notes: "**um**\n*dois* \\* <b>três</b>" } } : ranked,
  );
  renderApp({ snapshot: { ...monday, queue } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const row = screen.getByRole("heading", { name: "Assunto X" }).closest("[data-task]") as HTMLElement;
  const note = row.querySelector("[data-row-note]") as HTMLElement;
  expect(note).toHaveClass("truncate");
  expect(note.textContent).toBe("um\ndois * <b>três</b>");
  expect(note).toHaveAttribute("title", "um\ndois * <b>três</b>");
  expect(note.querySelector("br, b, div, p")).toBeNull();
});

test("Depois and Conhecimento extra sit side by side", async () => {
  renderApp({ snapshot: monday });
  const after = await screen.findByRole("region", { name: "Depois" });
  const extras = screen.getByRole("region", { name: "Conhecimento extra" });
  expect(after.parentElement).toBe(extras.parentElement);
});

test("without extras only the Depois panel remains", async () => {
  renderApp({ snapshot: { ...monday, extras: [] } });
  expect(await screen.findByRole("region", { name: "Depois" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Conhecimento extra" })).not.toBeInTheDocument();
});

test("a queue with only the next task shows no Depois panel", async () => {
  renderApp({ snapshot: { ...monday, queue: monday.queue.slice(0, 1) } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(screen.queryByRole("region", { name: "Depois" })).not.toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Fila" })).not.toBeInTheDocument();
});

test("completing the next task promotes the following one", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { complete_task: () => mondayNextDone } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(next().getByRole("button", { name: "Concluir “Artigo paralelo 1”" }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(monday, "Artigo paralelo 1") } });
  expect(await next().findByRole("heading", { name: "Artigo 1" })).toBeInTheDocument();
});

test("a double click on Concluir completes the task once", async () => {
  let finish: () => void = () => {};
  const { user, calls } = renderApp({
    snapshot: monday,
    handlers: { complete_task: () => new Promise((resolve) => (finish = () => resolve(mondayNextDone))) },
  });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.dblClick(next().getByRole("button", { name: "Concluir “Artigo paralelo 1”" }));
  finish();
  expect(await next().findByRole("button", { name: "Concluir “Artigo 1”" })).toBeEnabled();
  expect(calls.filter((c) => c.cmd === "complete_task")).toHaveLength(1);
});

test("an in-progress task sits in the dark block as a sibling region, after the next one", async () => {
  const { user } = renderApp({
    snapshot: monday,
    handlers: { start_task: () => mondayRelatorioStarted, pause_task: () => monday },
  });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Começar “Relatório mensal”" }));
  const pinned = await screen.findByRole("region", { name: "Em andamento" });
  const nextRegion = screen.getByRole("region", { name: "Próxima tarefa" });
  expect(nextRegion.contains(pinned)).toBe(false);
  expect(pinned.contains(nextRegion)).toBe(false);
  expect(nextRegion.parentElement!.contains(pinned)).toBe(true);
  const nextTitle = within(nextRegion).getByRole("heading", { name: "Artigo paralelo 1" });
  expect(nextTitle.compareDocumentPosition(pinned) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(pinned).getByRole("heading", { name: "Relatório mensal" })).toBeInTheDocument();
  expect(within(pinned).getByRole("button", { name: "Concluir “Relatório mensal”" })).toBeInTheDocument();
  await user.click(within(pinned).getByRole("button", { name: "Pausar “Relatório mensal”" }));
  expect(await screen.findByText("3", { selector: "[data-position]" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  expect(within(queueItems()[1]).getByRole("heading")).toHaveTextContent("Relatório mensal");
});

test("an empty queue with a task in progress shows the notice in place of the next task", async () => {
  renderApp({ snapshot: { ...mondayRelatorioStarted, queue: [] } });
  const nextRegion = within(await screen.findByRole("region", { name: "Próxima tarefa" }));
  expect(nextRegion.getByText("A fila está vazia.")).toBeInTheDocument();
  expect(nextRegion.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Em andamento" })).toBeInTheDocument();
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

const bring = (title: string) => screen.queryByRole("button", { name: `Trazer “${title}” para a frente` });
const pinned = () => within(screen.getByRole("region", { name: "Em andamento" }));

test("with one task in progress there is no deck", async () => {
  renderApp({ snapshot: mondayRelatorioStarted });
  await screen.findByRole("region", { name: "Em andamento" });
  expect(screen.queryByRole("button", { name: /^Trazer/ })).not.toBeInTheDocument();
  expect(screen.queryByText(/1 de/)).not.toBeInTheDocument();
});

test("with two, the one behind shows as an edge above and a click brings it to the front", async () => {
  const [front, second] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const { user, calls } = renderApp({
    snapshot: mondayTwoStarted,
    handlers: { pause_task: () => mondayTwoStarted, complete_task: () => mondayRelatorioStarted },
  });
  await screen.findByRole("region", { name: "Em andamento" });
  expect(pinned().getByText("1 de 2")).toBeInTheDocument();
  const edge = found(bring(second));
  expect(edge).toBeInTheDocument();
  expect(edge.compareDocumentPosition(pinned().getByRole("heading", { name: front })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await user.click(edge);
  expect(pinned().getByRole("heading", { name: second })).toBeInTheDocument();
  expect(bring(front)).toBeInTheDocument();
  expect(pinned().getByText("1 de 2")).toBeInTheDocument();
  await user.click(pinned().getByRole("button", { name: `Pausar “${second}”` }));
  expect(calls).toContainEqual({ cmd: "pause_task", args: { id: idOf(mondayTwoStarted, second) } });
  await user.click(pinned().getByRole("button", { name: `Concluir “${second}”` }));
  expect(calls).toContainEqual({ cmd: "complete_task", args: { id: idOf(mondayTwoStarted, second) } });
});

test("with three, the counter says 1 of 3 and there are two edges", async () => {
  const [, second, third] = mondayThreeStarted.inProgress.map((ranked) => ranked.task.title);
  renderApp({ snapshot: mondayThreeStarted });
  await screen.findByRole("region", { name: "Em andamento" });
  expect(pinned().getByText("1 de 3")).toBeInTheDocument();
  expect(pinned().getAllByRole("button", { name: /^Trazer/ })).toHaveLength(2);
  const farEdge = found(bring(third));
  const nearEdge = found(bring(second));
  expect(farEdge.compareDocumentPosition(nearEdge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("pausing the front one lets the one right behind take over", async () => {
  const [, second, third] = mondayThreeStarted.inProgress.map((ranked) => ranked.task.title);
  const { user } = renderApp({ snapshot: mondayThreeStarted, handlers: { pause_task: () => mondayTwoStarted } });
  await screen.findByRole("region", { name: "Em andamento" });
  await user.click(found(bring(third)));
  await user.click(pinned().getByRole("button", { name: `Pausar “${third}”` }));
  expect(await pinned().findByText("1 de 2")).toBeInTheDocument();
  expect(pinned().getByRole("heading", { name: second })).toBeInTheDocument();
  expect(pinned().getAllByRole("button", { name: /^Trazer/ })).toHaveLength(1);
});

test("a task started now enters at the end of the stack", async () => {
  const [, second] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const [, , third] = mondayThreeStarted.inProgress.map((ranked) => ranked.task.title);
  const { user } = renderApp({ snapshot: mondayTwoStarted, handlers: { start_task: () => mondayThreeStarted } });
  await screen.findByRole("region", { name: "Em andamento" });
  await user.click(found(bring(second)));
  await user.click(screen.getByRole("button", { name: `Começar “${third}”` }));
  expect(await pinned().findByText("1 de 3")).toBeInTheDocument();
  expect(pinned().getByRole("heading", { name: second })).toBeInTheDocument();
  const edges = pinned().getAllByRole("button", { name: /^Trazer/ });
  expect(edges[0]).toHaveAccessibleName(`Trazer “${third}” para a frente`);
});

async function visitTasksAndReturn(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(screen.getByRole("tab", { name: "Tarefas" }));
  expect(screen.queryByRole("region", { name: "Em andamento" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("tab", { name: "Recomendação" }));
}

test("the task brought to the front stays there after visiting the Tarefas tab", async () => {
  const [front, second] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const { user } = renderApp({ snapshot: mondayTwoStarted });
  await screen.findByRole("region", { name: "Em andamento" });
  await user.click(found(bring(second)));
  await visitTasksAndReturn(user);
  expect(pinned().getByRole("heading", { name: second })).toBeInTheDocument();
  expect(bring(front)).toBeInTheDocument();
});

test("a task started now stays at the end of the stack after visiting the Tarefas tab", async () => {
  const [, second] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const [, , third] = mondayThreeStarted.inProgress.map((ranked) => ranked.task.title);
  const { user } = renderApp({ snapshot: mondayTwoStarted, handlers: { start_task: () => mondayThreeStarted } });
  await screen.findByRole("region", { name: "Em andamento" });
  await user.click(found(bring(second)));
  await user.click(screen.getByRole("button", { name: `Começar “${third}”` }));
  await pinned().findByText("1 de 3");
  await visitTasksAndReturn(user);
  expect(pinned().getByRole("heading", { name: second })).toBeInTheDocument();
  const edges = pinned().getAllByRole("button", { name: /^Trazer/ });
  expect(edges[0]).toHaveAccessibleName(`Trazer “${third}” para a frente`);
});

test("bringing a task to the front with the keyboard moves focus to its card", async () => {
  const [, second] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const { user } = renderApp({ snapshot: mondayTwoStarted });
  await screen.findByRole("region", { name: "Em andamento" });
  found(bring(second)).focus();
  await user.keyboard("{Enter}");
  expect(pinned().getByRole("article", { name: second })).toHaveFocus();
});

const queueItem = (title: string) => found(queueItems().find((li) => within(li).getByRole("heading").textContent === title));

test("the next task block shows all its tags in full", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getByRole("img", { name: "Tag Metodologia" })).toHaveTextContent("Metodologia");
  expect(next().getByRole("img", { name: "Tag Sociologia" })).toHaveTextContent("Sociologia");
});

test("a row shows two tags right after the title and +N with the rest in the hint", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("list", { name: "Fila" });
  const row = queueItem("Artigo 1");
  const tags = row.querySelector("[data-row-tags]") as HTMLElement;
  expect(within(tags).getAllByRole("img").map((badge) => badge.textContent)).toEqual(["Fichamento", "Metodologia", "+1"]);
  expect(within(tags).getByRole("img", { name: "Mais 1 tag: Sociologia" })).toHaveAttribute("title", "Sociologia");
  const order = [...found(row.querySelector("[data-task]")).children].map((child) => child.tagName === "H3" ? "title" : child.hasAttribute("data-row-tags") ? "tags" : child.hasAttribute("data-row-note") ? "note" : null).filter(Boolean);
  expect(order).toEqual(["title", "tags", "note"]);
  expect(tags).toHaveClass("shrink-0");
  expect(row.querySelector("[data-row-note]")).toHaveClass("flex-[1_1_0]");
});

test("a row without tags renders no tag strip", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("list", { name: "Fila" });
  expect(queueItem("Assunto X").querySelector("[data-row-tags]")).toBeNull();
});

test("the extras panel keeps the user tags but drops the extra tag itself", async () => {
  renderApp({ snapshot: monday });
  const extras = within(await screen.findByRole("region", { name: "Conhecimento extra" }));
  expect(extras.queryByRole("img", { name: "Tag Conhecimento extra" })).not.toBeInTheDocument();
  expect(extras.getByRole("img", { name: "Tag Teoria" })).toBeInTheDocument();
});

const rowOf = (title: string) => screen.getByRole("heading", { name: title }).closest("[data-task]") as HTMLElement;

test("clicking a Depois row opens the task in view mode", async () => {
  const { user } = renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(rowOf("Artigo 1").querySelector("[data-row-note]") as HTMLElement);
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
});

test("clicking the Próxima tarefa block opens its task", async () => {
  const { user } = renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(next().getByText(/herdada de Artigo 1$/));
  expect(await screen.findByRole("dialog", { name: "Artigo paralelo 1" })).toBeInTheDocument();
});

test("clicking the front card of the deck opens it, while an edge only brings its task forward", async () => {
  const { user } = renderApp({ snapshot: mondayTwoStarted });
  const deck = within(await screen.findByRole("region", { name: "Em andamento" }));
  const front = deck.getByRole("article");
  const frontTitle = front.getAttribute("aria-label") as string;
  const [edge] = deck.getAllByRole("button", { name: /^Trazer/ });
  await user.click(edge);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const newFront = deck.getByRole("article");
  expect(newFront.getAttribute("aria-label")).not.toBe(frontTitle);
  await user.click(within(newFront).getAllByRole("img")[0]);
  expect(await screen.findByRole("dialog", { name: newFront.getAttribute("aria-label") as string })).toBeInTheDocument();
});

test("a done task opens from Concluídas with when it was done", async () => {
  const { user } = renderApp({ snapshot: monday });
  await user.click(await screen.findByRole("button", { name: "Concluídas (1)" }));
  await user.click(within(screen.getByRole("region", { name: "Concluídas" })).getByRole("button", { name: "Fichamento antigo" }));
  const shown = await screen.findByRole("dialog", { name: "Fichamento antigo" });
  expect(within(shown).getByText(/^Concluída em 21\/12\/2026 05:50/)).toBeInTheDocument();
});

test("the title of a row is a button that opens the task, by click or by keyboard", async () => {
  const { user } = renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const title = within(rowOf("Artigo 1")).getByRole("button", { name: "Artigo 1" });
  await user.click(title);
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  title.focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
});

test("the row's buttons, its ⋯ menu and its article icon do not open the window", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { complete_task: () => monday, open_article: () => null } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(within(rowOf("Assunto Y")).getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls.map((call) => call.cmd)).toContain("complete_task");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(within(rowOf("Artigo 1")).getByRole("button", { name: "Abrir artigo de Artigo 1" }));
  expect(calls.map((call) => call.cmd)).toContain("open_article");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await chooseFromTaskMenu(user, "Artigo 1", "Excluir");
  expect(await screen.findByRole("alertdialog", { name: "Excluir “Artigo 1”?" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
