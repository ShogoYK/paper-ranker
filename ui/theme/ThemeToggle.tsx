import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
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
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={toggle}>
      {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </Button>
  );
}
