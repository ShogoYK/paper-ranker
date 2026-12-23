# Core (`crates/pr-core`)

Rust puro, sem Tauri nem banco. As regras de negócio estão no spec (seções 3 e 4); aqui fica só onde cada uma mora e o que o código garante.

## Módulos

| Módulo | Responsabilidade |
|---|---|
| `task.rs` | `Task`, `TaskDraft`, IDs (`TaskId`, `TagId::EXTRA`), valores validados (`Urgency`, `Importance`, `Difficulty`), `ValidationError` |
| `backup.rs` | `Backup` (envelope JSON versionado, `to_json`, `parse`), `BackupSummary`, `BackupError` |
| `article.rs` | o campo Artigo: `ARTICLE_EXTENSIONS`, `normalize_article` (salvar), `classify_article` (abrir; diz se é `Article::Link` ou `Article::File`) e `ArticleError`, com as mensagens em pt-BR |
| `estimate.rs` | `estimated_minutes`, `page_estimate` (a mesma conta, para o exemplo do formulário; recusa o que uma tarefa recusaria) e minutos por página de cada dificuldade |
| `status.rs` | `Action`, a tabela de transições (`start`, `pause`, `complete`, `reopen`), `available_actions` e `TransitionError` |
| `graph.rs` | `validate_prerequisites` (auto-referência, ID desconhecido, ciclo) e a travessia de dependentes ativos |
| `inherit.rs` | `effective_attributes`: valores efetivos e a tarefa de origem de cada um |
| `rank.rs` | `Criterion`, `DEFAULT_CRITERIA`, `EXTRAS_CRITERIA` e a ordenação com pré-requisito antes do dependente |
| `snapshot.rs` | `snapshot` / `snapshot_with`: monta o retrato (em andamento, fila, extras, concluídas) |
| `store.rs` | trait `Store` (`load`, `commit` atômico) e `Changes` |
| `library.rs` | `Library`: o que cada comando faz (criar, editar, começar, pausar, concluir, reabrir, excluir, exportar, importar), `task(id)` (uma tarefa gravada) e `LibraryError` |
| `testing.rs` | Só com a feature `testing`: helpers de teste, o cenário de segunda-feira e o `MemoryStore` |

## Fluxo

`TaskDraft` → `Task::create` / `Task::update` (validação) → `validate_prerequisites` (antes de gravar) → `snapshot_with`, que chama `effective_attributes`, `estimated_minutes` e a ordenação.

Cada comando da `Library`: `Store::load` → mudança numa cópia → validação → um único `Store::commit` → `load` de novo → `snapshot`. Um erro antes do commit não grava nada. Se o commit deu certo e a releitura falhou, o erro é `SavedButNotReloaded`, cuja mensagem diz que a alteração foi gravada. Excluir uma tarefa também a tira dos pré-requisitos das dependentes, no mesmo commit.

## Artigo

A regra está no design do campo (`docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md`, seção 5) e inteira em `article.rs`. `normalize_article` limpa o texto (vazio vira `None`) e o classifica. Ela roda em `Task::create` e `Task::update`, pelo `TaskDraft`; `classify_article` roda de novo ao abrir. As transições de status não revalidam o artigo. `Task::validated` (importação de backup) guarda o texto como veio, sem recusar; só o texto em branco para `normalize_article` vira `None`.

## Invariantes garantidas pelo código

- Cada tarefa aparece em exatamente uma seção do `Snapshot`.
- A ordem é determinística: depois dos critérios, desempata pelo `TaskId`.
- `effective_attributes` e `snapshot` terminam e devolvem todas as tarefas mesmo com ciclo ou pré-requisito inexistente já gravados nos dados.
- `Task::update` e as transições de status não alteram a tarefa quando falham.
- O retrato que um comando da `Library` devolve vem sempre do que foi gravado, porque ela recarrega depois do commit.
- Urgência, importância e dificuldade serializam como números (1–5); o JSON usa camelCase.
- Cada `RankedTask` traz `actions`, as transições que o status atual permite. A UI desenha os botões a partir dele.
- Uma tarefa só aceita tags conhecidas; na v1, só `TagId::EXTRA`.
- Só existe `Backup` válido: `Backup::parse` passa cada tarefa por `Task::validated`, que é a mesma regra do formulário (menos a do artigo, ver "Artigo") mais "concluída ⇔ tem data de conclusão". Depois recusa IDs repetidos e roda `validate_prerequisites` em todas. Um erro aponta a posição da tarefa no arquivo.
- Um artigo que passa na regra é um link `http(s)` ou o caminho absoluto de um arquivo com extensão de `ARTICLE_EXTENSIONS`, nunca um texto que começa com dois separadores (caminho de rede). Uma unidade de rede mapeada (`Z:\`) não se distingue de um disco local e é aceita.
- `Library::import` substitui tudo num único commit: grava as tarefas do backup e exclui só as atuais que não estão nele.

## Testes

Um arquivo por módulo em `crates/pr-core/tests/`, pela API pública. Os helpers ficam em `pr_core::testing`, atrás da feature `testing`. O `pr-core` liga a feature para os próprios testes com uma dev-dependency nele mesmo; `pr-store` e `src-tauri` a ligam nas dev-dependencies deles. O cenário de segunda-feira (`testing::monday`) é exatamente o da seção 4 do spec.
