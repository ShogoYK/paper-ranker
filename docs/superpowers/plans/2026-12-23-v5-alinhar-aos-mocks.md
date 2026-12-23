# V5 — Alinhar o app aos mocks: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cada tela do app fica igual ao mock aprovado em `docs/superpowers/mocks/` (layout, textos, hierarquia), nos dois temas.

**Architecture:** só a camada React muda, mais um comando de leitura que expõe a estimativa do core ao formulário. Ranqueamento, banco e contrato do retrato não mudam. Cada tarefa é uma tela: teste vermelho pelo papel e texto, implementação, `npm run check`, screenshot do app real ao lado do PNG do mock nos dois temas, revisor frio com o PNG, commit.

**Tech Stack:** React 19, TypeScript, Tailwind 4, shadcn/Radix, TanStack Table, Vitest + Testing Library; Rust (`pr-core`, Tauri 2).

**Spec:** `docs/superpowers/specs/2026-12-22-ui-redesign-design.md` (seção 4 e 8). **Fonte da verdade visual:** `docs/superpowers/mocks/recomendacao.png`, `formulario.png`, `tarefas.png` e os HTML ao lado. Onde mock e texto divergem, vale o mock.

**Execução (decidida em 2026-12-23):** o usuário autorizou seguir sozinho, com commit e revisor frio ao fim de cada tarefa. Execução nativa nesta sessão; o revisor frio de cada tarefa recebe o spec, o PNG do mock, o diff e os screenshots do app real.

## Global Constraints

- Idioma da interface pt-BR; identificadores em inglês. Código sem comentários (`CLAUDE.md`).
- A UI só exibe o `Snapshot`; nenhuma regra de ranqueamento ou estimativa no TS (`.agents/ui.md`, "A regra").
- Cores só por tokens de `ui/styles.css`; cor nova de texto entra em `ui/theme/contrast.test.ts` (4,5:1 texto, 3:1 borda). Mudou token: atualize `docs/superpowers/mocks/mock.css`.
- 100% offline; a CSP `default-src 'self'` não ganha exceção.
- Largura do conteúdo ~1150 px (`max-w-[1150px]`, como `.page` do mock); screenshots a 1250 px de janela.
- Urgência continua 1, 3 e 5.
- `npm run check` com exit 0 e zero avisos ao fim de cada tarefa.
- Teste existente só muda onde o texto ou a estrutura muda de propósito, com o mock ou o spec dizendo isso.

## Review Focus

1. Estado salvo da visão Tarefas de antes da V5 (filtro `status`, ordenação por `queue` ou `status`, filtro `extra` com outro nome): o app abre e cai no padrão, sem erro — teste na Tarefa 6.
2. Linha com pré-requisito e notas: "depois de …" e as notas aparecem no mesmo texto cinza, cortado, sem empurrar etiquetas e atributos — teste na Tarefa 3.
3. Pré-requisitos só pelo teclado: digitar, Enter escolhe, Backspace com o campo vazio remove a última etiqueta, a própria tarefa nunca é oferecida — teste na Tarefa 5.
4. Desmarcar a Dificuldade clicando de novo e salvar grava `difficulty: null` — teste na Tarefa 4.
5. Título longo sem espaço (um DOI) nas linhas de uma altura e na tabela: corta com reticências e não alarga a tela — teste de classe/estrutura na Tarefa 3 e 6, conferência no app real.

---

### Task 1: Barra

**Files:**
- Modify: `ui/App.tsx`, `ui/components/ui/tabs.tsx`
- Test: `ui/App.test.tsx`

**Interfaces:** Produces `TabsList variant="segmented"` (a variante `line` sai, ninguém mais a usa).

