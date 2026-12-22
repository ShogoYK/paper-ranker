# V1 — Fundação visual: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dar ao app a identidade nova sem mudar o que cada tela mostra: temas Papel e Escuro, grafite com lavanda, Fraunces e Inter empacotadas, botão de tema que salva a escolha e barra com o menu ⋯ no lugar de "Backup".

**Architecture:** as cores viram variáveis CSS em `ui/styles.css`, com um bloco `:root` (Papel) e um `.dark` (Escuro), mapeadas para os tokens que o shadcn já usa. O tema é uma classe `dark` no `<html>`, decidida por um módulo puro (`ui/theme/theme.ts`) antes do primeiro render e alternada por um botão. As fontes entram pelo bundle do Vite. Nenhuma regra de negócio muda.

**Tech Stack:** React 19, TypeScript, Tailwind 4, shadcn/ui (Radix), Vitest + Testing Library, `@fontsource-variable/fraunces` e `@fontsource-variable/inter`, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seções 4.1–4.3, 5, 7 e 8, item V1). O spec principal é `docs/superpowers/specs/2026-12-19-paper-ranker-design.md`.

## Global Constraints

- 100% offline: nenhuma fonte, ícone ou CSS vindo da rede. A CSP `default-src 'self'` continua sem exceção.
- Contraste WCAG AA nos dois temas: 4,5:1 para texto (incluindo etiquetas e texto sobre botões) e 3:1 para bordas de controles.
- A lavanda é a única cor de destaque. Urgência 5 é vermelha e urgência 3 é amarela nos dois temas. Importância vai em tons de grafite, de 1 (claro) a 5 (escuro). A etiqueta "extra" é grafite com contorno.
- A UI só exibe o `Snapshot`. Nenhuma regra de ranqueamento fora do `pr-core`.
- Código sem comentários. Identificadores em inglês, interface e docs em pt-BR.
- `prefers-reduced-motion` continua respeitado.
- Gate: `npm run check` sem erros nem avisos.

## Review Focus

1. **Valor estranho no armazenamento do tema** (`"azul"`, string vazia, chave ausente): o app segue o Windows, sem quebrar. O teste fica na Task 2.
2. **O Windows muda de claro para escuro com o app aberto e sem escolha salva:** o app acompanha. Com escolha salva, não acompanha. O teste fica na Task 2.
3. **Tema aplicado só depois do React montar:** a tela pisca no tema errado ao abrir. O tema precisa estar no `<html>` antes do `createRoot(...).render`. O teste fica na Task 2 (`bootTheme`).
4. **Componentes shadcn com classes `dark:`:** pelo padrão do Tailwind 4, elas obedecem ao `prefers-color-scheme`, não à classe. Sem o `@custom-variant`, um Windows escuro com tema Papel escolhido fica misturado. Isso é conferido no app real, na Task 5.
5. **Aviso que cita um menu que não existe mais:** o texto do banco danificado manda importar "pelo menu Backup". O texto e o teste mudam na Task 4.

---

### Task 1: Tokens dos dois temas, com contraste testado

**Files:**
- Modify: `ui/styles.css`
- Create: `ui/theme/contrast.ts`
- Test: `ui/theme/contrast.test.ts`

**Interfaces:**
- Produces:
  - variáveis CSS que as próximas tasks usam: `--paper`, `--sheet`, `--ink`, `--ink-faded`, `--rule`, `--rule-soft`, `--graphite`, `--graphite-ink`, `--lavender`, `--lavender-ink`, `--lavender-text`, `--urgency-5`, `--urgency-5-ink`, `--urgency-3`, `--urgency-3-ink`, `--urgency-1`, `--urgency-1-ink`, `--importance-{1..5}`, `--importance-{1..5}-ink`;
  - tokens Tailwind: `bg-hero` e `text-hero-foreground` (bloco Próxima tarefa, usado na V2), `text-brand` (lavanda de texto), e os já existentes `primary` = lavanda e `urgency-*` / `importance-*` com as cores de texto `*-foreground`;
  - `contrastRatio(foreground: string, background: string): number` em `ui/theme/contrast.ts`, que recebe cores `#rrggbb`.

