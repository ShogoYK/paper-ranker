import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday, mondayNextDone, tagIdOf } from "@/test/fixtures";
import { openTasks, userTags } from "@/api/snapshot";
import { DETAIL_FIELDS } from "./details";
import type { Snapshot } from "@/api/types";
import type { Call, Handlers } from "@/test/ipc";
import type { UserEvent } from "@testing-library/user-event";

async function openApp(handlers: Handlers = {}, snapshot: Snapshot = monday) {
  const rendered = renderApp({ snapshot, handlers });
  await screen.findByRole("tab", { name: "Recomendação" });
  return rendered;
}

const dialog = () => within(screen.getByRole("dialog", { name: /tarefa$/ }));
const details = () => dialog().getByRole("button", { name: /^Mais detalhes/ });
const group = (name: string) => within(dialog().getByRole("group", { name }));
const notesEditor = () => dialog().getByRole("textbox", { name: "Notas" });
const marked = (element: HTMLElement, selector: string) => [...element.querySelectorAll(selector)].map((node) => node.textContent);

test("creating with only title, urgency and importance works", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(dialog().getByLabelText("Título")).toHaveFocus();
  expect(dialog().getByRole("checkbox", { name: "Conhecimento extra" })).toBeVisible();
  await user.type(dialog().getByLabelText("Título"), "Assunto Z");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(calls).toContainEqual({
    cmd: "create_task",
    args: {
      draft: {
        title: "Assunto Z",
        urgency: 1,
        importance: 2,
        tags: [],
        pages: null,
        difficulty: null,
        minutes: null,
        deadline: null,
        prerequisites: [],
        notes: "",
        article: null,
      },
    },
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("urgency and importance start unselected", async () => {
  const { user, calls } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  for (const name of ["Urgência", "Importância"]) {
    for (const radio of group(name).getAllByRole("radio")) expect(radio).not.toBeChecked();
  }
  await user.type(dialog().getByLabelText("Título"), "Sem urgência");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(dialog().getByText("Escolha a urgência.")).toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("editing loads every field and sends the full draft", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  expect(dialog().getByLabelText("Título")).toHaveValue("Artigo 1");
  expect(group("Urgência").getByRole("radio", { name: "5 · urgente imediato" })).toBeChecked();
  expect(group("Importância").getByRole("radio", { name: "4" })).toBeChecked();
  expect(group("Dificuldade").getByRole("radio", { name: "3 · denso ou novo" })).toBeChecked();
  expect(dialog().getByLabelText("Páginas")).toHaveValue("30");
  expect(dialog().getByLabelText("Prazo")).toHaveValue("2026-12-25");
  expect(notesEditor()).toHaveTextContent(/^Ler com o caderno ao lado$/);
  expect(marked(notesEditor(), "strong")).toEqual(["caderno"]);
  expect(marked(notesEditor(), "em")).toEqual(["lado"]);
  expect(dialog().getByRole("button", { name: "Remover “Artigo paralelo 1”" })).toBeInTheDocument();
  await user.clear(dialog().getByLabelText("Páginas"));
  await user.type(dialog().getByLabelText("Páginas"), "32");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(calls).toContainEqual({
    cmd: "update_task",
    args: {
      id: idOf(monday, "Artigo 1"),
      draft: {
        title: "Artigo 1",
        urgency: 5,
        importance: 4,
        tags: ["Metodologia", "Sociologia", "Fichamento"].map((name) => tagIdOf(monday, name)),
        pages: 32,
        difficulty: 3,
        minutes: null,
        deadline: "2026-12-25",
        prerequisites: [idOf(monday, "Artigo paralelo 1")],
        notes: "Ler com o **caderno** ao *lado*",
        article: ARTIGO_1_FILE,
      },
    },
  });
});

const prerequisites = () => dialog().getByRole("combobox", { name: "Pré-requisitos" });

test("choosing a prerequisite by accent-free search", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Revisão");
  await user.click(group("Urgência").getByRole("radio", { name: "3 · preciso para a próxima etapa" }));
  await user.click(group("Importância").getByRole("radio", { name: "3" }));
  expect(dialog().queryByRole("button", { name: "Adicionar pré-requisito" })).not.toBeInTheDocument();
  expect(prerequisites()).toHaveAttribute("placeholder", "Buscar tarefa…");
  await user.type(prerequisites(), "relatorio");
  expect(screen.getByRole("option", { name: "Relatório mensal" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Artigo 1" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: "Relatório mensal" }));
  expect(dialog().getByRole("button", { name: "Remover “Relatório mensal”" })).toBeInTheDocument();
  expect(prerequisites()).toHaveValue("");
  expect(prerequisites()).toHaveFocus();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const sent = calls.find((c) => c.cmd === "create_task")!.args as { draft: { prerequisites: string[] } };
  expect(sent.draft.prerequisites).toEqual([idOf(monday, "Relatório mensal")]);
});

test("prerequisites are chosen and removed with the keyboard alone", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Revisão");
  await user.click(group("Urgência").getByRole("radio", { name: "3 · preciso para a próxima etapa" }));
  await user.click(group("Importância").getByRole("radio", { name: "3" }));
  await user.click(prerequisites());
  await user.keyboard("artigo");
  const first = screen.getAllByRole("option")[0];
  expect(prerequisites()).toHaveAttribute("aria-activedescendant", first.id);
  await user.keyboard("{ArrowDown}");
  const second = screen.getAllByRole("option")[1];
  expect(prerequisites()).toHaveAttribute("aria-activedescendant", second.id);
  const secondTitle = second.textContent!;
  await user.keyboard("{Enter}");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(dialog().getByRole("button", { name: `Remover “${secondTitle}”` })).toBeInTheDocument();
  await user.keyboard("artigo");
  expect(screen.queryByRole("option", { name: secondTitle })).not.toBeInTheDocument();
  expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
  await user.clear(prerequisites());
  await user.keyboard("rel{Backspace}");
  expect(prerequisites()).toHaveValue("re");
  expect(dialog().getByRole("button", { name: `Remover “${secondTitle}”` })).toBeInTheDocument();
  await user.keyboard("lat{Enter}");
  expect(dialog().getByRole("button", { name: "Remover “Relatório mensal”" })).toBeInTheDocument();
  await user.keyboard("{Backspace}");
  expect(dialog().queryByRole("button", { name: "Remover “Relatório mensal”" })).not.toBeInTheDocument();
  expect(dialog().getByRole("button", { name: `Remover “${secondTitle}”` })).toBeInTheDocument();
  await user.keyboard("relat{Escape}");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const sent = calls.find((c) => c.cmd === "create_task")!.args as { draft: { prerequisites: string[] } };
  expect(sent.draft.prerequisites).toEqual([idOf(monday, secondTitle)]);
});

test("focusing the empty prerequisites field suggests every active task but the one being edited", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Assunto X", "Editar");
  await user.click(prerequisites());
  const offered = screen.getAllByRole("option").map((option) => option.textContent);
  const active = openTasks(monday).map((ranked) => ranked.task.title).filter((title) => title !== "Assunto X");
  expect(offered).toEqual(active);
  expect(offered).not.toContain("Fichamento antigo (concluída)");
});

test("a done task is not offered as a prerequisite even when searched", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(prerequisites(), "fichamento");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(screen.getByText("Nenhuma tarefa encontrada.")).toBeInTheDocument();
});

test("a search with no match says so", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(prerequisites(), "zzz");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(screen.getByText("Nenhuma tarefa encontrada.")).toBeInTheDocument();
});

test("a refused save keeps the form and shows the core message", async () => {
  const { user } = await openApp({
    update_task: () => {
      throw { message: "Esses pré-requisitos criariam uma dependência circular." };
    },
  });
  await chooseFromTaskMenu(user, "Artigo paralelo 1", "Editar");
  await user.clear(dialog().getByLabelText("Título"));
  await user.type(dialog().getByLabelText("Título"), "Artigo paralelo revisado");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(await dialog().findByRole("alert")).toHaveTextContent("Esses pré-requisitos criariam uma dependência circular.");
  expect(dialog().getByLabelText("Título")).toHaveValue("Artigo paralelo revisado");
  const next = screen.getByRole("region", { name: "Próxima tarefa", hidden: true });
  expect(within(next).getByRole("heading", { name: "Artigo paralelo 1", hidden: true })).toBeInTheDocument();
});

test("a non-integer number is caught before sending", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Livro");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(details());
  await user.type(dialog().getByLabelText("Páginas"), "2,5");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(dialog().getByLabelText("Páginas")).toHaveAccessibleDescription("Use um número inteiro, sem vírgula.");
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("cancel closes without saving anything", async () => {
  const { user, calls } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(dialog().getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.map((c) => c.cmd)).toEqual(["get_snapshot"]);
});

test("clicking a title in the table opens the task in view mode", async () => {
  const { user } = renderApp({ snapshot: monday });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Artigo 1" }));
  expect(await screen.findByRole("dialog", { name: "Artigo 1" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog", { name: "Editar tarefa" })).not.toBeInTheDocument();
});

test("a half-typed deadline keeps the dialog open instead of erasing the deadline", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  const deadline = dialog().getByLabelText("Prazo") as HTMLInputElement;
  Object.defineProperty(deadline, "validity", { configurable: true, value: { badInput: true } });
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(deadline).toHaveAccessibleDescription("Use uma data completa, com ano de 4 dígitos.");
  expect(calls.some((c) => c.cmd === "update_task")).toBe(false);
});

test("a done prerequisite is marked in the editor", async () => {
  const { user } = await openApp({}, mondayNextDone);
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(dialog().getByText("Artigo paralelo 1 (concluída)")).toBeInTheDocument();
});

test("clicking anywhere on a table row opens the task, but its buttons do their own action", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { complete_task: () => monday } });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  const row = within(screen.getByRole("table")).getByRole("rowheader", { name: "Assunto Y" }).closest("tr") as HTMLElement;
  await user.click(within(row).getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls.map((c) => c.cmd)).toContain("complete_task");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(within(row).getByText("~1h"));
  expect(await screen.findByRole("dialog", { name: "Assunto Y" })).toBeInTheDocument();
});

test("o formulário fecha por Cancelar ou Esc, sem ✕ no canto, como no mock", async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole("button", { name: "+ Nova tarefa" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).queryByRole("button", { name: /Fechar|Close/ })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

const FIELD_ORDER = ["Título", "Urgência", "Importância", "Pré-requisitos", "Notas", "Artigo", "Conhecimento extra", "Tags", "Mais detalhes"];

function fieldElement(name: string) {
  if (name === "Título" || name === "Notas" || name === "Pré-requisitos" || name === "Artigo" || name === "Tags") return dialog().getByLabelText(name);
  if (name === "Mais detalhes") return dialog().getByRole("button", { name: /^Mais detalhes/ });
  if (name === "Conhecimento extra") return dialog().getByRole("checkbox", { name });
  return dialog().getByRole("group", { name });
}

test("os campos aparecem na ordem da seção 4.5", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  const elements = FIELD_ORDER.map(fieldElement);
  const inDocumentOrder = [...elements].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  expect(inDocumentOrder).toEqual(elements);
});

test("obrigatórios levam * fora do nome e opcionais dizem opcional", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(dialog().getByLabelText("Título")).toBeRequired();
  expect(group("Urgência").getAllByRole("radio")[0]).toBeRequired();
  expect(group("Importância").getAllByRole("radio")[0]).toBeRequired();
  expect(dialog().getAllByText("*")).toHaveLength(3);
  for (const star of dialog().getAllByText("*")) expect(star).toHaveAttribute("aria-hidden", "true");
  expect(dialog().getAllByText("opcional")).toHaveLength(3);
  expect(dialog().getByText("opcional · arquivo no computador ou link")).toBeInTheDocument();
});

test("urgência, importância e dificuldade oferecem exatamente os níveis do core", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  const expectLevels = (legend: string, names: string[]) => {
    const radios = group(legend).getAllByRole("radio");
    expect(radios).toHaveLength(names.length);
    names.forEach((name, index) => expect(radios[index]).toHaveAccessibleName(name));
  };
  expectLevels("Urgência", ["1 · não é urgente", "3 · preciso para a próxima etapa", "5 · urgente imediato"]);
  expectLevels("Importância", ["1", "2", "3", "4", "5"]);
  expectLevels("Dificuldade", ["1 · simples ou conhecido", "2 · normal", "3 · denso ou novo"]);
});

test("Mais detalhes fechado e vazio mostra quais campos guarda; aberto, só o nome", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(details()).toHaveAccessibleName("Mais detalhes · dificuldade, páginas, tempo, prazo");
  await user.click(details());
  expect(details()).toHaveAccessibleName("Mais detalhes");
  const labels = [...dialog().getByRole("region", { name: "Mais detalhes" }).querySelectorAll("legend, label")].map((e) => e.textContent);
  expect(labels.filter((l) => ["Dificuldade", "Páginas", "Tempo estimado", "Prazo"].includes(l!))).toEqual(["Dificuldade", "Páginas", "Tempo estimado", "Prazo"]);
});

