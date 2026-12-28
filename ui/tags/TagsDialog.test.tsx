import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { monday, tagIdOf } from "@/test/fixtures";
import type { Snapshot, Tag } from "@/api/types";
import { EXTRA_TAG_ID } from "@/api/types";
import type { Handlers } from "@/test/ipc";

async function openTags(handlers: Handlers = {}, snapshot: Snapshot = monday) {
  const rendered = renderApp({ snapshot, handlers });
  await rendered.user.click(await screen.findByRole("button", { name: "Mais opções" }));
  await rendered.user.click(screen.getByRole("menuitem", { name: "Tags" }));
  await screen.findByRole("dialog", { name: "Tags" });
  return rendered;
}

const tagsDialog = () => within(screen.getByRole("dialog", { name: "Tags" }));
const nameField = (name: string) => tagsDialog().getByRole("textbox", { name: `Nome de ${name}` });
const newTagName = () => tagsDialog().getByRole("textbox", { name: "Nome da nova tag" });
const hexField = (name: string) => tagsDialog().getByRole("textbox", { name: `Código da cor de ${name}` });
const recolored = (name: string, color: string): Snapshot => ({
  ...monday,
  tags: monday.tags.map((tag) => (tag.name === name ? { ...tag, color } : tag)),
});

test("the menu opens the Tags window with extra on top and user tags in pt-BR order", async () => {
  const { user } = await openTags();
  expect(tagsDialog().getByText("A cor vale para a etiqueta nas duas telas.")).toBeInTheDocument();
  const names = tagsDialog().getAllByRole("textbox", { name: /^Nome de / }).map((field) => (field as HTMLInputElement).value);
  expect(names).toEqual(["Fichamento", "Metodologia", "Orientação", "Sociologia", "Teoria"]);
  expect(tagsDialog().getAllByRole("textbox", { name: /^Código da cor de / })[0]).toHaveAccessibleName("Código da cor de Conhecimento extra");
  await user.click(tagsDialog().getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("dialog", { name: "Tags" })).not.toBeInTheDocument();
});

test("extra has no editable name and no trash button", async () => {
  await openTags();
  expect(tagsDialog().queryByRole("textbox", { name: "Nome de Conhecimento extra" })).not.toBeInTheDocument();
  expect(tagsDialog().getByText("tag do sistema")).toBeInTheDocument();
  expect(tagsDialog().queryByRole("button", { name: "Excluir tag Conhecimento extra" })).not.toBeInTheDocument();
  expect(tagsDialog().getByLabelText("Cor de Conhecimento extra")).toHaveValue("#cdc3e6");
  expect(tagsDialog().getByRole("button", { name: "Excluir tag Fichamento" })).toHaveAttribute("title", "Excluir");
});

test("a malformed hex shows the core refusal, Esc brings back the saved value, and a good hex is sent", async () => {
  let attempt = 0;
  const { user, calls } = await openTags({
    update_tag: () => {
      attempt += 1;
      if (attempt === 1) throw { message: "A cor precisa estar no formato #RRGGBB." };
      return recolored("Orientação", "#2F5D8A");
    },
  });
  await user.clear(hexField("Orientação"));
  await user.type(hexField("Orientação"), "#abc{Enter}");
  expect(await tagsDialog().findByText("A cor precisa estar no formato #RRGGBB.")).toBeInTheDocument();
  expect(hexField("Orientação")).toHaveAttribute("aria-invalid", "true");
  await user.keyboard("{Escape}");
  expect(hexField("Orientação")).toHaveValue("#2F5D8A");
  expect(tagsDialog().queryByText("A cor precisa estar no formato #RRGGBB.")).not.toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
  await user.clear(hexField("Orientação"));
  await user.type(hexField("Orientação"), "#2f5d8a");
  await user.tab();
  expect(calls.filter((c) => c.cmd === "update_tag").at(-1)).toEqual({
    cmd: "update_tag",
    args: { id: tagIdOf(monday, "Orientação"), draft: { name: "Orientação", color: "#2f5d8a" } },
  });
});

test("renaming Sociologia to metodologia shows the core refusal under the row", async () => {
  const { user, calls } = await openTags({
    update_tag: () => {
      throw { message: "Já existe uma tag com esse nome." };
    },
  });
  await user.clear(nameField("Sociologia"));
  await user.type(nameField("Sociologia"), "metodologia");
  await user.tab();
  expect(calls).toContainEqual({ cmd: "update_tag", args: { id: tagIdOf(monday, "Sociologia"), draft: { name: "metodologia", color: "#7FA7D9" } } });
  expect(await tagsDialog().findByText("Já existe uma tag com esse nome.")).toBeInTheDocument();
});

test("leaving a field unchanged sends nothing", async () => {
  const { user, calls } = await openTags();
  await user.click(nameField("Teoria"));
  await user.tab();
  await user.click(hexField("Teoria"));
  await user.tab();
  expect(calls.some((c) => c.cmd === "update_tag")).toBe(false);
});

