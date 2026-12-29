# Interface (`ui/`)

React 19 + TypeScript + Vite, Tailwind 4 e componentes shadcn/ui (Radix) copiados em `ui/components/ui/`. O que a tela mostra está no spec, seção 5.

## A regra

A UI só exibe o `Snapshot` que os comandos devolvem. Fila, posição (`queuePosition`), valores efetivos, origem da herança, em qual seção cada tarefa está e quais ações de status ela permite (`actions`) vêm do core. A UI formata (tempo, prazo), filtra e ordena **a tabela** pela coluna escolhida, e mais nada. A única reordenação de botões é de apresentação: no bloco "Próxima tarefa", `TaskActions order="primaryFirst"` põe primeiro a ação principal (a de variante `default`, Concluir), entre as que o core permitiu; no resto, vale a ordem de `actions`. Validação também é do core: a UI só converte texto em número ou data (`ui/form/draft.ts`), recusando o que não cabe no tipo do contrato (número acima de u32, ano com mais de 4 dígitos, tempo fora de `hh:mm`), e mostra a mensagem que o comando devolveu. Os níveis de urgência, importância e dificuldade ficam numa lista só, em `api/types.ts`.

## Chamadas ao core

- `api/commands.ts` tem um wrapper de `invoke` por comando. É ali que toda recusa vira `CommandError`, inclusive o texto puro das recusas do próprio Tauri.
- No `LibraryProvider` (`library/`), os comandos que devolvem um retrato passam por uma fila: um por vez, na ordem em que foram pedidos, e nenhum é descartado. A única fusão é a repetição (mesmo comando, mesmos argumentos) do último que ainda está na fila, que devolve o mesmo resultado sem chamar o core de novo: duplo clique, ou Enter seguido de sair do campo. `busy` vale do primeiro pedido até a fila esvaziar.
- `save`, `importBackup` e os comandos de tag devolvem `Outcome` (`done`, com o retrato, ou `failed`, com a recusa), para quem chamou saber quando fechar ou achar a tag criada. As ações de tarefa levam a recusa ao aviso do app (`Notice`), que o sucesso de uma ação já na fila quando ela chegou não apaga.

## Contrato com o core

Os testes da UI nunca escrevem um retrato à mão, e os arquivos de `ui/fixtures/` nunca são editados à mão. `crates/pr-core/tests/ui_contract.rs` monta o exemplo de segunda-feira com IDs e horários fixos e compara o JSON do `snapshot()` com `ui/fixtures/*.json`. Se a serialização mudar, esse teste fica vermelho. Do lado TS, `snapshotFromJson` faz o `tsc` conferir a forma de cada fixture contra `ui/api/types.ts` e confere os status em tempo de execução.

Nas fixtures, os artigos saem de `ui_contract.rs`: em `monday.json`, um PDF (Artigo 1), um link (Artigo paralelo 1) e um EPUB (Curiosidade Foucault); em `monday-two-started.json`, também um DOCX numa tarefa em andamento.

Regerar (só quando o contrato mudou de propósito, nunca para deixar um teste verde):

```
UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract
```

## Estado salvo

A visão Tarefas guarda a ordenação e os filtros em `localStorage`, na chave `paper-ranker:tasks-view`, no formato `{ version: 3, sorting, filters }`, com `filters = { urgency, importance, extra, tags, tagMode }`. A busca não é guardada. Ao ler, entradas inválidas são descartadas uma a uma, IDs de tags que o retrato não tem saem (`loadViewState(storage, knownTags)`), e uma versão desconhecida volta ao padrão. Durante a sessão, um retrato sem uma tag marcada a tira do filtro (`withoutUnknownTags`). A conversão da versão 2 está no design das tags, seção 6. Ao mudar o formato, suba a versão em `viewState.ts`.

## Detalhes que já morderam

