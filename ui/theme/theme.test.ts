import { bootTheme, DARK_QUERY, THEME_KEY } from "@/theme/theme";
import { setSystemDark } from "@/test/media";

const html = () => document.documentElement;

test("sem escolha salva, segue o Windows", () => {
  setSystemDark(true);
  expect(bootTheme(localStorage, matchMedia(DARK_QUERY))).toBe("dark");
  expect(html()).toHaveClass("dark");
});

test("sem escolha salva e Windows claro, fica claro", () => {
  html().classList.add("dark");
  expect(bootTheme(localStorage, matchMedia(DARK_QUERY))).toBe("light");
  expect(html()).not.toHaveClass("dark");
});

test("escolha salva vence o Windows", () => {
  setSystemDark(true);
  localStorage.setItem(THEME_KEY, "light");
  expect(bootTheme(localStorage, matchMedia(DARK_QUERY))).toBe("light");
  expect(html()).not.toHaveClass("dark");
});

test.each(["azul", "", "DARK"])("valor inválido salvo (%j) é ignorado", (value) => {
  setSystemDark(true);
  localStorage.setItem(THEME_KEY, value);
  expect(bootTheme(localStorage, matchMedia(DARK_QUERY))).toBe("dark");
  expect(html()).toHaveClass("dark");
});