test("dragging in the native picker only previews; the color is saved once, when the picker closes", async () => {
  const { calls } = await openTags({ update_tag: () => recolored("Teoria", "#123456") });
  const swatch = tagsDialog().getByLabelText("Cor de Teoria");
  fireEvent.input(swatch, { target: { value: "#654321" } });
  fireEvent.input(swatch, { target: { value: "#123456" } });
  expect(hexField("Teoria")).toHaveValue("#123456");
  expect(calls.some((c) => c.cmd === "update_tag")).toBe(false);
  fireEvent.change(swatch, { target: { value: "#123456" } });
  await waitFor(() =>
    expect(calls).toContainEqual({ cmd: "update_tag", args: { id: tagIdOf(monday, "Teoria"), draft: { name: "Teoria", color: "#123456" } } }),
  );
  expect(calls.filter((c) => c.cmd === "update_tag")).toHaveLength(1);
});

test("a color picked right before Fechar is still saved", async () => {
  const { user, calls } = await openTags({ update_tag: () => recolored("Teoria", "#123456") });
  fireEvent.change(tagsDialog().getByLabelText("Cor de Teoria"), { target: { value: "#123456" } });
  await user.click(tagsDialog().getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(calls.some((c) => c.cmd === "update_tag")).toBe(true));
});

test("a new tag typed while a rename is still saving waits for it instead of being dropped", async () => {
  let finishRename: (snapshot: Snapshot) => void = () => {};
  const renamed: Snapshot = { ...monday, tags: monday.tags.map((tag) => (tag.name === "Teoria" ? { ...tag, name: "Teoria social" } : tag)) };
  const metodo: Tag = { id: "00000000-0000-0000-0000-000000000298", name: "Método", color: "#D98FB0" };
  const { user, calls } = await openTags({
    update_tag: () => new Promise<Snapshot>((resolve) => (finishRename = resolve)),
    create_tag: () => ({ ...renamed, tags: [...renamed.tags, metodo] }),
  });
  await user.clear(nameField("Teoria"));
  await user.type(nameField("Teoria"), "Teoria social");
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.type(newTagName(), "Método{Enter}");
  expect(calls.some((c) => c.cmd === "create_tag")).toBe(false);
  finishRename(renamed);
  await waitFor(() => expect(calls.some((c) => c.cmd === "create_tag")).toBe(true));
  expect(await screen.findByRole("textbox", { name: "Nome de Método" })).toBeInTheDocument();
  expect(tagsDialog().getByRole("textbox", { name: "Nome de Teoria social" })).not.toHaveAttribute("aria-invalid");
});

test("Enter followed by leaving the field while it is still saving renames once", async () => {
  let finishRename: (snapshot: Snapshot) => void = () => {};
  const { user, calls } = await openTags({ update_tag: () => new Promise<Snapshot>((resolve) => (finishRename = resolve)) });
  await user.clear(nameField("Teoria"));
  await user.type(nameField("Teoria"), "Teoria social{Enter}");
  await user.tab();
  finishRename({ ...monday, tags: monday.tags.map((tag) => (tag.name === "Teoria" ? { ...tag, name: "Teoria social" } : tag)) });
  await waitFor(() => expect(tagsDialog().getByRole("textbox", { name: "Nome de Teoria social" })).toHaveAttribute("data-editing", "false"));
  expect(calls.filter((c) => c.cmd === "update_tag")).toHaveLength(1);
});

test("Enter followed by leaving the field with a refused rename asks once and shows the refusal once", async () => {
  let refuse: () => void = () => {};
  const { user, calls } = await openTags({
    update_tag: () => new Promise((_, reject) => (refuse = () => reject({ message: "Já existe uma tag com esse nome." }))),
  });
  await user.clear(nameField("Sociologia"));
  await user.type(nameField("Sociologia"), "metodologia{Enter}");
  await user.tab();
  refuse();
  expect(await tagsDialog().findByText("Já existe uma tag com esse nome.")).toBeInTheDocument();
  expect(tagsDialog().getAllByText("Já existe uma tag com esse nome.")).toHaveLength(1);
  expect(nameField("Sociologia")).toHaveValue("metodologia");
  expect(calls.filter((c) => c.cmd === "update_tag")).toHaveLength(1);
});

