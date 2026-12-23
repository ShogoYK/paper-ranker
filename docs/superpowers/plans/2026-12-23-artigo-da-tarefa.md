# Plano — Artigo da tarefa

Spec: `docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md` (a autoridade; leia a seção da sua tarefa inteira antes de começar). Mocks: `docs/superpowers/mocks/formulario.html`, `recomendacao.html`, `tarefas.html` (estado normal) e `artigo.html` (avisos), cada um com o PNG ao lado.

Execução por subagentes, uma tarefa por vez, com commit ao fim de cada uma no branch `main` (prática do projeto; ponto de rollback: tag `pre-artigo`).

## Global Constraints

- Leia `CLAUDE.md` e o `.agents/<área>.md` da sua área antes de mexer no código. As regras de lá valem aqui, em especial:
  - **Sem comentários no código.** Vontade de comentar é sinal de design errado: refaça.
  - **Fonte única:** toda regra do artigo (normalização, classificação, extensões, mensagens) mora em `crates/pr-core`. TypeScript não repete a regra nem a lista de extensões.
  - **Testes caçam bugs:** pela interface pública, de ponta a ponta, cada um falhando se a regra que protege quebrar. TDD: escreva o teste, veja-o falhar pelo motivo certo, depois implemente. Nunca ajuste a asserção para ficar verde.
  - Identificadores em inglês; textos da interface e mensagens em pt-BR.
  - 100% offline; nada que impeça macOS/Linux.
- Gate: `npm run check` com exit 0 e **zero avisos** ao fim de cada tarefa (ver `.agents/build-and-test.md`).
- Nunca edite `0001_initial.sql`, `crates/pr-store/tests/fixtures/v1.db` nem `crates/pr-core/tests/fixtures/backup-v1.json`; nunca regere uma fixture de formato antigo.
- Nome do campo: `article` em Rust e no JSON (camelCase já é o padrão); `null`/ausente = sem artigo.
- Não atualize `.agents/*.md`, o spec principal nem a seção 13: isso é feito na tarefa final, depois da revisão.
- Commit no fim, mensagem em pt-BR no estilo do `git log` (ex.: `feat(core): …`), terminando com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- A regra do artigo existe num lugar só (core) e é aplicada exatamente onde a seção 5 do spec manda: no salvar pelo formulário e no abrir; leitura do banco e import de backup não recusam.
- Nada abre um executável: só `http(s)` e as extensões da lista.
- Dados antigos (banco v1, backup v1) continuam abrindo intactos.

### Task 1: Core — regra do artigo e campo na tarefa

Spec: seções 2, 5 e 9.

- Novo módulo em `crates/pr-core/src/` (registre em `lib.rs` e exporte o necessário) com:
  - normalização: tira espaços nas pontas e um par de aspas duplas em volta; vazio depois disso = sem artigo;
  - classificação em link ou arquivo, com as regras exatas da seção 5 (esquema `http`/`https` sem diferenciar maiúsculas e com endereço depois; caminho absoluto por regra fixa: `C:\…`, `C:/…`, `\\servidor\…`, `/…`, igual em qualquer sistema; extensões `.pdf .epub .doc .docx .odt .pptx .txt .md .html .htm`, sem diferenciar maiúsculas);
  - a lista de extensões exposta para o filtro do seletor (Task 5) e usada para montar a mensagem;
  - erros com `Display` em pt-BR. Tipo não aceito, texto exato: "Tipo de arquivo não aceito. Use PDF, EPUB, DOC, DOCX, ODT, PPTX, TXT, MD ou HTML, ou um link que comece com http:// ou https://." (a lista no texto sai da lista do core; `.htm` não aparece em separado porque é HTML). Caminho relativo e texto que não é caminho nem link: mensagens próprias no mesmo tom.
- `TaskDraft` e `Task` ganham `article`. `Task::create`/`Task::update` normalizam e recusam pelo core (o erro entra em `ValidationError`, que hoje é `Copy`: ajuste o design se precisar). `Task::validated` (usado pelo backup) **não** recusa artigo fora da regra: guarda o texto como veio. Pense no tipo: o que a tarefa guarda é texto; a classificação é uma função que o abrir também vai chamar.
- Atualize `pr_core::testing` se os helpers precisarem do campo (o cenário de segunda-feira continua igual na ordem).
- O teste de contrato `crates/pr-core/tests/ui_contract.rs` vai falhar porque o JSON ganhou `article`: regere as fixtures de `ui/fixtures/` pelo caminho que `.agents/ui.md` descreve e confira que o diff é só `"article": null`. Atualize o tipo TS em `ui/api/types.ts` para o `npm run check` passar (só o tipo; nada de tela).
- Testes: um arquivo em `crates/pr-core/tests/` para a regra (todas as formas aceitas, cada recusa, aspas, espaços, vazio, maiúsculas na extensão e no esquema, `file:`, `javascript:`, `mailto:`, `.exe`, `.lnk`, caminho relativo, `C:` sem barra) e testes de `Task` (criar e editar recusam; `validated` aceita o texto inválido como veio).