- [x] **Step 1: Write the failing test** `ui/theme/contrast.test.ts`. Ele lê `ui/styles.css` com `fs`, extrai as variáveis do bloco `:root` e do bloco `.dark` e, para cada tema, confere:

```ts
const TEXT_PAIRS = [
  ["ink", "paper"], ["ink", "sheet"], ["ink-faded", "paper"], ["ink-faded", "sheet"],
  ["graphite-ink", "graphite"], ["lavender-ink", "lavender"], ["lavender-text", "paper"],
  ["urgency-5-ink", "urgency-5"], ["urgency-3-ink", "urgency-3"], ["urgency-1-ink", "urgency-1"],
  ...[1, 2, 3, 4, 5].map((n) => [`importance-${n}-ink`, `importance-${n}`]),
] as const;

test.each(["light", "dark"] as const)("tema %s: todo texto passa de 4,5:1", (theme) => {
  for (const [fg, bg] of TEXT_PAIRS) expect.soft(contrastRatio(vars[theme][fg], vars[theme][bg]), `${fg} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
});
test.each(["light", "dark"] as const)("tema %s: bordas de controle passam de 3:1", (theme) => {
  expect(contrastRatio(vars[theme]["rule"], vars[theme]["sheet"])).toBeGreaterThanOrEqual(3);
});
test("contrastRatio confere com valores conhecidos", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});
test("os dois temas definem as mesmas variáveis", () => {
  expect(Object.keys(vars.dark).sort()).toEqual(Object.keys(vars.light).sort());
});
```

Use a fórmula de luminância relativa do WCAG 2.1. Se o parser não achar um bloco, o teste falha. Ele nunca passa vazio: confira que `vars.light` tem pelo menos os nomes de `TEXT_PAIRS`.

- [x] **Step 2: Run test to verify it fails**

Run: `npx vitest run ui/theme/contrast.test.ts`
Expected: FAIL. As variáveis novas ainda não existem.

- [x] **Step 3: Implement**
  - Escreva `contrastRatio` em `ui/theme/contrast.ts`.
  - Reescreva o bloco de paleta de `ui/styles.css`, com `:root` para o Papel e `.dark` para o Escuro, partindo dos valores de referência da seção 4.1 do spec:
    - Papel: fundo `#ebe5d8`, painel `#f2ede2`, texto `#3a342a`, bloco `#48433a`, lavanda `#8a78b0` / `#6e5d96`;
    - Escuro: `#262522`, `#2f2e2a`, `#d6d1c6`, `#cfc9bd`, lavanda `#b3a3d6` / `#c2b4e0`.
  - Onde um par não passar, escureça ou clareie a cor mantendo o tom. A lavanda de fundo no Papel quase certamente precisa escurecer para ter texto claro em cima.
  - Adicione `@custom-variant dark (&:where(.dark, .dark *));` depois do `@import`.
  - `color-scheme` fica `light` no `:root` e `dark` no `.dark`.
  - No `@theme inline`, mapeie: `primary` → lavanda, `primary-foreground` → `lavender-ink`, `ring` → `lavender-text`, e `hero`, `hero-foreground` e `brand`. Remova `--margin-green` e `--color-extra` verde. O extra passa a usar `ink-faded`.

- [x] **Step 4: Run test to verify it passes**

Run: `npx vitest run ui/theme/contrast.test.ts`
Expected: PASS, com todos os pares nos dois temas.

- [x] **Step 5: Commit**

```bash
git add ui/styles.css ui/theme/contrast.ts ui/theme/contrast.test.ts
git commit -m "feat(ui): tokens Papel e Escuro com contraste AA testado"
```

### Task 2: Tema que segue o Windows e salva a escolha

**Files:**
- Create: `ui/theme/theme.ts`, `ui/theme/ThemeToggle.tsx`
- Modify: `ui/main.tsx`, `ui/App.tsx` (barra), `ui/setupTests.ts` (stub de `matchMedia`)
- Test: `ui/theme/theme.test.ts`, `ui/theme/ThemeToggle.test.tsx`

