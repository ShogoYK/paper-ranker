# Interface (`ui/`)

React 19 + TypeScript + Vite, Tailwind 4 e componentes shadcn/ui (Radix) copiados em `ui/components/ui/`. O que a tela mostra está no spec, seção 5.

## A regra

A UI só exibe o `Snapshot` que os comandos devolvem. Fila, posição (`queuePosition`), valores efetivos, origem da herança, em qual seção cada tarefa está e quais ações de status ela permite (`actions`) vêm do core. A UI formata (tempo, prazo), filtra e ordena **a tabela** pela coluna escolhida, e mais nada. A única reordenação de botões é de apresentação: no bloco "Próxima tarefa", `TaskActions order="primaryFirst"` põe primeiro a ação principal (a de variante `default`, Concluir), entre as que o core permitiu; no resto, vale a ordem de `actions`. Validação também é do core: a UI só converte texto em número ou data (`ui/form/draft.ts`), recusando o que não cabe no tipo do contrato (número acima de u32, ano com mais de 4 dígitos, tempo fora de `hh:mm`), e mostra a mensagem que o comando devolveu. O tempo mostrado é só `task.minutes`, o que ela informou; o campo Tempo estimado nunca é preenchido nem sugerido a partir das páginas. Os níveis de urgência, importância e dificuldade ficam numa lista só, em `api/types.ts`.

## Pastas

| Pasta | O que tem |
|---|---|
| `api/` | Tipos do contrato e níveis (`types.ts`), um wrapper de `invoke` por comando (`commands.ts`, onde toda recusa vira `CommandError`, inclusive o texto puro das recusas do próprio Tauri), leituras do retrato (`snapshot.ts`: `openTasks` e `allTasks`, `isExtra`, títulos, rótulo de pré-requisito concluído, e as tags: `userTags`, `extraTag`, `tagsOfTask`, `tagByName`, `sameTagName`). `titleOf` e `prerequisiteLabelOf` montam o índice uma vez por retrato |
| `library/` | `LibraryProvider` e `useLibrary`: o retrato atual, carregamento, erro e ações. Os comandos que devolvem um retrato passam por uma fila: um por vez, na ordem em que foram pedidos, e nenhum é descartado. A única fusão é a repetição (mesmo comando, mesmos argumentos) do último que ainda está na fila, que devolve o mesmo resultado sem chamar o core de novo: duplo clique, ou Enter seguido de sair do campo. `busy` vale do primeiro pedido até a fila esvaziar. `save`, `importBackup` e os comandos de tag devolvem `Outcome` (`done`, com o retrato, ou `failed`, com a recusa), para quem chamou saber quando fechar ou achar a tag criada; as ações de tarefa levam a recusa ao aviso do app, que o sucesso de uma ação já na fila quando ela chegou não apaga |
| `backup/` | Menu Mais opções (ícone de engrenagem, `Settings`) com Tags, Exportar dados e Importar dados (ícones `Tag`, `Upload` e `Download`), e a confirmação de importação |
| `tags/` | Janela Tags (`TagsDialog`), uma linha por tag (`TagRow`) e a confirmação de excluir tag |
| `dialogs/` | `DialogsProvider` e `useDialogs`: qual diálogo está aberto (criar, ver a tarefa, editar, confirmar exclusão, Tags). `view` abre a janela da tarefa; `edit` (menu ⋯) abre direto o formulário. Excluir só pelo menu ⋯ da tarefa; o editor não tem Excluir, como no mock |
| `components/` | Etiquetas, pílulas de tag (`TagBadges`: `TagBadge` e `TagBadges` com `limit` e "+N"), linha de atributos e "depois de …" (`taskMeta.ts`), revelar os botões de uma linha (`useRowReveal.ts`), abrir o artigo (`ArticleLink.tsx`), ações de status, menu ⋯ da tarefa (Editar, Excluir), confirmação (`ConfirmDialog`, a moldura de todas; `ConfirmDelete` é o texto da de tarefa) e `Notice` (o aviso de erro único: faixa do app, recusa do formulário, dados danificados), comuns às duas visões; `ui/` são os componentes shadcn |
| `views/` | Visão Recomendação (`recommendation/`: bloco Próxima tarefa, baralho de tarefas em andamento, painéis e linhas) e visão Tarefas (`tasks/`: colunas, filtros, estado salvo) |
| `theme/` | Tema claro e escuro (`theme.ts`), botão de tema e cálculo de contraste |
| `notes/` | Formato, exibição e editor das notas (ver "Notas") |
| `form/` | Janela da tarefa (`TaskWindow`, modo ver em `TaskView`, rodapé e herança em `taskFacts.ts`; ver "Janela da tarefa"), moldura comum das janelas de tarefa (`TaskDialogFrame`), formulário (`TaskForm`, e `TaskDialog` para criar e para o Editar do menu ⋯), botões segmentados (`SegmentedChoice`), marca de obrigatório e "opcional" (`FieldMark`), seção "Mais detalhes" (`MoreDetails`) e seu resumo (`details.ts`), conversão do rascunho (`draft.ts`), a máscara e a conversão `hh:mm` ⇄ minutos do Tempo estimado (`duration.ts`) e o combobox de etiquetas (`ChipCombobox`), usado pela busca de pré-requisitos (`PrerequisitePicker`, que só oferece tarefas ativas: `openTasks`) e pelo campo Tags (`TagPicker`, com a cor da tag nova em `tags/tagColors.ts`) |
| `fixtures/` | Retratos gerados pelo core (ver abaixo); nunca editados à mão |
| `test/` | Helpers de teste: fixtures tipadas, `mockCommands`, `renderApp` |