- [x] **Step 0:** `git tag pre-v5` no commit atual.
- [x] **Step 1: Teste vermelho.** Em `App.test.tsx`, `test("the bar shows the PAPER RANKER wordmark with RANKER apart")`: o `heading` de nível 1 tem nome acessível "Paper Ranker" e contém um elemento com texto exato "Ranker" separado de "Paper" (`within(h1).getByText("Ranker")`). `test("the tabs are a segmented control")`: o `tablist` tem `data-variant="segmented"`.
- [x] **Step 2:** `npx vitest run ui/App.test.tsx` → FAIL.
- [x] **Step 3: Implementar.** `<h1>` em Inter (`font-sans`) negrito, `text-[13.5px] uppercase tracking-[0.22em] [word-spacing:0.45em]`, `Paper <span className="text-brand">Ranker</span>`. Abas: variante `segmented` em `tabsListVariants` = cápsula `bg-muted border rounded-[9px] p-[3px] gap-0.5`; gatilho ativo `bg-card text-foreground font-semibold shadow-sm`, inativo `text-muted-foreground font-medium`, `px-3.5`. Sem `after:` (sublinhado) nem `text-brand` no ativo. Contêiner `max-w-[1150px]`, barra com `gap-7`, linha `border-b` na cor `rule-soft`. ◐ e ⋯ como botões de ícone 34 px apagados.
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real.** Exemplo de segunda-feira com duas em andamento (Livro Y e Assunto X), 1250 px, Papel e Escuro; comparar com o topo de `recomendacao.png`.
- [x] **Step 6:** Revisor frio (PNG + diff + screenshots). Corrigir achados.
- [x] **Step 7:** Commit `feat(ui): barra com o nome em caixa-alta e abas segmentadas (V5)`.

### Task 2: Recomendação — bloco "Próxima tarefa" e em andamento

**Files:**
- Modify: `ui/views/recommendation/NextBlock.tsx`, `InProgressDeck.tsx`, `TaskSummary.tsx`, `ui/components/TaskActions.tsx`, `ui/components/taskMeta.ts` (novo), `ui/components/inheritance.ts`, `ui/views/RecommendationView.tsx`
- Test: `ui/views/RecommendationView.test.tsx`, `ui/components/components.test.tsx`, `ui/components/inheritance.test.ts`

**Interfaces:**
- Produces `TaskActions` prop `order?: "core" | "primaryFirst"` (padrão `core`); `primaryFirst` põe `complete` antes das outras ações, mantendo a ordem do core no resto.
- Produces `taskMeta(ranked, today): string[]` e `prerequisitesText(task, labelOf)` em `ui/components/taskMeta.ts` (o `TaskAttributes.tsx` sai na tarefa 3): `[tempo, "N pág.", "dif. N", prazo]` nessa ordem, só os preenchidos; prazo como `formatDeadline` sem "prazo:". Usada pelas tarefas 2 e 3.
- Produces `inheritanceNote` novo texto: mesma origem para tudo o que é herdado → `herdado de X`; origens diferentes → `U5 herdado de X · I5 herdado de Y`.

- [x] **Step 1: Testes vermelhos.**
  - `inheritance.test.ts`: `inheritanceNote(Artigo paralelo 1)` → `"herdado de Artigo 1"`; só urgência → `"herdado de Artigo 1"`; origens diferentes → `"U5 herdado de Artigo 1 · I5 herdado de Relatório mensal"`.
  - `RecommendationView.test.tsx`: na região "Próxima tarefa", os botões aparecem na ordem `Concluir “Artigo paralelo 1”`, `Começar “Artigo paralelo 1”`, `Mais ações para “Artigo paralelo 1”`; o texto de metadados é exatamente `~40min · 8 pág. · * herdado de Artigo 1`; o rótulo da seção é o heading "Próxima tarefa" (caixa-alta só por CSS). No cartão em andamento da frente (fixture `monday-two-started`): ordem `Pausar`, `Concluir`, ⋯; título é heading de nível 3.
  - `components.test.tsx`: o teste de herança passa a esperar `"herdado de Artigo 1"`.
- [x] **Step 2:** `npx vitest run ui/views ui/components` → FAIL nos novos.
- [x] **Step 3: Implementar.** Rótulos de seção ("Próxima tarefa", "Em andamento", "Depois", "Conhecimento extra"): componente `SectionLabel` em `ui/views/recommendation/SectionLabel.tsx` (`h2`, `text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground`), usado por `NextBlock`, `InProgressDeck` e `Panel`. Hero: título Fraunces 30 px semibold; linha com etiquetas + `meta` (`text-[12.5px] text-muted-foreground`, itens de `taskMeta` e, se houver herança, `* ${inheritanceNote}` como último item, unidos por " · "); notas inteiras `text-[13.5px]`; ações `order="primaryFirst"`. Bloco `rounded-xl px-[22px] py-[18px]`, grade `1fr 300px`, gap 22 px. Cartão em andamento: borda `graphite-rule`, fundo `graphite-raised` (`bg-card` dentro do `hero-surface`), título Fraunces 17 px, etiquetas pequenas (variante `size="sm"` de `Mark`: `h-5 text-[11.5px]`) + tempo numa linha, botões `size="xs"`-ish 28 px. Borda de trás como no mock (aba acima, recuada 8 px). "Concluídas (n)" com `▸`/`▾` e cor apagada.
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real** contra a metade de cima de `recomendacao.png`, nos dois temas.
- [x] **Step 6:** Revisor frio. Corrigir.
- [x] **Step 7:** Commit `feat(ui): bloco Próxima tarefa e cartão em andamento como no mock (V5)`.

