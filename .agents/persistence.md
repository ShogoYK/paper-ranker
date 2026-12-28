# Persistência (`crates/pr-store` e `src-tauri`)

A usuária só instala o `.exe`. Ela não tem servidor de banco, SQLite instalado nem rede. O banco é um único arquivo criado pelo próprio app.

## Onde ficam os dados

- O arquivo é `paper-ranker.db`, dentro de `app_local_data_dir()` do Tauri. No Windows, isso é `%LOCALAPPDATA%\com.paperranker.desktop\`. A pasta é criada na primeira abertura.
- A pasta é a Local, e não a Roaming (`%APPDATA%`), porque perfis móveis copiam a pasta Roaming no logon e no logoff, e copiar um SQLite aberto junto com o journal corrompe o arquivo ou perde gravações. Decidido na E2, antes de existir qualquer dado real.
- O identificador `com.paperranker.desktop` (em `tauri.conf.json`) é **contrato de dados**: se ele mudar, o app passa a procurar outra pasta e os dados "somem".
- O `rusqlite` usa o recurso `bundled`, que compila o SQLite dentro do executável. Nada é instalado à parte.

## Durabilidade

- O banco usa o modo padrão do SQLite: journal `DELETE` e `synchronous=FULL`. Ele é seguro contra queda de energia. Não mude para WAL sem motivo.
- O `paper-ranker.db-journal` que aparece durante uma gravação é o que recupera o banco depois de uma queda. Nunca apague esse arquivo.
- `Store::commit` grava numa única transação: tudo ou nada.
- As chaves estrangeiras dos pré-requisitos são `DEFERRABLE INITIALLY DEFERRED`, para que uma tarefa e o pré-requisito dela possam ser gravados no mesmo commit.
- O `ON DELETE CASCADE` é só uma rede de segurança. Limpar as referências ao excluir é regra da `Library` (ver `.agents/core.md`).

## Formatos gravados

- IDs: UUID em texto minúsculo com hífens.
- Datas e horas: RFC 3339 com nanossegundos e `Z`. Como a largura é fixa, a ordem do texto é a ordem do tempo.
- Prazo: `AAAA-MM-DD`.
- Status: o nome que o serde dá ao `Status` do `pr-core` (o mesmo do JSON do retrato).
- As faixas de urgência, importância e dificuldade **não** são repetidas em CHECKs do SQL: elas vivem em `pr-core/src/task.rs` e são revalidadas na leitura (`rows.rs`).

## Migrações

- Cada migração é um arquivo `crates/pr-store/migrations/000N_*.sql`, listado no fim de `MIGRATIONS` (`migrate.rs`). A versão fica em `PRAGMA user_version`, e cada migração roda na própria transação.
- Nunca edite uma migração que já foi publicada.
- Cada versão de schema tem uma fixture em `crates/pr-store/tests/fixtures/vN.db`, que é um banco real daquela versão. Um teste prova que ele abre na versão atual com os dados intactos. Nunca regere uma fixture; ao criar a versão N, adicione `vN.db` e o teste dela.
- **Cópia antes de migrar** (`pr-store/src/safety_copy.rs`, chamada por `SqliteStore::open`; os testes passam outra lista de migrações a `SqliteStore::open_migrating`, atrás da feature `testing`):
  - um banco em versão anterior à atual é copiado com `VACUUM INTO` para `paper-ranker.db.v{n}.bak`, em que `{n}` é a versão dele; um banco novo (versão 0) não é copiado;
  - a cópia nunca sobrescreve: com o nome ocupado, vai para `.v{n}-AAAAMMDD-HHMMSS-mmm.bak`;
  - se a cópia falhar, nada é migrado e o erro é `StoreError::SafetyCopy`; um banco danificado descoberto na cópia continua saindo como `NotADatabase`;
  - uma queda no meio pode deixar uma cópia parcial: para recuperar, olhe a cópia mais nova.
- A migração 3 cria `tags.color` (`#CDC3E6` por padrão, a cor inicial da Extra). Os nomes **não** têm `UNIQUE` no SQL: a unicidade vive em `pr-core`.
- `SqliteStore::commit` aplica `Changes` numa transação, na ordem `tag_upserts` → `upserts` → `deletes` → `tag_deletes`; excluir uma tag apaga antes as linhas dela em `task_tags`.
- A migração 2 cria a coluna `article` (texto; nula = sem artigo). A leitura **não** aplica a regra do artigo, ao contrário das faixas de "Formatos gravados" (o porquê: design do campo Artigo, seção 5).

