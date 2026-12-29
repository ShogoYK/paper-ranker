import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LibraryProvider, useLibrary } from "./LibraryProvider";
import { mockCommands, type Call } from "@/test/ipc";
import { idOf, monday, mondayNextDone } from "@/test/fixtures";
import type { TaskDraft } from "@/api/types";

const paralelo = idOf(monday, "Artigo paralelo 1");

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

function Probe() {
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
        onClick={() => {
          void library.start(paralelo);
          void library.pause(paralelo);
          void library.start(paralelo);
        }}
      >
        começar, pausar e começar
      </button>
      <button
        onClick={async () => {
          const outcome = await library.save(null, draft);
          screen.getByTestId("save-result").textContent = outcome.kind === "failed" ? outcome.message : "salvo";
        }}
      >
        salvar
      </button>
    </div>
  );
}

test("a repeated command while it runs is sent once", async () => {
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
      <Probe />
    </LibraryProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "salvar" }));
  expect(await screen.findByText("O título não pode ficar vazio.")).toBeInTheDocument();
  expect(screen.getByText("Erro: nenhum")).toBeInTheDocument();
});

function renderProbe() {
  render(
    <LibraryProvider>
      <Probe />
    </LibraryProvider>,
  );
  return userEvent.setup();
}

const sent = (calls: Call[]) => calls.map((call) => call.cmd).filter((cmd) => cmd !== "get_snapshot");

test("a command issued while another runs waits its turn, and the library stays busy until the last one", async () => {
  let finishComplete: (s: typeof monday) => void = () => {};
  let finishCreate: (s: typeof monday) => void = () => {};
  const { calls } = mockCommands({
    get_snapshot: () => monday,
    complete_task: () => new Promise((resolve) => (finishComplete = resolve)),
    create_task: () => new Promise((resolve) => (finishCreate = resolve)),
  });
  const user = renderProbe();
  await user.click(await screen.findByRole("button", { name: "concluir duas vezes" }));
  await user.click(screen.getByRole("button", { name: "salvar" }));
  expect(sent(calls)).toEqual(["complete_task"]);
  await act(async () => finishComplete(mondayNextDone));
  expect(sent(calls)).toEqual(["complete_task", "create_task"]);
  expect(screen.getByText("Ocupado: sim")).toBeInTheDocument();
  expect(screen.getByTestId("save-result")).toBeEmptyDOMElement();
  await act(async () => finishCreate(monday));
  expect(screen.getByTestId("save-result")).toHaveTextContent("salvo");
  expect(screen.getByText("Ocupado: não")).toBeInTheDocument();
});

test("only a repetition of the last waiting command is merged, so the order of intents is kept", async () => {
  const { calls } = mockCommands({ get_snapshot: () => monday, start_task: () => monday, pause_task: () => monday });
  const user = renderProbe();
  await user.click(await screen.findByRole("button", { name: "começar, pausar e começar" }));
  await screen.findByText("Ocupado: não");
  expect(sent(calls)).toEqual(["start_task", "pause_task", "start_task"]);
});

test("a refused command does not stop the ones waiting behind it", async () => {
  let refuse: () => void = () => {};
  const { calls } = mockCommands({
    get_snapshot: () => monday,
    complete_task: () => new Promise((_, reject) => (refuse = () => reject({ message: "Os dados estão em uso." }))),
    create_task: () => monday,
  });
  const user = renderProbe();
  await user.click(await screen.findByRole("button", { name: "concluir duas vezes" }));
  await user.click(screen.getByRole("button", { name: "salvar" }));
  await act(async () => refuse());
  expect(screen.getByText("salvo")).toBeInTheDocument();
  expect(screen.getByText("Erro: Os dados estão em uso.")).toBeInTheDocument();
  expect(sent(calls)).toEqual(["complete_task", "create_task"]);
});

test("a success queued behind a refusal keeps the refusal visible until a later action succeeds", async () => {
  let refuse: () => void = () => {};
  mockCommands({
    get_snapshot: () => monday,
    complete_task: () => new Promise((_, reject) => (refuse = () => reject({ message: "Os dados estão em uso." }))),
    start_task: () => monday,
  });
  const user = renderProbe();
  await user.click(await screen.findByRole("button", { name: "concluir duas vezes" }));
  await user.click(screen.getByRole("button", { name: "começar" }));
  await act(async () => refuse());
  expect(screen.getByText("Ocupado: não")).toBeInTheDocument();
  expect(screen.getByText("Erro: Os dados estão em uso.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "começar" }));
  expect(screen.getByText("Erro: nenhum")).toBeInTheDocument();
});

test("the same command can be sent again after it finished", async () => {
  const { calls } = mockCommands({ get_snapshot: () => monday, start_task: () => monday });
  const user = renderProbe();
  await user.click(await screen.findByRole("button", { name: "começar" }));
  await user.click(screen.getByRole("button", { name: "começar" }));
  expect(sent(calls)).toEqual(["start_task", "start_task"]);
});