test("Mais detalhes começa fechado ao criar", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(dialog().queryByRole("group", { name: "Dificuldade" })).not.toBeInTheDocument();
  expect(dialog().getByLabelText("Páginas")).not.toBeVisible();
});

test("Mais detalhes começa fechado ao editar e resume o que está preenchido", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(details()).toHaveAccessibleName(/^Mais detalhes · dificuldade 3, 30 páginas, prazo sex 25\/12/);
});

test("abrir pelo teclado mostra os quatro campos e, ao fechar, o resumo traz o que se digitou", async () => {
  const { user, calls } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  details().focus();
  await user.keyboard("{Enter}");
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(group("Dificuldade").getAllByRole("radio")).toHaveLength(3);
  for (const label of ["Páginas", "Tempo estimado", "Prazo"]) expect(dialog().getByLabelText(label)).toBeVisible();
  await user.type(dialog().getByLabelText("Páginas"), "8");
  expect(details()).toHaveAccessibleName("Mais detalhes");
  details().focus();
  await user.keyboard(" ");
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(details()).toHaveAccessibleName("Mais detalhes · 8 páginas");
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("um erro num campo escondido abre Mais detalhes", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Livro");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(details());
  await user.type(dialog().getByLabelText("Páginas"), "2,5");
  await user.click(details());
  expect(dialog().getByLabelText("Páginas")).not.toBeVisible();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(dialog().getByLabelText("Páginas")).toBeVisible();
  expect(dialog().getByLabelText("Páginas")).toHaveAccessibleDescription("Use um número inteiro, sem vírgula.");
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("salvar sem abrir Mais detalhes mantém os detalhes da tarefa", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  const sent = calls.find((c) => c.cmd === "update_task")!.args as { draft: { pages: number | null; difficulty: number | null; deadline: string | null } };
  expect(sent.draft).toMatchObject({ pages: 30, difficulty: 3, deadline: "2026-12-25" });
});

test("data pela metade com a seção fechada ainda é recusada", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  const deadline = dialog().getByLabelText("Prazo") as HTMLInputElement;
  Object.defineProperty(deadline, "validity", { configurable: true, value: { badInput: true } });
  await user.click(details());
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(deadline).toHaveAccessibleDescription("Use uma data completa, com ano de 4 dígitos.");
  expect(calls.some((c) => c.cmd === "update_task")).toBe(false);
});

const DETAIL_CONTROLS: Record<(typeof DETAIL_FIELDS)[number], { kind: "group" | "label"; name: string }> = {
  difficulty: { kind: "group", name: "Dificuldade" },
  pages: { kind: "label", name: "Páginas" },
  minutes: { kind: "label", name: "Tempo estimado" },
  deadline: { kind: "label", name: "Prazo" },
};

test("Mais detalhes contém exatamente os campos de DETAIL_FIELDS", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  const region = within(document.getElementById(details().getAttribute("aria-controls")!)!);
  for (const field of DETAIL_FIELDS) {
    const { kind, name } = DETAIL_CONTROLS[field];
    expect(kind === "group" ? region.getByRole("group", { name }) : region.getByLabelText(name)).toBeVisible();
  }
  expect(region.getAllByRole("group")).toHaveLength(DETAIL_FIELDS.filter((field) => DETAIL_CONTROLS[field].kind === "group").length);
  const regionElement = document.getElementById(details().getAttribute("aria-controls")!)!;
  const singleControls = regionElement.querySelectorAll("input:not([type=radio]), textarea, select");
  expect(singleControls).toHaveLength(DETAIL_FIELDS.filter((field) => DETAIL_CONTROLS[field].kind === "label").length);
});