- **Prazo:** nunca use `new Date("AAAA-MM-DD")`, que é meia-noite UTC e no Brasil vira o dia anterior. `formatDeadline` monta a data local a partir das partes. Os testes rodam com `TZ=America/Sao_Paulo`.
- **Campo de data:** o `<input type="date">` aceita ano com mais de 4 dígitos; `toDraft` recusa antes de enviar. O formato `dd/mm/aaaa` vem do idioma do WebView2: `--lang=pt-BR` em `app.windows[0].additionalBrowserArgs` do `tauri.conf.json`, junto com os argumentos padrão do Tauri, que essa chave substitui.
- **Confirmação do Radix:** o `AlertDialogAction` também dispara `onOpenChange(false)`, o mesmo sinal do Cancelar. Para Excluir não disparar também o `onCancel`, o botão de confirmar do `ConfirmDialog` chama `preventDefault()`, e quem fecha o diálogo é o estado de quem o abriu.
- **Lint:** `react-hooks/incompatible-library` está desligado porque o projeto não usa o React Compiler e a regra só avisa sobre o `useReactTable`.
- **Fonte:** Fraunces (títulos, `font-title`) e Inter (resto, `font-sans`) entram no bundle pelos pacotes `@fontsource-variable/*`, importados em `main.tsx` (a Inter também no itálico, usado pelas notas). Nada vem da rede; o gate confere isso no build.
- **Fim de linha:** os arquivos são LF (`.gitattributes`). Um script Python no Windows que escreve em modo texto gera CRLF; use `newline=""`.

## Tema

- Cores só em `styles.css`: o bloco `:root` é o Papel e o `.dark` é o Escuro, com os mesmos nomes de variável. O `@theme inline` as mapeia para os tokens do Tailwind (`primary` = lavanda, `brand`, `urgency-*`, `importance-*` e seus `*-foreground`). Componente nenhum usa cor fixa nem classe `dark:` própria.
- O bloco escuro (contêiner sem papel de região, com as regiões irmãs "Próxima tarefa" e "Em andamento" dentro) usa a classe `hero-surface`, que troca `--paper`, `--sheet`, `--ink`, `--ink-faded`, `--rule`, `--rule-soft` e `--lavender-text` pelas versões `--graphite-*`. Assim `bg-card`, `text-muted-foreground`, `border`, `ring` e `text-brand` ficam legíveis dentro dele sem classe nova. Lá dentro, `--badge-edge` desenha a borda das etiquetas, cuja cor de fundo pode coincidir com a do bloco; fora dele ela é transparente.
- `@custom-variant dark` faz o `dark:` do Tailwind obedecer à classe `dark` no `<html>`, e não ao `prefers-color-scheme`.
- `ui/theme/theme.ts` decide o tema: a escolha salva em `localStorage` (`paper-ranker:theme`, `"light"` ou `"dark"`; outro valor é ignorado) ou, sem ela, o Windows. `mountApp` (`ui/mount.tsx`, chamado por `main.tsx`) roda o `bootTheme` antes do `createRoot`, para a tela não abrir no tema errado; `mount.test.tsx` protege isso. O `ThemeToggle` lê o tema da classe do `<html>`, acompanha o Windows enquanto não há escolha e, depois do primeiro clique, salva e para de acompanhar.
- `ui/theme/contrast.test.ts` lê o `styles.css` e mede cada par de texto (4,5:1) e a borda de controle (3:1) nos dois temas. Ele também mede o texto do botão principal com o hover a 90% (sobre o papel, a folha e o bloco escuro), e o do destrutivo sobre o papel e a folha, e recusa anel de foco ou contorno de marcação com opacidade (`ring-ring/50`, `outline-foreground/50`), que derrubam o contraste. Cor nova de texto entra nos pares desse teste, inclusive as combinações que só existem dentro do bloco escuro (texto apagado ou lavanda sobre o hover `graphite-soft`). O teste mede só cores; não lê o fonte dos componentes para saber quais classes eles usam.

## Formulário

Campos, textos e comportamento: seção 4.5 do design do redesenho. Aqui fica só o que o código precisa saber.