## Contrato com o core

Os testes da UI nunca escrevem um retrato à mão. `crates/pr-core/tests/ui_contract.rs` monta o exemplo de segunda-feira com IDs e horários fixos e compara o JSON do `snapshot()` com `ui/fixtures/*.json`. Se a serialização mudar, esse teste fica vermelho. Do lado TS, `snapshotFromJson` faz o `tsc` conferir a forma de cada fixture contra `ui/api/types.ts` e confere os status em tempo de execução.

Nas fixtures, os artigos saem de `ui_contract.rs`: em `monday.json`, um PDF (Artigo 1), um link (Artigo paralelo 1) e um EPUB (Curiosidade Foucault); em `monday-two-started.json`, também um DOCX numa tarefa em andamento.

Regerar (só quando o contrato mudou de propósito, nunca para deixar um teste verde):

```
UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract
```

## Estado salvo

A visão Tarefas guarda a ordenação e os filtros em `localStorage`, na chave `paper-ranker:tasks-view`, no formato `{ version: 3, sorting, filters }`, com `filters = { urgency, importance, extra, tags, tagMode }` (a versão 1 tinha as colunas Fila e Status; a 2 é lida e convertida: o filtro `tag` dela vira `extra`, e a ordenação pela coluna Tag é descartada). A busca não é guardada. Ao ler, entradas inválidas são descartadas uma a uma, IDs de tags que o retrato não tem saem (`loadViewState(storage, knownTags)`), e outra versão volta ao padrão. Durante a sessão, um retrato sem uma tag marcada a tira do filtro (`withoutUnknownTags`). Ao mudar o formato, suba a versão em `viewState.ts`.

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

