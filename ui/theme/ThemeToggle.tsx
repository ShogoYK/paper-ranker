import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { appliedTheme, applyTheme, DARK_QUERY, storedTheme, systemTheme, THEME_KEY, type Theme } from "@/theme/theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(appliedTheme);
  const [chosen, setChosen] = useState(() => storedTheme(localStorage) !== null);

  useEffect(() => {
    if (chosen) return;
    const media = window.matchMedia(DARK_QUERY);
    const followSystem = () => {
      const next = systemTheme(media);
      applyTheme(next);
      setTheme(next);
    };
    media.addEventListener("change", followSystem);
    return () => media.removeEventListener("change", followSystem);
  }, [chosen]);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem(THEME_KEY, next);
    setTheme(next);
    setChosen(true);
  };

  const label = theme === "dark" ? "Usar tema claro" : "Usar tema escuro";
  return (
    <Button variant="ghost" size="icon" className="size-[34px] text-muted-foreground" aria-label={label} title={label} onClick={toggle}>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1a7 7 0 0 0 0 14z" fill="currentColor" />
      </svg>
    </Button>
  );
}