### Task 3: Recomendação — linhas de uma altura

**Files:**
- Modify: `ui/views/recommendation/TaskRow.tsx`, `TaskSummary.tsx`, `Panel.tsx`, `ui/views/RecommendationView.tsx`
- Test: `ui/views/recommendation/TaskSummary.test.tsx`, `ui/views/RecommendationView.test.tsx`

**Interfaces:** Consumes `taskMeta`, `SectionLabel` (Tarefa 2). Produces `rowNote(ranked, prerequisiteLabel): string` em `TaskRow.tsx`: `"depois de A, B"` (rótulos de `prerequisiteLabelOf`) e as notas, unidos por " · ", vazio se nada.

- [x] **Step 1: Testes vermelhos.**
  - Linha "Artigo 1" (fixture `monday`, fila; ela tem pré-requisito e notas): número `2` (sem ponto), título, etiquetas U5 e I4, meta `~4h · 30 pág. · dif. 3 · sex 25/12`.
  - Review Focus 2: na mesma linha, o texto cinza é exatamente `depois de Artigo paralelo 1 · Ler com o caderno ao lado`, num só elemento com `title` igual ao texto inteiro e classe `truncate`; "Assunto X" (sem os dois) não tem esse elemento.
  - Review Focus 5: título da linha tem `truncate` e a linha tem `min-w-0` no texto; os atributos à direita `shrink-0`.
  - Ações: os botões de status e ⋯ ficam por cima da direita da linha (`data-row-actions`), escondidos com `opacity-0` (alcançáveis pelo Tab), e aparecem com `data-revealed="true"` (`useRowReveal`: mouse, foco ou toque); um toque em botões escondidos só os mostra. Em ponteiro principal grosso, botões e atributos ficam lado a lado.
- [x] **Step 2:** rodar → FAIL.
- [x] **Step 3: Implementar** a linha como `.row` do mock: `flex items-center gap-2.5 px-1 py-2 min-h-10 border-t border-(--rule-soft)` (primeira sem borda), número `w-[18px] text-right text-[12.5px] text-muted-foreground`, título Inter 500 `truncate`, nota `truncate flex-1 min-w-0 text-[12.5px] text-muted-foreground`, à direita etiquetas pequenas + meta. Hover: fundo `muted` arredondado 8 px. Herança na linha: só o `*` na etiqueta (nome acessível e `title` trazem a origem). Painéis: `rounded-xl border bg-card px-4 py-3.5`, grade `1.7fr 1fr` gap 16 px; sem extras, a fila ocupa tudo.
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real** contra a metade de baixo de `recomendacao.png` (com mouse sobre "Relatório mensal" por `Input.dispatchMouseEvent`), dois temas; DOI longo numa linha não cria rolagem lateral.
- [x] **Step 6:** Revisor frio. Corrigir.
- [x] **Step 7:** Commit `feat(ui): linhas de uma altura em Depois e Conhecimento extra (V5)`.

### Task 4: Formulário — campos, segmentos e estimativa

**Files:**
- Modify: `crates/pr-core/src/estimate.rs`, `crates/pr-core/src/lib.rs`, `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`, `ui/api/commands.ts`, `ui/form/TaskDialog.tsx`, `ui/form/SegmentedChoice.tsx`, `ui/form/FieldMark.tsx`, `ui/dialogs/DialogsProvider.tsx`
- Test: `crates/pr-core/tests/estimate.rs` (ou o arquivo de teste de estimativa existente), `src-tauri/tests/commands.rs` (o existente), `ui/form/TaskDialog.test.tsx`

