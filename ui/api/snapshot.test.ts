import { extraTag, prerequisiteLabelOf, tagByName, tagsOfTask, titleOf, userTags } from "./snapshot";
import { EXTRA_TAG_ID, type Snapshot, type Tag } from "./types";
import { monday } from "@/test/fixtures";

const extra: Tag = { id: EXTRA_TAG_ID, name: "Conhecimento extra", color: "#CDC3E6" };
const named = (id: string, name: string): Tag => ({ id, name, color: "#7FA7D9" });
const withTags: Snapshot = { ...monday, tags: [named("z", "Zoologia"), named("o", "orientação"), extra, named("e", "Ética"), named("m", "Metodologia")] };
const task = { ...monday.queue[0].task, tags: ["z", "o", EXTRA_TAG_ID, "e", "m"] };

test("tagsOfTask puts extra first and sorts the rest in pt-BR", () => {
  expect(tagsOfTask(withTags, task).map((tag) => tag.name)).toEqual(["Conhecimento extra", "Ética", "Metodologia", "orientação", "Zoologia"]);
});

test("userTags leaves extra out and sorts in pt-BR", () => {
  expect(userTags(withTags).map((tag) => tag.name)).toEqual(["Ética", "Metodologia", "orientação", "Zoologia"]);
  expect(extraTag(withTags)).toEqual(extra);
});

test("tagByName ignores case but not accents, like the core, and never returns extra", () => {
  expect(tagByName(withTags, "ORIENTAÇÃO")?.id).toBe("o");
  expect(tagByName(withTags, "zoologia")?.id).toBe("z");
  expect(tagByName(withTags, "Etica")).toBeUndefined();
  expect(tagByName(withTags, "  Ética ")?.id).toBe("e");
  expect(tagByName(withTags, "conhecimento extra")).toBeUndefined();
});

test("tagsOfTask skips ids the snapshot no longer knows", () => {
  expect(tagsOfTask(withTags, { ...task, tags: ["sumiu", "e"] }).map((tag) => tag.name)).toEqual(["Ética"]);
});

test("title and prerequisite lookups are built once per snapshot", () => {
  const next: Snapshot = { ...monday };
  expect(titleOf(monday)).toBe(titleOf(monday));
  expect(prerequisiteLabelOf(monday)).toBe(prerequisiteLabelOf(monday));
  expect(titleOf(next)).not.toBe(titleOf(monday));
  expect(prerequisiteLabelOf(next)).not.toBe(prerequisiteLabelOf(monday));
});
