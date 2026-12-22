export type Theme = "light" | "dark";

export const THEME_KEY = "paper-ranker:theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

export function storedTheme(storage: Storage): Theme | null {
  const value = storage.getItem(THEME_KEY);
  return isTheme(value) ? value : null;
}

export function systemTheme(media: Pick<MediaQueryList, "matches">): Theme {
  return media.matches ? "dark" : "light";
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.classList.toggle("dark", theme === "dark");
}

export function appliedTheme(root: HTMLElement = document.documentElement): Theme {
  return root.classList.contains("dark") ? "dark" : "light";
}

export function bootTheme(storage: Storage, media: MediaQueryList, root?: HTMLElement): Theme {
  const theme = storedTheme(storage) ?? systemTheme(media);
  applyTheme(theme, root);
  return theme;
}
