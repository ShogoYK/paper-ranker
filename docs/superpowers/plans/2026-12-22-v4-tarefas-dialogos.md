# V4 — Tarefas, diálogos e fechamento: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visão Tarefas, os avisos e as telas de erro ganham o estilo novo sem mudar estrutura nem texto. O spec principal e o `.agents/ui.md` passam a descrever a interface nova, e os critérios da E3 são conferidos no app real nos dois temas.

**Architecture:** A tabela continua em `ui/views/tasks/` com as mesmas colunas, filtros e busca: só as superfícies mudam (cabeçalho e hover opacos, ações numa linha só). Os três avisos de erro (faixa do App, recusa do formulário, aviso de dados danificados) passam a usar um único componente `Notice`. As telas de "dados danificados" e "não foi possível abrir" ficam num painel arredondado.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 4.6; restrições na seção 5; definição de pronto na seção 8, "Toda entrega" e "V4").

## Global Constraints

- A estrutura da tabela, os filtros, a busca e as colunas não mudam. Os textos das confirmações e do aviso de banco danificado não mudam.
- Sem comentários no código. Identificadores em inglês, textos em pt-BR.
- Cores só por tokens de `ui/styles.css`; nada de cor fixa, classe `dark:` ou fundo translúcido (`bg-*/NN`) atrás de texto, porque esse par não é medido. Par novo entra em `ui/theme/contrast.test.ts`.
- Contraste AA nos dois temas: 4,5:1 para texto, 3:1 para bordas de controle.
- Testes pela interface pública; nenhum teste lê nome de classe no fonte.
- Gate: `npm run check` com exit 0.

## Review Focus

1. Tarefa concluída na tabela (texto apagado) com o mouse em cima: `ink-faded` sobre `rule-soft` precisa ficar medido (já é: `["ink-faded", "rule-soft"]`). Conferido no app real na Task 2.
2. Título longo na tabela continua quebrando dentro da célula (`wrap-anywhere`), enquanto as ações ficam numa linha. Conferido no app real na Task 2.
3. A recusa do formulário e o aviso de dados danificados continuam com `role="alert"` e o mesmo texto: os testes existentes que os procuram por papel continuam passando sem mudança.

---

### Task 1: Tabela, avisos e telas de erro no estilo novo

**Files:**
- Create: `ui/components/Notice.tsx`
- Modify: `ui/views/tasks/TasksView.tsx`, `ui/components/TaskActions.tsx`, `ui/App.tsx`, `ui/form/TaskDialog.tsx`, `ui/library/LibraryProvider.tsx`
- Test: `ui/components/components.test.tsx`

**Interfaces:**
- Produces: `Notice({ children, action? }: { children: ReactNode; action?: ReactNode })` em `ui/components/Notice.tsx`, um `div role="alert"` arredondado com borda `border-destructive` sobre `bg-card`, com o texto à esquerda e `action` (um botão) à direita. A faixa de erro do `App.tsx` (`ErrorBanner`), a recusa do `TaskDialog.tsx` e o aviso de dados danificados do `LibraryProvider.tsx` passam a usá-lo, sem mudar o texto.
- Produces: `TaskActions` aceita `layout?: "wrap" | "row"` (padrão `"wrap"`); a tabela usa `"row"`, que não quebra linha.

Decisões desta tarefa:
- **Cabeçalho da tabela**: fundo `bg-muted` opaco no lugar de `bg-muted/60`, texto `text-muted-foreground` (par `ink-faded`/`rule-soft`, medido).
- **Hover da linha**: `hover:bg-muted` opaco no lugar de `hover:bg-muted/40` (pares `ink`/`rule-soft` e `ink-faded`/`rule-soft`, medidos).
- **Ações**: numa linha só (`layout="row"`).
- **Telas de erro do `LibraryProvider`** ("Não foi possível abrir os dados" e o aviso de dados danificados): o conteúdo fica num painel `rounded-xl border bg-card p-6`, com o título em `font-title text-brand`.

- [ ] **Step 1: Escreva o teste que falha** em `ui/components/components.test.tsx`

```tsx
test("Notice anuncia o aviso e mostra a ação ao lado do texto", async () => {
  const onRetry = vi.fn();
  const { user } = setupUser(<Notice action={<Button onClick={onRetry}>Tentar de novo</Button>}>Não deu para salvar.</Notice>);
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("Não deu para salvar.");
  await user.click(within(alert).getByRole("button", { name: "Tentar de novo" }));
  expect(onRetry).toHaveBeenCalledOnce();
});
```

Use o jeito de montar e de criar `user` que `components.test.tsx` já usa (`render` + `userEvent.setup()`), sem criar helper novo se já houver um.

- [ ] **Step 2: Rode e veja falhar**

Run: `npx vitest run ui/components/components.test.tsx`
Expected: FAIL, porque `Notice` não existe.

- [ ] **Step 3: Implemente** `Notice` e as mudanças listadas em "Decisões". Nenhum texto muda.

- [ ] **Step 4: Rode e veja passar**

Run: `npm test`, `npm run typecheck`, `npm run lint`
Expected: PASS em tudo. Os testes que já procuram `role="alert"` (recusa do formulário, dados danificados, faixa de erro) passam sem mudança.

- [ ] **Step 5: Commit**

```bash
git add ui/components/Notice.tsx ui/components/components.test.tsx ui/components/TaskActions.tsx ui/views/tasks/TasksView.tsx ui/App.tsx ui/form/TaskDialog.tsx ui/library/LibraryProvider.tsx
git commit -m "feat(ui): visão Tarefas, avisos e telas de erro no estilo novo"
```

---

### Task 2: Spec principal, docs e E3 no app real (controlador)

**Files:**
- Modify: `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seção 5 e seção 13), `.agents/ui.md`, `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 9)

- [ ] **Step 1:** `npm run check` com exit 0.
- [ ] **Step 2:** Seção 5 do spec principal: o desenho e os itens da Recomendação descrevem o layout novo (bloco "Próxima tarefa" com "Em andamento" à direita e baralho; painéis Depois e Conhecimento extra; Editar e Excluir no menu ⋯), o item do formulário descreve a ordem nova e "Mais detalhes", e o item das ações da tabela diz que Editar e Excluir ficam no menu ⋯. Os detalhes de aparência continuam só no design novo, com o ponteiro que já existe.
- [ ] **Step 3:** `.agents/ui.md`: `Notice` na linha de `components/`, e o que mais a V4 tornou falso.
- [ ] **Step 4:** App real nos dois temas, critério por critério da E3 (seção 10 do spec principal): cadastrar pela interface o exemplo de segunda-feira (formulário, com pré-requisito e extra), conferir a ordem, os atributos, a herança com a origem, criar só com os obrigatórios, concluir a "Próxima tarefa" e ver a seguinte subir; na visão Tarefas, todos os atributos sem abrir nada, ordenar por coluna, combinar filtros, começar uma tarefa fora da recomendação e vê-la em "Em andamento", pausar e vê-la voltar à fila, concluir qualquer uma, e a coluna Fila igual à Recomendação. Screenshots conferidos; banco real devolvido.
- [ ] **Step 5:** Seção 9 do redesenho: marcar a V4 com evidência e linha datada em "Onde paramos"; seção 13 do spec principal com uma linha apontando para ela.
- [ ] **Step 6:** Commit `docs: V4 da interface concluída; redesenho fechado`.