- A ordem dos campos e o que fica em "Mais detalhes" estão na seção 4.5 do design novo. Os campos de "Mais detalhes" ficam sempre montados e só levam `hidden` com a seção fechada: desmontar perderia o `validity.badInput` de uma data digitada pela metade. Quando `toDraft` aponta erro num campo de `DETAIL_FIELDS`, a seção abre.
- O `*` dos obrigatórios fica fora do nome acessível (`aria-hidden`, fora do `<label>`); o campo leva `required`. Nos segmentos, o rádio leva o nome "nível · significado" e o texto visível é só o número (`aria-hidden`). A Dificuldade (`deselectable`) desmarca com clique ou Espaço no nível escolhido e grava `null`; o React não dispara `onChange` num rádio já marcado, por isso quem desmarca é o `onClick`, e o `onKeyDown` do Espaço: no WebView2 (Chromium), Espaço num rádio já marcado não gera clique, ao contrário do jsdom (visto no app real).
- Salvar é uma chamada só. Recusa com `field` aparece embaixo do campo (`FORM_FIELD_OF`, em `TaskForm`, traduz o campo do rascunho para o do formulário, e um campo de `DETAIL_FIELDS` abre a seção); sem `field` (ou com um que o formulário não tem), no `Notice` do formulário.
- Enquanto o salvar está em curso o formulário não fecha: Cancelar fica desabilitado e Esc ou clique fora são ignorados (`useDismissHold`, de `TaskDialogFrame`), para nenhuma gravação chegar depois de fechado.
- Artigo: "Escolher arquivo…" (`pick_article`) só preenche o campo; o texto vai como está no rascunho e quem o normaliza é o core.
- Pré-requisitos e Tags usam o mesmo combobox próprio, `ChipCombobox` (padrão ARIA 1.2), não o cmdk: o foco fica sempre no campo, e a opção ativa é apontada por `aria-activedescendant`. A lista abre ao focar ou clicar no campo, já com todas as opções antes de digitar, e também ao digitar ou com ↓, num Popover do Radix ancorado no campo (`onOpenAutoFocus` cancelado, clique no campo não conta como clique fora). Enter escolhe a opção ativa sem enviar o formulário, Esc fecha só a lista (com ela fechada, Esc fecha o diálogo), e Backspace com o campo vazio remove a última etiqueta. As opções usam `onMouseDown` com `preventDefault` para o clique não tirar o foco do campo.
- Tags (`TagPicker`): as escolhidas aparecem como pílulas coloridas, na ordem pt-BR. "+ Criar tag “…”" entra como última opção quando `tagByName` não acha o texto (nem a Extra, que só se marca pela caixa); criar chama `create_tag` com a próxima cor do rodízio (`nextTagColor`, em `tags/`: a menos usada entre as tags do usuário, empate pela ordem) e põe no campo a tag achada no retrato devolvido. A recusa do core aparece embaixo do campo. `sameTagName` compara com `sensitivity: "accent"`: ignora maiúsculas e não acentos, como o `to_lowercase` do core.
- "Mais detalhes" fechado mostra o resumo de `detailsSummary` (ou `DETAILS_PLACEHOLDER`, "dificuldade, páginas, tempo, prazo", sem nada preenchido); aberto, só o nome.

## Notas

- `notes/format.ts` é o único lugar que conhece o formato guardado (`docs/superpowers/specs/2026-12-24-notas-com-negrito-e-italico-design.md`, seção 5): `parseNotes`, `serializeNotes` e `plainNotes`. `FormattedNotes` desenha `<strong>` e `<em>` no bloco, no cartão e nas linhas; a dica da linha cortada usa o texto puro.
- `NotesEditor` é o editor Tiptap do formulário, e `editorDoc.ts` converte entre o texto guardado e o documento. O esquema só tem parágrafo, texto, negrito e itálico, e é ele que descarta o resto do que se cola. O texto puro colado mantém as linhas em branco. No HTML colado, `<br>` separa linhas (`paste.ts`), porque o esquema não tem quebra de linha suave.
- O editor não é controlado (`defaultValue`), e uma nota salva sem ser tocada é reenviada como está guardada: um texto fora da forma canônica só a ganha quando editado.
- Os botões da barra ficam fora da ordem de Tab; pelo teclado, Ctrl+B e Ctrl+I. A caixa não é um controle de formulário, então `htmlFor` não a foca: o clique no rótulo "Notas" foca o editor por `NotesEditorHandle`.
- O jsdom não tem geometria: `setupTests.ts` traz `getClientRects`, `getBoundingClientRect` e `elementFromPoint` para o ProseMirror. Seleção parcial (mouse ou Shift+setas) não é dirigível nele; confira no app real. Nos testes, a seleção é com Ctrl+A e a colagem com `fireEvent.paste`.

## Recomendação

