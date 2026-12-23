import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { chooseFromTaskMenu } from "@/test/menu";
import { idOf, monday, mondayNextDone } from "@/test/fixtures";
import { DETAIL_FIELDS } from "./details";
import type { Snapshot } from "@/api/types";
import type { Handlers } from "@/test/ipc";

async function openApp(handlers: Handlers = {}, snapshot: Snapshot = monday) {
  const rendered = renderApp({ snapshot, handlers: { ...acceptArticle, ...handlers } });
  await screen.findByRole("tab", { name: "Recomendação" });
  return rendered;
}

const dialog = () => within(screen.getByRole("dialog", { name: /tarefa$/ }));
const details = () => dialog().getByRole("button", { name: /^Mais detalhes/ });
const group = (name: string) => within(dialog().getByRole("group", { name }));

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
  expect(dialog().getByLabelText("Notas")).toHaveValue("Ler com o caderno ao lado");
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
        tags: [],
        pages: 32,
        difficulty: 3,
        minutes: null,
        deadline: "2026-12-25",
        prerequisites: [idOf(monday, "Artigo paralelo 1")],
        notes: "Ler com o caderno ao lado",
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

test("the task being edited is not offered as its own prerequisite and done tasks are marked", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Assunto X", "Editar");
  await user.type(prerequisites(), "a");
  expect(screen.queryByRole("option", { name: "Assunto X" })).not.toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Assunto Y" })).toBeInTheDocument();
  await user.clear(prerequisites());
  await user.type(prerequisites(), "fichamento");
  expect(screen.getByRole("option", { name: "Fichamento antigo (concluída)" })).toBeInTheDocument();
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
      throw "Esses pré-requisitos criariam uma dependência circular.";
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
  const { user, calls } = await openApp({ estimate_minutes: () => 240 });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(dialog().getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.map((c) => c.cmd).filter((cmd) => cmd !== "estimate_minutes")).toEqual(["get_snapshot"]);
});

