import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LibraryProvider, useLibrary } from "./LibraryProvider";
import { mockCommands } from "@/test/ipc";
import { idOf, monday, mondayNextDone } from "@/test/fixtures";
import type { TaskDraft } from "@/api/types";

const paralelo = idOf(monday, "Artigo paralelo 1");

function Probe({ draft }: { draft?: TaskDraft }) {
  const library = useLibrary();
  return (
    <div>
      <p>Próxima: {library.snapshot.queue[0]?.task.title}</p>
      <p>Ocupado: {library.busy ? "sim" : "não"}</p>
      <p>Erro: {library.error ?? "nenhum"}</p>
      <p data-testid="save-result" />
      <button
        onClick={() => {
          void library.complete(paralelo);
          void library.complete(paralelo);
        }}
      >
        concluir duas vezes
      </button>
      <button onClick={() => void library.start(paralelo)}>começar</button>
      <button
        onClick={async () => {
          const outcome = await library.save(null, draft!);
          screen.getByTestId("save-result").textContent = outcome.kind === "failed" ? outcome.message : outcome.kind;
        }}
      >
        salvar
      </button>
    </div>
  );
}

const draft: TaskDraft = {
  title: " ",
  urgency: 1,
  importance: 1,
  tags: [],
  pages: null,
  difficulty: null,
  minutes: null,
  deadline: null,
  prerequisites: [],
  notes: "",
  article: null,
};

test("an action keeps only one command in flight", async () => {
  let finish: (s: typeof mondayNextDone) => void = () => {};
  const { calls } = mockCommands({
    get_snapshot: () => monday,
    complete_task: () => new Promise((resolve) => (finish = resolve)),
  });
  const user = userEvent.setup();
  render(
    <LibraryProvider>
      <Probe />
    </LibraryProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "concluir duas vezes" }));
  expect(screen.getByText("Ocupado: sim")).toBeInTheDocument();
  await act(async () => finish(mondayNextDone));
  expect(await screen.findByText("Próxima: Artigo 1")).toBeInTheDocument();
  expect(screen.getByText("Ocupado: não")).toBeInTheDocument();
  expect(screen.getByText("Erro: nenhum")).toBeInTheDocument();
  expect(calls.filter((c) => c.cmd === "complete_task")).toHaveLength(1);
});

test("a failed action shows the core message and keeps the snapshot", async () => {
  mockCommands({
    get_snapshot: () => monday,
    start_task: () => {
      throw { message: "Não é possível começar uma tarefa em andamento." };
    },
  });
  const user = userEvent.setup();
  render(
    <LibraryProvider>
      <Probe />
    </LibraryProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "começar" }));
  expect(await screen.findByText("Erro: Não é possível começar uma tarefa em andamento.")).toBeInTheDocument();
  expect(screen.getByText("Próxima: Artigo paralelo 1")).toBeInTheDocument();
});

test("save returns the core message instead of setting the banner", async () => {
  mockCommands({
    get_snapshot: () => monday,
    create_task: () => {
      throw { message: "O título não pode ficar vazio." };
    },
  });
  const user = userEvent.setup();
  render(
    <LibraryProvider>
      <Probe draft={draft} />
    </LibraryProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "salvar" }));
  expect(await screen.findByText("O título não pode ficar vazio.")).toBeInTheDocument();
  expect(screen.getByText("Erro: nenhum")).toBeInTheDocument();
});

test("a save ignored while another action runs is not reported as saved", async () => {
  let finish: (s: typeof mondayNextDone) => void = () => {};
  const { calls } = mockCommands({
    get_snapshot: () => monday,
    complete_task: () => new Promise((resolve) => (finish = resolve)),
  });
  const user = userEvent.setup();
  render(
    <LibraryProvider>
      <Probe draft={draft} />
    </LibraryProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "concluir duas vezes" }));
  await user.click(screen.getByRole("button", { name: "salvar" }));
  expect(await screen.findByText("ignored")).toBeInTheDocument();
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
  await act(async () => finish(mondayNextDone));
});
