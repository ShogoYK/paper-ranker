import { inheritanceNote } from "./inheritance";
import { titleOf } from "@/api/snapshot";
import { monday } from "@/test/fixtures";
import type { Effective } from "@/api/types";

const titles = titleOf(monday);
const find = (title: string) => [...monday.queue].find((r) => r.task.title === title)!.effective;

test("inheritance note names the source task", () => {
  expect(inheritanceNote(find("Artigo paralelo 1"), titles)).toBe("U5 e I4 herdados de Artigo 1");
  expect(inheritanceNote(find("Artigo 1"), titles)).toBeNull();
});

test("inheritance note separates different sources", () => {
  const ids = Object.fromEntries(monday.queue.map((r) => [r.task.title, r.task.id]));
  const onlyUrgency: Effective = { urgency: 5, urgencySource: ids["Artigo 1"], importance: 2, importanceSource: null };
  const onlyImportance: Effective = { urgency: 1, urgencySource: null, importance: 5, importanceSource: ids["Relatório mensal"] };
  const both: Effective = { urgency: 5, urgencySource: ids["Artigo 1"], importance: 5, importanceSource: ids["Relatório mensal"] };
  expect(inheritanceNote(onlyUrgency, titles)).toBe("U5 herdado de Artigo 1");
  expect(inheritanceNote(onlyImportance, titles)).toBe("I5 herdado de Relatório mensal");
  expect(inheritanceNote(both, titles)).toBe("U5 herdado de Artigo 1 · I5 herdado de Relatório mensal");
});
