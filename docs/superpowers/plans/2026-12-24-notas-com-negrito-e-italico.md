# Plano — Notas com negrito e itálico

**Spec (autoridade):** `docs/superpowers/specs/2026-12-24-notas-com-negrito-e-italico-design.md` (aprovado em 2026-12-24).
**Mock aprovado:** `docs/superpowers/mocks/formulario.html` / `formulario.png` (barra "B" em letra + ícone `Italic` do lucide).

## Global Constraints

- Regras do projeto em `CLAUDE.md`: código autoexplicativo **sem comentários**; fonte única da verdade; testes exercitam comportamento real pela interface pública e nunca são afrouxados para ficar verdes; interface e docs em pt-BR, identificadores em inglês; 100% offline (sem rede, sem CDN).
- Regras da UI em `.agents/ui.md` (contrato por fixtures geradas pelo core, testes por papel e texto, mocks como fonte da verdade da aparência). Regras de build e gate em `.agents/build-and-test.md`.
- Gate de cada tarefa: `npm run check` com exit 0 e zero avisos.
- TDD: teste vermelho primeiro (registrar a saída), depois o código.
- Core, banco, migrações e formato do backup **não mudam**: `notes` continua `String`.
- Formato guardado (spec, seção 5): `**` alterna negrito, `*` alterna itálico, `**` tem prioridade na leitura (`***` = `**` + `*`); `\*` = asterisco literal, `\\` = barra literal, `\` antes de outro caractere fica como está; `\n` separa linhas e toda formatação fecha no fim da linha; ao gravar, forma canônica (marcador só onde a formatação muda, nada em trecho vazio, fechado no fim de cada linha, `*` e `\` escapados).
- Exibição: `<strong>` e `<em>` gerados como elementos React; nenhum HTML vindo do texto é interpretado.
- Commits em pt-BR no estilo do repo (`feat(ui): …`, `test: …`), terminando com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Task 1: Módulo de formato das notas

Arquivos: `ui/notes/format.ts` e `ui/notes/format.test.ts` (novos).

- Tipos: `NoteSpan = { text: string; bold: boolean; italic: boolean }`, `NoteLine = NoteSpan[]`.
- `parseNotes(text: string): NoteLine[]` — lê o texto guardado em linhas de trechos, juntando trechos vizinhos com a mesma formatação e sem trechos vazios. Texto vazio → `[]`... decisão do implementador entre `[]` e `[[]]`, desde que `serializeNotes(parseNotes(""))` seja `""` e linhas em branco no meio sejam preservadas.
- `serializeNotes(lines: NoteLine[]): string` — forma canônica.
- `plainNotes(text: string): string` — o texto sem marcadores nem escapes, linhas separadas por `\n`.
- Testes de tabela: só texto; negrito; itálico; os dois no mesmo trecho; negrito com itálico dentro (`**a *b* c**`); `***x***`; asterisco e barra literais (`\*`, `\\`, `\x` fica `\x`); marcador sem fechar fecha no fim da linha; marcador aberto não atravessa `\n`; linhas em branco preservadas; ida e volta `serializeNotes(parseNotes(t)) === t` para textos canônicos e `parseNotes(serializeNotes(l))` igual a `l` para linhas normalizadas; não canônico vira canônico (ex.: `**a****b**` → `**ab**`); `plainNotes`.
- Sem dependências novas.

## Task 2: Notas formatadas na Recomendação

Arquivos prováveis: `ui/notes/FormattedNotes.tsx` (novo), `ui/views/recommendation/TaskSummary.tsx`, `ui/views/recommendation/TaskRow.tsx`, testes ao lado, `crates/pr-core/tests/ui_contract.rs` e `ui/fixtures/*.json` (regeradas com `UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract`).

- `FormattedNotes` recebe o texto guardado e desenha os trechos de `parseNotes` com `<strong>` / `<em>`; linhas viram quebras.
- `TaskSummary` (bloco "Próxima tarefa" e cartão em andamento): notas inteiras formatadas; mantém `aria-label="Notas"`, `whitespace-pre-line` e o teste de "sem tooltip".
- `TaskRow`: a nota da linha é pré-requisitos + " · " + nota formatada, numa linha cortada com reticências (como hoje). O `title` usa `plainNotes` (sem asteriscos). `rowNote` deixa de concatenar o texto cru; separar o que for texto puro (title) do que for formatado (conteúdo).
- No exemplo de segunda-feira do `ui_contract.rs`, dar a uma nota marcadores reais (ex.: a nota da tarefa em andamento ou de "Curiosidade Foucault": `Ler com **calma**; comparar com *Vigiar e punir*`), regerar as fixtures e ajustar os testes que conferem esse texto.
- Testes pela tela: `strong`/`em` nos trechos certos no bloco, no cartão e na linha; `title` da linha sem marcadores; texto com `<b>` literal aparece como texto, não como HTML.

## Task 3: Editor de notas no formulário

Arquivos prováveis: `ui/notes/NotesEditor.tsx` (novo), `ui/notes/NotesEditor.test.tsx` ou testes em `ui/form/TaskDialog.test.tsx`, `ui/form/TaskDialog.tsx`, `package.json`.

- Instalar Tiptap (versão estável atual): `@tiptap/react`, `@tiptap/pm` e as extensões mínimas — documento, parágrafo, texto, negrito, itálico, histórico (undo/redo), placeholder. Sem `HardBreak` (Shift+Enter = Enter), sem regras de digitação do Markdown (input rules/paste rules de `**`), sem outras marcas ou nós.
- Conversão entre o documento do Tiptap e o texto guardado usa **só** `parseNotes`/`serializeNotes` da Task 1 (cada parágrafo = uma linha; marcas `bold`/`italic`).
- Colar: o schema só tem parágrafo, texto, negrito e itálico, então colar HTML descarta títulos, listas, links, cores e imagens, mantendo o texto. Conferir com teste.
- Barra conforme o mock: dois botões de 24×22 px dentro da borda, no topo, separados do texto por uma linha fina; "B" em letra em negrito e o ícone `Italic` do `lucide-react`; nomes acessíveis "Negrito" e "Itálico"; `aria-pressed` quando o cursor/seleção está nessa formatação. Atalhos Ctrl+B / Ctrl+I (Cmd no macOS) vêm do Tiptap.
- O editor tem papel de caixa de texto com várias linhas (`role="textbox"`, `aria-multiline="true"`) e nome acessível "Notas" (ligado ao rótulo do campo); placeholder "O que lembrar sobre esta tarefa"; aparência do `Textarea` atual (borda, foco, altura mínima, cresce com o texto). Ordem de Tab: Notas → Artigo (os botões da barra podem ficar fora do Tab com `tabIndex=-1`, decisão do implementador, registrada no relatório).
- `TaskDialog` troca o `Textarea` pelo `NotesEditor`; `FormValues.notes` continua string com marcadores; o resto do formulário não muda.
- Testes: criar tarefa com texto formatado envia a string com marcadores; editar abre com `strong`/`em` no editor; botões e Ctrl+B/Ctrl+I aplicam a formatação; `aria-pressed`; colar HTML com `<h1>`, `<a>` e `<b>` guarda só texto + negrito. Se o jsdom não suportar seleção/teclado do ProseMirror num caso, registrar no relatório qual caso ficou para conferência no app real — sem afrouxar asserções dos demais.
- `node scripts/check-offline-bundle.mjs dist` continua passando (faz parte do `npm run check`).

## Task 4: Mock da Recomendação e docs

Arquivos: `docs/superpowers/mocks/recomendacao.html` e `recomendacao.png`, `.agents/ui.md`, `docs/superpowers/specs/2026-12-19-paper-ranker-design.md` (seções 3 e 5).

- `recomendacao.html`: nas notas de exemplo do bloco "Próxima tarefa", do cartão em andamento e de uma linha cortada, usar o mesmo texto com marcadores da fixture da Task 2, desenhado com `<b>`/`<i>`; nos dois temas. Regerar `recomendacao.png` no mesmo tamanho do atual com Edge headless (`msedge --headless --hide-scrollbars --window-size=<largura>,<altura> --screenshot=...`).
- `.agents/ui.md`: o módulo `ui/notes/` (formato, `FormattedNotes`, `NotesEditor`), a regra de que só ele conhece o formato, e como testar o editor.
- Spec principal: linha de Notas na tabela da seção 3 (texto com negrito e itálico, guardado com marcadores) e seção 5 (notas aparecem formatadas).