**Interfaces:**
- Produces `pr_core::page_estimate(pages: u32, difficulty: Option<u8>) -> Result<u32, ValidationError>` (recusa 0 páginas e dificuldade fora de 1–3, como uma tarefa salva); `estimated_minutes` e ela usam a mesma conta privada `from_pages`.
- Produces comando Tauri `estimate_minutes(pages: u32, difficulty: Option<u8>) -> Result<u32, String>` (dificuldade fora de 1–3 → a mensagem de validação do core) e `commands.estimateMinutes(pages, difficulty)`.
- Produces `SegmentedChoice` prop `deselectable?: boolean`.

- [x] **Step 1: Testes vermelhos (Rust).** `page_estimate(8, Some(2)) == Ok(40)`, `(8, None) == Ok(40)`, `(10, Some(3)) == Ok(80)`, `(u32::MAX, Some(3))` satura; `(8, Some(7))` e `(0, …)` recusam. Comando pelo IPC: `estimate_minutes { pages: 8, difficulty: 2 }` → `40`; `difficulty: 7` → erro com a mensagem do core.
- [x] **Step 2:** `cargo test` → FAIL.
- [x] **Step 3:** Implementar no core e no `src-tauri`; registrar em `with_commands`.
- [x] **Step 4: Testes vermelhos (UI)**, em `TaskDialog.test.tsx`:
  - sem subtítulo (nenhum texto "Só título, urgência e importância são obrigatórios.");
  - placeholders: Título `Ex.: Ler artigo do Foucault`, Notas `O que lembrar sobre esta tarefa`, Prazo `dd/mm/aaaa`;
  - "Conhecimento extra" com a dica `fora da fila principal` como descrição acessível do checkbox;
  - segmentos mostram só o número (nenhum texto visível "urgente imediato"), mas o rádio `5 · urgente imediato` existe; Importância rádios `1`…`5`; Dificuldade sem "—" nem "Sem dificuldade": rádios `1 · simples ou conhecido`, `2 · normal`, `3 · denso ou novo`;
  - Review Focus 4: editar Artigo 1 (dificuldade 3), clicar no rádio 3 de novo → nenhum marcado; Salvar envia `difficulty: null`. Com teclado: Espaço no rádio escolhido também desmarca;
  - "Tempo estimado" (rótulo sem "(min)"): com Páginas `8` e Dificuldade `2`, o placeholder vira `~40min (pelas páginas)` vindo de `estimate_minutes` (handler do IPC devolve 40; `calls` registra `{ pages: 8, difficulty: 2 }`); sem páginas, placeholder `em minutos`; o exemplo só depende de Páginas e Dificuldade (com minutos digitados o placeholder nem aparece, então não há o que evitar);
  - editar não tem botão "Excluir" (o mock não tem; Excluir fica no menu ⋯).
- [x] **Step 5:** `npx vitest run ui/form` → FAIL.
- [x] **Step 6: Implementar.** Título do diálogo Fraunces 22 px semibold, sem `DialogDescription` visível (o Radix exige descrição ou `aria-describedby={undefined}`; use o segundo). Rótulos `text-[13px] font-semibold`, `*` em `text-destructive`. Campos `bg-background rounded-lg min-h-9`. Segmentos como `.seg`: grade de colunas iguais, borda, fundo `background`, escolhido `bg-foreground text-card` (não lavanda), `deselectable` na Dificuldade (clique ou Espaço no escolhido chama `onChange("")`). A estimativa: `useEffect` sobre `pages`/`difficulty` válidos que chama `commands.estimateMinutes` e guarda o número; placeholder `${formatMinutes(n)} (pelas páginas)`. Prazo: continua `<input type="date">`; o WebView2 mostra `dd/mm/aaaa` com `--lang=pt-BR` em `app.windows[0].additionalBrowserArgs` do `tauri.conf.json`, somado aos argumentos padrão do Tauri (`--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection`). Remover o botão e o fluxo "Excluir a partir do editor" do `TaskDialog` e do `DialogsProvider` (testes que o cobrem saem junto, com este motivo).
- [x] **Step 7:** `npm run check` → exit 0.
- [x] **Step 8: App real** (com `--lang=pt-BR` também em `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`): os três estados de `formulario.png` nos dois temas; o campo Prazo mostra `dd/mm/aaaa`.
- [x] **Step 9:** Revisor frio. Corrigir.
- [x] **Step 10:** Commit `feat(ui): campos do formulário como no mock, com a estimativa do core (V5)`.

