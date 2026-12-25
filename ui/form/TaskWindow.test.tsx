import { screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday } from "@/test/fixtures";
import type { Snapshot } from "@/api/types";
import type { Handlers } from "@/test/ipc";

const acceptArticle: Handlers = { check_article: ({ text }) => (text === "" ? null : text) };

async function openView(title: string, handlers: Handlers = {}, snapshot: Snapshot = monday) {
  const rendered = renderApp({ snapshot, handlers: { ...acceptArticle, ...handlers } });
  await rendered.user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  await rendered.user.click(within(screen.getByRole("table")).getByRole("button", { name: title }));
  await screen.findByRole("dialog", { name: title });
  return rendered;
}

const window_ = () => within(screen.getByRole("dialog"));
const value = (name: string) => window_().getByRole("definition", { name });

function renamed(snapshot: Snapshot, from: string, to: string): Snapshot {
  const copy = structuredClone(snapshot);
  for (const ranked of [...copy.inProgress, ...copy.queue, ...copy.extras, ...copy.done]) {
    if (ranked.task.title === from) ranked.task.title = to;
  }
  return copy;
}

test("a task opens in view mode with every value and no inputs", async () => {
  await openView("Artigo 1");
  expect(value("Urgência")).toHaveTextContent("U5");
  expect(value("Urgência")).toHaveTextContent("urgente imediato");
  expect(value("Importância")).toHaveTextContent(/^I4$/);
  expect(value("Pré-requisitos")).toHaveTextContent(/^Artigo paralelo 1$/);
  expect(value("Notas")).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(within(value("Notas")).getByText("caderno").tagName).toBe("STRONG");
  expect(within(value("Artigo")).getByRole("button", { name: "C:\\Users\\Shogo\\Downloads\\artigo-1.pdf" })).toBeInTheDocument();
  expect(within(value("Tags")).getAllByRole("img").map((tag) => tag.textContent)).toEqual(["Fichamento", "Metodologia", "Sociologia"]);
  expect(value("Dificuldade")).toHaveTextContent(/^3$/);
  expect(value("Páginas")).toHaveTextContent(/^30$/);
  expect(value("Tempo estimado")).toHaveTextContent(/^—$/);
  expect(value("Prazo")).toHaveTextContent(/^Sexta 25\/12\/2026$/);
  expect(window_().getByText("Pendente · nº 2 na fila · criada em 21/12/2026 05:01")).toBeInTheDocument();
  expect(window_().queryAllByRole("textbox")).toHaveLength(0);
  expect(window_().queryByRole("button", { name: /^Mais detalhes/ })).not.toBeInTheDocument();
});

test("inherited values show where they come from and the task's own value", async () => {
  await openView("Artigo paralelo 1");
  expect(value("Urgência")).toHaveTextContent(/^U5\*herdada de Artigo 1 · própria: 1$/);
  expect(value("Importância")).toHaveTextContent(/^I4\*herdada de Artigo 1 · própria: 3$/);
});

test("Conhecimento extra is the first tag, without a row of its own, and empty fields show a dash", async () => {
  await openView("Curiosidade Foucault");
  expect(within(value("Tags")).getAllByRole("img").map((tag) => tag.textContent)).toEqual(["Conhecimento extra", "Teoria"]);
  expect(window_().queryByRole("definition", { name: "Conhecimento extra" })).not.toBeInTheDocument();
  expect(window_().queryByRole("checkbox")).not.toBeInTheDocument();
  expect(value("Pré-requisitos")).toHaveTextContent(/^—$/);
  expect(value("Notas")).toHaveTextContent(/^—$/);
  expect(value("Prazo")).toHaveTextContent(/^—$/);
  expect(window_().getByText("Pendente · fora da fila · criada em 21/12/2026 05:05")).toBeInTheDocument();
});

test("Editar turns the same window into the form, with details open", async () => {
  const { user } = await openView("Artigo 1");
  const shown = screen.getByRole("dialog");
  await user.click(window_().getByRole("button", { name: "Editar" }));
  expect(screen.getByRole("dialog", { name: "Editar tarefa" })).toBe(shown);
  expect(window_().getByLabelText("Título")).toHaveValue("Artigo 1");
  expect(window_().getByLabelText("Título")).toHaveFocus();
  expect(window_().getByRole("button", { name: "Mais detalhes" })).toHaveAttribute("aria-expanded", "true");
});

test("Salvar goes back to view mode with the saved values", async () => {
  const { user, calls } = await openView("Artigo 1", { update_task: () => renamed(monday, "Artigo 1", "Artigo 1 revisado") });
  await user.click(window_().getByRole("button", { name: "Editar" }));
  await user.click(window_().getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("dialog", { name: "Artigo 1 revisado" })).toBeInTheDocument();
  expect(window_().queryAllByRole("textbox")).toHaveLength(0);
  expect(window_().getByRole("button", { name: "Editar" })).toHaveFocus();
  expect(calls.filter((call) => call.cmd === "update_task")).toHaveLength(1);
});

test("Cancelar and Esc go back to view mode without saving; Esc in view mode closes", async () => {
  const { user, calls } = await openView("Artigo 1");
  await user.click(window_().getByRole("button", { name: "Editar" }));
  await user.clear(window_().getByLabelText("Título"));
  await user.click(window_().getByRole("button", { name: "Cancelar" }));
  expect(screen.getByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
  await user.click(window_().getByRole("button", { name: "Editar" }));
  expect(window_().getByLabelText("Título")).toHaveValue("Artigo 1");
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.some((call) => call.cmd === "update_task")).toBe(false);
});

test("a refusal from the core keeps the form open with its message", async () => {
  const { user } = await openView("Artigo 1", {
    update_task: () => {
      throw "O título não pode ficar vazio.";
    },
  });
  await user.click(window_().getByRole("button", { name: "Editar" }));
  await user.click(window_().getByRole("button", { name: "Salvar" }));
  expect(await window_().findByText("O título não pode ficar vazio.")).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Editar tarefa" })).toBeInTheDocument();
});

test("Esc with the tag list open closes only the list and keeps editing", async () => {
  const { user } = await openView("Artigo 1");
  await user.click(window_().getByRole("button", { name: "Editar" }));
  await user.click(window_().getByRole("combobox", { name: "Tags" }));
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Editar tarefa" })).toBeInTheDocument();
});

test("Fechar closes the window", async () => {
  const { user } = await openView("Artigo 1");
  await user.click(window_().getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the article address opens the article", async () => {
  const { user, calls } = await openView("Artigo 1", { open_article: () => null });
  await user.click(within(value("Artigo")).getByRole("button", { name: "C:\\Users\\Shogo\\Downloads\\artigo-1.pdf" }));
  expect(calls).toContainEqual({ cmd: "open_article", args: { id: idOf(monday, "Artigo 1") } });
  expect(screen.getByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
});

test("Editar in the ⋯ menu still opens the form directly, and Salvar closes it", async () => {
  const { user } = renderApp({ snapshot: monday, handlers: { ...acceptArticle, update_task: () => monday } });
  await screen.findByRole("tab", { name: "Recomendação" });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(window_().getByRole("button", { name: /^Mais detalhes/ })).toHaveAttribute("aria-expanded", "false");
  await user.click(window_().getByRole("button", { name: "Salvar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