test("leaving a field and then deleting another tag deletes it after the rename", async () => {
  let finishRename: (snapshot: Snapshot) => void = () => {};
  const withoutFichamento: Snapshot = { ...monday, tags: monday.tags.filter((tag) => tag.name !== "Fichamento") };
  const { user, calls } = await openTags({
    update_tag: () => new Promise<Snapshot>((resolve) => (finishRename = resolve)),
    delete_tag: () => withoutFichamento,
  });
  await user.clear(nameField("Teoria"));
  await user.type(nameField("Teoria"), "Teoria social");
  await user.click(tagsDialog().getByRole("button", { name: "Excluir tag Fichamento" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
  expect(calls.some((c) => c.cmd === "delete_tag")).toBe(false);
  finishRename(monday);
  await waitFor(() => expect(tagsDialog().queryByRole("textbox", { name: "Nome de Fichamento" })).not.toBeInTheDocument());
});

test("recoloring extra sends its fixed name", async () => {
  const { user, calls } = await openTags({ update_tag: () => recolored("Conhecimento extra", "#2F5D8A") });
  await user.clear(hexField("Conhecimento extra"));
  await user.type(hexField("Conhecimento extra"), "#2F5D8A{Enter}");
  expect(calls).toContainEqual({ cmd: "update_tag", args: { id: EXTRA_TAG_ID, draft: { name: "Conhecimento extra", color: "#2F5D8A" } } });
});

test("the trash of Fichamento asks with the task count and confirming deletes it", async () => {
  const withoutFichamento: Snapshot = { ...monday, tags: monday.tags.filter((tag) => tag.name !== "Fichamento") };
  const { user, calls } = await openTags({ delete_tag: () => withoutFichamento });
  await user.click(tagsDialog().getByRole("button", { name: "Excluir tag Fichamento" }));
  const confirm = within(await screen.findByRole("alertdialog", { name: "Excluir a tag “Fichamento”?" }));
  expect(confirm.getByText("Ela sai de 1 tarefa. As tarefas continuam.")).toBeInTheDocument();
  await user.click(confirm.getByRole("button", { name: "Excluir" }));
  expect(calls).toContainEqual({ cmd: "delete_tag", args: { id: tagIdOf(monday, "Fichamento") } });
  await waitFor(() => expect(tagsDialog().queryByRole("textbox", { name: "Nome de Fichamento" })).not.toBeInTheDocument());
  expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
});

test("the count includes done tasks, and a tag nobody uses says so", async () => {
  const unused: Tag = { id: "00000000-0000-0000-0000-000000000299", name: "Sem uso", color: "#C9A27E" };
  const { user } = await openTags({}, { ...monday, tags: [...monday.tags, unused] });
  await user.click(tagsDialog().getByRole("button", { name: "Excluir tag Teoria" }));
  expect(await screen.findByText("Ela sai de 2 tarefas. As tarefas continuam.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(tagsDialog().getByRole("button", { name: "Excluir tag Sem uso" }));
  expect(await screen.findByText("Nenhuma tarefa usa esta tag.")).toBeInTheDocument();
});

test("+ Nova tag opens an empty name field with Nova tag only as a hint", async () => {
  const { user, calls } = await openTags();
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  expect(newTagName()).toHaveValue("");
  expect(newTagName()).toHaveAttribute("placeholder", "Nova tag");
  expect(newTagName()).toHaveFocus();
  expect(calls.some((c) => c.cmd === "create_tag")).toBe(false);
});

test("typing a name and pressing Enter creates it with the next rotation color", async () => {
  const metodo: Tag = { id: "00000000-0000-0000-0000-000000000298", name: "Método", color: "#D98FB0" };
  const { user, calls } = await openTags({ create_tag: () => ({ ...monday, tags: [...monday.tags, metodo] }) });
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.type(newTagName(), "Método{Enter}");
  expect(calls).toContainEqual({ cmd: "create_tag", args: { draft: { name: "Método", color: "#D98FB0" } } });
  expect(await tagsDialog().findByRole("textbox", { name: "Nome de Método" })).toBeInTheDocument();
  expect(tagsDialog().queryByRole("textbox", { name: "Nome da nova tag" })).not.toBeInTheDocument();
});

test("leaving the new tag empty or pressing Esc discards it without creating anything", async () => {
  const { user, calls } = await openTags();
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.tab();
  expect(tagsDialog().queryByRole("textbox", { name: "Nome da nova tag" })).not.toBeInTheDocument();
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.type(newTagName(), "Rascunho{Escape}");
  expect(tagsDialog().queryByRole("textbox", { name: "Nome da nova tag" })).not.toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Tags" })).toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "create_tag")).toBe(false);
});

test("a refused new name shows the core message under the new row and keeps what was typed", async () => {
  const { user } = await openTags({
    create_tag: () => {
      throw { message: "Já existe uma tag com esse nome." };
    },
  });
  await user.click(tagsDialog().getByRole("button", { name: "+ Nova tag" }));
  await user.type(newTagName(), "teoria{Enter}");
  expect(await tagsDialog().findByText("Já existe uma tag com esse nome.")).toBeInTheDocument();
  expect(newTagName()).toHaveValue("teoria");
  expect(newTagName()).toHaveAttribute("aria-invalid", "true");
});