### Task 5: Formulário — pré-requisitos e "Mais detalhes"

**Files:**
- Modify: `ui/form/PrerequisitePicker.tsx`, `ui/form/MoreDetails.tsx`, `ui/form/details.ts`, `ui/form/TaskDialog.tsx`
- Test: `ui/form/TaskDialog.test.tsx`, `ui/form/details.test.ts`

**Interfaces:** Produces `PrerequisitePicker` com as props `inputId` (o `id` que o `<label>` "Pré-requisitos" do `Field` aponta), `candidates`, `chosen`, `labelOf`, `onChange` e um `combobox` "Pré-requisitos"; `detailsSummary` passa a devolver `"dificuldade, páginas, tempo, prazo"` quando nada está preenchido (`DETAILS_PLACEHOLDER`).

- [x] **Step 1: Testes vermelhos.**
  - Não existe botão "Adicionar pré-requisito"; existe `combobox` de nome "Pré-requisitos" com placeholder `Buscar tarefa…`.
  - Review Focus 3: digitar `relat` mostra a opção "Relatório mensal"; Enter escolhe; vira etiqueta com botão `Remover “Relatório mensal”`; Backspace com o campo vazio remove a última etiqueta; ao editar Artigo 1, "Artigo 1" nunca é opção; uma tarefa já escolhida some das opções; setas navegam as opções (`aria-activedescendant`).
  - Ciclo continua recusado pelo core (handler lança a mensagem do core; o aviso aparece).
  - `details.test.ts`: vazio → `"dificuldade, páginas, tempo, prazo"`; o cabeçalho fechado e vazio mostra `Mais detalhes · dificuldade, páginas, tempo, prazo`; aberto mostra só `Mais detalhes`.
  - Aberta, a ordem no DOM é Dificuldade, Páginas, Tempo estimado, Prazo.
- [x] **Step 2:** rodar → FAIL.
- [x] **Step 3: Implementar.** Picker: contêiner com aparência de campo (`.inp`), etiquetas `.chip` com ✕ e um `<input role="combobox" aria-expanded aria-controls aria-autocomplete="list">` dentro; lista `role="listbox"` logo abaixo (Popover ancorado no contêiner, sem roubar o foco) com as opções que combinam por `normalizeForSearch`; reaproveite `cmdk` só se ele aceitar o input fora da lista sem truque; senão, listbox própria. "Mais detalhes": seta ▸/▾ em texto, cabeçalho com `border-t border-(--rule-soft) pt-3`, caixa `bg-background border-(--rule-soft) rounded-[10px]` com duas grades: `1fr 5.5em` (Dificuldade, Páginas centralizado) e `1fr 1fr` (Tempo estimado, Prazo).
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real**: estados 2 e 3 de `formulario.png` nos dois temas; escolher e remover pré-requisito só pelo teclado.
- [x] **Step 6:** Revisor frio. Corrigir.
- [x] **Step 7:** Commit `feat(ui): busca de pré-requisitos com etiquetas e Mais detalhes em duas linhas (V5)`.

### Task 6: Visão Tarefas

**Files:**
- Modify: `ui/views/tasks/columns.tsx`, `FilterBar.tsx`, `filters.ts`, `viewState.ts`, `TasksView.tsx`
- Test: `ui/views/tasks/TasksView.test.tsx`, `ui/views/tasks/viewState.test.ts`

**Interfaces:** `TaskFilters` fica `{ urgency, importance, tag }` (`tag: "all" | "only" | "none"`); `SORTABLE_COLUMNS` = `title, urgency, importance, tag, pages, difficulty, time, deadline`; estado salvo `version: 2`.

- [x] **Step 1: Testes vermelhos.**
  - Cabeçalhos exatamente `Título, Urg, Imp, Tag, Pág, Dif., Tempo, Prazo, Pré-requisitos` e uma coluna final sem texto (nome acessível "Ações", visualmente oculto); sem Fila nem Status.
  - Concluídas nunca aparecem (fixture `monday-next-done`: "Artigo paralelo 1" e "Fichamento antigo" fora da tabela); em andamento aparecem sem marca de status.
  - Filtros: botões `Urgência`, `Importância`, `Tag`; não existe filtro Status; com urgência 1 e 5 marcadas, o botão mostra o contador `2` (nome acessível `Urgência, 2 marcados`); filtro Tag "Só extras" → só Curiosidade Foucault.
  - Review Focus 1 (`viewState.test.ts`): `{version:1, sorting:[{id:"queue",desc:false}], filters:{status:["done"], extra:"only"}}` → padrão; `{version:2, sorting:[{id:"status",desc:true}], filters:{tag:"only"}}` → ordenação vazia, `tag: "only"`.
  - Título é botão em Inter (sem `font-title`), com `truncate`; Review Focus 5: título-DOI não muda a largura da tabela (classe `truncate` e `max-w` na célula).
  - Seta de ordenação em lavanda (`text-brand`).
