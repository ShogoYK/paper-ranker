# Core (`crates/pr-core`)

Rust puro, sem Tauri nem banco. As regras de negócio estão no spec (seções 3 e 4); aqui fica só onde cada uma mora e o que o código garante.

## Módulos

| Módulo | Responsabilidade |
|---|---|
| `task.rs` | `Task`, `TaskDraft`, `TaskId`, valores validados (`Urgency`, `Importance`, `Difficulty`), `ValidationError` e `DraftField` (o campo do rascunho que cada erro aponta) |
| `tag.rs` | `Tag`, `TagDraft`, `TagId` (`TagId::EXTRA` fixo), `EXTRA_TAG_NAME`, `EXTRA_TAG_COLOR`, a regra de nome (`normalize_name`, `refuse_duplicate_name`) e de cor (`normalize_color`), `refuse_unknown_tags` e `TagError`, com as mensagens em pt-BR |
| `backup.rs` | `Backup` (envelope JSON versionado, `to_json`, `parse`, `tags`, `tasks`), `BackupSummary`, `BackupError` |
| `article.rs` | o campo Artigo: `ARTICLE_EXTENSIONS`, `normalize_article` (salvar), `classify_article` (abrir; diz se é `Article::Link` ou `Article::File`) e `ArticleError`, com as mensagens em pt-BR |
| `status.rs` | `Action`, a tabela de transições (`start`, `pause`, `complete`, `reopen`), `available_actions` e `TransitionError` |
| `graph.rs` | `validate_prerequisites` (auto-referência, ID desconhecido, ciclo), a travessia de dependentes ativos e o que excluir uma tarefa afeta (`affected_by_deleting`) |
| `inherit.rs` | `effective_attributes`: valores efetivos e a tarefa de origem de cada um |
| `rank.rs` | `Criterion`, `DEFAULT_CRITERIA`, `EXTRAS_CRITERIA` (internos do crate) e a ordenação com pré-requisito antes do dependente |
| `snapshot.rs` | `snapshot(tasks, tags)`: monta o retrato (em andamento, fila, extras, concluídas e as tags) |
| `store.rs` | trait `Store` (`load` devolve `Stored { tasks, tags }`, `commit` atômico) e `Changes` (`tag_upserts`, `upserts`, `deletes`, `tag_deletes`, aplicados nessa ordem) |
| `library.rs` | `Library`: o que cada comando faz (criar, editar, começar, pausar, concluir, reabrir, excluir, criar/editar/excluir tag, exportar, importar), `task(id)` (uma tarefa gravada) e `LibraryError` |
| `testing.rs` | Só com a feature `testing`: helpers de teste (inclusive os que montam um `Backup` pela `Library`), o cenário de segunda-feira e o `MemoryStore` |

## Fluxo

`TaskDraft` → `Task::create` / `Task::update` (validação) → `validate_prerequisites` (antes de gravar) → `snapshot`, que chama `effective_attributes` e a ordenação. O tempo estimado é só `Task::minutes`, o que ela informou; o core nunca o deriva das páginas.

Cada comando da `Library`: `Store::load` → mudança numa cópia → validação → um único `Store::commit` → `load` de novo → `snapshot`. Um erro antes do commit não grava nada. Se o commit deu certo e a releitura falhou, o erro é `SavedButNotReloaded`, cuja mensagem diz que a alteração foi gravada. Excluir uma tarefa também a tira dos pré-requisitos das dependentes, no mesmo commit. Excluir uma tag a tira de todas as tarefas, concluídas inclusive, no mesmo commit.

## Tags

As regras estão no design das tags (`docs/superpowers/specs/2026-12-24-gerenciamento-de-tags-design.md`, seção 5) e inteiras em `tag.rs` e `library.rs`. Nome: sem espaços nas pontas, 1 a 40 caracteres, único sem diferenciar maiúsculas (comparação por `to_lowercase`, a própria tag não conta), contra todas as tags, a Extra inclusive. Cor: `#RRGGBB`, gravada em maiúsculas. A Extra só troca a cor: `update_tag` recusa outro nome e `delete_tag` a recusa (`TagError::SystemTag`). O retrato leva `tags` na ordem em que o `Store` as entrega (o banco, por ID, só para ser determinística); quem ordena para mostrar é a UI. As tags não entram no ranqueamento.

