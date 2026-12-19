import { screen } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { monday } from "@/test/fixtures";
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

test("a failed first load explains and retries", async () => {
  let broken = true;
  const { calls } = mockCommands({
    get_snapshot: () => {
      if (broken)
        throw "Não foi possível abrir os dados do Paper Ranker: O arquivo de dados do Paper Ranker está danificado ou não é um arquivo de dados. Ele não foi alterado. Feche o app e peça ajuda antes de continuar, para não perder os dados.";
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
        throw "Não é possível começar uma tarefa em andamento.";
      },
    },
  });
  await screen.findByRole("tab", { name: "Recomendação" });
  await user.click(screen.getByRole("button", { name: "Começar “Artigo paralelo 1”" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não é possível começar uma tarefa em andamento.");
  await user.click(screen.getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
