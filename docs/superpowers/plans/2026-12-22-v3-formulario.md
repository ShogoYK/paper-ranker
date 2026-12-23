# V3 — Formulário: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O formulário de criar e editar segue a seção 4.5 do redesenho: ordem fixa dos campos, botões segmentados, "Mais detalhes" recolhível com resumo e que abre sozinho quando o erro está lá dentro.

**Architecture:** `TaskDialog.tsx` continua dono do estado do formulário e do envio. A fileira segmentada sai para `SegmentedChoice.tsx`. "Mais detalhes" vira `MoreDetails.tsx` (botão com `aria-expanded` e região com `hidden`). O resumo e a lista de campos escondidos vivem em `details.ts`, função pura testada sozinha. A validação continua em `draft.ts` (`toDraft`), sem mudança.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Radix (via shadcn), lucide-react, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 4.5; restrições na seção 5; definição de pronto na seção 8, "Toda entrega" e "V3").

## Global Constraints

- Sem comentários no código. Identificadores em inglês, textos da interface em pt-BR.
- Cores só pelos tokens de `ui/styles.css`; nenhuma cor fixa nem classe `dark:` em componente. Par novo de texto/fundo ou borda/fundo entra em `ui/theme/contrast.test.ts`.
- Contraste AA nos dois temas: 4,5:1 para texto, 3:1 para bordas de controle.
- `prefers-reduced-motion` desliga as animações (o bloco `@media (prefers-reduced-motion: reduce)` de `ui/styles.css`).
- Níveis vêm de `ui/api/types.ts` (`URGENCY_LEVELS`, `IMPORTANCE_LEVELS`, `DIFFICULTY_LEVELS`); nenhum número de nível escrito à mão no componente.
- Testes pela interface pública (papel e nome acessível); nenhum teste lê nome de classe no fonte. Teste existente só muda onde o texto ou a estrutura muda de propósito.
- Ordem fixa: Título, Urgência e Importância (lado a lado), Pré-requisitos, Notas, Conhecimento extra (sempre visível), "Mais detalhes".
- Obrigatórios (título, urgência, importância) levam `*`; Pré-requisitos e Notas levam "opcional".
- "Mais detalhes" começa fechado, também ao editar; seta ▸ fechado, ▾ aberto; aberto, mostra Dificuldade, Páginas, Tempo estimado e Prazo em 2×2 sobre fundo levemente diferente.
- Erro de validação num campo de "Mais detalhes" abre a seção.
- Gate: `npm run check` com exit 0.

## Review Focus

1. Data digitada pela metade e seção fechada em seguida: a validação ainda vê o `badInput` do campo de prazo, porque os campos de "Mais detalhes" ficam montados (escondidos com `hidden`), nunca desmontados. Teste na Task 2.
2. Editar uma tarefa com detalhes preenchidos e salvar sem abrir a seção envia os detalhes intactos. Teste na Task 2.
3. Teclado: Tab chega aos botões segmentados e ao botão "Mais detalhes"; Espaço/Enter abrem e fecham a seção. O botão é `<button type="button">`, para não enviar o formulário. Teste na Task 2.
4. Resumo com valor inválido digitado (por exemplo "2,5" em Páginas) mostra o que foi digitado, sem quebrar. Teste na Task 2 (`details.test.ts`).
5. Leitor de tela: o `*` é decorativo (`aria-hidden`) e o campo tem `required`; o nome acessível continua "Título", "Urgência", "Importância". Teste na Task 1.

---

### Task 1: Ordem dos campos, marcas de obrigatório e botões segmentados

**Files:**
- Create: `ui/form/SegmentedChoice.tsx`
- Modify: `ui/form/TaskDialog.tsx`
- Test: `ui/form/TaskDialog.test.tsx`