- Os campos de "Mais detalhes" ficam sempre montados e só levam `hidden` com a seção fechada: desmontar perderia o `validity.badInput` de uma data digitada pela metade. Quando `toDraft` aponta erro num campo de `DETAIL_FIELDS`, a seção abre.
- O `*` dos obrigatórios fica fora do nome acessível (`aria-hidden`, fora do `<label>`); o campo leva `required`. Nos segmentos, o rádio leva o nome "nível · significado" e o texto visível é só o número (`aria-hidden`). A Dificuldade (`deselectable`) grava `null` ao desmarcar; o React não dispara `onChange` num rádio já marcado, por isso quem desmarca é o `onClick`, e o `onKeyDown` do Espaço: no WebView2 (Chromium), Espaço num rádio já marcado não gera clique, ao contrário do jsdom (visto no app real).
- Salvar é uma chamada só. Recusa com `field` aparece embaixo do campo (`FORM_FIELD_OF`, em `TaskForm`, traduz o campo do rascunho para o do formulário, e um campo de `DETAIL_FIELDS` abre a seção); sem `field` (ou com um que o formulário não tem), no `Notice` do formulário.
- Enquanto o salvar está em curso o formulário não fecha: Cancelar fica desabilitado e Esc ou clique fora são ignorados (`useDismissHold`, de `TaskDialogFrame`), para nenhuma gravação chegar depois de fechado.
- Pré-requisitos (`PrerequisitePicker`, só tarefas ativas: `openTasks`) e Tags (`TagPicker`) usam o mesmo combobox próprio, `ChipCombobox` (padrão ARIA 1.2), não o cmdk: o foco fica sempre no campo, e a opção ativa é apontada por `aria-activedescendant`. A lista é um Popover do Radix ancorado no campo (`onOpenAutoFocus` cancelado; clique no campo não conta como clique fora). Enter escolhe sem enviar o formulário, e Esc com a lista aberta fecha só a lista. As opções usam `onMouseDown` com `preventDefault` para o clique não tirar o foco do campo.
- "+ Criar tag “…”" entra como última opção quando `tagByName` não acha o texto (nem a Extra, que só se marca pela caixa). Criar chama `create_tag` com `nextTagColor` (`tags/tagColors.ts`: a cor menos usada entre as tags do usuário, empate pela ordem) e põe no campo a tag achada no retrato devolvido. `sameTagName` compara com `sensitivity: "accent"`: ignora maiúsculas e não acentos, como o `to_lowercase` do core.

## Notas

Formato e comportamento: design das notas (`docs/superpowers/specs/2026-12-24-notas-com-negrito-e-italico-design.md`).

- `notes/format.ts` é o único lugar que conhece o formato guardado: `parseNotes`, `serializeNotes` e `plainNotes`. `FormattedNotes` desenha a nota no bloco, no cartão e nas linhas.
- `NotesEditor` é o editor Tiptap do formulário, e `editorDoc.ts` converte entre o texto guardado e o documento. É o esquema restrito que descarta o resto do que se cola. No HTML colado, `<br>` separa linhas (`paste.ts`), porque o esquema não tem quebra de linha suave.
- O editor não é controlado (`defaultValue`), e uma nota salva sem ser tocada é reenviada como está guardada: um texto fora da forma canônica só a ganha quando editado.
- Os botões da barra ficam fora da ordem de Tab; pelo teclado, Ctrl+B e Ctrl+I. A caixa não é um controle de formulário, então `htmlFor` não a foca: o clique no rótulo "Notas" foca o editor por `NotesEditorHandle`.
- O jsdom não tem geometria: `setupTests.ts` traz `getClientRects`, `getBoundingClientRect` e `elementFromPoint` para o ProseMirror. Seleção parcial (mouse ou Shift+setas) não é dirigível nele; confira no app real. Nos testes, a seleção é com Ctrl+A e a colagem com `fireEvent.paste`.

## Recomendação

Layout e comportamento: seção 4.4 do design do redesenho.