test("clicking a title in the table opens its editor", async () => {
  const { user } = renderApp({ snapshot: monday });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Artigo 1" }));
  expect(await screen.findByRole("dialog", { name: "Editar tarefa" })).toBeInTheDocument();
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

test("clicking anywhere on a table row opens its editor, but its buttons do their own action", async () => {
  const { user, calls } = renderApp({ snapshot: monday, handlers: { complete_task: () => monday } });
  await user.click(await screen.findByRole("tab", { name: "Tarefas" }));
  const row = within(screen.getByRole("table")).getByRole("rowheader", { name: "Assunto Y" }).closest("tr") as HTMLElement;
  await user.click(within(row).getByRole("button", { name: "Concluir “Assunto Y”" }));
  expect(calls.map((c) => c.cmd)).toContain("complete_task");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(within(row).getByText("~1h"));
  expect(await screen.findByRole("dialog", { name: "Editar tarefa" })).toBeInTheDocument();
  expect(dialog().getByLabelText("Título")).toHaveValue("Assunto Y");
});

test("o formulário fecha por Cancelar ou Esc, sem ✕ no canto, como no mock", async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole("button", { name: "+ Nova tarefa" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).queryByRole("button", { name: /Fechar|Close/ })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

const FIELD_ORDER = ["Título", "Urgência", "Importância", "Pré-requisitos", "Notas", "Artigo", "Conhecimento extra", "Mais detalhes"];

function fieldElement(name: string) {
  if (name === "Título" || name === "Notas" || name === "Pré-requisitos" || name === "Artigo") return dialog().getByLabelText(name);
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
  expect(dialog().getAllByText("opcional")).toHaveLength(2);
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
  expect(dialog().getByLabelText("Notas")).toHaveAttribute("placeholder", "O que lembrar sobre esta tarefa");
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

test("Tempo estimado shows the core estimate from the pages as its example", async () => {
  const { user, calls } = await openApp({ estimate_minutes: () => 40 });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  const minutes = dialog().getByLabelText("Tempo estimado");
  expect(minutes).toHaveAttribute("placeholder", "em minutos");
  await user.type(dialog().getByLabelText("Páginas"), "8");
  await user.click(group("Dificuldade").getByRole("radio", { name: "2 · normal" }));
  await vi.waitFor(() => expect(minutes).toHaveAttribute("placeholder", "~40min (pelas páginas)"));
  expect(calls).toContainEqual({ cmd: "estimate_minutes", args: { pages: 8, difficulty: 2 } });
  await user.clear(dialog().getByLabelText("Páginas"));
  await vi.waitFor(() => expect(minutes).toHaveAttribute("placeholder", "em minutos"));
});

function heldEstimate() {
  let release = () => {};
  const handler = ({ pages }: Record<string, unknown>) =>
    pages === 8 ? new Promise<number>((resolve) => (release = () => resolve(40))) : (pages as number) * 5;
  return { handler, release: () => release() };
}

test("a late estimate for an old page count never replaces the current one", async () => {
  const held = heldEstimate();
  const { user } = await openApp({ estimate_minutes: held.handler });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  const minutes = dialog().getByLabelText("Tempo estimado");
  await user.type(dialog().getByLabelText("Páginas"), "8");
  await user.clear(dialog().getByLabelText("Páginas"));
  await user.type(dialog().getByLabelText("Páginas"), "9");
  await vi.waitFor(() => expect(minutes).toHaveAttribute("placeholder", "~45min (pelas páginas)"));
  await act(async () => held.release());
  expect(minutes).toHaveAttribute("placeholder", "~45min (pelas páginas)");
});

test("a late estimate after Páginas is cleared leaves the plain example", async () => {
  const held = heldEstimate();
  const { user } = await openApp({ estimate_minutes: held.handler });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  const minutes = dialog().getByLabelText("Tempo estimado");
  await user.type(dialog().getByLabelText("Páginas"), "8");
  await user.clear(dialog().getByLabelText("Páginas"));
  await act(async () => held.release());
  expect(minutes).toHaveAttribute("placeholder", "em minutos");
});

test("a refused estimate falls back to the plain example", async () => {
  const { user, calls } = await openApp({
    estimate_minutes: () => {
      throw "O número de páginas deve ser maior que zero.";
    },
  });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.click(details());
  await user.type(dialog().getByLabelText("Páginas"), "0");
  await vi.waitFor(() => expect(calls).toContainEqual({ cmd: "estimate_minutes", args: { pages: 0, difficulty: null } }));
  await act(async () => {});
  expect(dialog().getByLabelText("Tempo estimado")).toHaveAttribute("placeholder", "em minutos");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the editor has no delete button; deleting lives in the ⋯ menu", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Assunto X", "Editar");
  expect(dialog().queryByRole("button", { name: "Excluir" })).not.toBeInTheDocument();
});

const UNSUPPORTED_TYPE =
  "Tipo de arquivo não aceito. Use PDF, EPUB, DOC, DOCX, ODT, PPTX, TXT, MD ou HTML, ou um link que comece com http:// ou https://.";
const ARTIGO_1_FILE = "C:\\Users\\Shogo\\Downloads\\artigo-1.pdf";
const acceptArticle: Handlers = { check_article: ({ text }) => (text === "" ? null : text) };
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

test("creating with a link checks it in the core and sends it in the draft", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await startNewTask(user);
  await user.type(article(), "https://doi.org/10.1590/s0102-311x2024000101");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  const commandsSent = calls.map((c) => c.cmd);
  expect(commandsSent.indexOf("check_article")).toBeLessThan(commandsSent.indexOf("create_task"));
  expect(calls).toContainEqual({ cmd: "check_article", args: { text: "https://doi.org/10.1590/s0102-311x2024000101" } });
  expect(sentDraft(calls, "create_task").article).toBe("https://doi.org/10.1590/s0102-311x2024000101");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a quoted path is sent as the core normalized it", async () => {
  const { user, calls } = await openApp({
    check_article: ({ text }) => (text === '"C:\\Artigos\\a.pdf"' ? "C:\\Artigos\\a.pdf" : text),
    create_task: () => monday,
  });
  await startNewTask(user);
  await user.type(article(), '"C:\\Artigos\\a.pdf"');
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(sentDraft(calls, "create_task").article).toBe("C:\\Artigos\\a.pdf");
});

test("a refused article shows the core message under the field and saves nothing", async () => {
  const { user, calls } = await openApp({
    check_article: () => {
      throw UNSUPPORTED_TYPE;
    },
    create_task: () => monday,
  });
  await startNewTask(user);
  await user.type(article(), "C:\\Users\\Shogo\\Downloads\\instalar.exe");
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(await screen.findByText(UNSUPPORTED_TYPE)).toBeInTheDocument();
  expect(article()).toHaveAttribute("aria-invalid", "true");
  expect(article()).toHaveAccessibleDescription(UNSUPPORTED_TYPE);
  expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
  expect(article()).toHaveValue("C:\\Users\\Shogo\\Downloads\\instalar.exe");
});

test("choosing a file puts its path in the field, checked only when saving", async () => {
  const { user, calls } = await openApp({ pick_article: () => ARTIGO_1_FILE, create_task: () => monday });
  await startNewTask(user);
  await user.click(dialog().getByRole("button", { name: "Escolher arquivo…" }));
  await vi.waitFor(() => expect(article()).toHaveValue(ARTIGO_1_FILE));
  expect(article()).toHaveAttribute("title", ARTIGO_1_FILE);
  expect(calls.some((c) => c.cmd === "check_article")).toBe(false);
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(calls).toContainEqual({ cmd: "check_article", args: { text: ARTIGO_1_FILE } });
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

test("while the core checks the article, saving is disabled", async () => {
  let release = () => {};
  const { user, calls } = await openApp({
    check_article: ({ text }) => new Promise((resolve) => (release = () => resolve(text))),
    create_task: () => monday,
  });
  await startNewTask(user);
  await user.type(article(), "https://exemplo.org/a");
  const create = dialog().getByRole("button", { name: "Criar tarefa" });
  await user.click(create);
  await vi.waitFor(() => expect(create).toBeDisabled());
  await user.click(create);
  expect(calls.filter((c) => c.cmd === "check_article")).toHaveLength(1);
  await act(async () => release());
  expect(calls.filter((c) => c.cmd === "create_task")).toHaveLength(1);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("closing the form while the core checks the article saves nothing", async () => {
  for (const close of ["Cancelar", "Escape"]) {
    let release = () => {};
    const { user, calls, unmount } = await openApp({
      check_article: ({ text }) => new Promise((resolve) => (release = () => resolve(text))),
      create_task: () => monday,
      update_task: () => monday,
    });
    await chooseFromTaskMenu(user, "Artigo 1", "Editar");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    await vi.waitFor(() => expect(calls.some((c) => c.cmd === "check_article")).toBe(true));
    if (close === "Escape") await user.keyboard("{Escape}");
    else await user.click(dialog().getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await act(async () => release());
    expect(calls.some((c) => c.cmd === "update_task" || c.cmd === "create_task")).toBe(false);
    unmount();
  }
});