- A ordem do baralho de tarefas em andamento é só da sessão: `deck.ts` (`reconcileDeck`, `bringToFront`) a calcula a partir de `inProgress` do core, e ela não é salva. Ela vive no `DeckProvider`, acima das abas, porque o Radix desmonta a aba inativa e a ordem não pode se perder ao ir para Tarefas e voltar. A reconciliação acontece durante a render do provider, sem efeito, para não aparecer um quadro com a carta da frente antiga.
- A borda que traz uma tarefa para a frente sai do DOM ao ser usada; o foco vai para o cartão da frente (`tabIndex={-1}`, nomeado pelo título), e não para o `body`.
- Linhas de Depois, Conhecimento extra e Concluídas (`TaskRow`): uma altura só. O texto cinza (`rowNote`: "depois de …" e as notas) e o título (no máximo 60% da linha) cortam com reticências; etiquetas e atributos (`taskMeta`, a mesma fonte do bloco e do cartão) ficam à direita, sem encolher. Os botões (`data-row-actions`) ficam por cima da direita da linha, com `opacity-0`, e aparecem quando a linha tem `data-revealed="true"`; enquanto aparecem, os atributos ficam `invisible`.
- Quem decide `data-revealed` é `useRowReveal` (`components/`), não o `:hover` do CSS: mouse ou caneta sobre a linha, foco de teclado dentro dela, um toque, ou o menu ⋯ dela aberto. O menu avisa a linha pelo contexto `RowMenuOpenChange`, que a linha fornece em volta dos botões; com isso a linha inteira fica acesa com o menu aberto, mesmo sem `pointerleave` (o Radix bloqueia o ponteiro fora do menu). O foco só conta se estiver no DOM da própria linha (o menu fica num portal, e o React borbulha o foco dele até a linha) e se a última entrada foi o teclado: ao fechar o menu com clique fora, o Radix devolve o foco ao ⋯, e esse foco não acende a linha; com Esc, acende. A última entrada vem de `keydown` e `pointerdown` no documento, e não de `:focus-visible`, porque o jsdom erra essa pseudo-classe quando o Tab passa de um botão para outro. O toque não pode acionar um botão invisível: num notebook com tela de toque, o Chrome aplica o `:hover` antes do clique, e um toque na etiqueta concluía a tarefa (visto no app real). Por isso, um toque em botões ainda escondidos só os mostra (o clique é engolido na captura, e o `pointerdown` não chega ao ⋯ do Radix, que abre no `pointerdown`); o toque seguinte age, e tocar fora da linha esconde de novo. Com o ponteiro principal grosso (um tablet), o hook marca a linha com `data-layout="touch"`: botões e atributos ficam lado a lado, sempre visíveis, e o primeiro toque já age; nos outros casos, `data-layout="overlay"`. O hook é a única fonte dessa decisão (`COARSE_POINTER_QUERY`, `(pointer: coarse)`), e o CSS só segue `data-layout`. Ele usa o ponteiro principal, não `any-pointer`: neste notebook com tela de toque, `any-pointer: coarse` é verdadeiro e mostraria os botões sempre, fora do mock. Uma caneta conta como ponteiro que paira; numa caneta que não paira, o `pointerenter` chega junto com o contato, e um toque de caneta pode mostrar e apertar no mesmo gesto (aceito). Nos testes, `setPrimaryPointerCoarse` (`test/media.ts`) simula o tablet.
- Tags nas linhas (`data-row-tags`): logo depois do título e do ícone do artigo, no máximo 2 e "+N" (a dica lista as escondidas), sem encolher; a nota encolhe primeiro (`flex-[1_1_0]`) e depois o título corta. No painel Conhecimento extra, `hideExtra` tira a própria Extra. No bloco e no cartão, todas por extenso depois de U/I. A cor do texto de cada pílula é `readableTextOn` (preto ou branco, o de maior contraste), coberta pelo teste de contraste.
- As etiquetas são `role="img"` com o nome "Urgência 5, herdada de Artigo 1": sem papel, leitores de tela ignoram o `aria-label` de um `span` e leriam só "U5*", e numa linha a origem da herança só aparece nesse nome e na dica.

## Artigo

`components/ArticleLink.tsx` tem os dois botões, que dividem `useOpenArticle`: `OpenArticleButton` ("Abrir artigo", no bloco "Próxima tarefa") e `ArticleIconButton` (cartão em andamento, linhas de Depois, Conhecimento extra e Concluídas, e a coluna do título em Tarefas).

- Só aparecem com `article` não nulo, e a UI nunca interpreta o texto. Nome acessível "Abrir artigo de <título>"; a dica (`title`) é o endereço.
- O clique não chega à linha (`stopPropagation`), então não abre a janela da tarefa. Na janela, o endereço é um link (`ArticleAddressButton`) com o mesmo `useOpenArticle`. O ícone fica fora de `data-row-actions`: está sempre visível e age no primeiro toque.
- `openArticle` não passa pela fila do `useLibrary`. O erro vai para o aviso do app (`Notice`), e uma abertura que dá certo limpa o aviso.

## Tarefas

