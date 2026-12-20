# Interface (`ui/`)

React 19 + TypeScript + Vite, Tailwind 4 e componentes shadcn/ui (Radix + cmdk) copiados em `ui/components/ui/`. O que a tela mostra está no spec, seção 5.

## A regra

A UI só exibe o `Snapshot` que os comandos devolvem. Fila, posição (`queuePosition`), valores efetivos, origem da herança, estimativa, em qual seção cada tarefa está e quais ações de status ela permite (`actions`) vêm do core. A UI formata (tempo, prazo), filtra e ordena **a tabela** pela coluna escolhida, e mais nada. Validação também é do core: a UI só converte texto em número ou data (`ui/form/draft.ts`), recusando o que não cabe no tipo do contrato (número acima de u32, ano com mais de 4 dígitos), e mostra a mensagem que o comando devolveu. Os níveis de urgência, importância e dificuldade ficam numa lista só, em `api/types.ts`.

## Pastas

| Pasta | O que tem |
|---|---|
| `api/` | Tipos do contrato e níveis (`types.ts`), um wrapper de `invoke` por comando (`commands.ts`), diálogos de arquivo (`files.ts`), leituras do retrato (`snapshot.ts`: `isExtra`, títulos, rótulo de pré-requisito concluído) |
| `library/` | `LibraryProvider` e `useLibrary`: o retrato atual, carregamento, erro e ações. Uma ação por vez; as outras são ignoradas enquanto `busy`, e `save` devolve `done`, `ignored` ou `failed`, para o formulário só fechar quando gravou |
| `backup/` | Menu Backup (exportar, importar) e a confirmação de importação |
| `dialogs/` | `DialogsProvider` e `useDialogs`: qual diálogo está aberto (criar, editar, confirmar exclusão). Excluir a partir do editor abre a confirmação por cima dele, e Cancelar volta à edição intacta |
| `components/` | Etiquetas, atributos, ações e confirmação de exclusão, comuns às duas visões; `ui/` são os componentes shadcn |
| `views/` | Visão Recomendação e visão Tarefas (`tasks/`: colunas, filtros, estado salvo) |
| `form/` | Formulário, conversão do rascunho e seletor de pré-requisitos |
| `fixtures/` | Retratos gerados pelo core (ver abaixo); nunca editados à mão |
| `test/` | Helpers de teste: fixtures tipadas, `mockCommands`, `renderApp` |

## Contrato com o core

Os testes da UI nunca escrevem um retrato à mão. `crates/pr-core/tests/ui_contract.rs` monta o exemplo de segunda-feira com IDs e horários fixos e compara o JSON do `snapshot()` com `ui/fixtures/*.json`. Se a serialização mudar, esse teste fica vermelho. Do lado TS, `snapshotFromJson` faz o `tsc` conferir a forma de cada fixture contra `ui/api/types.ts` e confere os status em tempo de execução.

Regerar (só quando o contrato mudou de propósito, nunca para deixar um teste verde):

```
UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract
```

## Estado salvo

A visão Tarefas guarda a ordenação e os filtros em `localStorage`, na chave `paper-ranker:tasks-view`, no formato `{ version: 1, sorting, filters }`. A busca não é guardada. Ao ler, entradas inválidas são descartadas uma a uma, e uma versão diferente volta ao padrão. Ao mudar o formato, suba a versão em `viewState.ts`.

## Detalhes que já morderam

- **Prazo:** nunca use `new Date("AAAA-MM-DD")`, que é meia-noite UTC e no Brasil vira o dia anterior. `formatDeadline` monta a data local a partir das partes. Os testes rodam com `TZ=America/Sao_Paulo`.
- **Campo de data:** o `<input type="date">` aceita ano com mais de 4 dígitos; `toDraft` recusa antes de enviar.
- **Confirmação do Radix:** o `AlertDialogAction` também dispara `onOpenChange(false)`, o mesmo sinal do Cancelar. Como Cancelar volta ao editor, o botão Excluir do `ConfirmDelete` chama `preventDefault()`, e quem fecha os diálogos é o estado do `DialogsProvider`.
- **Lint:** `react-hooks/incompatible-library` está desligado porque o projeto não usa o React Compiler e a regra só avisa sobre o `useReactTable`.
- **Fonte:** só fontes do sistema (Segoe UI e Cambria/Georgia), porque o app é offline.

## Testes

- Ficam ao lado do componente, como `*.test.tsx`, e consultam a tela por papel e texto.
- `renderApp({ snapshot, handlers })` monta o app com `mockIPC`. Os diálogos de arquivo também passam por ele, como `plugin:dialog|save` e `plugin:dialog|open`; devolver `null` simula cancelar. Cada handler devolve uma fixture ou lança uma mensagem que o core realmente produz (copie do `Display` do erro no Rust), e `calls` registra cada comando com os argumentos.
- `setupTests.ts` traz os polyfills que o Radix e o cmdk exigem no jsdom (`ResizeObserver`, `scrollIntoView`, pointer capture). Ele também fixa a data em 21/12/2026 (só `Date` é falso; os timers são reais) e limpa os mocks e o `localStorage` depois de cada teste.
- Um diálogo modal deixa o resto da página `aria-hidden`. Para consultar a página por trás dele, use `{ hidden: true }`.

## Conferir no app real

O WebView2 aceita depuração remota: rode `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333 npm run tauri dev` e conecte-se a `http://127.0.0.1:9333/json/list` (CDP) para clicar, digitar e tirar screenshots da janela de verdade. Antes de começar, guarde o `paper-ranker.db` da pasta de dados ao lado, com outro nome.

- Comandos podem ser chamados por `window.__TAURI_INTERNALS__.invoke`.
- Esse objeto é somente leitura, então não dá para substituir o diálogo nativo de arquivo pelo CDP. Para conferir importar e exportar pela tela, alguém precisa escolher o arquivo no diálogo.
