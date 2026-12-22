import { readdirSync, readFileSync, existsSync } from "node:fs";
import { basename, join, relative } from "node:path";

const REMOTE_CSS_URL = /url\(\s*["']?(?:https?:|\/\/)[^)]*\)/gi;
const REMOTE_CSS_IMPORT = /@import\s+["'](?:https?:|\/\/)[^"']*["']/gi;
const REQUIRED_FONT_FAMILIES = ["fraunces", "inter"];
const REMOTE_HTML_ATTRIBUTE = /\b(?:src|href)\s*=\s*["']?(?:https?:|\/\/)[^"'\s>]*/gi;

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

function findProblems(distDirectory) {
  if (!existsSync(distDirectory)) return [`pasta ${distDirectory} não existe; rode o build antes`];
  const files = filesUnder(distDirectory);
  const problems = [];
  for (const file of files.filter((path) => path.endsWith(".css"))) {
    const css = readFileSync(file, "utf8");
    for (const [match] of [...css.matchAll(REMOTE_CSS_URL), ...css.matchAll(REMOTE_CSS_IMPORT)]) {
      problems.push(`${relative(distDirectory, file)}: endereço remoto em ${match}`);
    }
  }
  const indexHtml = join(distDirectory, "index.html");
  if (!existsSync(indexHtml)) problems.push("index.html não encontrado no bundle");
  else {
    for (const [match] of readFileSync(indexHtml, "utf8").matchAll(REMOTE_HTML_ATTRIBUTE)) {
      problems.push(`index.html: endereço remoto em ${match}`);
    }
  }
  const assets = join(distDirectory, "assets");
  const fontFiles = existsSync(assets) ? filesUnder(assets).filter((path) => path.endsWith(".woff2")) : [];
  if (fontFiles.length === 0) problems.push("nenhum arquivo de fonte .woff2 no bundle");
  for (const family of REQUIRED_FONT_FAMILIES) {
    if (fontFiles.length > 0 && !fontFiles.some((path) => basename(path).startsWith(`${family}-`))) {
      problems.push(`fonte ${family} não está no bundle`);
    }
  }
  return problems;
}

const distDirectory = process.argv[2];
if (!distDirectory) {
  console.error("uso: node scripts/check-offline-bundle.mjs <pasta do bundle>");
  process.exit(2);
}

const problems = findProblems(distDirectory);
if (problems.length > 0) {
  console.error("O bundle depende da rede ou está incompleto:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log("Bundle offline: sem endereços remotos, com fontes empacotadas.");