test("the form follows the mock: no subtitle, examples inside the fields, the extra hint", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(screen.getByRole("dialog", { name: "Nova tarefa" })).not.toHaveAttribute("aria-describedby");
  expect(dialog().queryByText(/obrigatórios/)).not.toBeInTheDocument();
  expect(dialog().getByLabelText("Título")).toHaveAttribute("placeholder", "Ex.: Ler artigo do Foucault");
  expect(notesEditor()).toHaveAttribute("aria-placeholder", "O que lembrar sobre esta tarefa");
  expect(notesEditor().querySelector("p")).toHaveAttribute("data-placeholder", "O que lembrar sobre esta tarefa");
  expect(dialog().getByRole("checkbox", { name: "Conhecimento extra" })).toHaveAccessibleDescription("fora da fila principal");
});

test("the segments show only the number; the meaning stays in the accessible name", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  for (const meaning of ["não é urgente", "urgente imediato", "simples ou conhecido", "denso ou novo"]) {
    expect(dialog().queryByText(meaning)).not.toBeInTheDocument();
  }
  expect(dialog().queryByText("—")).not.toBeInTheDocument();
  expect(group("Urgência").getByRole("radio", { name: "5 · urgente imediato" })).toBeInTheDocument();
});

test("clicking the chosen difficulty again clears it, and saving sends no difficulty", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  const dense = group("Dificuldade").getByRole("radio", { name: "3 · denso ou novo" });
  expect(dense).toBeChecked();
  await user.click(dense);
  for (const radio of group("Dificuldade").getAllByRole("radio")) expect(radio).not.toBeChecked();
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  const sent = calls.find((c) => c.cmd === "update_task")!.args as { draft: { difficulty: number | null } };
  expect(sent.draft.difficulty).toBeNull();
});

