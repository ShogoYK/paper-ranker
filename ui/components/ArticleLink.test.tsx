import { fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { idOf, monday, mondayNextDone, mondayTwoStarted } from "@/test/fixtures";
import { allTasks } from "@/api/snapshot";
import type { Snapshot } from "@/api/types";

const articleOf = (snapshot: Snapshot, title: string) => allTasks(snapshot).find((ranked) => ranked.task.title === title)!.task.article;
const opener = (title: string) => screen.queryByRole("button", { name: `Abrir artigo de ${title}` });
const rowOf = (title: string) => screen.getByRole("heading", { name: title }).closest("[data-task]") as HTMLElement;
const next = () => within(screen.getByRole("region", { name: "Próxima tarefa" }));
const pinned = () => within(screen.getByRole("region", { name: "Em andamento" }));
const tableRow = (title: string) => within(screen.getByRole("table")).getByRole("rowheader", { name: title }).closest("tr") as HTMLElement;

const NOT_FOUND =
  "Arquivo não encontrado: C:\\Users\\Shogo\\Downloads\\artigo-1.pdf. Ele pode ter sido movido ou apagado. Edite a tarefa para apontar o novo lugar.";

test("the next task with an article shows Abrir artigo between Começar and ⋯, with the address as its hint", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
    "Artigo paralelo 1",
    "Concluir “Artigo paralelo 1”",
    "Começar “Artigo paralelo 1”",
    "Abrir artigo de Artigo paralelo 1",
    "Mais ações para “Artigo paralelo 1”",
  ]);
  const button = next().getByRole("button", { name: "Abrir artigo de Artigo paralelo 1" });
  expect(button).toHaveTextContent(/^Abrir artigo$/);
  expect(button).toHaveAttribute("title", articleOf(monday, "Artigo paralelo 1"));
  expect(button.querySelector("svg")).toBeInTheDocument();
});

test("the next task without an article has no Abrir artigo button", async () => {
  const withoutArticle = structuredClone(monday);
  withoutArticle.queue[0].task.article = null;
  renderApp({ snapshot: withoutArticle });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(next().queryByRole("button", { name: /^Abrir artigo/ })).not.toBeInTheDocument();
  expect(next().queryByText("Abrir artigo")).not.toBeInTheDocument();
});

test("Abrir artigo asks the core to open the next task's article", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { open_article: () => null } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(next().getByRole("button", { name: "Abrir artigo de Artigo paralelo 1" }));
  expect(calls).toContainEqual({ cmd: "open_article", args: { id: idOf(monday, "Artigo paralelo 1") } });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("rows of Depois and Conhecimento extra show the icon only on tasks with an article", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  expect(within(rowOf("Artigo 1")).getByRole("button", { name: "Abrir artigo de Artigo 1" })).toHaveAttribute("title", articleOf(monday, "Artigo 1"));
  expect(within(rowOf("Curiosidade Foucault")).getByRole("button", { name: "Abrir artigo de Curiosidade Foucault" })).toHaveAttribute(
    "title",
    articleOf(monday, "Curiosidade Foucault"),
  );
  for (const title of ["Relatório mensal", "Assunto X", "Assunto Y"]) expect(opener(title)).not.toBeInTheDocument();
});

test("the icon sits right after the row title, outside the buttons that wait to be revealed", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const icon = opener("Artigo 1")!;
  expect(icon.previousElementSibling).toBe(screen.getByRole("heading", { name: "Artigo 1" }));
  expect(icon.closest("[data-row-actions]")).toBeNull();
  expect(icon).toHaveClass("text-brand", "hover:bg-primary", "hover:text-primary-foreground");
});

test("done rows show the icon only on tasks with an article", async () => {
  const { user } = renderApp({ snapshot: mondayNextDone });
  await user.click(await screen.findByRole("button", { name: /^Concluídas/ }));
  const done = within(screen.getByRole("region", { name: "Concluídas" }));
  expect(done.getByRole("button", { name: "Abrir artigo de Artigo paralelo 1" })).toBeInTheDocument();
  expect(done.queryByRole("button", { name: "Abrir artigo de Fichamento antigo" })).not.toBeInTheDocument();
});

test("the front in-progress card shows the icon only when its task has an article, and opening keeps the front", async () => {
  const [front, behind] = mondayTwoStarted.inProgress.map((ranked) => ranked.task.title);
  const { user, calls } = renderApp({ snapshot: mondayTwoStarted, handlers: { open_article: () => null } });
  await screen.findByRole("region", { name: "Em andamento" });
  const icon = pinned().getByRole("button", { name: `Abrir artigo de ${front}` });
  expect(icon).toHaveAttribute("title", articleOf(mondayTwoStarted, front));
  await user.click(icon);
  expect(calls).toContainEqual({ cmd: "open_article", args: { id: idOf(mondayTwoStarted, front) } });
  expect(pinned().getByRole("heading", { name: front })).toBeInTheDocument();
  await user.click(pinned().getByRole("button", { name: `Trazer “${behind}” para a frente` }));
  expect(pinned().queryByRole("button", { name: /^Abrir artigo de/ })).not.toBeInTheDocument();
});

test("the first touch on a row icon opens the article instead of being taken as a reveal tap", async () => {
  const { calls } = renderApp({ snapshot: monday, handlers: { open_article: () => null } });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  const icon = opener("Artigo 1")!;
  fireEvent.pointerDown(icon, { pointerType: "touch" });
  fireEvent.click(icon);
  await vi.waitFor(() => expect(calls).toContainEqual({ cmd: "open_article", args: { id: idOf(monday, "Artigo 1") } }));
});

test("a failure to open shows the core message in the app notice", async () => {
  const { user } = renderApp({
    snapshot: monday,
    handlers: {
      open_article: () => {
        throw { message: NOT_FOUND };
      },
    },
  });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(opener("Artigo 1")!);
  expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
  await user.click(within(screen.getByRole("alert")).getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("opening an article after a failed attempt clears the notice", async () => {
  let attempts = 0;
  const { user } = renderApp({
    snapshot: monday,
    handlers: {
      open_article: () => {
        attempts += 1;
        if (attempts === 1) throw { message: NOT_FOUND };
        return null;
      },
    },
  });
  await screen.findByRole("region", { name: "Próxima tarefa" });
  await user.click(opener("Artigo 1")!);
  expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
  await user.click(opener("Artigo 1")!);
  await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(attempts).toBe(2);
});

test("the Tarefas table shows the icon next to the title only on tasks with an article", async () => {
  const { user } = renderApp({ snapshot: monday });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  for (const title of ["Artigo 1", "Artigo paralelo 1", "Curiosidade Foucault"]) {
    const icon = within(tableRow(title)).getByRole("button", { name: `Abrir artigo de ${title}` });
    expect(icon).toHaveAttribute("title", articleOf(monday, title));
    expect(icon.closest("th")).toBe(within(tableRow(title)).getByRole("rowheader"));
  }
  for (const title of ["Relatório mensal", "Assunto X", "Assunto Y"]) expect(opener(title)).not.toBeInTheDocument();
});

test("clicking the icon in the table opens the article and not the row's editor", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { open_article: () => null } });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  await user.click(within(tableRow("Artigo 1")).getByRole("button", { name: "Abrir artigo de Artigo 1" }));
  expect(calls).toContainEqual({ cmd: "open_article", args: { id: idOf(monday, "Artigo 1") } });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
