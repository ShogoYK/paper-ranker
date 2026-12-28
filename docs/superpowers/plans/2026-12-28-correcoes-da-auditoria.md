# Correções da auditoria: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** corrigir o que a auditoria de 2026-12-28 achou: a fronteira de confiança do backup, erros sem tipo no IPC, invariantes do core que o tipo não garante, regras repetidas, testes que não testam comportamento e documentação duplicada ou velha. Nenhuma mudança de comportamento visível para a usuária, exceto o erro do artigo, que passa a vir do salvar.

**Gate de cada tarefa:** `npm run check` com saída 0; docs que a mudança tornou falsos atualizados; um commit por tarefa. Teste vermelho antes da correção sempre que a tarefa muda comportamento. Revisor frio no fim do plano (CLAUDE.md, "Sessão", item 3).

**Ordem:** 1 → 2 → 3 mudam o contrato do IPC; as fixtures da UI são regeradas uma vez, no fim da 3 (`UPDATE_UI_FIXTURES=1 cargo test -p pr-core --test ui_contract`). As tarefas 4 a 7 são independentes entre si.

## Tarefa 1: caminhos do backup ficam no Rust

Hoje `export_backup`, `inspect_backup` e `import_backup` (`src-tauri/src/commands.rs`) aceitam qualquer caminho vindo da tela, e exportar renomeia por cima do destino.

- [ ] Exportar e importar abrem o diálogo nativo no Rust, pela trait `Desktop` (como `pick_article`); nenhum comando recebe caminho da tela
- [ ] Inspecionar e importar viram um fluxo só: o caminho escolhido fica guardado no `Backend` entre a confirmação e a importação
- [ ] Sair `dialog:allow-save` e `dialog:allow-open` de `capabilities/default.json`; apagar `ui/api/files.ts`
- [ ] `.agents/persistence.md` ganha a seção "Fronteira de confiança": o que vem da tela (rascunhos, IDs) e o que nunca vem (caminhos)

**Pronto quando:** um teste IPC prova que nenhum comando aceita `path`; os testes de UI dirigem exportar e importar pelo `RecordingDesktop`; o item "o arquivo pode mudar entre a confirmação e a importação" sai das pendências da seção 13 do spec.

## Tarefa 2: erros com tipo no IPC

Hoje todo erro chega como `String`, então o formulário chama `check_article` antes de salvar só para pôr o erro embaixo do campo.

- [ ] Os comandos devolvem `{ field?: string, message: string }`; `field` vem de `ValidationError` e `ArticleError`
- [ ] `TaskForm` deixa de chamar `check_article` e de usar o ref `gone`; a recusa do salvar aparece embaixo do campo apontado
- [ ] Sair o comando `check_article` se ficar sem uso

**Pronto quando:** um teste mostra um artigo inválido recusado embaixo do campo Artigo com uma chamada só (`update_task`); `.agents/persistence.md` ("Comandos", "Artigo") e `.agents/ui.md` ("Formulário") descrevem o formato novo.

## Tarefa 3: invariantes do core garantidas pelo tipo

- [ ] `Backup` com campos privados, construído só por `Backup::parse` e `Library::export`; `Library::import` não recebe backup sem validação
- [ ] `Snapshot` sempre traz as tags (sem o remendo em `Library::view` e em `ui_contract.rs`)
- [ ] `Task::validated` com um nome que diga que guarda o artigo como veio
- [ ] `snapshot_with`, `Criterion` e `EXTRAS_CRITERIA` viram `pub(crate)` até o item do roadmap ganhar spec; `SqliteStore::open_migrating` atrás da feature `testing`

**Pronto quando:** os testes da `Library` importam por `Backup::parse`; a lista de invariantes de `.agents/core.md` volta a ser verdadeira; o item de `Backup` com campos públicos sai das pendências da seção 13.

## Tarefa 4: fonte única da verdade

- [x] `rows.rs` usa os nomes do serde para `Status`; o SQL das tags perde o `ORDER BY name`, que a UI refaz
- [x] O core manda o que a exclusão de uma tarefa afeta, e a UI perde `dependentsOf`
- [x] Um só helper de texto de herança no lugar de `inheritanceNote`, `inheritedFrom` e `Badges.describe`, com "herdada" em todos
- [x] `TagPicker` lê `extraTag(snapshot).name`; uma só comparação de nome de tag na UI
- [x] Juntar: `twoDigits`; `countTasks`, `usageText` e os `marked*`; `ConfirmDelete`, `ConfirmDeleteTag` e `ConfirmImport` num `ConfirmDialog`; o botão de título de `columns.tsx` vira `TaskTitleButton`; o erro do `SegmentedChoice` usa `FieldMessage`

**Pronto quando:** cada regra está num lugar só (conferido por busca); os testes de comportamento continuam verdes sem mudar asserções, salvo o texto "herdado", que muda de propósito; os itens de "Menores adiados das tags" resolvidos saem da seção 13.

## Tarefa 5: qualidade do código da UI

- [ ] `LibraryProvider`: uma fila de comandos no lugar dos modos "ignorar" e "esperar" e do parâmetro `wait`
- [ ] `titleOf` e `prerequisiteLabelOf` montados uma vez por retrato, não por linha
- [ ] `numberField` recebe um objeto de opções; sair `messageOf`; sair os `!` de busca; `tagColors.ts` vai para `tags/`

**Pronto quando:** testes de duplo clique e de "sair do campo e clicar em outro botão" passam com a fila; a linha `library/` de `.agents/ui.md` descreve a fila.

## Tarefa 6: testes

- [ ] Apagar `default_criteria_are_the_spec_rule`, `swapping_the_criteria_list_changes_the_order` e a checagem de `estimatedMinutes`
- [ ] Trocar as asserções de classe Tailwind por papel, texto ou atributo; o que só o layout prova vai para a conferência com o mock
- [ ] Testes de erro conferem a variante; o texto pt-BR é conferido uma vez por variante
- [ ] Teste de exportar → importar pelo SQLite em `src-tauri`

**Pronto quando:** nenhum `toHaveClass` ou `className` sobra nos testes, exceto a classe `dark` do tema; o item do teste de ida e volta sai das pendências da seção 13.

## Tarefa 7: documentação

- [ ] Apagar os planos concluídos de `docs/superpowers/plans/` (o git os guarda) e ajustar os links da seção 13
- [ ] "Onde paramos" fica com a última entrada e as decisões; o progresso do redesenho (seção 9 do `2026-12-22-ui-redesign-design.md`) entra na seção 13
- [ ] `.agents/ui.md`: sair o passeio pelas pastas e o comportamento copiado dos designs das funcionalidades; ficam os ponteiros
- [ ] Sair a ordem de `Changes` repetida em `.agents/core.md`, a linha "A primeira release é a `v1.0.0`" e os caminhos pessoais das fixtures (regerar)

**Pronto quando:** cada fato vive num documento só; o roteamento do `CLAUDE.md` continua certo.