- A tabela mostra só tarefas abertas (`openTasks`: em andamento, fila e extras); concluídas ficam em "Concluídas" na Recomendação. As colunas são as de `columns.tsx`, sem Fila nem Status. O título e a lista de pré-requisitos ficam numa linha, cortados com reticências (`truncate`, com `max-w-[220px]` e `max-w-[130px]`, e a dica com o texto inteiro; a coluna Tags, não ordenável, mostra no máximo 2 e "+N"), então um DOI ou pré-requisitos longos não alargam a tabela e tudo cabe a 1280 px sem rolagem lateral.
- Os botões de cada linha ficam numa coluna reservada no fim (`w-[230px]`, cabeçalho "Ações" só para leitores de tela), com `ROW_ACTIONS_HIDDEN_UNTIL_REVEALED` (as mesmas classes das linhas da Recomendação): `opacity-0` até a linha ter `data-revealed="true"` (o mesmo `useRowReveal` das linhas da Recomendação, com a mesma regra para o toque). Por serem uma coluna própria, não cobrem nenhum dado.
- Os filtros são pílulas (`FilterBar`): Urgência, Importância, Extras e Tag. Ativas, ganham contorno na cor do texto; Urgência, Importância e Tag mostram um contador, e Extras mostra a escolha no lugar do nome, como em `tags.html`. O nome acessível diz quantos estão marcados ("Urgência, 2 marcados", "Tag, 2 marcadas") ou a escolha ("Extras, Sem extras"). A Tag lista só as tags do usuário, com o segmentado "Qualquer uma (OU)" / "Todas (E)" (o `SegmentedChoice` do formulário, com `hideLegend`) e "Limpar". Os títulos dos popovers ficam só para leitores de tela, e as marcas usam a cor da tinta, como no mock. O formato salvo está em "Estado salvo".
- A linha revelada usa fundo opaco (`bg-muted`, nunca `bg-muted/40`), porque o teste de contraste mede pares de cores opacas. Os hovers translúcidos dos botões principal e destrutivo (`button.tsx`) são medidos pela mistura em `contrast.test.ts`; a variante `secondary` não é usada fora de `components/ui/`. O fundo escurecido dos diálogos é o token `scrim`.
- A linha abre a janela da tarefa só com clique dentro do próprio DOM da linha e fora de botões e links (`opensTask`, em `components/`): um clique no menu ⋯, que está num portal, borbulha pela árvore do React até a linha.

## Janela da tarefa

Regras: `docs/superpowers/specs/2026-12-25-visualizador-da-tarefa-design.md`; aparência: `docs/superpowers/mocks/tarefa.html`.

- Abre por `dialogs.view(id)`: clique numa linha da Recomendação ou da tabela, no bloco "Próxima tarefa" ou no cartão da frente do baralho, sempre filtrado por `opensTask` (fora de portais, botões e links, e nunca ao terminar uma seleção de texto, para dar para copiar um DOI das notas), e pelo título, que é um botão (`TaskTitleButton`) para o teclado. As bordas do baralho continuam só trazendo a carta para a frente. Nas linhas com botões escondidos (layout `overlay`), o primeiro toque só mostra os botões e o segundo abre a janela (`spendTapOnReveal` do `useRowReveal`); num tablet (`touch`), o primeiro toque já abre.
- `TaskWindow` monta uma só `TaskDialogFrame` e troca o conteúdo entre `TaskView` e `TaskForm`: o diálogo do Radix não é desmontado, então não há animação de entrada nem salto de foco ao editar. A troca de altura é instantânea.
- No modo editar, "Mais detalhes" abre de saída (`detailsInitiallyOpen`), e Esc, clique fora, Cancelar e Salvar voltam ao modo ver, com o foco no botão Editar. No modo ver, Esc e clique fora fecham. Com a lista de tags ou de pré-requisitos aberta, Esc fecha só a lista.
- Cada valor do modo ver fica num `<dl>` próprio (`<dt>` + `<dd aria-labelledby>`), com a caixa de um `Input` sem borda nem fundo, para o texto não sair do lugar na troca. Nos testes, `getByRole("definition", { name: "Prazo" })`.
- O prazo por extenso (`formatFullDeadline`, "Sexta 25/12/2026") só aparece aqui; linhas e tabela usam `formatDeadline`.
- O `TaskForm` ignora o fim da checagem do artigo se foi cancelado ou desmontado; desmontar acontece ao voltar ao modo ver.

## Janela Tags

