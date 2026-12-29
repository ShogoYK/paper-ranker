# CLAUDE.md

**Paper Ranker**: app desktop (Tauri 2 + Rust + React/TypeScript) que recomenda ao estudante pesquisador a próxima tarefa e mostra todas as tarefas com seus atributos.

Este arquivo é um índice e um conjunto de regras, não o spec. Spec: `docs/superpowers/specs/2026-12-19-paper-ranker-design.md`.

## Sessão

1. **Início:** leia a seção 13 do spec ("Progresso das entregas" e "Onde paramos").
2. **Fim de cada tarefa:** atualize os docs que a mudança tornou falsos ou incompletos.
3. **Fim de cada entrega (E0–E5):** dispare um subagente revisor *frio*. Passe só o caminho do spec, a entrega e a lista de arquivos alterados. Peça que verifique a definição de pronto (seção 10) e as regras abaixo. Corrija o que ele encontrar antes de marcar a entrega.
4. **Fim da sessão:** marque na seção 13 só o que tem evidência (teste rodado, tela conferida) e substitua a última entrada de "Onde paramos" por uma linha datada (regra na seção 13).

## Regras

- **Código autoexplicativo, sem comentários.** Nomes, tipos, funções extraídas e testes carregam o significado. Vontade de comentar é sinal de gambiarra: refaça o design pela solução correta e segura. Se a solução correta estiver bloqueada, pare e diga, em vez de contornar.
- **Fonte única da verdade** para lógica e para documentação. Cada regra e cada fato vive num só lugar; os demais apontam para ele. Toda a regra de ranqueamento vive em `crates/pr-core`, e a UI só exibe o que o core devolve.
- **Testes caçam bugs.** Cada teste exercita comportamento real de ponta a ponta pela interface pública e falha se a regra que ele protege quebrar. Teste vermelho: corrija o código, ou a premissa junto com o spec. A asserção e o resultado nunca são ajustados só para ficar verde.
- **Docs crescem com o código.** Ao criar uma área sem documentação (arquitetura, core, UI, build), escreva `.agents/<área>.md` e adicione uma linha em "Roteamento". Fatos que o ambiente já responde (scripts do `package.json`, `Cargo.toml`, estrutura de pastas) ficam no ambiente.
- Idioma: interface e docs em pt-BR; identificadores de código em inglês.
- Windows 11 primeiro, sem APIs que impeçam macOS/Linux. 100% offline: sem rede e sem CDN.

## Roteamento

| Tarefa | Leia |
|---|---|
| O que construir, regras de ranqueamento, entregas, DoD | spec, seções 3–4 e 9–10 |
| Progresso e próximo passo | spec, seção 13 |
| Funcionalidades depois da v1 | `roadmap.md` |
| Build, testes, gate de entrega (`npm run check`), instalador | `.agents/build-and-test.md` |
| Modelo, validação, herança, ranqueamento (código) | `.agents/core.md` |
| Banco, migrações, comandos Tauri | `.agents/persistence.md` |
| Interface React, contrato por fixtures, testes de UI | `.agents/ui.md` |
