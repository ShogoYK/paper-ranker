# Build e testes

## O gate: `npm run check`

Um único comando é o critério de pronto de toda tarefa e entrega: o script `check` do `package.json`, que é a única definição do que o gate roda. Ao adicionar uma checagem, coloque-a lá.

Ele inclui o build de produção do frontend (`vite build`) para que problemas de bundling apareçam já, e não só no instalador (E5). Depois do build, `scripts/check-offline-bundle.mjs dist` recusa o bundle se um CSS ou o `index.html` apontar para a rede (`url(`, `@import`, `src`, `href` com `http:`, `https:` ou `//`) ou se faltar o `.woff2` da Fraunces ou da Inter. Ele não olha o JS, que tem strings de URL legítimas (namespaces do w3.org); lá quem barra a rede é a CSP.

O `vite.config.ts` separa o editor de notas (Tiptap e ProseMirror) no chunk `notes-editor`, carregado junto com o principal: sem isso o `vite build` avisa que um chunk passa de 500 kB, e aviso não é aceito. O chunk principal está perto do limite, então uma dependência nova pode estourar o limite.

Avisos do Rust falham o gate: clippy roda com `-D warnings`, e dependência declarada sem uso é erro pelo lint `unused_dependencies = "deny"` no `Cargo.toml` da raiz (o `-D warnings` não cobre lints do manifesto). Toda crate nova do workspace precisa de `[lints] workspace = true`. Uma dependência entra no `Cargo.toml` só na tarefa que a usa.

## Onde ficam os testes

- **Core:** testes de integração em `crates/pr-core/tests/`, usando só a API pública do crate. Os helpers compartilhados pelos três crates ficam em `pr_core::testing` (ver `.agents/core.md`).
- **Armazenamento:** testes de integração em `crates/pr-store/tests/`, sobre um banco em pasta temporária, com as fixtures de schema em `tests/fixtures/` (regras em `.agents/persistence.md`). O teste de banco travado espera os 5 s reais do `busy_timeout`.
- **Comandos Tauri:** `src-tauri/tests/`; os comandos são invocados pelo IPC do `tauri::test`, sem abrir janela real.
- **Interface:** `*.test.tsx` ao lado do componente em `ui/`, consultando a tela por papel e texto, como a usuária enxerga. Os retratos usados vêm de `ui/fixtures/`, gerados pelo core (ver `.agents/ui.md`).
- **Contrato UI ↔ core:** `crates/pr-core/tests/ui_contract.rs` falha se o JSON do retrato mudar sem as fixtures serem regeradas.
- **Erros do Rust:** o texto pt-BR de cada variante é conferido uma vez, no teste de mensagens do crate que define o enum; os outros testes comparam a variante (no IPC, pelo `Display` dela).

## Verificar o app de verdade

`npm run tauri dev` sobe o Vite na porta 5173 (fixa, `strictPort`) e abre a janela "Paper Ranker". O primeiro build do Rust demora alguns minutos; os seguintes são incrementais. Se a porta 5173 estiver ocupada, o Vite falha em vez de trocar de porta, porque o Tauri espera exatamente essa URL. Para dirigir a janela por script (CDP), veja `.agents/ui.md`, seção "Conferir no app real".

## Distribuição

`npm run bundle` gera `target/release/bundle/nsis/Paper Ranker_<versão>_x64-setup.exe`. As escolhas ficam em `bundle` no `src-tauri/tauri.conf.json`:

- só NSIS, instalação por usuário (`%LOCALAPPDATA%\Paper Ranker`, sem administrador), em pt-BR;
- WebView2 embutido em modo `offlineInstaller`, por isso o instalador tem centenas de MiB: instalar não depende de rede;
- sem assinatura de código, por isso o SmartScreen avisa (o guia de quem usa explica);
- o runtime do C++ entra estático no binário (padrão do Tauri, `build.windows.staticVCRuntime`). O `.exe` importa só a UCRT (`api-ms-win-crt-*`), que vem no Windows 10 e 11, e não `vcruntime140.dll`.

A versão do app vive só em `src-tauri/Cargo.toml`. O `tauri.conf.json` não tem a chave `version`, então o Tauri usa a do crate.

O instalador aceita `/S` (silencioso), e o desinstalador aceita `/S` e `/DELETEAPPDATA`. A caixa "Remover dados do programa" começa desmarcada. Marcada, apaga `%LOCALAPPDATA%\com.paperranker.desktop` inteira, incluindo `backups/`. Antes de testar instalar e desinstalar, copie essa pasta para fora e devolva no fim.

Só o NSIS está em `bundle.targets`; em macOS ou Linux, gere o pacote com `npm run bundle -- --bundles <formato>`.

O guia de quem usa e o roteiro de conferência num computador novo estão em `docs/instalacao.md`.

## Versões e releases

Versionamento semântico (`MAJOR.MINOR.PATCH`), com a versão em `src-tauri/Cargo.toml`. Cada release é uma tag anotada `v<versão>` no commit da `main` e uma release no GitHub com o instalador NSIS anexado. Para lançar:

1. suba a versão em `src-tauri/Cargo.toml` e faça o commit;
2. `npm run check` e `npm run bundle`;
3. `git tag -a v<versão> -m "Paper Ranker <versão>"` e `git push origin v<versão>`;
4. `gh release create v<versão> <instalador> --title "Paper Ranker <versão>" --notes "..."`. Anexe o instalador com um nome sem espaço (`PaperRanker_<versão>_x64-setup.exe`), porque o GitHub troca espaços por pontos.

## Windows

`.gitattributes` força LF no repositório. Os ícones em `src-tauri/icons/` são provisórios (cor sólida), gerados por `npx tauri icon <png 1024×1024>`; troque o PNG de origem e gere de novo quando houver um ícone real.
