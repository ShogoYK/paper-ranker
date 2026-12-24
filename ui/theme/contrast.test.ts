import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { blend, contrastRatio, readableTextOn } from "./contrast";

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
  ["graphite-faded", "graphite"],
  ["graphite-ink", "graphite-raised"],
  ["graphite-faded", "graphite-raised"],
  ["graphite-lavender", "graphite"],
  ["graphite-lavender", "graphite-raised"],
  ["graphite-ink", "graphite-soft"],
  ["graphite-faded", "graphite-soft"],
  ["graphite-lavender", "graphite-soft"],
  ["lavender-ink", "lavender"],
  ["lavender-text", "paper"],
  ["lavender-text", "sheet"],
  ["lavender-text", "rule-soft"],
  ["lavender", "sheet"],
  ["lavender", "paper"],
  ["ink-faded", "rule-soft"],
  ["ink", "rule-soft"],
  ["urgency-5", "sheet"],
  ["urgency-5", "paper"],
  ["urgency-5-ink", "urgency-5"],
  ["urgency-3-ink", "urgency-3"],
  ["urgency-1-ink", "urgency-1"],
  ...[1, 2, 3, 4, 5].map((n) => [`importance-${n}-ink`, `importance-${n}`]),
] as const;

const REQUIRED_NAMES = [...new Set([...TEXT_PAIRS.flat(), "rule", "graphite-rule"])];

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

test.each(["light", "dark"] as const)("tema %s: borda do bloco escuro passa de 3:1 sobre o bloco e sobre os cartões dele", (theme) => {
  expect(contrastRatio(vars[theme]["graphite-rule"], vars[theme]["graphite"])).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(vars[theme]["graphite-rule"], vars[theme]["graphite-raised"])).toBeGreaterThanOrEqual(3);
});

test.each(["light", "dark"] as const)("tema %s: o hover dentro do bloco escuro se distingue do bloco e dos cartões dele", (theme) => {
  const t = vars[theme];
  expect.soft(contrastRatio(t["graphite-soft"], t["graphite"]), "hover sobre o bloco").toBeGreaterThanOrEqual(1.1);
  expect.soft(contrastRatio(t["graphite-soft"], t["graphite-raised"]), "hover sobre os cartões").toBeGreaterThanOrEqual(1.1);
});

test.each(["light", "dark"] as const)("tema %s: o hover do ícone do artigo se distingue da linha revelada e dos cartões", (theme) => {
  const t = vars[theme];
  for (const surface of ["rule-soft", "sheet", "paper", "graphite-raised", "graphite-soft"]) {
    expect.soft(contrastRatio(t["lavender"], t[surface]), `lavanda sobre ${surface}`).toBeGreaterThanOrEqual(1.1);
  }
});

test("o bloco escuro troca as cores de que os componentes dependem", () => {
  const block = /(?:^|\n)\.hero-surface\s*\{([^}]*)\}/.exec(css);
  expect(block, "bloco .hero-surface não encontrado em styles.css").not.toBeNull();
  const swapped = Object.fromEntries([...block![1].matchAll(/--([\w-]+):\s*var\(--(graphite[\w-]*)\)\s*;/g)].map(([, name, source]) => [name, source]));
  expect(swapped).toEqual({
    paper: "graphite",
    sheet: "graphite-raised",
    ink: "graphite-ink",
    "ink-faded": "graphite-faded",
    rule: "graphite-rule",
    "rule-soft": "graphite-soft",
    "lavender-text": "graphite-lavender",
    "badge-edge": "graphite-rule",
  });
});

test.each([":root", ".dark"])("a borda das etiquetas fica invisível fora do bloco escuro (%s)", (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  expect(block![1]).toMatch(/--badge-edge:\s*transparent\s*;/);
});

const HOVER_OPACITY = 0.9;

test.each(["light", "dark"] as const)("tema %s: texto do botão principal passa de 4,5:1 com o mouse em cima", (theme) => {
  const t = vars[theme];
  for (const surface of ["paper", "sheet", "graphite"]) {
    const hovered = blend(t["lavender"], t[surface], HOVER_OPACITY);
    expect.soft(contrastRatio(t["lavender-ink"], hovered), `lavender-ink sobre lavanda a 90% em ${surface}`).toBeGreaterThanOrEqual(4.5);
  }
});

test.each(["light", "dark"] as const)("tema %s: texto do botão destrutivo passa de 4,5:1 com o mouse em cima", (theme) => {
  const t = vars[theme];
  for (const surface of ["paper", "sheet"]) {
    const hovered = blend(t["urgency-5"], t[surface], HOVER_OPACITY);
    expect.soft(contrastRatio(t["urgency-5-ink"], hovered), `urgency-5-ink sobre urgency-5 a 90% em ${surface}`).toBeGreaterThanOrEqual(4.5);
  }
});

function sourcesUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourcesUnder(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

test("anéis de foco e contornos de marcação não usam cor com opacidade, que derruba o contraste", () => {
  const translucentIndicator = /\b(?:ring|outline)-(?:ring|foreground|muted-foreground|brand|primary)\/\d+/g;
  const offenders = sourcesUnder(resolve(process.cwd(), "ui")).flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(translucentIndicator)].map(([match]) => `${file}: ${match}`),
  );
  expect(offenders).toEqual([]);
});

test("blend mistura a cor com o fundo pela opacidade", () => {
  expect(blend("#000000", "#ffffff", 0.5)).toBe("#808080");
  expect(blend("#6e5d96", "#ebe5d8", 1)).toBe("#6e5d96");
  expect(blend("#6e5d96", "#ebe5d8", 0)).toBe("#ebe5d8");
});

test("contrastRatio confere com valores conhecidos", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  expect(contrastRatio("#ffffff", "#777777")).toBeCloseTo(4.48, 2);
});

test("os dois temas definem as mesmas variáveis", () => {
  expect(Object.keys(vars.dark).sort()).toEqual(Object.keys(vars.light).sort());
});

const ROTATION = ["#7FA7D9", "#8CC5A3", "#E8A87C", "#D98FB0", "#E4CF7A", "#9FD0D6", "#B39DDB", "#C9A27E"];
const GRAYS = Array.from({ length: 16 }, (_, step) => `#${(step * 17).toString(16).padStart(2, "0").repeat(3)}`);

test("readable text clears 4.5:1 on any color", () => {
  const sample = ["#000000", "#FFFFFF", "#777777", "#808080", "#CDC3E6", "#2F5D8A", "#FF0000", "#00FF00", "#0000FF", ...ROTATION, ...GRAYS, "#FFFFFF"];
  for (const color of sample) {
    expect.soft(contrastRatio(readableTextOn(color), color), color).toBeGreaterThanOrEqual(4.5);
  }
  expect(readableTextOn("#2F5D8A")).toBe("#FFFFFF");
  expect(readableTextOn("#CDC3E6")).toBe("#000000");
});
