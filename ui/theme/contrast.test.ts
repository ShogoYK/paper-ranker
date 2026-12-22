import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { contrastRatio } from "./contrast";

type Theme = "light" | "dark";

const css = readFileSync(resolve(process.cwd(), "ui/styles.css"), "utf8");

function readBlock(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!block) throw new Error(`bloco ${selector} não encontrado em styles.css`);
  const entries = [...block[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(([, name, value]) => [name, value]);
  return Object.fromEntries(entries);
}

const vars: Record<Theme, Record<string, string>> = { light: readBlock(":root"), dark: readBlock(".dark") };

const TEXT_PAIRS = [
  ["ink", "paper"],
  ["ink", "sheet"],
  ["ink-faded", "paper"],
  ["ink-faded", "sheet"],
  ["graphite-ink", "graphite"],
  ["lavender-ink", "lavender"],
  ["lavender-text", "paper"],
  ["lavender-text", "sheet"],
  ["urgency-5-ink", "urgency-5"],
  ["urgency-3-ink", "urgency-3"],
  ["urgency-1-ink", "urgency-1"],
  ...[1, 2, 3, 4, 5].map((n) => [`importance-${n}-ink`, `importance-${n}`]),
] as const;

const REQUIRED_NAMES = [...new Set([...TEXT_PAIRS.flat(), "rule"])];

test.each(["light", "dark"] as const)("tema %s define todas as cores que o teste mede", (theme) => {
  expect(Object.keys(vars[theme])).toEqual(expect.arrayContaining(REQUIRED_NAMES));
});

test.each(["light", "dark"] as const)("tema %s: todo texto passa de 4,5:1", (theme) => {
  for (const [fg, bg] of TEXT_PAIRS) {
    expect.soft(contrastRatio(vars[theme][fg], vars[theme][bg]), `${fg} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
});

test.each(["light", "dark"] as const)("tema %s: bordas de controle passam de 3:1", (theme) => {
  expect(contrastRatio(vars[theme]["rule"], vars[theme]["sheet"])).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(vars[theme]["rule"], vars[theme]["paper"])).toBeGreaterThanOrEqual(3);
});

test("contrastRatio confere com valores conhecidos", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  expect(contrastRatio("#ffffff", "#777777")).toBeCloseTo(4.48, 2);
});

test("os dois temas definem as mesmas variáveis", () => {
  expect(Object.keys(vars.dark).sort()).toEqual(Object.keys(vars.light).sort());
});
