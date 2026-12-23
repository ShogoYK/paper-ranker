import { screen, within } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { monday, mondayNextDone } from "@/test/fixtures";
import { EMPTY_SNAPSHOT } from "@/api/types";
import type { Handlers } from "@/test/ipc";

const summary = { exportedAt: "2026-12-19T22:30:00Z", taskCount: 3 };
const invalid = "A tarefa nº 3 do backup tem dados inválidos. Os dados atuais não foram alterados.";

async function openMenu(handlers: Handlers) {
  const app = renderApp({ snapshot: monday, handlers });
  await screen.findByRole("tab", { name: "Recomendação" });
  await app.user.click(screen.getByRole("button", { name: "Mais opções" }));
  return app;
}

function sent(calls: { cmd: string }[], cmd: string) {
  return calls.filter((c) => c.cmd === cmd);
}

test("exportar grava no caminho escolhido e avisa onde", async () => {
  const { user, calls } = await openMenu({ "plugin:dialog|save": () => "C:\\b.json", export_backup: () => null });
  await user.click(screen.getByRole("menuitem", { name: "Exportar dados…" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Backup salvo em C:\\b.json.");
  expect(sent(calls, "export_backup")).toEqual([{ cmd: "export_backup", args: { path: "C:\\b.json" } }]);
});

test("cancelar o diálogo de exportar não envia nada", async () => {
  const { user, calls } = await openMenu({ "plugin:dialog|save": () => null });
  await user.click(screen.getByRole("menuitem", { name: "Exportar dados…" }));
  await screen.findByRole("button", { name: "Mais opções" });
  expect(sent(calls, "plugin:dialog|save")).toHaveLength(1);
  expect(sent(calls, "export_backup")).toHaveLength(0);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("erro ao exportar aparece como veio", async () => {
  const message = "Não foi possível salvar o backup em C:\\b.json: acesso negado";
  const { user } = await openMenu({
    "plugin:dialog|save": () => "C:\\b.json",
    export_backup: () => {
      throw message;
    },
  });
  await user.click(screen.getByRole("menuitem", { name: "Exportar dados…" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("importar mostra o que vai ser substituído e só grava depois de confirmar", async () => {
  const { user, calls } = await openMenu({
    "plugin:dialog|open": () => "C:\\b.json",
    inspect_backup: () => summary,
    import_backup: () => mondayNextDone,
  });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Importar backup?" });
  expect(dialog).toHaveTextContent("Backup de 19/12/2026 19:30, com 3 tarefas. Ele substitui todos os dados atuais (7 tarefas).");
  expect(dialog).toHaveAccessibleDescription(/Antes, o app guarda uma cópia dos dados atuais na pasta de dados\.$/);
  expect(dialog).toHaveTextContent("Antes, o app guarda uma cópia dos dados atuais na pasta de dados.");
  expect(within(dialog).getByRole("heading", { name: "Importar backup?" })).toHaveClass("font-title");
  expect(within(dialog).getByRole("button", { name: "Substituir dados" })).toHaveAttribute("data-variant", "destructive");
  expect(sent(calls, "inspect_backup")).toEqual([{ cmd: "inspect_backup", args: { path: "C:\\b.json" } }]);
  expect(sent(calls, "import_backup")).toHaveLength(0);
  await user.click(within(dialog).getByRole("button", { name: "Substituir dados" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Backup importado: 3 tarefas.");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(sent(calls, "import_backup")).toEqual([{ cmd: "import_backup", args: { path: "C:\\b.json" } }]);
  expect(screen.getByRole("region", { name: "Próxima tarefa" })).toHaveTextContent("Artigo 1");
});

test("cancelar a confirmação não importa nada", async () => {
  const { user, calls } = await openMenu({ "plugin:dialog|open": () => "C:\\b.json", inspect_backup: () => summary });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Importar backup?" });
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(sent(calls, "import_backup")).toHaveLength(0);
});

test("cancelar o diálogo de abrir não envia nada", async () => {
  const { user, calls } = await openMenu({ "plugin:dialog|open": () => null });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  await screen.findByRole("button", { name: "Mais opções" });
  expect(sent(calls, "plugin:dialog|open")).toHaveLength(1);
  expect(sent(calls, "inspect_backup")).toHaveLength(0);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("arquivo inválido mostra a mensagem do core e não abre a confirmação", async () => {
  const { user, calls } = await openMenu({
    "plugin:dialog|open": () => "C:\\b.json",
    inspect_backup: () => {
      throw invalid;
    },
  });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(invalid);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(sent(calls, "import_backup")).toHaveLength(0);
});

test("falha ao importar mantém a tela e mostra a mensagem", async () => {
  const { user } = await openMenu({
    "plugin:dialog|open": () => "C:\\b.json",
    inspect_backup: () => summary,
    import_backup: () => {
      throw invalid;
    },
  });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Importar backup?" });
  await user.click(within(dialog).getByRole("button", { name: "Substituir dados" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(invalid);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Próxima tarefa" })).toHaveTextContent("Artigo paralelo 1");
});

test("a confirmação concorda no singular e quando não há dados atuais", async () => {
  const { user } = renderApp({
    snapshot: EMPTY_SNAPSHOT,
    handlers: { "plugin:dialog|open": () => "C:\\b.json", inspect_backup: () => ({ ...summary, taskCount: 1 }) },
  });
  await user.click(await screen.findByRole("button", { name: "Mais opções" }));
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Importar backup?" });
  expect(dialog).toHaveTextContent("Backup de 19/12/2026 19:30, com 1 tarefa.");
  expect(dialog).toHaveTextContent("Agora não há nenhuma tarefa cadastrada.");
  expect(dialog).not.toHaveTextContent("substitui");
});

test("enquanto importa, a confirmação não pode ser cancelada nem clicada de novo", async () => {
  let finish: (snapshot: typeof mondayNextDone) => void = () => {};
  const { user, calls } = await openMenu({
    "plugin:dialog|open": () => "C:\\b.json",
    inspect_backup: () => summary,
    import_backup: () => new Promise((resolve) => (finish = resolve)),
  });
  await user.click(screen.getByRole("menuitem", { name: "Importar dados…" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Importar backup?" });
  await user.click(within(dialog).getByRole("button", { name: "Substituir dados" }));
  const working = await within(dialog).findByRole("button", { name: "Importando…" });
  expect(working).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
  await user.keyboard("{Escape}");
  expect(screen.getByRole("alertdialog", { name: "Importar backup?" })).toBeInTheDocument();
  await user.click(working);
  expect(sent(calls, "import_backup")).toHaveLength(1);
  finish(mondayNextDone);
  expect(await screen.findByRole("status")).toHaveTextContent("Backup importado: 3 tarefas.");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("o botão Backup não aparece mais na barra", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("tab", { name: "Recomendação" });
  expect(screen.queryByRole("button", { name: "Backup" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mais opções" })).toBeInTheDocument();
});