**Interfaces:**
- Produces: `SegmentedChoice({ legend, name, choices, value, required?, error?, onChange })`, com `choices: readonly SegmentChoice[]` e `type SegmentChoice = { value: string; label: string; meaning?: string }`. O nome acessível de cada rádio é `label` quando não há `meaning`, e `` `${label} · ${meaning}` `` quando há.
- Produces: em `TaskDialog.tsx`, os quatro campos de detalhe (Dificuldade, Páginas, Tempo estimado, Prazo) ficam juntos num único contêiner depois de Conhecimento extra; a Task 2 o transforma em "Mais detalhes".

Decisões desta tarefa:
- **Marcas fora do nome acessível.** O `*` fica num `<span aria-hidden="true">` ao lado do rótulo (fora do `<label>`, dentro do `<legend>` nos grupos). "opcional" fica num `<span>` apagado (`text-muted-foreground`) fora do `<label>`. O campo Título tem `required`; os rádios de urgência e importância já têm.
- **Segmentos.** Uma fileira contínua (`inline-flex`, borda arredondada, divisórias entre segmentos), segmento escolhido com `bg-primary text-primary-foreground`. Urgência mostra em cada segmento o número em cima e o significado embaixo, em texto menor; o rádio recebe `aria-label` com `` `${label} · ${meaning}` ``, para que o nome seja o mesmo de hoje ("1 · não é urgente"). Importância mostra só o número. Dificuldade mostra número e significado como a urgência, e o primeiro segmento "—" (sem dificuldade) tem `meaning` ausente e nome acessível "Sem dificuldade".
- **Lado a lado.** Urgência e Importância numa grade de duas colunas a partir de `sm` (`sm:grid-cols-[3fr_2fr]`), empilhadas abaixo disso.
- **Pré-requisitos** vira um grupo com nome: um `role="group"` com `aria-labelledby` apontando para o rótulo "Pré-requisitos".
- **Botão de enviar.** "Criar tarefa" ao criar (como no desenho da seção 4.5) e "Salvar" ao editar.

- [x] **Step 1: Escreva os testes que falham** em `ui/form/TaskDialog.test.tsx`

```ts
const FIELD_ORDER = ["Título", "Urgência", "Importância", "Pré-requisitos", "Notas", "Conhecimento extra"];

function fieldElement(name: string) {
  if (name === "Título" || name === "Notas") return dialog().getByLabelText(name);
  if (name === "Conhecimento extra") return dialog().getByRole("checkbox", { name });
  return dialog().getByRole("group", { name });
}

test("os campos aparecem na ordem da seção 4.5", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  const elements = FIELD_ORDER.map(fieldElement);
  const inDocumentOrder = [...elements].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  expect(inDocumentOrder).toEqual(elements);
});

test("obrigatórios levam * fora do nome e opcionais dizem opcional", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(dialog().getByLabelText("Título")).toBeRequired();
  expect(group("Urgência").getAllByRole("radio")[0]).toBeRequired();
  expect(group("Importância").getAllByRole("radio")[0]).toBeRequired();
  expect(dialog().getAllByText("*")).toHaveLength(3);
  for (const star of dialog().getAllByText("*")) expect(star).toHaveAttribute("aria-hidden", "true");
  expect(dialog().getAllByText("opcional")).toHaveLength(2);
});

test("urgência, importância e dificuldade oferecem exatamente os níveis do core", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  const expectLevels = (legend: string, names: string[]) => {
    const radios = group(legend).getAllByRole("radio");
    expect(radios).toHaveLength(names.length);
    names.forEach((name, index) => expect(radios[index]).toHaveAccessibleName(name));
  };
  expectLevels("Urgência", ["1 · não é urgente", "3 · preciso para a próxima etapa", "5 · urgente imediato"]);
  expectLevels("Importância", ["1", "2", "3", "4", "5"]);
  expectLevels("Dificuldade", ["Sem dificuldade", "1 · simples ou conhecido", "2 · normal", "3 · denso ou novo"]);
});
```

O terceiro teste roda antes de "Mais detalhes" existir; na Task 2, ele abre a seção antes de olhar Dificuldade.

