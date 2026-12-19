# Build e testes

## O gate: `npm run check`

Um único comando é o critério de pronto de toda tarefa e entrega: o script `check` do `package.json`, que é a única definição do que o gate roda. Ao adicionar uma checagem, coloque-a lá.

Ele inclui o build de produção do frontend (`vite build`) para que problemas de bundling apareçam já, e não só no instalador (E5).

Avisos do Rust falham o gate: clippy roda com `-D warnings`, e dependência declarada sem uso é erro pelo lint `unused_dependencies = "deny"` no `Cargo.toml` da raiz (o `-D warnings` não cobre lints do manifesto). Toda crate nova do workspace precisa de `[lints] workspace = true`. Uma dependência entra no `Cargo.toml` só na tarefa que a usa.

## Onde ficam os testes

- **Core:** testes de integração em `crates/pr-core/tests/`, usando só a API pública do crate. Os helpers compartilhados pelos três crates ficam em `pr_core::testing` (ver `.agents/core.md`).
- **Armazenamento:** testes de integração em `crates/pr-store/tests/`, sobre um banco em pasta temporária, com as fixtures de schema em `tests/fixtures/` (regras em `.agents/persistence.md`). O teste de banco travado espera os 5 s reais do `busy_timeout`.
- **Comandos Tauri:** `src-tauri/tests/`; os comandos são invocados pelo IPC do `tauri::test`, sem abrir janela real.
- **Interface:** `*.test.tsx` ao lado do componente em `ui/`, consultando a tela por papel e texto, como a usuária enxerga. Os retratos usados vêm de `ui/fixtures/`, gerados pelo core (ver `.agents/ui.md`).
- **Contrato UI ↔ core:** `crates/pr-core/tests/ui_contract.rs` falha se o JSON do retrato mudar sem as fixtures serem regeradas.

## Verificar o app de verdade

`npm run tauri dev` sobe o Vite na porta 5173 (fixa, `strictPort`) e abre a janela "Paper Ranker". O primeiro build do Rust demora alguns minutos; os seguintes são incrementais. Se a porta 5173 estiver ocupada, o Vite falha em vez de trocar de porta, porque o Tauri espera exatamente essa URL. Para dirigir a janela por script (CDP), veja `.agents/ui.md`, seção "Conferir no app real".

## Windows

`.gitattributes` força LF no repositório. Os ícones em `src-tauri/icons/` são provisórios (cor sólida), gerados por `npx tauri icon <png 1024×1024>`; troque o PNG de origem e gere de novo quando houver um ícone real.