test("Space on the chosen difficulty clears it too", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  group("Dificuldade").getByRole("radio", { name: "3 · denso ou novo" }).focus();
  await user.keyboard(" ");
  for (const radio of group("Dificuldade").getAllByRole("radio")) expect(radio).not.toBeChecked();
});

test("Space clears the chosen difficulty on its own, as in WebView2, which sends no click for a checked radio", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  const dense = group("Dificuldade").getByRole("radio", { name: "3 · denso ou novo" });
  act(() => dense.focus());
  fireEvent.keyDown(dense, { key: " ", code: "Space" });
  for (const radio of group("Dificuldade").getAllByRole("radio")) expect(radio).not.toBeChecked();
});

test("urgency and importance cannot be cleared by clicking again", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  const urgent = group("Urgência").getByRole("radio", { name: "5 · urgente imediato" });
  await user.click(urgent);
  expect(urgent).toBeChecked();
});

test("Tempo estimado stays empty when only Páginas and Dificuldade are filled", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Ler capítulo");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(details());
  await user.type(dialog().getByLabelText("Páginas"), "8");
  await user.click(group("Dificuldade").getByRole("radio", { name: "2 · normal" }));
  const minutes = dialog().getByLabelText("Tempo estimado");
  expect(minutes).toHaveValue("");
  expect(minutes).toHaveAttribute("placeholder", "hh:mm");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const created = calls.find((c) => c.cmd === "create_task");
  expect((created!.args as { draft: object }).draft).toMatchObject({ pages: 8, difficulty: 2, minutes: null });
});

