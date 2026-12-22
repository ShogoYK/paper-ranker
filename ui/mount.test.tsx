import { act, screen } from "@testing-library/react";
import { mountApp } from "@/mount";
import { mockCommands } from "@/test/ipc";
import { monday } from "@/test/fixtures";
import { setSystemDark } from "@/test/media";
import { THEME_KEY } from "@/theme/theme";

test("abrir o app aplica o tema salvo antes de desenhar a tela", async () => {
  mockCommands({ get_snapshot: () => monday });
  localStorage.setItem(THEME_KEY, "dark");
  const container = document.body.appendChild(document.createElement("div"));
  const root = mountApp(container);
  expect(document.documentElement).toHaveClass("dark");
  expect(await screen.findByRole("button", { name: "Usar tema claro" })).toBeInTheDocument();
  act(() => root.unmount());
  container.remove();
});

test("abrir o app sem escolha salva segue o Windows", async () => {
  mockCommands({ get_snapshot: () => monday });
  setSystemDark(true);
  const container = document.body.appendChild(document.createElement("div"));
  const root = mountApp(container);
  expect(document.documentElement).toHaveClass("dark");
  await screen.findByRole("tab", { name: "Recomendação" });
  act(() => root.unmount());
  container.remove();
});