### Task 2: Banco — cópia de segurança antes de migrar

Spec: seção 7, segundo item. Regra atual em `.agents/persistence.md` ("Antes de criar a migração 2").

- Em `crates/pr-store`, antes de aplicar migrações num banco com versão entre 1 e `SCHEMA_VERSION - 1`, gravar uma cópia consistente do banco em `paper-ranker.db.v{n}.bak` (n = versão encontrada), ao lado do arquivo. Use um mecanismo do SQLite que gere cópia consistente (ex.: `VACUUM INTO` ou a API de backup), não uma cópia de bytes com o banco aberto.
- Nome ocupado: a nova cópia leva data e hora no nome, no mesmo padrão do `danificado-AAAAMMDD-HHMMSS-mmm` já existente (reuse o formatador que existir; não duplique). Nunca sobrescreva.
- Banco novo (versão 0) ou já atual: sem cópia.
- Cópia falhou: não migra, devolve erro com mensagem pt-BR que diz o motivo; o banco fica intacto.
- Como hoje só existe a migração 1, o teste precisa de um jeito de exercitar "banco na versão 1 com uma migração pendente". Prefira desenhar a função para receber a lista de migrações (ou equivalente) a criar a migração 2 aqui; a migração 2 real é da Task 3.
- Testes em `crates/pr-store/tests/`: cópia criada com o conteúdo do banco; nome ocupado gera nome com data; banco novo sem cópia; falha na cópia (ex.: destino impossível) não migra e não altera o banco.

### Task 3: Banco — migração 2 com a coluna do artigo

Spec: seção 7.

- `crates/pr-store/migrations/0002_article.sql`: coluna de texto, nula = sem artigo. Liste em `MIGRATIONS`.
- `rows.rs` lê e grava o campo. Na leitura, o artigo **não** é recusado pela regra do core (spec seção 5, "Onde a regra é aplicada").
- Fixture `crates/pr-store/tests/fixtures/v2.db`: banco real na versão 2 com pelo menos uma tarefa com link, uma com arquivo e uma sem artigo, gerado uma vez e nunca regerado (veja como `v1.db` foi feito e o teste dele em `tests/migrations.rs`). Teste que ela abre com os dados intactos.
- Teste que `v1.db` abre na versão 2, com as tarefas sem artigo e com a cópia `.v1.bak` criada ao lado (sobre uma cópia temporária da fixture, nunca sobre ela).
- Ida e volta de uma tarefa com artigo pelo `SqliteStore`, e de uma com artigo fora da regra gravado direto no banco (a leitura não falha).

### Task 4: Backup v2

Spec: seção 7, item "Backup JSON". Regra em `.agents/persistence.md` ("Fixture do formato").

- `BACKUP_VERSION` = 2. Novo `crates/pr-core/tests/fixtures/backup-v2.json`, com tarefas com link, com arquivo e sem artigo, e o teste dele. O teste do v1 continua passando (tarefas sem artigo).
- Import não recusa artigo fora da regra (o teste prova isso com um artigo `.exe` no arquivo: importa, e a classificação continua recusando ao abrir).
- Ida e volta exportar → importar preserva o artigo (no core e no teste IPC de `src-tauri/tests/backup.rs`, se ele cobrir os campos).

### Task 5: Comandos Tauri — conferir, abrir e escolher

Spec: seções 4, 6 e 8.

- Adicione o `tauri-plugin-opener` ao `src-tauri` (versão 2), registrado em `run()` fora do `with_commands`, como o dialog. **Nenhuma** permissão `opener:` em `capabilities/default.json`.
- Comandos em `commands.rs`, registrados em `with_commands`, `async`:
  - `check_article { text }` → o texto normalizado (ou `null` se vazio) ou a mensagem do core. Não lê dados.
  - `open_article { id }` → lê a tarefa gravada; sem artigo ou artigo fora da regra → mensagem pt-BR; link → pede ao sistema para abrir a URL; arquivo inexistente → "Arquivo não encontrado: <caminho>. Ele pode ter sido movido ou apagado. Edite a tarefa para apontar o novo lugar."; arquivo existente → pede ao sistema para abrir o caminho. Devolve `()`; não altera dados.
  - `pick_article` → abre o seletor de arquivo do sistema (Rust API do `tauri-plugin-dialog`) com o filtro das extensões do core e devolve o caminho escolhido ou `null` se cancelado.
