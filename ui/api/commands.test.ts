import { commands } from "./commands";
import { EXTRA_TAG_ID, type TaskDraft } from "./types";
import { mockCommands } from "@/test/ipc";
import { idOf, monday, snapshotFromJson } from "@/test/fixtures";
import mondayJson from "../fixtures/monday.json";

const draft: TaskDraft = {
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
  article: "https://exemplo.org/a",
};

test("each command invokes its Tauri name with camelCase arguments", async () => {
  const answer = () => monday;
  const { calls } = mockCommands({
    get_snapshot: answer,
    create_task: answer,
    update_task: answer,
    start_task: answer,
    pause_task: answer,
    complete_task: answer,
    reopen_task: answer,
    delete_task: answer,
    pick_article: () => null,
    open_article: () => null,
    create_tag: answer,
    update_tag: answer,
    delete_tag: answer,
    export_backup: () => null,
    inspect_backup: () => null,
    import_backup: answer,
    cancel_import: () => null,
  });
  const id = idOf(monday, "Artigo 1");

  await commands.getSnapshot();
  await commands.createTask(draft);
  await commands.updateTask(id, draft);
  await commands.startTask(id);
  await commands.pauseTask(id);
  await commands.completeTask(id);
  await commands.reopenTask(id);
  await expect(commands.deleteTask(id)).resolves.toEqual(monday);
  await expect(commands.pickArticle()).resolves.toBeNull();
  await expect(commands.openArticle(id)).resolves.toBeNull();
  const tagDraft = { name: "Teoria", color: "#B39DDB" };
  const tagId = monday.tags[1].id;
  await commands.createTag(tagDraft);
  await commands.updateTag(tagId, tagDraft);
  await expect(commands.deleteTag(tagId)).resolves.toEqual(monday);
  await expect(commands.exportBackup()).resolves.toBeNull();
  await expect(commands.inspectBackup()).resolves.toBeNull();
  await expect(commands.importBackup()).resolves.toEqual(monday);
  await expect(commands.cancelImport()).resolves.toBeNull();

  expect(calls).toEqual([
    { cmd: "get_snapshot", args: {} },
    { cmd: "create_task", args: { draft } },
    { cmd: "update_task", args: { id, draft } },
    { cmd: "start_task", args: { id } },
    { cmd: "pause_task", args: { id } },
    { cmd: "complete_task", args: { id } },
    { cmd: "reopen_task", args: { id } },
    { cmd: "delete_task", args: { id } },
    { cmd: "pick_article", args: {} },
    { cmd: "open_article", args: { id } },
    { cmd: "create_tag", args: { draft: tagDraft } },
    { cmd: "update_tag", args: { id: tagId, draft: tagDraft } },
    { cmd: "delete_tag", args: { id: tagId } },
    { cmd: "export_backup", args: {} },
    { cmd: "inspect_backup", args: {} },
    { cmd: "import_backup", args: {} },
    { cmd: "cancel_import", args: {} },
  ]);
});

test("a rejected command surfaces the core message", async () => {
  mockCommands({
    start_task: () => {
      throw { message: "Não é possível começar uma tarefa em andamento." };
    },
  });
  await expect(commands.startTask(idOf(monday, "Artigo 1"))).rejects.toEqual({ message: "Não é possível começar uma tarefa em andamento." });
});

test("a refusal from Tauri itself, plain text, has the shape of a core refusal", async () => {
  mockCommands({
    start_task: () => {
      throw "Command start_task not found";
    },
  });
  await expect(commands.startTask(idOf(monday, "Artigo 1"))).rejects.toEqual({ message: "Command start_task not found" });
});

test("fixtures match the TypeScript contract", () => {
  const typed = snapshotFromJson(mondayJson);
  expect(typed.extras[0].task.tags).toContain(EXTRA_TAG_ID);
  expect(typed.tags.map((tag) => tag.name)).toContain("Sociologia");
  expect(() => snapshotFromJson({ ...mondayJson, done: [{ ...mondayJson.done[0], task: { ...mondayJson.done[0].task, status: "archived" } }] })).toThrow("archived");
});