test("Tempo estimado takes hh:mm through a mask and saves minutes", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Ler capítulo");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(details());
  const minutes = dialog().getByLabelText("Tempo estimado");
  await user.type(minutes, "0300");
  expect(minutes).toHaveValue("03:00");
  await user.click(details());
  expect(details()).toHaveAccessibleName("Mais detalhes · ~3h");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect((calls.find((c) => c.cmd === "create_task")!.args as { draft: object }).draft).toMatchObject({ minutes: 180 });
});

test("a half-typed Tempo estimado is caught before sending", async () => {
  const { user, calls } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  await user.type(dialog().getByLabelText("Tempo estimado"), "3:6");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(dialog().getByLabelText("Tempo estimado")).toHaveAccessibleDescription("Use horas e minutos, como 03:00 para 3 horas.");
  expect(calls.some((c) => c.cmd === "update_task")).toBe(false);
});

test("editing a task shows its saved time as hh:mm", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Assunto Y", "Editar");
  await user.click(details());
  expect(dialog().getByLabelText("Tempo estimado")).toHaveValue("01:00");
});

test("the editor has no delete button; deleting lives in the ⋯ menu", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Assunto X", "Editar");
  expect(dialog().queryByRole("button", { name: "Excluir" })).not.toBeInTheDocument();
});

const UNSUPPORTED_TYPE =
  "Tipo de arquivo não aceito. Use PDF, EPUB, DOC, DOCX, ODT, PPTX, TXT, MD ou HTML, ou um link que comece com http:// ou https://.";
const ARTIGO_1_FILE = "C:\\Users\\Shogo\\Downloads\\artigo-1.pdf";
const article = () => dialog().getByLabelText("Artigo");
const sentDraft = (calls: { cmd: string; args: unknown }[], cmd: "create_task" | "update_task") =>
  (calls.find((c) => c.cmd === cmd)!.args as { draft: { article: string | null } }).draft;

async function startNewTask(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Teoria do caos");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
}

test("the Artigo field follows the mock: hint, example and the file button", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(article()).toHaveValue("");
  expect(article()).toHaveAttribute("placeholder", "Cole o caminho ou o link");
  expect(dialog().getByText("opcional · arquivo no computador ou link")).toBeInTheDocument();
  expect(dialog().getByRole("button", { name: "Escolher arquivo…" })).toBeInTheDocument();
});

test("creating with a link sends it in the draft with one call", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await startNewTask(user);
  await user.type(article(), "https://doi.org/10.1590/s0102-311x2024000101");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(calls.map((c) => c.cmd).filter((cmd) => cmd !== "get_snapshot")).toEqual(["create_task"]);
  expect(sentDraft(calls, "create_task").article).toBe("https://doi.org/10.1590/s0102-311x2024000101");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a refused article shows the core message under the field, from the save itself", async () => {
  const { user, calls } = await openApp({
    update_task: () => {
      throw { field: "article", message: UNSUPPORTED_TYPE };
    },
  });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.clear(article());
  await user.type(article(), "C:\\Users\\Shogo\\Downloads\\instalar.exe");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(await screen.findByText(UNSUPPORTED_TYPE)).toBeInTheDocument();
  expect(article()).toHaveAttribute("aria-invalid", "true");
  expect(article()).toHaveAccessibleDescription(UNSUPPORTED_TYPE);
  expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
  expect(calls.map((c) => c.cmd).filter((cmd) => cmd !== "get_snapshot")).toEqual(["update_task"]);
  expect(article()).toHaveValue("C:\\Users\\Shogo\\Downloads\\instalar.exe");
});

test("a refusal about the title appears under the title and leaves on the next save", async () => {
  let attempts = 0;
  const { user } = await openApp({
    create_task: () => {
      attempts += 1;
      if (attempts === 1) throw { field: "title", message: "O título não pode ficar vazio." };
      throw { message: "Os dados estão em uso." };
    },
  });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await dialog().findByText("O título não pode ficar vazio.")).toBeInTheDocument();
  expect(dialog().getByLabelText("Título")).toHaveAccessibleDescription("O título não pode ficar vazio.");
  expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await dialog().findByRole("alert")).toHaveTextContent("Os dados estão em uso.");
  expect(dialog().queryByText("O título não pode ficar vazio.")).not.toBeInTheDocument();
});

test("a refusal about a field inside Mais detalhes opens the section", async () => {
  const { user } = await openApp({
    create_task: () => {
      throw { field: "minutes", message: "O tempo estimado deve ser maior que zero." };
    },
  });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await dialog().findByText("O tempo estimado deve ser maior que zero.")).toBeInTheDocument();
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(dialog().getByLabelText("Tempo estimado")).toHaveAccessibleDescription("O tempo estimado deve ser maior que zero.");
});

test("a refusal about an unknown tag appears under Tags", async () => {
  const { user } = await openApp({
    create_task: () => {
      throw { field: "tags", message: "Uma das etiquetas escolhidas não existe." };
    },
  });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await dialog().findByText("Uma das etiquetas escolhidas não existe.")).toBeInTheDocument();
  const tags = dialog().getByRole("combobox", { name: "Tags" });
  expect(tags).toHaveAttribute("aria-invalid", "true");
  expect(tags).toHaveAccessibleDescription("Uma das etiquetas escolhidas não existe.");
  expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
});