## Artigo

A regra está no design do campo (`docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md`, seção 5) e inteira em `article.rs`. `normalize_article` limpa o texto (vazio vira `None`) e o classifica. Ela roda em `Task::create` e `Task::update`, pelo `TaskDraft`; `classify_article` roda de novo ao abrir. As transições de status não revalidam o artigo. `Task::validated_keeping_article_as_given` (importação de backup) guarda o texto como veio, sem recusar; só o texto em branco para `normalize_article` vira `None`.

## Invariantes garantidas pelo código

- Cada tarefa aparece em exatamente uma seção do `Snapshot`.
- A ordem é determinística: depois dos critérios, desempata pelo `TaskId`.
- `effective_attributes` e `snapshot` terminam e devolvem todas as tarefas mesmo com ciclo ou pré-requisito inexistente já gravados nos dados.
- `Task::update` e as transições de status não alteram a tarefa quando falham.
- O retrato que um comando da `Library` devolve vem sempre do que foi gravado, porque ela recarrega depois do commit.
- Urgência, importância e dificuldade serializam como números (1–5); o JSON usa camelCase.
- Cada `RankedTask` traz `actions`, as transições que o status atual permite. A UI desenha os botões a partir dele.
- Cada `RankedTask` traz `affectedByDeletion`: as tarefas (concluídas inclusive, na ordem das seções) que perdem o pré-requisito se ela for excluída. É a mesma regra que `Library::delete` aplica.
- Uma tarefa só aceita tags conhecidas: `Library` chama `refuse_unknown_tags` ao criar e editar, e `Backup::parse` confere as tarefas contra as tags do arquivo (no v1/v2, só a Extra).
- Todo `Snapshot` traz as tags: `snapshot` as exige como argumento.
- Os campos de `Backup` são privados fora do crate: lá ele só nasce de `Backup::parse`, que valida o arquivo, ou de `Library::export`, que copia o que está gravado. `Library::import` não recebe backup montado à mão.
- `Backup::parse` passa cada tarefa por `Task::validated_keeping_article_as_given`, que é a mesma regra do formulário (menos a do artigo, ver "Artigo") mais "concluída ⇔ tem data de conclusão". Depois recusa IDs repetidos e roda `validate_prerequisites` em todas. Um erro aponta a posição da tarefa no arquivo.
- Um artigo que passa na regra é um link `http(s)` ou o caminho absoluto de um arquivo com extensão de `ARTICLE_EXTENSIONS`, nunca um texto que começa com dois separadores (caminho de rede). Uma unidade de rede mapeada (`Z:\`) não se distingue de um disco local e é aceita.
- `Library::import` substitui tudo num único commit: grava as tags e as tarefas do backup e exclui só as atuais (tarefas e tags) que não estão nele.
- O backup v3 leva `tags`. `Backup::parse` recusa tag inválida (`InvalidTag`, pela posição), nome ou ID repetido (`DuplicateTag`), arquivo sem a Extra (`MissingExtraTag`) e ignora o nome da Extra que vier no arquivo. Um v1/v2 importa com a Extra na cor padrão e sem tags do usuário.

## Testes

Um arquivo por módulo em `crates/pr-core/tests/`, pela API pública. Os helpers ficam em `pr_core::testing`, atrás da feature `testing`. O `pr-core` liga a feature para os próprios testes com uma dev-dependency nele mesmo; `pr-store` e `src-tauri` a ligam nas dev-dependencies deles. O `pr-store` tem a própria feature `testing`, ligada do mesmo jeito, que expõe `SqliteStore::open_migrating`. O cenário de segunda-feira (`testing::monday`) é exatamente o da seção 4 do spec.