**Interfaces:**
- Consumes: a classe `.dark` da Task 1.
- Produces, em `ui/theme/theme.ts`:
  - `type Theme = "light" | "dark"`;
  - `const THEME_KEY = "paper-ranker:theme"`;
  - `storedTheme(storage: Storage): Theme | null`, que devolve `null` para chave ausente ou valor inválido;
  - `systemTheme(media: Pick<MediaQueryList, "matches">): Theme`;
  - `applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void`, que liga ou desliga a classe `dark`;
  - `bootTheme(storage: Storage, media: MediaQueryList, root?: HTMLElement): Theme`, que aplica `storedTheme ?? systemTheme` e devolve o tema aplicado;
  - `const DARK_QUERY = "(prefers-color-scheme: dark)"`.
- Produces, em `ui/theme/ThemeToggle.tsx`: `ThemeToggle(): JSX.Element`.
  - É um botão de ícone (`Moon` quando o tema é claro, `Sun` quando é escuro, do `lucide-react`) com `aria-label` "Usar tema escuro" ou "Usar tema claro".
  - O clique alterna, chama `applyTheme` e grava em `localStorage` com `THEME_KEY`.
  - Enquanto não há escolha salva, ele escuta o evento `change` do `matchMedia(DARK_QUERY)` e acompanha o Windows.

- [x] **Step 1: Add the `matchMedia` stub** em `ui/setupTests.ts`. É um `window.matchMedia` controlável, com um helper exportado de `ui/test/media.ts`: `setSystemDark(dark: boolean)`, que muda `matches` e dispara `change` nos ouvintes. Por padrão ele fica claro e é reiniciado no `afterEach`.

- [x] **Step 2: Write the failing tests**

`ui/theme/theme.test.ts`:
- `"sem escolha salva, segue o Windows"`: com `setSystemDark(true)`, `bootTheme(localStorage, matchMedia(DARK_QUERY))` devolve `"dark"` e o `<html>` tem a classe `dark`.
- `"escolha salva vence o Windows"`: `localStorage[THEME_KEY] = "light"` com o sistema escuro dá `"light"` e o `<html>` sem `dark`.
- `"valor inválido salvo é ignorado"`: `test.each(["azul", "", "DARK"])`, com o sistema escuro, dá `"dark"`.

`ui/theme/ThemeToggle.test.tsx` (pelo `renderApp`, com a fixture `monday`):
- `"clicar alterna o tema e salva"`: começa claro. O clique em "Usar tema escuro" deixa o `<html>` com `dark`, `localStorage.getItem(THEME_KEY) === "dark"`, e o botão passa a se chamar "Usar tema claro".
- `"sem escolha salva, acompanha o Windows ao vivo"`: `setSystemDark(true)` depois do render põe o `<html>` em `dark`.
- `"com escolha salva, ignora a mudança do Windows"`: depois do clique para escuro, `setSystemDark(false)` mantém o `dark`.

- [x] **Step 3: Run tests to verify they fail**

Run: `npx vitest run ui/theme`
Expected: FAIL, porque o módulo `@/theme/theme` não existe.

- [x] **Step 4: Implement**
  - Escreva `theme.ts` e `ThemeToggle.tsx`.
  - Em `ui/main.tsx`, chame `bootTheme(localStorage, window.matchMedia(DARK_QUERY))` antes do `createRoot`.
  - O `ThemeToggle` lê o tema inicial da classe do `<html>`, sem decidir de novo.
  - Para testes que montam o `App` sem o `main.tsx`, o `renderApp` chama `bootTheme` antes do `render`.
  - Coloque o `ThemeToggle` na barra do `App.tsx`, entre as abas e o menu de backup.

- [x] **Step 5: Run tests to verify they pass**

Run: `npx vitest run ui/theme && npm test`
Expected: PASS, com os 93 testes de antes ainda verdes.

- [x] **Step 6: Commit**

```bash
git add ui/theme ui/main.tsx ui/App.tsx ui/setupTests.ts ui/test
git commit -m "feat(ui): tema claro e escuro, segue o Windows até a primeira escolha"
```