test("a refusal naming a field the form does not have still shows its message", async () => {
  const { user } = await openApp({
    create_task: () => {
      throw { field: "campoNovo", message: "Algo que o formulário não conhece." };
    },
  });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await dialog().findByRole("alert")).toHaveTextContent("Algo que o formulário não conhece.");
});

test("the form cannot be closed while the save is in flight", async () => {
  let refuse = () => {};
  const { user } = await openApp({
    create_task: () => new Promise((_, reject) => (refuse = () => reject({ message: "Os dados estão em uso." }))),
  });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const cancel = dialog().getByRole("button", { name: "Cancelar" });
  expect(cancel).toBeDisabled();
  await user.click(cancel);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog", { name: "Nova tarefa" })).toBeInTheDocument();
  await act(async () => refuse());
  expect(await dialog().findByRole("alert")).toHaveTextContent("Os dados estão em uso.");
  expect(cancel).toBeEnabled();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("choosing a file puts its path in the field, sent only when saving", async () => {
  const { user, calls } = await openApp({ pick_article: () => ARTIGO_1_FILE, create_task: () => monday });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Escolher arquivo…" }));
  await vi.waitFor(() => expect(article()).toHaveValue(ARTIGO_1_FILE));
  expect(article()).toHaveAttribute("title", ARTIGO_1_FILE);
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentDraft(calls, "create_task").article).toBe(ARTIGO_1_FILE);
});

test("cancelling the file chooser leaves the field as it was", async () => {
  const { user, calls } = await openApp({ pick_article: () => null });
  await startNewTask(user);
  await user.type(article(), "https://exemplo.org/a");
  await user.click(dialog().getByRole("button", { name: "Escolher arquivo…" }));
  await vi.waitFor(() => expect(calls.some((c) => c.cmd === "pick_article")).toBe(true));
  await act(async () => {});
  expect(article()).toHaveValue("https://exemplo.org/a");
});

test("editing shows the stored article and keeps it on save", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(article()).toHaveValue(ARTIGO_1_FILE);
  expect(article()).toHaveAttribute("title", ARTIGO_1_FILE);
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(sentDraft(calls, "update_task").article).toBe(ARTIGO_1_FILE);
});

test("clearing the article saves the task without one", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.clear(article());
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(sentDraft(calls, "update_task").article).toBeNull();
});

test("while the save is in flight, saving is disabled", async () => {
  let release = () => {};
  const { user, calls } = await openApp({
    create_task: () => new Promise((resolve) => (release = () => resolve(monday))),
  });
  await startNewTask(user);
  const create = dialog().getByRole("button", { name: "Criar tarefa" });
  await user.click(create);
  await vi.waitFor(() => expect(create).toBeDisabled());
  await user.click(create);
  expect(calls.filter((c) => c.cmd === "create_task")).toHaveLength(1);
  await act(async () => release());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

async function openNewTask(user: UserEvent) {
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Com notas");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
}

function sentNotes(calls: Call[], cmd: "create_task" | "update_task") {
  const sent = calls.find((call) => call.cmd === cmd);
  if (!sent) throw new Error(`${cmd} não foi chamado`);
  return (sent.args as { draft: { notes: string } }).draft.notes;
}

const pressed = (name: "Negrito" | "Itálico") => dialog().getByRole("button", { name });

function withArtigo1Notes(notes: string): Snapshot {
  return { ...monday, queue: monday.queue.map((ranked) => (ranked.task.title === "Artigo 1" ? { ...ranked, task: { ...ranked.task, notes } } : ranked)) };
}

function pasteInto(element: HTMLElement, data: Record<string, string>) {
  fireEvent.paste(element, { clipboardData: { types: Object.keys(data), files: [], items: [], getData: (type: string) => data[type] ?? "" } });
}

test("o editor de notas é uma caixa de texto de várias linhas chamada Notas, com a barra fora do Tab", async () => {
  const { user } = await openApp();
  await openNewTask(user);
  expect(notesEditor()).toHaveAttribute("aria-multiline", "true");
  expect(notesEditor()).toHaveAttribute("contenteditable", "true");
  for (const name of ["Negrito", "Itálico"] as const) {
    expect(pressed(name)).toHaveAttribute("aria-pressed", "false");
    expect(pressed(name)).toHaveAttribute("type", "button");
    expect(pressed(name)).toHaveAttribute("tabindex", "-1");
  }
  expect(pressed("Negrito")).toHaveAttribute("title", "Negrito (Ctrl+B)");
  expect(pressed("Itálico")).toHaveAttribute("title", "Itálico (Ctrl+I)");
  await user.click(dialog().getByText("Notas", { selector: "label" }));
  expect(notesEditor()).toHaveFocus();
  await user.tab();
  expect(article()).toHaveFocus();
});

test("Ctrl+B e Ctrl+I sem seleção ligam a formatação do que vem depois e o formulário envia os marcadores", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("Ler {Control>}b{/Control}");
  expect(pressed("Negrito")).toHaveAttribute("aria-pressed", "true");
  await user.keyboard("seções 2 e 3{Control>}b{/Control} antes da reunião; comparar com {Control>}i{/Control}");
  expect(pressed("Negrito")).toHaveAttribute("aria-pressed", "false");
  expect(pressed("Itálico")).toHaveAttribute("aria-pressed", "true");
  await user.keyboard("Vigiar e punir{Control>}i{/Control}.");
  expect(marked(notesEditor(), "strong")).toEqual(["seções 2 e 3"]);
  expect(marked(notesEditor(), "em")).toEqual(["Vigiar e punir"]);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("Ler **seções 2 e 3** antes da reunião; comparar com *Vigiar e punir*.");
});

test("os botões Negrito e Itálico formatam a seleção, marcam aria-pressed e deixam o foco no editor", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("Foucault{Control>}a{/Control}");
  await user.click(pressed("Negrito"));
  expect(notesEditor()).toHaveFocus();
  expect(pressed("Negrito")).toHaveAttribute("aria-pressed", "true");
  expect(pressed("Itálico")).toHaveAttribute("aria-pressed", "false");
  await user.click(pressed("Itálico"));
  expect(pressed("Itálico")).toHaveAttribute("aria-pressed", "true");
  expect(notesEditor().querySelector("strong em, em strong")).toHaveTextContent("Foucault");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("***Foucault***");
});