- [x] **Step 2:** rodar → FAIL.
- [x] **Step 3: Implementar.** Tabela como `.tbl`: cabeçalho caixa-alta 11 px `tracking-[0.1em]` apagado com borda `rule`, linhas 44 px, borda `rule-soft`, hover `bg-muted` arredondado; painel `rounded-xl border bg-card px-2.5 py-1.5`. Coluna de ações `w-[230px] text-right`, conteúdo com `opacity-0` até `data-revealed="true"` (`useRowReveal`) ou menu aberto, e sempre visível com `data-layout="touch"`. Filtros como `.chipf` (borda, `bg-card`, ▾; ativo com borda `foreground` e contador em pílula `bg-foreground text-card`); busca `w-[260px]` com ⌕ à esquerda. `matchesFilters` sem status e `allTasks` sem `done` na tabela (filtrar `status !== "done"` em `TasksView`).
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real** contra a tabela de `tarefas.png` (ordenado por Imp ↓, mouse sobre Artigo 1), dois temas, 1250 px sem rolagem lateral, também com um DOI.
- [x] **Step 6:** Revisor frio. Corrigir.
- [x] **Step 7:** Commit `feat(ui): visão Tarefas sem Fila e Status, filtros em pílulas e Tag (V5)`.

### Task 7: Diálogos de confirmação

**Files:**
- Modify: `ui/components/ui/alert-dialog.tsx`, `ui/components/ConfirmDelete.tsx`, `ui/backup/ConfirmImport.tsx`, `ui/format.ts`
- Test: `ui/components/components.test.tsx`, `ui/backup/BackupMenu.test.tsx`, `ui/format.test.ts`

- [x] **Step 1: Testes vermelhos.** Título do alerta com `font-title`; texto da importação exatamente `Backup de 22/12/2026 18:40, com 7 tarefas. Ele substitui todos os dados atuais (6 tarefas).` (o mock não tem "às"; `formatDateTime` muda e seus testes junto); botões Cancelar e `Excluir`/`Substituir dados` com variante destrutiva.
- [x] **Step 2:** rodar → FAIL.
- [x] **Step 3: Implementar** `.adlg`: largura 440 px, `rounded-[14px] border bg-card`, título Fraunces 20 px semibold, parágrafo apagado, a frase "Antes, o app guarda…" na cor do texto, rodapé à direita.
- [x] **Step 4:** `npm run check` → exit 0.
- [x] **Step 5: App real** contra os diálogos de `tarefas.png`, dois temas. (Excluir conferido no app real; Importar só abre depois do diálogo nativo de arquivo, que o CDP não alcança: conferido pelos testes.)
- [x] **Step 6:** Revisor frio. Corrigir.
- [x] **Step 7:** Commit `feat(ui): diálogos de confirmação como no mock (V5)`.

### Task 8: Fechamento da V5

- [x] **Step 1:** `.agents/ui.md` atualizado (abas segmentadas, linhas de uma altura, busca de pré-requisitos, comando `estimate_minutes`, `--lang=pt-BR`, estado salvo v2, Excluir só no menu ⋯); seção 4 do design sem o que o mock já mostra.
- [x] **Step 2:** Critérios da E3 no app real com o exemplo de segunda-feira cadastrado pelo formulário, nos dois temas; banco real guardado antes e devolvido.
- [x] **Step 3:** Revisor frio da V5 inteira (spec, DoD da seção 8, os três PNGs, `git diff pre-v5..HEAD`, screenshots). Corrigir.
- [x] **Step 4:** `npm run bundle`; instalador novo gerado.
- [x] **Step 5:** Marcar a V5 na seção 9 do design, linha datada em "Onde paramos" dos dois specs, commit `docs: V5 concluída`.