Mude também, de propósito, os testes que criam uma tarefa: o botão de enviar ao criar passa a ser "Criar tarefa" ("creating with only title, urgency and importance works", "urgency and importance start unselected", "choosing a prerequisite by accent-free search", "a non-integer number is caught before sending"). No primeiro, acrescente que Conhecimento extra está visível logo ao abrir: `expect(dialog().getByRole("checkbox", { name: "Conhecimento extra" })).toBeVisible()`.

- [x] **Step 2: Rode e veja falhar**

Run: `npx vitest run ui/form/TaskDialog.test.tsx`
Expected: FAIL nos testes novos (ordem atual põe Conhecimento extra antes de Pré-requisitos; não há `*` nem "opcional"; não há "Sem dificuldade"; não há botão "Criar tarefa").

- [x] **Step 3: Implemente `SegmentedChoice` em `ui/form/SegmentedChoice.tsx` e a nova ordem em `ui/form/TaskDialog.tsx`**

`SegmentedChoice` substitui o `Choice` de hoje e mantém o `fieldset`/`legend`, o `aria-describedby` do erro e o contorno de foco (`has-focus-visible:outline-*`). Os significados (`URGENCY_MEANINGS`, `DIFFICULTY_MEANINGS`) continuam em `TaskDialog.tsx`, montando `SegmentChoice[]` a partir dos níveis de `api/types.ts`.

- [x] **Step 4: Rode e veja passar**

Run: `npx vitest run ui/form` e depois `npm test`, `npm run typecheck`, `npm run lint`
Expected: PASS em tudo.

- [x] **Step 5: Commit**

```bash
git add ui/form/SegmentedChoice.tsx ui/form/TaskDialog.tsx ui/form/TaskDialog.test.tsx
git commit -m "feat(ui): formulário na ordem nova, com botões segmentados"
```

---

### Task 2: "Mais detalhes" recolhível, com resumo e abertura no erro

**Files:**
- Create: `ui/form/details.ts`, `ui/form/details.test.ts`, `ui/form/MoreDetails.tsx`
- Modify: `ui/form/TaskDialog.tsx`, `ui/styles.css`
- Test: `ui/form/TaskDialog.test.tsx`, `ui/form/details.test.ts`

**Interfaces:**
- Consumes: o contêiner dos quatro campos de detalhe da Task 1; `FormValues` e `toDraft` de `ui/form/draft.ts`; `formatMinutes`, `formatDeadline` de `ui/format.ts`.
- Produces: `DETAIL_FIELDS: readonly ("difficulty" | "pages" | "minutes" | "deadline")[]` e `detailsSummary(values: FormValues, today: Date): string` em `ui/form/details.ts` (texto vazio quando nada está preenchido).
- Produces: `MoreDetails({ open, onOpenChange, summary, children })` em `ui/form/MoreDetails.tsx`.

Decisões desta tarefa:
- **Resumo**, na ordem da grade (Dificuldade, Páginas, Tempo estimado, Prazo), separado por ", ". Um campo entra quando o texto, sem espaços nas pontas, não é vazio:
  - dificuldade: `dificuldade 3`;
  - páginas: número inteiro → `1 página` / `8 páginas`; outro texto → o texto e ` páginas` (`2,5 páginas`);
  - tempo: número inteiro → `formatMinutes` (`~1h30`); outro texto → o texto e ` min`;
  - prazo: data completa (`AAAA-MM-DD`) → `prazo ` + `formatDeadline` (`prazo sex 25/12`); outro texto não entra.
- **Botão** `type="button"` com `aria-expanded` e `aria-controls`; o texto é "Mais detalhes" e, com resumo, ` · ` + resumo. A seta é `ChevronRight` do lucide, girada 90° quando aberto, com `aria-hidden`.
- **Região** sempre montada; fechada, leva o atributo `hidden`. Aberta, fundo `bg-background` (um tom diferente do `bg-card` do diálogo; pares de texto, borda e lavanda sobre `paper` já são medidos em `contrast.test.ts`), cantos arredondados, grade 2×2 a partir de `sm`.
- **Animação** só ao abrir: classe `details-motion` em `ui/styles.css`, curta (até 200 ms), com `animation: none` dentro do bloco de `prefers-reduced-motion`.
- **Erro escondido:** em `submit`, quando `toDraft` devolve um `field` que está em `DETAIL_FIELDS`, a seção abre.