test("Ctrl+B e Ctrl+I sobre a seleção formatam e desformatam todas as linhas selecionadas", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("ler Foucault{Enter}hoje{Control>}a{/Control}{Control>}i{/Control}");
  expect(marked(notesEditor(), "em")).toEqual(["ler Foucault", "hoje"]);
  expect(pressed("Itálico")).toHaveAttribute("aria-pressed", "true");
  expect(pressed("Negrito")).toHaveAttribute("aria-pressed", "false");
  await user.keyboard("{Control>}b{/Control}");
  expect(marked(notesEditor(), "strong")).toEqual(["ler Foucault", "hoje"]);
  expect(pressed("Negrito")).toHaveAttribute("aria-pressed", "true");
  await user.keyboard("{Control>}i{/Control}");
  expect(notesEditor().querySelector("em")).toBeNull();
  expect(pressed("Itálico")).toHaveAttribute("aria-pressed", "false");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("**ler Foucault**\n**hoje**");
});

test("asteriscos e barras digitados ficam literais, sem virar formatação", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("2 * 3 = **seis** e C:\\pasta");
  expect(notesEditor().querySelector("strong, em")).toBeNull();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("2 \\* 3 = \\*\\*seis\\*\\* e C:\\\\pasta");
});

test("Enter e Shift+Enter começam uma linha nova e linhas em branco são mantidas", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("um{Enter}{Enter}dois{Shift>}{Enter}{/Shift}três");
  expect(notesEditor().querySelectorAll("p")).toHaveLength(4);
  expect(notesEditor().querySelector("br:not(.ProseMirror-trailingBreak)")).toBeNull();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("um\n\ndois\ntrês");
});

test("Ctrl+Z desfaz o que foi digitado", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  await user.keyboard("rascunho{Control>}z{/Control}");
  expect(notesEditor()).toHaveTextContent(/^$/);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("");
});

test("editar uma nota de várias linhas abre cada linha com a formatação e, ao digitar, grava a forma canônica", async () => {
  const notes = "nota **a****b**\n\n*Vigiar e punir* com \\* literal\n***as duas***";
  const { user, calls } = await openApp({ update_task: () => monday }, withArtigo1Notes(notes));
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  const lines = [...notesEditor().querySelectorAll("p")].map((paragraph) => paragraph.textContent);
  expect(lines).toEqual(["nota ab", "", "Vigiar e punir com * literal", "as duas"]);
  expect(marked(notesEditor(), "strong")).toEqual(["ab", "as duas"]);
  expect(marked(notesEditor(), "em")).toEqual(["Vigiar e punir", "as duas"]);
  await user.click(dialog().getByText("Notas", { selector: "label" }));
  await user.keyboard("Uma ");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(sentNotes(calls, "update_task")).toBe("Uma nota **ab**\n\n*Vigiar e punir* com \\* literal\n***as duas***");
});

test("colar HTML guarda só o texto, o negrito e o itálico", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  pasteInto(notesEditor(), {
    "text/html": '<h1>Capítulo</h1><ul><li>Veja <a href="https://exemplo.org">o link</a> e <b>isto</b></li></ul><p><span style="color:red;font-size:30px">cor</span> <i>obra</i><img src="https://exemplo.org/x.png"></p>',
    "text/plain": "Capítulo\nVeja o link e isto\ncor obra",
  });
  expect(notesEditor().querySelector("h1, ul, li, a, img, span[style]")).toBeNull();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("Capítulo\nVeja o link e **isto**\ncor *obra*");
});

test("colar texto puro mantém linhas em branco e asteriscos literais", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  pasteInto(notesEditor(), { "text/plain": "um\n\ndois *x*" });
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe("um\n\ndois \\*x\\*");
});