## Quando o banco não abre

- **Banco de uma versão mais nova do app:** a abertura é recusada (`StoreError::NewerSchema`) e o arquivo não é alterado.
- **Arquivo danificado ou que não é SQLite:** dá `StoreError::NotADatabase` e o app não altera o arquivo sozinho. A tela mostra onde ele está (`damaged_database`) e oferece "Começar do zero" (`set_aside_damaged_database`), que só age nesse caso.
  - O banco é renomeado para `paper-ranker.db.danificado-AAAAMMDD-HHMMSS-mmm`, e os `-journal`, `-wal` e `-shm` presentes vão junto, com o mesmo nome base.
  - Nada é apagado, e um destino que já existe faz a operação falhar sem mover nada.
  - Os companheiros são movidos antes do `.db`, e um movimento que falha desfaz os anteriores.
  - Ao abrir o banco, a recuperação do próprio SQLite pode agir antes de qualquer ação do app. Um teste da E4 viu um `-journal` inválido ao lado do banco danificado ser apagado nesse momento.
- **Em qualquer erro de abertura,** o app continua aberto. Cada comando devolve a mensagem em pt-BR e tenta abrir de novo (`Backend::run`).

## Erros em pt-BR

`StoreError` (`crates/pr-store/src/error.rs`) traduz os códigos do SQLite que a usuária pode encontrar: banco danificado, travado por outro programa (depois dos 5 s de `busy_timeout`), somente leitura e disco cheio. Outro código chega como "Erro no banco de dados:" seguido do detalhe do SQLite. Uma associação que aponta para tarefa inexistente vira `InvalidData` na leitura, nunca pânico.

## Uma instância só

O `tauri-plugin-single-instance` faz com que abrir o app de novo só traga a janela que já está aberta para a frente. Sem isso, duas janelas com retratos diferentes poderiam sobrescrever as edições uma da outra, porque o `update_task` envia o rascunho inteiro.

## Comandos

- Os comandos ficam em `src-tauri/src/commands.rs` e são registrados por `with_commands`.
- Todos são `async`, para não travar a janela durante o `busy_timeout` de 5 s.
- Os que alteram dados devolvem o retrato completo. As exceções são `open_article` e `cancel_import` (`()`), `pick_article` e `export_backup` (caminho ou `null`), `inspect_backup` (`BackupSummary` ou `null`) e `damaged_database` (caminho ou `null`).
- Toda recusa de comando chega como `{ field?, message }` (`CommandError`, `src-tauri/src/error.rs`): `message` em pt-BR e, quando o core aponta um campo do rascunho (`ValidationError::field`), o nome dele em `field` (inclusive `open_article` sobre um artigo gravado que a regra recusa: `article`). As demais não têm `field`. Recusas do próprio Tauri (argumento que não desserializa) chegam como texto.
- Os argumentos chegam do JS em camelCase: `{ id }` e `{ draft: { title, urgency, importance, … } }`.
- Tags: `create_tag { draft: { name, color } }`, `update_tag { id, draft }` e `delete_tag { id }` devolvem o retrato, como os de tarefa.
- Os testes IPC (`src-tauri/tests/commands.rs`) invocam cada comando pelo `tauri::test`, com uma pasta temporária. Eles nunca tocam na pasta de dados real.

## Fronteira de confiança

A tela não é confiável para escolher em que arquivo o app mexe.

- **Vem da tela:** rascunhos de tarefa e de tag, IDs e o texto do artigo. O core valida tudo antes de gravar.
- **Nunca vem da tela:** caminho de arquivo para ler ou escrever. Nenhum comando recebe caminho: o backup é escolhido num diálogo nativo aberto pelo Rust, e a pasta de dados é a do Tauri.
- **Artigo:** o caminho do arquivo é um dado da tarefa e chega no rascunho; por isso `open_article` recebe só o ID e revalida o que está gravado.
- A tela recebe caminhos só para mostrar (backup salvo, banco danificado) ou para preencher o rascunho (`pick_article`).
- `capabilities/default.json` só libera `core:default`: a tela não chama os plugins de diálogo nem de abertura.

