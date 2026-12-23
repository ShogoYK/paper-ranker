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
- Status: `pending`, `inProgress` ou `done`.
- As faixas de urgência, importância e dificuldade **não** são repetidas em CHECKs do SQL: elas vivem em `pr-core/src/task.rs` e são revalidadas na leitura (`rows.rs`).

## Migrações

- Cada migração é um arquivo `crates/pr-store/migrations/000N_*.sql`, listado no fim de `MIGRATIONS` (`migrate.rs`). A versão fica em `PRAGMA user_version`, e cada migração roda na própria transação.
- Nunca edite uma migração que já foi publicada.
- Cada versão de schema tem uma fixture em `crates/pr-store/tests/fixtures/vN.db`, que é um banco real daquela versão. Um teste prova que ele abre na versão atual com os dados intactos. Nunca regere uma fixture; ao criar a versão N, adicione `vN.db` e o teste dela.
- **Antes de criar a migração 2,** implemente uma cópia `paper-ranker.db.v{n}.bak` antes de migrar, com teste.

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
- Os que alteram dados devolvem `Result<Snapshot, String>`: o retrato completo, ou a mensagem em pt-BR. As exceções são `export_backup` (`()`), `inspect_backup` (`BackupSummary`) e `damaged_database` (caminho ou `null`). `estimate_minutes` não lê nem altera dados: devolve os minutos de `pr_core::page_estimate` (`u32`) ou a mensagem de validação do core.
- Os argumentos chegam do JS em camelCase: `{ id }` e `{ draft: { title, urgency, importance, … } }`.
- Os testes IPC (`src-tauri/tests/commands.rs`) invocam cada comando pelo `tauri::test`, com uma pasta temporária. Eles nunca tocam na pasta de dados real.

## Backup

- **Formato:** `{ app: "paper-ranker", version, exportedAt, tasks }`, com as tarefas no mesmo JSON do retrato. O formato e toda a validação moram em `pr-core/src/backup.rs` (ver `.agents/core.md`).
- **Fixture do formato:** `crates/pr-core/tests/fixtures/backup-v1.json` nunca é regerada, e o teste não tem atalho para isso. Para mudar o formato, suba `BACKUP_VERSION`, adicione `backup-v2.json` com o teste dele e mantenha o teste que lê o v1.
- **Arquivos:** `src-tauri/src/backup_file.rs` lê e grava. Exportar grava em `<destino>.tmp`, faz `sync` e renomeia por cima, então um erro no meio deixa o arquivo antigo intacto.
- **Importar:**
  - `inspect_backup` valida o arquivo para a tela de confirmação, e `import_backup` lê e valida de novo antes de gravar;
  - antes de substituir, os dados atuais são exportados para `<pasta de dados>/backups/antes-de-importar-AAAAMMDD-HHMMSS-mmm.json`, sem sobrescrever (`create_new`);
  - se essa cópia falhar, nada é importado;
  - como a substituição é gravada: `.agents/core.md`, `Library::import`.
- **Diálogo de arquivo:** o caminho vem do `tauri-plugin-dialog` (`dialog:allow-save` e `dialog:allow-open` em `capabilities/default.json`). O plugin é registrado em `run()`, fora do `with_commands`, para os testes IPC não dependerem dele.

## Pendências

Ficam no spec, seção 13, "Pendências abertas".