- O pedido ao sistema (abrir URL, abrir caminho, escolher arquivo) fica atrás de uma interface que os testes IPC substituem por uma falsa que registra as chamadas. Os testes nunca abrem nada de verdade.
- Testes IPC em `src-tauri/tests/` (padrão de `commands.rs` de lá, pasta temporária): `check_article` aceita/normaliza/recusa; `open_article` com link, arquivo existente, arquivo sumido, sem artigo, artigo `.exe` gravado (recusado sem chamar o sistema), tarefa inexistente; `pick_article` com escolha e com cancelamento.

### Task 6: Tela — campo Artigo no formulário

Spec: seções 2, 5 e 8. Mock: `formulario.html`/`.png` e `artigo.html` (recusa). Leia `.agents/ui.md` inteiro, em especial "Mocks de referência" e o `renderApp`/`mockIPC`.

- Campo "Artigo" depois de Notas e antes de Conhecimento extra, com o rótulo, a dica "opcional · arquivo no computador ou link", o exemplo "Cole o caminho ou o link" e o botão "Escolher arquivo…" exatamente como no mock. Caminho longo corta com reticências; a dica (`title`) mostra o texto inteiro.
- "Escolher arquivo…" chama `pick_article`; escolher põe o caminho no campo; cancelar não muda nada.
- Ao salvar: se o campo tem texto, chama `check_article` antes; erro → mensagem embaixo do campo (padrão `FieldMessage`/`aria-invalid`/`aria-describedby` que o formulário já usa) e não salva; ok → envia o texto normalizado no rascunho. Erro do salvar continua no aviso do formulário.
- Editar uma tarefa com artigo mostra o texto gravado.
- Testes de UI (`TaskDialog.test.tsx` ou vizinho), pelo `renderApp` com handlers que devolvem/lançam o que o core realmente produz (copie o `Display` do Rust): criar com link, com caminho entre aspas (vai normalizado), recusa embaixo do campo sem chamar `create_task`, escolher arquivo, cancelar o seletor, editar mantendo o artigo, apagar o artigo.

### Task 7: Tela — abrir o artigo

Spec: seções 2, 6 e 8. Mocks: `recomendacao.html`, `tarefas.html`, `artigo.html` (aviso).

- Fixtures: as tarefas que o mock mostra com artigo (Artigo paralelo 1, Artigo 1, Livro Y, Curiosidade Foucault) ganham artigo no cenário que gera `ui/fixtures/` (pelo teste de contrato do core; a ordem não muda). Se Livro Y ou Curiosidade não existirem no cenário, use as fixtures onde existem.
- Botão "Abrir artigo" (ícone do mock + texto) no bloco "Próxima tarefa", entre Começar e ⋯, só com artigo.
- Ícone do mock ao lado do título, sempre visível, só com artigo: cartão em andamento (frente do baralho), linhas de Depois, de Conhecimento extra, de Concluídas, e a coluna Título da tabela de Tarefas.
- Ícone e botão são `<button>` com nome acessível "Abrir artigo de <título>" e `title` com o endereço. Clique chama `open_article { id }`; não abre o editor da linha nem muda a frente do baralho; o primeiro toque já age (não passa pela regra de revelar de `useRowReveal`).
- Erro do `open_article` aparece no aviso único do app (`Notice`), como no mock `artigo.html`.
- O ícone (SVG do mock, cor `--lavender-text`) vira um componente único, usado em todos os lugares.
- Testes de UI: botão e ícones presentes só com artigo, em cada lugar; clique chama `open_article` com o id certo e não abre o editor; erro vira aviso; nome acessível.

### Task 8: Fechamento

Feito pelo controlador, não por um implementador.

- `npm run check`; app real (`npm run tauri dev` com CDP, ver `.agents/ui.md`) nos dois temas lado a lado com os mocks; PDF local e link de verdade abrindo; arquivo renomeado mostrando o aviso; recusa de `.exe` no formulário; migração sobre uma cópia do banco real (o banco real é guardado antes e devolvido).
- Revisão final do branch inteiro; depois dela, docs: `.agents/core.md`, `.agents/persistence.md` (cópia antes de migrar, migração 2, `open_article`/`check_article`/`pick_article`, opener só no Rust), `.agents/ui.md`, `docs/instalacao.md` se citar o formulário, seção 13 do spec principal (tirar a pendência da migração 2, linha datada em "Onde paramos").
- `npm run bundle` para gerar o instalador de novo.