### Task 3: Fontes empacotadas e checagem de bundle offline

**Files:**
- Modify: `package.json` (dependências e script `check`), `ui/main.tsx`, `ui/styles.css` (`--font-sans` e `--font-title`)
- Create: `scripts/check-offline-bundle.mjs`

**Interfaces:**
- Produces:
  - `--font-title: "Fraunces Variable", Georgia, serif;`;
  - `--font-sans: "Inter Variable", "Segoe UI", system-ui, sans-serif;`;
  - o script `node scripts/check-offline-bundle.mjs dist`, que sai com código 1 e lista o problema quando um dos casos abaixo acontece:
    - algum `.css` em `dist/` contém `url(` apontando para `http:`, `https:` ou `//`;
    - o `dist/index.html` contém `src=` ou `href=` com `http:`, `https:` ou `//`;
    - não há nenhum `.woff2` em `dist/assets/`.

- [x] **Step 1: Write the failing check.** Escreva o script e adicione `&& node scripts/check-offline-bundle.mjs dist` ao fim do `check` no `package.json`.

- [x] **Step 2: Run it to verify it fails**

Run: `npx vite build && node scripts/check-offline-bundle.mjs dist`
Expected: exit 1, com "nenhum arquivo de fonte .woff2 no bundle".

- [x] **Step 3: Prove it catches a remote URL.** Coloque temporariamente `@import url("https://fonts.googleapis.com/css2?family=Inter");` no `styles.css`, rode o build e o script, e confira que ele aponta o `url(https:`. Depois remova a linha. Isso não entra em commit.

- [x] **Step 4: Implement**
  - Rode `npm install @fontsource-variable/fraunces @fontsource-variable/inter`.
  - Importe os dois em `ui/main.tsx`.
  - Troque `--font-sans` e `--font-title`.

- [x] **Step 5: Run to verify it passes**

Run: `npx vite build && node scripts/check-offline-bundle.mjs dist`
Expected: exit 0. A listagem de `dist/assets` mostra arquivos `fraunces-*.woff2` e `inter-*.woff2`.

- [x] **Step 6: Commit**

```bash
git add package.json package-lock.json ui/main.tsx ui/styles.css scripts/check-offline-bundle.mjs
git commit -m "feat(ui): Fraunces e Inter empacotadas e checagem de bundle offline no gate"
```

### Task 4: Menu ⋯ no lugar do botão Backup

**Files:**
- Modify: `ui/backup/BackupMenu.tsx`, `ui/library/LibraryProvider.tsx:90`, `ui/backup/BackupMenu.test.tsx`, `ui/App.test.tsx:69`

**Interfaces:**
- Consumes: `ThemeToggle` (Task 2), já na barra.
- Produces: o gatilho do menu é um `Button variant="ghost" size="icon"` com o ícone `Ellipsis` e `aria-label="Mais opções"`. Os itens continuam "Exportar dados…" e "Importar dados…". O aviso `role="status"` continua como está.

- [x] **Step 1: Change the tests first**
  - Em `BackupMenu.test.tsx`, troque toda busca de `{ name: "Backup" }` por `{ name: "Mais opções" }`.
  - Acrescente `"o botão Backup não aparece mais na barra"`: `queryByRole("button", { name: "Backup" })` é nulo.
  - Em `App.test.tsx:69`, o texto esperado passa a ser "Se você tiver um backup, importe-o depois pelo menu Mais opções (⋯).".

- [x] **Step 2: Run to verify they fail**

Run: `npx vitest run ui/backup ui/App.test.tsx`
Expected: FAIL, porque não existe botão "Mais opções" e o texto é o antigo.

- [x] **Step 3: Implement** o gatilho novo em `BackupMenu.tsx` e o texto novo em `LibraryProvider.tsx`.

- [x] **Step 4: Run to verify they pass**

Run: `npm test`
Expected: PASS em todos.

- [x] **Step 5: Commit**

```bash
git add ui/backup ui/library/LibraryProvider.tsx ui/App.test.tsx
git commit -m "feat(ui): backup discreto no menu Mais opções"
```

