import { act, screen } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";
import { monday } from "@/test/fixtures";
import { setSystemDark } from "@/test/media";
import { THEME_KEY } from "@/theme/theme";

const html = () => document.documentElement;

test("clicar alterna o tema e salva", async () => {
  const { user } = renderApp({ snapshot: monday });
  expect(html()).not.toHaveClass("dark");
  await user.click(await screen.findByRole("button", { name: "Usar tema escuro" }));
  expect(html()).toHaveClass("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  await user.click(screen.getByRole("button", { name: "Usar tema claro" }));
  expect(html()).not.toHaveClass("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("light");
});

test("abre no tema salvo, mesmo com o Windows diferente", async () => {
  localStorage.setItem(THEME_KEY, "dark");
  renderApp({ snapshot: monday });
  expect(html()).toHaveClass("dark");
  expect(await screen.findByRole("button", { name: "Usar tema claro" })).toBeInTheDocument();
});

test("sem escolha salva, acompanha o Windows ao vivo", async () => {
  renderApp({ snapshot: monday });
  await screen.findByRole("button", { name: "Usar tema escuro" });
  act(() => setSystemDark(true));
  expect(html()).toHaveClass("dark");
  expect(screen.getByRole("button", { name: "Usar tema claro" })).toBeInTheDocument();
  act(() => setSystemDark(false));
  expect(html()).not.toHaveClass("dark");
});

test("com escolha salva, ignora a mudança do Windows", async () => {
  const { user } = renderApp({ snapshot: monday });
  await user.click(await screen.findByRole("button", { name: "Usar tema escuro" }));
  act(() => setSystemDark(false));
  act(() => setSystemDark(true));
  act(() => setSystemDark(false));
  expect(html()).toHaveClass("dark");
  expect(screen.getByRole("button", { name: "Usar tema claro" })).toBeInTheDocument();
});