- [x] **Step 1: Escreva os testes de `detailsSummary`** em `ui/form/details.test.ts`

```ts
import { emptyForm } from "./draft";
import { detailsSummary } from "./details";

const today = new Date(2026, 11, 22);
const filled = (values: Partial<ReturnType<typeof emptyForm>>) => ({ ...emptyForm(), ...values });

test("nada preenchido dá resumo vazio", () => {
  expect(detailsSummary(emptyForm(), today)).toBe("");
  expect(detailsSummary(filled({ pages: "  " }), today)).toBe("");
});

test("lista os campos preenchidos na ordem da grade", () => {
  expect(detailsSummary(filled({ deadline: "2026-12-25", pages: "8", difficulty: "3", minutes: "90" }), today)).toBe(
    "dificuldade 3, 8 páginas, ~1h30, prazo sex 25/12",
  );
});

test("uma página no singular", () => {
  expect(detailsSummary(filled({ pages: "1" }), today)).toBe("1 página");
});

test("texto que não é número inteiro aparece como foi digitado", () => {
  expect(detailsSummary(filled({ pages: "2,5", minutes: "meia hora" }), today)).toBe("2,5 páginas, meia hora min");
});

test("prazo incompleto fica fora do resumo", () => {
  expect(detailsSummary(filled({ deadline: "2026-1" }), today)).toBe("");
});
```

- [x] **Step 2: Escreva os testes do formulário** em `ui/form/TaskDialog.test.tsx`

Acrescente `"Mais detalhes"` ao fim de `FIELD_ORDER` e, em `fieldElement`, `if (name === "Mais detalhes") return dialog().getByRole("button", { name: /^Mais detalhes/ });`.

```ts
const details = () => dialog().getByRole("button", { name: /^Mais detalhes/ });

test("Mais detalhes começa fechado ao criar, sem resumo", async () => {
  const { user } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(details()).toHaveAccessibleName("Mais detalhes");
  expect(dialog().queryByRole("group", { name: "Dificuldade" })).not.toBeInTheDocument();
  expect(dialog().getByLabelText("Páginas")).not.toBeVisible();
});

test("Mais detalhes começa fechado ao editar e resume o que está preenchido", async () => {
  const { user } = await openApp();
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(details()).toHaveAccessibleName(/^Mais detalhes · dificuldade 3, 30 páginas, prazo sex 25\/12/);
});

test("abrir pelo teclado mostra os quatro campos e o resumo acompanha o que se digita", async () => {
  const { user, calls } = await openApp();
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  details().focus();
  await user.keyboard("{Enter}");
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(group("Dificuldade").getAllByRole("radio")).toHaveLength(4);
  for (const label of ["Páginas", "Tempo estimado (min)", "Prazo"]) expect(dialog().getByLabelText(label)).toBeVisible();
  await user.type(dialog().getByLabelText("Páginas"), "8");
  expect(details()).toHaveAccessibleName("Mais detalhes · 8 páginas");
  details().focus();
  await user.keyboard(" ");
  expect(details()).toHaveAttribute("aria-expanded", "false");
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("um erro num campo escondido abre Mais detalhes", async () => {
  const { user, calls } = await openApp({ create_task: () => monday });
  await user.click(screen.getAllByRole("button", { name: "+ Nova tarefa" })[0]);
  await user.type(dialog().getByLabelText("Título"), "Livro");
  await user.click(group("Urgência").getByRole("radio", { name: "1 · não é urgente" }));
  await user.click(group("Importância").getByRole("radio", { name: "2" }));
  await user.click(details());
  await user.type(dialog().getByLabelText("Páginas"), "2,5");
  await user.click(details());
  expect(dialog().getByLabelText("Páginas")).not.toBeVisible();
  await user.click(dialog().getByRole("button", { name: "Criar tarefa" }));
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(dialog().getByLabelText("Páginas")).toBeVisible();
  expect(dialog().getByLabelText("Páginas")).toHaveAccessibleDescription("Use um número inteiro, sem vírgula.");
  expect(calls.some((c) => c.cmd === "create_task")).toBe(false);
});

test("salvar sem abrir Mais detalhes mantém os detalhes da tarefa", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  const sent = calls.find((c) => c.cmd === "update_task")!.args as { draft: { pages: number | null; difficulty: number | null; deadline: string | null } };
  expect(sent.draft).toMatchObject({ pages: 30, difficulty: 3, deadline: "2026-12-25" });
});

test("data pela metade com a seção fechada ainda é recusada", async () => {
  const { user, calls } = await openApp({ update_task: () => monday });
  await chooseFromTaskMenu(user, "Artigo 1", "Editar");
  await user.click(details());
  const deadline = dialog().getByLabelText("Prazo") as HTMLInputElement;
  Object.defineProperty(deadline, "validity", { configurable: true, value: { badInput: true } });
  await user.click(details());
  await user.click(dialog().getByRole("button", { name: "Salvar" }));
  expect(details()).toHaveAttribute("aria-expanded", "true");
  expect(deadline).toHaveAccessibleDescription("Use uma data completa, com ano de 4 dígitos.");
  expect(calls.some((c) => c.cmd === "update_task")).toBe(false);
});
```