### Task 5: Componentes base e barra no estilo novo

Esta task não traz comportamento novo, então não tem teste vermelho. A prova é o gate verde e a tela conferida nos dois temas.

**Files:**
- Modify: `ui/App.tsx` (barra e `ErrorBanner`), `ui/components/ui/{button,tabs,input,textarea,dialog,alert-dialog,dropdown-menu,popover,command}.tsx`, `ui/components/Badges.tsx`

**Interfaces:**
- Consumes: os tokens da Task 1.
- Produces:
  - **Barra:** linha embaixo, com o nome do app em Fraunces e `text-brand`, as abas com `TabsList variant="line"` e a ativa sublinhada em `brand`, depois `ThemeToggle`, `Mais opções` e o "+ Nova tarefa" (`default` = lavanda).
  - **Raios:** painéis e diálogos usam `rounded-xl`, botões e campos `rounded-lg`.
  - **Etiquetas:** usam as cores de texto `*-foreground` da Task 1. A etiqueta `ExtraBadge` fica com contorno `ink-faded`.
  - **`ErrorBanner`:** vira um painel arredondado com borda `destructive`.

- [x] **Step 1: Restyle** os arquivos listados. Nenhum texto, papel ou `aria-label` muda.

- [x] **Step 2: Run the gate**

Run: `npm run check`
Expected: exit 0, sem avisos, com o script de bundle offline passando.

- [x] **Step 3: Check the real app in both themes.** Guarde o `paper-ranker.db` ao lado, como manda o `.agents/ui.md`. Depois rode `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333 npm run tauri dev`, cadastre o exemplo de segunda-feira pelo CDP e tire screenshots das duas abas, do formulário, do menu ⋯ e da confirmação de exclusão. Faça isso:
  - no tema Papel;
  - no Escuro, depois de clicar no botão de tema;
  - de novo depois de fechar e reabrir o app, para conferir que a escolha voltou;
  - com o Windows em modo escuro e o tema Papel escolhido, para conferir que nenhum componente fica com pedaço escuro (Review Focus 4).

Devolva o banco real no fim.

- [x] **Step 4: Commit**

```bash
git add ui
git commit -m "feat(ui): componentes base e barra no estilo novo"
```

### Task 6: Docs, revisor frio e fechamento da V1

**Files:**
- Modify: `.agents/ui.md`, `.agents/build-and-test.md`, `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 9), `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seções 5 e 13)

- [x] **Step 1: Update docs**
  - Em `.agents/ui.md`, a linha "Fonte" passa a dizer que Fraunces e Inter vêm do bundle por `@fontsource-variable`. Acrescente uma seção "Tema", com a chave `paper-ranker:theme`, a classe `dark`, o `@custom-variant`, o `bootTheme` antes do render, o stub `setSystemDark` nos testes e o teste de contraste, que lê o `styles.css`.
  - Em `.agents/build-and-test.md`, registre que o gate inclui `scripts/check-offline-bundle.mjs`.
  - Na seção 5 do spec principal, ponha uma linha apontando para o design novo sobre a aparência, e troque "Backup … pelo menu" por "pelo menu Mais opções (⋯)".
  - Na seção 13 do spec principal, ponha um ponteiro para a seção 9 do design novo.

- [x] **Step 2: Cold reviewer.** Dispare um subagente revisor frio. Passe só o caminho do spec novo, a entrega V1 e a lista de arquivos alterados (`git diff --name-only <commit anterior à V1>..HEAD`). Peça que ele verifique a definição de pronto da V1 (seção 8) e as regras do `CLAUDE.md`. Corrija o que ele achar com teste vermelho antes, quando for comportamento.

- [x] **Step 3: Run the gate again**

Run: `npm run check`
Expected: exit 0, sem avisos.

- [x] **Step 4: Mark progress.** Na seção 9 do design, marque só os itens da V1 com evidência e acrescente a linha datada em "Onde paramos". Anote ali as razões de contraste medidas pelo teste da Task 1.

- [x] **Step 5: Commit**

```bash
git add .agents docs
git commit -m "docs: V1 da interface concluída"
```