- Abre pelo item "Tags" do menu Mais opções (`dialogs.openTags`). A Extra fica no topo, só com amostra e código da cor; as do usuário seguem na ordem pt-BR, cada uma com amostra (`<input type="color">`), código, nome e o botão vermelho de lixeira ("Excluir tag <nome>", dica "Excluir").
- Nome e código gravam ao sair do campo ou com Enter, e só se mudaram. A recusa do core aparece embaixo da linha e o campo fica marcado; Esc volta ao valor salvo. Para Esc não fechar a janela, o campo em edição leva `data-editing="true"` e o `onEscapeKeyDown` do diálogo o respeita.
- A amostra só mostra a cor enquanto o seletor nativo está aberto (evento `input`) e grava uma vez, no `change` nativo, que dispara ao fechá-lo. Assim nenhuma cor escolhida se perde ao fechar a janela logo depois.
- "+ Nova tag" abre uma linha ainda não gravada (`NewTagRow`), com o nome vazio, "Nova tag" só como dica e a próxima cor do rodízio. Enter ou sair do campo cria a tag; vazio ou Esc descarta a linha sem chamar o core; a recusa do core aparece embaixo da linha. Excluir confirma com o número de tarefas que usam a tag, concluídas inclusive.

## Testes

- Ficam ao lado do componente, como `*.test.tsx`, e consultam a tela por papel e texto. Não conferem classes do Tailwind (a exceção é a classe `dark` do tema): o jsdom não aplica CSS, então o comportamento vira papel, nome acessível ou atributo (`data-revealed`, `aria-sort`), e a aparência se confere no app real (seção 13 do spec).
- `renderApp({ snapshot, handlers })` monta o app com `mockIPC`. Os diálogos de arquivo ficam no Rust (ver `.agents/persistence.md`): no teste de UI, `export_backup` ou `inspect_backup` devolver `null` simula cancelar. Cada handler devolve uma fixture ou lança uma mensagem que o core realmente produz (copie do `Display` do erro no Rust), e `calls` registra cada comando com os argumentos.
- `setupTests.ts` traz os polyfills que o Radix exige no jsdom (`ResizeObserver`, `scrollIntoView`, pointer capture). Ele também fixa a data em 21/12/2026 (só `Date` é falso; os timers são reais), instala um `matchMedia` controlável (em `test/media.ts`, `setSystemDark` muda o tema do Windows e `setPrimaryPointerCoarse` simula um tablet, avisando os ouvintes) e, depois de cada teste, limpa os mocks, o `localStorage`, as respostas do `matchMedia` (`resetMedia`) e a classe `dark`.
- Um diálogo modal deixa o resto da página `aria-hidden`. Para consultar a página por trás dele, use `{ hidden: true }`.

## Mocks de referência

A aparência de cada tela vem do mock aprovado em `docs/superpowers/mocks/` (HTML que abre offline no navegador, com o PNG ao lado). O design (`docs/superpowers/specs/2026-12-22-ui-redesign-design.md`, seção 4) guarda só o que o mock não mostra. Uma tela está pronta quando o screenshot do app real, com o mesmo exemplo e na mesma largura, bate com o PNG do mock nos dois temas: layout, textos e hierarquia. Os mocks usam os valores de `ui/styles.css` copiados em `mock.css`; ao mudar um token, atualize os dois.

## Conferir no app real

O WebView2 aceita depuração remota: rode `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333 --lang=pt-BR --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection" npm run tauri dev` (a variável substitui o `additionalBrowserArgs` do `tauri.conf.json`, então repita ali o idioma e os argumentos padrão) e conecte-se a `http://127.0.0.1:9333/json/list` (CDP) para clicar, digitar e tirar screenshots da janela de verdade. Antes de começar, guarde o `paper-ranker.db` da pasta de dados ao lado, com outro nome.

- Comandos podem ser chamados por `window.__TAURI_INTERNALS__.invoke`.
- Esse objeto é somente leitura, então não dá para substituir o diálogo nativo de arquivo pelo CDP. Para conferir importar e exportar pela tela, alguém precisa escolher o arquivo no diálogo.
- Para ter dados de exemplo sem digitar, importe `crates/pr-core/tests/fixtures/backup-v1.json` por Mais opções → Importar dados, escolhendo o arquivo no diálogo. A importação cria uma cópia prévia em `backups/` na pasta de dados.
- Menus do Radix abrem no `pointerdown`: um `element.click()` não abre. Use `Input.dispatchMouseEvent` do CDP.
- Logo depois de abrir, o `localStorage` pode recusar acesso até a página terminar de carregar; espere o `document.readyState` e o app aparecerem.
- Encerrar o `npm run tauri dev` não fecha o `paper-ranker.exe`; feche-o pelo PID.
