import { emptyForm, formFromTask, toDraft, type FormValues } from "./draft";
import { EXTRA_TAG_ID } from "@/api/types";
import { allTasks } from "@/api/snapshot";
import { monday } from "@/test/fixtures";

const task = (title: string) => allTasks(monday).find((r) => r.task.title === title)!.task;
const filled = (values: Partial<FormValues>): FormValues => ({ ...emptyForm(), title: "Assunto Z", urgency: "5", importance: "4", ...values });

test("only title, urgency and importance are needed", () => {
  expect(toDraft(filled({}))).toEqual({
    draft: {
      title: "Assunto Z",
      urgency: 5,
      importance: 4,
      tags: [],
      pages: null,
      difficulty: null,
      minutes: null,
      deadline: null,
      prerequisites: [],
      notes: "",
      article: null,
    },
  });
});

test("a number field must hold a whole number", () => {
  for (const text of ["2,5", "-1", "abc", "1e3"]) {
    expect(toDraft(filled({ pages: text }))).toEqual({ field: "pages", message: "Use um número inteiro, sem vírgula." });
  }
  expect(toDraft(filled({ pages: "0" }))).toMatchObject({ draft: { pages: 0 } });
  expect(toDraft(filled({ pages: "4294967295" }))).toMatchObject({ draft: { pages: 4294967295 } });
});

test("Tempo estimado is hours and minutes, sent as minutes", () => {
  expect(toDraft(filled({ minutes: "03:00" }))).toMatchObject({ draft: { minutes: 180 } });
  expect(toDraft(filled({ minutes: " 00:45 " }))).toMatchObject({ draft: { minutes: 45 } });
  expect(toDraft(filled({ minutes: "00:00" }))).toMatchObject({ draft: { minutes: 0 } });
  for (const text of ["45", "03:0", "03:60", "03:"]) {
    expect(toDraft(filled({ minutes: text }))).toEqual({ field: "minutes", message: "Use horas e minutos, como 03:00 para 3 horas." });
  }
});

test("a saved time opens as hh:mm", () => {
  expect(formFromTask(task("Assunto Y")).minutes).toBe("01:00");
  expect(formFromTask(task("Artigo 1")).minutes).toBe("");
});

test("urgency and importance must be chosen", () => {
  expect(toDraft(filled({ urgency: "" }))).toEqual({ field: "urgency", message: "Escolha a urgência." });
  expect(toDraft(filled({ importance: "" }))).toEqual({ field: "importance", message: "Escolha a importância." });
});

test("a task comes back unchanged through the form", () => {
  for (const title of ["Artigo 1", "Curiosidade Foucault", "Assunto Y"]) {
    const original = task(title);
    const result = toDraft(formFromTask(original));
    expect(result).toEqual({
      draft: {
        title: original.title,
        urgency: original.urgency,
        importance: original.importance,
        tags: original.tags,
        pages: original.pages,
        difficulty: original.difficulty,
        minutes: original.minutes,
        deadline: original.deadline,
        prerequisites: original.prerequisites,
        notes: original.notes,
        article: original.article,
      },
    });
  }
});

test("the extra checkbox toggles only the extra tag", () => {
  const otherTag = "00000000-0000-0000-0000-0000000000aa";
  const values = formFromTask({ ...task("Curiosidade Foucault"), tags: [EXTRA_TAG_ID, otherTag] });
  expect(values.extra).toBe(true);
  expect(toDraft({ ...values, extra: false })).toMatchObject({ draft: { tags: [otherTag] } });
});

test("a deadline the date field could not complete is caught before sending", () => {
  for (const text of ["122026-02-05", "2026-2-5", "abc"]) {
    expect(toDraft(filled({ deadline: text }))).toEqual({ field: "deadline", message: "Use uma data completa, com ano de 4 dígitos." });
  }
  expect(toDraft(filled({ deadline: "2026-12-25" }))).toMatchObject({ draft: { deadline: "2026-12-25" } });
});

test("a deadline left half-typed is caught instead of being dropped", () => {
  expect(toDraft(filled({ deadline: "" }), true)).toEqual({
    field: "deadline",
    message: "Use uma data completa, com ano de 4 dígitos.",
  });
});
