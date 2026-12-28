import { allTasks } from "@/api/snapshot";
import type { RankedTask, Snapshot } from "@/api/types";
import { monday, mondayTwoStarted } from "@/test/fixtures";
import { taskFooter } from "./taskFacts";

function find(snapshot: Snapshot, title: string): RankedTask {
  const found = allTasks(snapshot).find((ranked) => ranked.task.title === title);
  if (!found) throw new Error(`sem a tarefa ${title}`);
  return found;
}

test("the footer of a queued task names its status, queue position and creation time", () => {
  expect(taskFooter(find(monday, "Artigo 1"))).toBe("Pendente · nº 2 na fila · criada em 21/12/2026 05:01");
});

test("the footer of an extra says it is out of the queue", () => {
  expect(taskFooter(find(monday, "Curiosidade Foucault"))).toBe("Pendente · fora da fila · criada em 21/12/2026 05:05");
});

test("the footer of a done task leads with when it was done", () => {
  expect(taskFooter(find(monday, "Fichamento antigo"))).toBe("Concluída em 21/12/2026 05:50 · criada em 21/12/2026 05:06");
});

test("the footer of a started task has no queue position", () => {
  expect(taskFooter(find(mondayTwoStarted, "Assunto X"))).toBe("Em andamento · criada em 21/12/2026 05:03");
});
