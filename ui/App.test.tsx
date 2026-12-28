import { screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { monday } from "@/test/fixtures";
import { EMPTY_SNAPSHOT } from "@/api/types";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { mockCommands } from "@/test/ipc";

test("shows Recomendação and Tarefas tabs once the snapshot loads", async () => {
  renderApp({ snapshot: monday });
  expect(screen.getByText("Carregando…")).toBeInTheDocument();
  expect(await screen.findByRole("tab", { name: "Recomendação" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Tarefas" })).toHaveAttribute("aria-selected", "false");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Paper Ranker");
});

test("the wordmark sets RANKER apart from PAPER, in the accent color", async () => {
  renderApp({ snapshot: monday });
  const wordmark = await screen.findByRole("heading", { level: 1, name: "Paper Ranker" });
  const ranker = within(wordmark).getByText("Ranker");
  expect(ranker).toHaveClass("text-brand");
  expect(wordmark).toHaveClass("uppercase");
  expect(wordmark).not.toHaveClass("font-title");
});

test("the tabs are a segmented control, not an underlined line", async () => {
  renderApp({ snapshot: monday });
  const tablist = await screen.findByRole("tablist");
  expect(tablist).toHaveAttribute("data-variant", "segmented");
  for (const tab of within(tablist).getAllByRole("tab")) expect(tab.className.split(/\s+/).filter((c) => /(^|:)text-brand$|^after:/.test(c))).toEqual([]);
});

test("a failed first load explains and retries", async () => {
  let broken = true;
  const { calls } = mockCommands({
    get_snapshot: () => {
      if (broken)
        throw { message: "Não foi possível abrir os dados do Paper Ranker: O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado." };
      return monday;
    },
  });
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText("Não foi possível abrir os dados")).toBeInTheDocument();
  expect(screen.getByText(/está danificado/)).toBeInTheDocument();
  broken = false;
  await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByRole("tab", { name: "Recomendação" })).toBeInTheDocument();
  expect(calls.filter((c) => c.cmd === "get_snapshot")).toHaveLength(2);
});

test("a failed action shows its message in a dismissable alert", async () => {
  const { user } = renderApp({
    snapshot: monday,
    handlers: {
      start_task: () => {
        throw { message: "Não é possível começar uma tarefa em andamento." };
      },
    },
  });
  await screen.findByRole("tab", { name: "Recomendação" });
  await user.click(screen.getByRole("button", { name: "Começar “Artigo paralelo 1”" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não é possível começar uma tarefa em andamento.");
  await user.click(screen.getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

const DAMAGED =
  "Não foi possível abrir os dados do Paper Ranker: O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado.";
const DATABASE_PATH = "C:\\Users\\x\\AppData\\Local\\com.paperranker.desktop\\paper-ranker.db";

test("banco danificado mostra onde está o arquivo e oferece começar do zero", async () => {
  const { calls } = mockCommands({
    get_snapshot: () => {
      throw { message: DAMAGED };
    },
    damaged_database: () => DATABASE_PATH,
    set_aside_damaged_database: () => EMPTY_SNAPSHOT,
  });
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText(DATABASE_PATH)).toBeInTheDocument();
  expect(screen.getByText("O arquivo danificado é guardado ao lado, com outro nome; nada é apagado.")).toBeInTheDocument();
  expect(screen.getByText("Se você tiver um backup, importe-o depois pelo menu Mais opções (engrenagem).")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Começar do zero" }));
  expect(await screen.findByRole("tab", { name: "Recomendação" })).toHaveAttribute("aria-selected", "true");
  expect(calls.filter((c) => c.cmd === "set_aside_damaged_database")).toHaveLength(1);
});

test("falha que não é banco danificado só oferece tentar de novo", async () => {
  mockCommands({
    get_snapshot: () => {
      throw { message: "Os dados do Paper Ranker estão em uso por outro programa. Feche esse programa e tente de novo." };
    },
    damaged_database: () => null,
  });
  render(<App />);
  expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Começar do zero" })).not.toBeInTheDocument();
});

test("falha ao começar do zero mostra a mensagem e continua na tela", async () => {
  mockCommands({
    get_snapshot: () => {
      throw { message: DAMAGED };
    },
    damaged_database: () => DATABASE_PATH,
    set_aside_damaged_database: () => {
      throw { message: "Não foi possível guardar o arquivo danificado: acesso negado" };
    },
  });
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole("button", { name: "Começar do zero" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível guardar o arquivo danificado: acesso negado");
  expect(screen.getByText(DATABASE_PATH)).toBeInTheDocument();
});