Mude, de propósito (os campos agora ficam dentro de "Mais detalhes"): em "urgência, importância e dificuldade oferecem exatamente os níveis do core", abra a seção antes de `expectLevels("Dificuldade", …)`; em "editing loads every field and sends the full draft", abra a seção (`await user.click(details())`) antes de conferir Dificuldade, Páginas e Prazo; em "a non-integer number is caught before sending", abra a seção antes de digitar em Páginas. "a half-typed deadline keeps the dialog open instead of erasing the deadline" fica como está.

- [x] **Step 3: Rode e veja falhar**

Run: `npx vitest run ui/form`
Expected: FAIL — `./details` não existe, e não há botão "Mais detalhes".

- [x] **Step 4: Implemente** `details.ts`, `MoreDetails.tsx`, o uso em `TaskDialog.tsx` (estado `detailsOpen`, que começa `false`; a abertura no erro dentro de `submit`) e a classe `details-motion` em `ui/styles.css`.

- [x] **Step 5: Rode e veja passar**

Run: `npx vitest run ui/form ui/theme`, depois `npm test`, `npm run typecheck`, `npm run lint`
Expected: PASS em tudo.

- [x] **Step 6: Commit**

```bash
git add ui/form/details.ts ui/form/details.test.ts ui/form/MoreDetails.tsx ui/form/TaskDialog.tsx ui/form/TaskDialog.test.tsx ui/styles.css
git commit -m "feat(ui): Mais detalhes recolhível, com resumo e abertura no erro"
```

---

### Task 3: App real, docs e progresso (controlador)

**Files:**
- Modify: `.agents/ui.md`, `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 9)

- [x] **Step 1:** `npm run check` com exit 0.
- [x] **Step 2:** App real nos dois temas (`npm run tauri dev` com CDP, como em `.agents/ui.md`): abrir "+ Nova tarefa" e "Editar" de Artigo 1; conferir a ordem, Urgência e Importância lado a lado a 1280×800, o resumo de "Mais detalhes" fechado, a grade 2×2 aberta sobre o fundo diferente, um erro em Páginas abrindo a seção, e criar uma tarefa só com os obrigatórios. Screenshots conferidos; banco real devolvido.
- [x] **Step 3:** `.agents/ui.md`: linha de `form/` (formulário, `SegmentedChoice`, `MoreDetails`, `details.ts`) e uma frase sobre os campos de "Mais detalhes" ficarem montados com `hidden`, para a validação do prazo.
- [x] **Step 4:** Seção 9 do redesenho: marcar a V3 com evidência e linha datada em "Onde paramos".
- [x] **Step 5:** Commit `docs: V3 da interface concluída`.