- A ordem do baralho de tarefas em andamento é só da sessão: `deck.ts` (`reconcileDeck`, `bringToFront`) a calcula a partir de `inProgress` do core, e ela não é salva. Ela vive no `DeckProvider`, acima das abas, porque o Radix desmonta a aba inativa e a ordem não pode se perder ao ir para Tarefas e voltar. A reconciliação acontece durante a render do provider, sem efeito, para não aparecer um quadro com a carta da frente antiga.
- A borda que traz uma tarefa para a frente sai do DOM ao ser usada; o foco vai para o cartão da frente (`tabIndex={-1}`, nomeado pelo título), e não para o `body`.
- Linhas de Depois, Conhecimento extra e Concluídas são `TaskRow`: o texto cinza é `rowNote`, os atributos são `taskMeta` (a mesma fonte do bloco e do cartão) e os botões (`data-row-actions`) aparecem quando a linha tem `data-revealed="true"`.
- Quem decide `data-revealed` é `useRowReveal` (`components/`), não o `:hover` do CSS: mouse ou caneta sobre a linha, foco de teclado dentro dela, um toque, ou o menu ⋯ dela aberto. O menu avisa a linha pelo contexto `RowMenuOpenChange`, que a linha fornece em volta dos botões; com isso a linha inteira fica acesa com o menu aberto, mesmo sem `pointerleave` (o Radix bloqueia o ponteiro fora do menu). O foco só conta se estiver no DOM da própria linha (o menu fica num portal, e o React borbulha o foco dele até a linha) e se a última entrada foi o teclado: ao fechar o menu com clique fora, o Radix devolve o foco ao ⋯, e esse foco não acende a linha; com Esc, acende. A última entrada vem de `keydown` e `pointerdown` no documento, e não de `:focus-visible`, porque o jsdom erra essa pseudo-classe quando o Tab passa de um botão para outro. O toque não pode acionar um botão invisível: num notebook com tela de toque, o Chrome aplica o `:hover` antes do clique, e um toque na etiqueta concluía a tarefa (visto no app real). Por isso, um toque em botões ainda escondidos só os mostra (o clique é engolido na captura, e o `pointerdown` não chega ao ⋯ do Radix, que abre no `pointerdown`); o toque seguinte age, e tocar fora da linha esconde de novo. Com o ponteiro principal grosso (um tablet), o hook marca a linha com `data-layout="touch"`: botões e atributos ficam lado a lado, sempre visíveis, e o primeiro toque já age; nos outros casos, `data-layout="overlay"`. O hook é a única fonte dessa decisão (`COARSE_POINTER_QUERY`, `(pointer: coarse)`), e o CSS só segue `data-layout`. Ele usa o ponteiro principal, não `any-pointer`: neste notebook com tela de toque, `any-pointer: coarse` é verdadeiro e mostraria os botões sempre, fora do mock. Uma caneta conta como ponteiro que paira; numa caneta que não paira, o `pointerenter` chega junto com o contato, e um toque de caneta pode mostrar e apertar no mesmo gesto (aceito). Nos testes, `setPrimaryPointerCoarse` (`test/media.ts`) simula o tablet.
- Tags nas linhas (`data-row-tags`; regras: design das tags, seção 6): `hideExtra` tira a Extra no painel Conhecimento extra, e a cor do texto de cada pílula é `readableTextOn`, coberta pelo teste de contraste.
- As etiquetas são `role="img"` com o nome "Urgência 5, herdada de Artigo 1": sem papel, leitores de tela ignoram o `aria-label` de um `span` e leriam só "U5*", e numa linha a origem da herança só aparece nesse nome e na dica.

## Artigo

Regras: `docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md`. `components/ArticleLink.tsx` tem os botões (`OpenArticleButton`, `ArticleIconButton` e, na janela da tarefa, `ArticleAddressButton`), que dividem `useOpenArticle`.

- A UI nunca interpreta o texto do artigo. O clique não chega à linha (`stopPropagation`), e o ícone fica fora de `data-row-actions`.
- `openArticle` não passa pela fila do `useLibrary`. O erro vai para o `Notice`, e uma abertura que dá certo limpa o aviso.

