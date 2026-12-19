# Core (`crates/pr-core`)

Rust puro, sem Tauri nem banco. As regras de negócio estão no spec (seções 3 e 4); aqui fica só onde cada uma mora e o que o código garante.

## Módulos

| Módulo | Responsabilidade |
|---|---|
| `task.rs` | `Task`, `TaskDraft`, IDs (`TaskId`, `TagId::EXTRA`), valores validados (`Urgency`, `Importance`, `Difficulty`), `ValidationError` |
| `estimate.rs` | `estimated_minutes` e minutos por página de cada dificuldade |
| `status.rs` | `start`, `pause`, `complete`, `reopen` e `TransitionError` |
| `graph.rs` | `validate_prerequisites` (auto-referência, ID desconhecido, ciclo) e a travessia de dependentes ativos |
| `inherit.rs` | `effective_attributes`: valores efetivos e a tarefa de origem de cada um |
| `rank.rs` | `Criterion`, `DEFAULT_CRITERIA`, `EXTRAS_CRITERIA` e a ordenação com pré-requisito antes do dependente |
| `snapshot.rs` | `snapshot` / `snapshot_with`: monta o retrato (em andamento, fila, extras, concluídas) |

## Fluxo

`TaskDraft` → `Task::create` / `Task::update` (validação) → `validate_prerequisites` (antes de gravar) → `snapshot_with`, que chama `effective_attributes`, `estimated_minutes` e a ordenação.

## Invariantes garantidas pelo código

- Cada tarefa aparece em exatamente uma seção do `Snapshot`.
- A ordem é determinística: depois dos critérios, desempata pelo `TaskId`.
- `effective_attributes` e `snapshot` terminam e devolvem todas as tarefas mesmo com ciclo ou pré-requisito inexistente já gravados nos dados.
- `Task::update` e as transições de status não alteram a tarefa quando falham.
- Urgência, importância e dificuldade serializam como números (1–5); o JSON usa camelCase.

## Testes

Um arquivo por módulo em `crates/pr-core/tests/`, pela API pública; helpers em `tests/support/mod.rs`.