test.each([
  ["a<br><b>b</b>", "a\n**b**"],
  ["<p><b>um<br>\n  dois</b> <i>três</i><br></p><p>quatro</p>", "**um**\n**dois** *três*\nquatro"],
  ["<div>um</div><br><div>dois<br><br>três</div>", "um\n\ndois\n\ntrês"],
])("colar HTML com <br> quebra a linha: %j", async (html, notes) => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await openNewTask(user);
  await user.click(notesEditor());
  pasteInto(notesEditor(), { "text/html": html });
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentNotes(calls, "create_task")).toBe(notes);
});

const tagField = () => dialog().getByRole("combobox", { name: "Tags" });
const chipNames = () => [...dialog().getByLabelText("Tags").closest("[data-chip-field]")!.querySelectorAll("[role=img]")].map((chip) => chip.textContent);

test("choosing Teoria with the keyboard and saving sends its id", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await startNewTask(user);
  expect(tagField()).toHaveAttribute("placeholder", "Buscar ou criar tag…");
  await user.click(tagField());
  await user.keyboard("teo");
  expect(screen.getByRole("listbox", { name: "Tags que combinam com a busca" })).toBeInTheDocument();
  expect(tagField()).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0].id);
  await user.keyboard("{Enter}");
  expect(chipNames()).toEqual(["Teoria"]);
  expect(tagField()).toHaveValue("");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const sent = calls.find((c) => c.cmd === "create_task")!.args as { draft: { tags: string[] } };
  expect(sent.draft.tags).toEqual([tagIdOf(monday, "Teoria")]);
});

test("focusing the empty tags field suggests every tag not yet chosen", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(tagField());
  const offered = screen.getAllByRole("option").map((option) => option.textContent);
  const notChosen = userTags(monday).map((tag) => tag.name).filter((name) => !["Fichamento", "Metodologia", "Sociologia"].includes(name));
  expect(notChosen.length).toBeGreaterThan(0);
  expect(offered).toEqual(notChosen);
});

test("editing Artigo 1 opens with its tags and Backspace takes the last one off", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(chipNames()).toEqual(["Fichamento", "Metodologia", "Sociologia"]);
  await user.click(tagField());
  await user.keyboard("{Backspace}");
  expect(chipNames()).toEqual(["Fichamento", "Metodologia"]);
  await user.click(dialog().getByRole("button", { name: "Remover “Fichamento”" }));
  expect(chipNames()).toEqual(["Metodologia"]);
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  const sent = calls.find((c) => c.cmd === "update_task")!.args as { draft: { tags: string[] } };
  expect(sent.draft.tags).toEqual([tagIdOf(monday, "Metodologia")]);
});

test("the extra checkbox and the tags field build one tag list", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await startNewTask(user);
  await user.click(dialog().getByRole("checkbox", { name: "Conhecimento extra" }));
  await user.type(tagField(), "teoria{Enter}");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const sent = calls.find((c) => c.cmd === "create_task")!.args as { draft: { tags: string[] } };
  expect(sent.draft.tags).toEqual(["00000000-0000-0000-0000-000000000001", tagIdOf(monday, "Teoria")]);
});

test("typing an existing name in another case offers it and no Criar", async () => {
  const { user } = await openApp();
  await startNewTask(user);
  await user.type(tagField(), "sociologia");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Sociologia"]);
  await user.clear(tagField());
  await user.type(tagField(), "Fich");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Fichamento", "+ Criar tag “Fich”"]);
  await user.clear(tagField());
  await user.type(tagField(), "conhecimento");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["+ Criar tag “conhecimento”"]);
});

test("typing a new name and Enter creates the tag with the next rotation color and puts it in the field", async () => {
  const epistemologia = { id: "00000000-0000-0000-0000-000000000299", name: "Epistemologia", color: "#D98FB0" };
  const created: Snapshot = { ...monday, tags: [...monday.tags, epistemologia] };
  const { user, calls } = await openApp({ create_tag: () => created, create_task: () => created });
  await startNewTask(user);
  await user.type(tagField(), "  Epistemologia {Enter}");
  expect(calls).toContainEqual({ cmd: "create_tag", args: { draft: { name: "Epistemologia", color: "#D98FB0" } } });
  expect(await screen.findByRole("img", { name: "Tag Epistemologia" })).toBeInTheDocument();
  expect(chipNames()).toEqual(["Epistemologia"]);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const sent = calls.find((c) => c.cmd === "create_task")!.args as { draft: { tags: string[] } };
  expect(sent.draft.tags).toEqual([epistemologia.id]);
});

test("a refused tag shows the core message in the field and nothing is added", async () => {
  const { user } = await openApp({
    create_tag: () => {
      throw { message: "Já existe uma tag com esse nome." };
    },
  });
  await startNewTask(user);
  await user.type(tagField(), "Nova{Enter}");
  expect(await dialog().findByText("Já existe uma tag com esse nome.")).toBeInTheDocument();
  expect(chipNames()).toEqual([]);
  expect(screen.getByRole("dialog", { name: /tarefa$/ })).toBeInTheDocument();
});