## Tarefas

O que a visão mostra: spec, seção 5; comportamento: seção 4.6 do design do redesenho e, para tags e filtros, seção 6 do design das tags.

- A tabela recebe `openTasks`, e as colunas são as de `columns.tsx`. Título e pré-requisitos usam `truncate` com largura máxima e a dica com o texto inteiro, então um DOI não alarga a tabela.
- Os botões de cada linha ficam numa coluna própria no fim (cabeçalho "Ações" só para leitores de tela), com `ROW_ACTIONS_HIDDEN_UNTIL_REVEALED` e `useRowReveal`, os mesmos das linhas da Recomendação.
- Os filtros são o `FilterBar`. O nome acessível da pílula diz quantos estão marcados ("Urgência, 2 marcados", "Tag, 2 marcadas") ou a escolha ("Extras, Sem extras"). O OU/E é o `SegmentedChoice` do formulário, com `hideLegend`.
- A linha revelada usa fundo opaco (`bg-muted`, nunca `bg-muted/40`), porque o teste de contraste mede pares de cores opacas. Os hovers translúcidos dos botões principal e destrutivo (`button.tsx`) são medidos pela mistura em `contrast.test.ts`; a variante `secondary` não é usada fora de `components/ui/`. O fundo escurecido dos diálogos é o token `scrim`.
- A linha abre a janela da tarefa só com clique dentro do próprio DOM da linha e fora de botões e links (`opensTask`, em `components/`): um clique no menu ⋯, que está num portal, borbulha pela árvore do React até a linha.

## Janela da tarefa

Regras: `docs/superpowers/specs/2026-12-25-visualizador-da-tarefa-design.md`; aparência: `docs/superpowers/mocks/tarefa.html`.

- `DialogsProvider` e `useDialogs` (`dialogs/`) dizem qual diálogo está aberto. `view` abre a janela da tarefa, e `edit` (menu ⋯) abre direto o formulário. Excluir só pelo menu ⋯: o editor não tem Excluir, como no mock.
- O clique que abre a janela passa por `opensTask` (fora de portais, botões e links, e nunca ao terminar uma seleção de texto, para dar para copiar um DOI das notas). Pelo teclado, o título é um botão (`TaskTitleButton`). Nas linhas com botões escondidos (layout `overlay`), o primeiro toque só mostra os botões (`spendTapOnReveal` do `useRowReveal`).
- `TaskWindow` monta uma só `TaskDialogFrame` e troca o conteúdo entre `TaskView` e `TaskForm`: o diálogo do Radix não é desmontado, então não há animação de entrada nem salto de foco ao editar.
- No modo editar, Esc e clique fora voltam ao modo ver, como Cancelar e Salvar, menos enquanto o salvar está em curso (ver "Formulário").
- Cada valor do modo ver fica num `<dl>` próprio (`<dt>` + `<dd aria-labelledby>`). Nos testes, `getByRole("definition", { name: "Prazo" })`.

## Janela Tags

Regras: design das tags, seção 6. `tags/` tem a janela (`TagsDialog`, aberta por `dialogs.openTags`), a linha (`TagRow`), a linha ainda não gravada (`NewTagRow`) e a confirmação de excluir.

- Nome e código gravam ao sair do campo ou com Enter, e só se mudaram. A recusa do core aparece embaixo da linha e o campo fica marcado; Esc volta ao valor salvo. Para Esc não fechar a janela, o campo em edição leva `data-editing="true"` e o `onEscapeKeyDown` do diálogo o respeita.
- A amostra só mostra a cor enquanto o seletor nativo está aberto (evento `input`) e grava uma vez, no `change` nativo, que dispara ao fechá-lo. Assim nenhuma cor escolhida se perde ao fechar a janela logo depois.
- A linha nova começa com o nome vazio ("Nova tag" é só a dica) e a próxima cor do rodízio. Enter ou sair do campo cria a tag; vazio ou Esc descarta a linha sem chamar o core.