## Artigo

- O texto do artigo vai no rascunho; `create_task` e `update_task` o normalizam, e a recusa volta com `field: "article"`.
- `open_article { id }` lê a tarefa gravada e revalida com `classify_article` antes de pedir qualquer coisa ao sistema, então um caminho de rede ou um `.exe` já gravado é recusado. Sem artigo, responde "Essa tarefa não tem artigo."; arquivo ausente, "Arquivo não encontrado: …". Não altera dados.
- `pick_article` abre o seletor nativo com o filtro "Artigo" (`ARTICLE_EXTENSIONS`) e devolve `null` se cancelado. O caminho escolhido não é confiável: quem valida é o salvar.
- Os pedidos ao sistema passam pela trait `Desktop` (`src-tauri/src/desktop.rs`). `run()` registra a `SystemDesktop` (`tauri-plugin-opener` e `tauri-plugin-dialog`, chamados do Rust); os testes IPC usam `RefusingDesktop` (o padrão em `tests/support/`) ou `RecordingDesktop` (`tests/support/recording.rs`).
- O `opener` é registrado com `open_js_links_on_click(false)` e sem permissão `opener:` em `capabilities/default.json`: a tela não tem caminho até ele.
- "Não foi possível abrir o artigo: …" e "Não foi possível usar o arquivo escolhido: …" trazem o texto do erro do sistema, que pode vir em inglês.

## Backup

- **Formato:** `{ app: "paper-ranker", version, exportedAt, tags, tasks }`, com as tarefas no mesmo JSON do retrato. O formato e toda a validação moram em `pr-core/src/backup.rs` (ver `.agents/core.md`).
- **Fixture do formato:** cada versão tem uma fixture `crates/pr-core/tests/fixtures/backup-vN.json`, que nunca é regerada, e o teste não tem atalho para isso. Para mudar o formato, suba `BACKUP_VERSION`, adicione a fixture da versão nova com o teste dela e mantenha os testes que leem as anteriores. A versão 2 acrescentou `article`: um v1 importa sem artigo, e um app que só conhece o v1 recusa o v2 como versão mais nova. A versão 3 acrescentou `tags` (`{ id, name, color }`, com a Extra): um v1/v2 importa com a Extra na cor padrão.
- **Arquivos:** `src-tauri/src/backup_file.rs` lê e grava. Exportar grava em `<destino>.tmp`, faz `sync` e renomeia por cima, então um erro no meio deixa o arquivo antigo intacto.
- **Importar:**
  - `inspect_backup` abre o diálogo, valida o arquivo, devolve o resumo para a confirmação e guarda no `Backend` o caminho e o que leu. Cancelar ou falhar não guarda nada, e apaga a escolha anterior;
  - `import_backup` não tem argumentos: relê o arquivo guardado e só importa se ele ainda for igual ao confirmado. Cada confirmação vale uma vez, mesmo quando a importação falha: para tentar de novo, é preciso escolher o arquivo outra vez;
  - `cancel_import` é chamado quando a confirmação é cancelada e esquece a escolha;
  - antes de substituir, os dados atuais são exportados para `<pasta de dados>/backups/antes-de-importar-AAAAMMDD-HHMMSS-mmm.json`, sem sobrescrever (`create_new`);
  - se essa cópia falhar, nada é importado;
  - como a substituição é gravada: `.agents/core.md`, `Library::import`.
- **Diálogos de arquivo:** `export_backup` e `inspect_backup` os abrem pela trait `Desktop`. Títulos, filtro e nome sugerido ficam em `backup_file.rs`: o filtro é "Backup do Paper Ranker" (`.json`); exportar sugere `paper-ranker-backup-AAAA-MM-DD.json` com a data local e devolve o caminho salvo para o aviso. O `tauri-plugin-dialog` é registrado em `run()`, fora do `with_commands`, para os testes IPC não dependerem dele.

## Pendências

Ficam no spec, seção 13, "Pendências abertas".