## Testes

- Ficam ao lado do componente, como `*.test.tsx`, e consultam a tela por papel e texto. Não conferem classes do Tailwind (a exceção é a classe `dark` do tema): o jsdom não aplica CSS, então o comportamento vira papel, nome acessível ou atributo (`data-revealed`, `aria-sort`), e a aparência se confere no app real (seção 13 do spec).
- `renderApp({ snapshot, handlers })` monta o app com `mockIPC`. Os diálogos de arquivo ficam no Rust (ver `.agents/persistence.md`): no teste de UI, `export_backup` ou `inspect_backup` devolver `null` simula cancelar. Cada handler devolve uma fixture ou rejeita com uma recusa `{ field?, message }` com o texto que o core produz (copiado do `Display` do erro no Rust); uma string solta só é normalizada pelo `call()` de `ui/api/commands.ts`. `calls` registra cada comando com os argumentos.
- `setupTests.ts` traz os polyfills que o Radix exige no jsdom (`ResizeObserver`, `scrollIntoView`, pointer capture). Ele também fixa a data em 21/12/2026 (só `Date` é falso; os timers são reais), instala um `matchMedia` controlável (em `test/media.ts`, `setSystemDark` muda o tema do Windows e `setPrimaryPointerCoarse` simula um tablet, avisando os ouvintes) e, depois de cada teste, limpa os mocks, o `localStorage`, as respostas do `matchMedia` (`resetMedia`) e a classe `dark`.
- Um diálogo modal deixa o resto da página `aria-hidden`. Para consultar a página por trás dele, use `{ hidden: true }`.

## Mocks de referência

A aparência de cada tela vem do mock aprovado em `docs/superpowers/mocks/` (HTML que abre offline no navegador, com o PNG ao lado). O design (`docs/superpowers/specs/2026-12-22-ui-redesign-design.md`, seção 4) guarda só o que o mock não mostra. Uma tela está pronta quando o screenshot do app real, com o mesmo exemplo e na mesma largura, bate com o PNG do mock nos dois temas: layout, textos e hierarquia. Os mocks usam os valores de `ui/styles.css` copiados em `mock.css`; ao mudar um token, atualize os dois.

Os PNGs são gerados do HTML com o Edge headless, com a janela do tamanho do PNG atual (o da Recomendação é 1250×1420):

```
msedge --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1250,1420 --screenshot=<caminho do png> <caminho do recomendacao.html>
```

O comando foi usado só no `recomendacao.png`; ao gerar os outros, compare com a imagem anterior.

## Conferir no app real

O WebView2 aceita depuração remota: rode `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333 --lang=pt-BR --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection" npm run tauri dev` (a variável substitui o `additionalBrowserArgs` do `tauri.conf.json`, então repita ali o idioma e os argumentos padrão) e conecte-se a `http://127.0.0.1:9333/json/list` (CDP) para clicar, digitar e tirar screenshots da janela de verdade. Antes de começar, guarde o `paper-ranker.db` da pasta de dados ao lado, com outro nome.

- Comandos podem ser chamados por `window.__TAURI_INTERNALS__.invoke`.
- Esse objeto é somente leitura, então não dá para substituir o diálogo nativo de arquivo pelo CDP. Para conferir importar e exportar pela tela, alguém precisa escolher o arquivo no diálogo.
- Para ter dados de exemplo sem digitar, importe `crates/pr-core/tests/fixtures/backup-v1.json` por Mais opções → Importar dados, escolhendo o arquivo no diálogo. A importação cria uma cópia prévia em `backups/` na pasta de dados.
- Menus do Radix abrem no `pointerdown`: um `element.click()` não abre. Use `Input.dispatchMouseEvent` do CDP.
- Logo depois de abrir, o `localStorage` pode recusar acesso até a página terminar de carregar; espere o `document.readyState` e o app aparecerem.
- Encerrar o `npm run tauri dev` não fecha o `paper-ranker.exe`; feche-o pelo PID.
