# Artigo da tarefa — design

Aprovado com o usuário em 2026-12-23. Aparência: `docs/superpowers/mocks/formulario.html`, `recomendacao.html`, `tarefas.html` (estado normal) e `artigo.html` (avisos). Os mocks são a fonte da verdade do que a tela mostra; este documento guarda o que eles não mostram.

## 1. Por quê

A estudante já tem o artigo da tarefa: um PDF baixado no computador ou uma página na web. Hoje ela precisa achar o arquivo por fora do app. Com o campo, um clique no cartão abre o artigo.

## 2. O que é

- Cada tarefa ganha **um** campo opcional, **Artigo**: um caminho de arquivo no computador ou um link. Um campo só, decidido pelo usuário.
- **Link** (`http://` ou `https://`): abre no navegador padrão.
- **Arquivo local**: abre no programa padrão do sistema para aquele tipo (no Windows, o leitor de PDF que ela usa). Forçar o navegador foi descartado pelo usuário.
- No formulário, o campo fica depois de Notas e antes de Conhecimento extra. Ele aceita colar o texto ou usar **Escolher arquivo…**, que abre o seletor de arquivos do sistema.
- O atalho para abrir:
  - no bloco "Próxima tarefa", o botão **Abrir artigo**, entre Começar e ⋯;
  - no cartão em andamento, nas linhas de Depois, de Conhecimento extra e de Concluídas, e na tabela da visão Tarefas, um ícone ao lado do título, sempre visível, só nas tarefas que têm artigo.

## 3. Metas, não metas e o que seria fracasso

- **Meta:** do cartão ao artigo aberto em um clique, sem sair procurando o arquivo.
- **Não metas:** várias referências por tarefa; visualizador de PDF dentro do app; baixar ou copiar o arquivo para a pasta do app; conferir se um link responde; formatar referência ABNT (está no `roadmap.md`).
- **Fracasso, mesmo funcionando:**
  - um clique no cartão executar um programa (`.exe`, `.bat`, atalho, script);
  - o app usar rede (a regra "100% offline" continua: quem acessa a rede é o navegador que o sistema abriu);
  - perder o campo num backup, numa migração ou ao abrir o banco com uma versão antiga;
  - um arquivo movido travar a edição da tarefa.

## 4. Abordagens consideradas

- **A. O Rust abre o que está gravado (escolhida pelo usuário).** O core valida e classifica o endereço. A tela chama `open_article` com o ID da tarefa; o Rust lê o artigo gravado, valida de novo e pede ao sistema para abrir. A tela nunca manda um caminho solto para o sistema abrir, então nem uma tela comprometida abre algo que não passou pela validação.
- **B. A tela abre pelo plugin `opener` em JS.** A permissão do plugin não consegue dizer "só estas extensões, em qualquer pasta": ou libera qualquer caminho (inclusive `.exe`), ou a validação teria de ser repetida em TypeScript, quebrando a fonte única. Descartada.
- **Link `<a href>` comum.** Dentro do WebView, ele navega a própria janela do app. Descartado.

## 5. Regras do campo (core)

Tudo isto mora em `crates/pr-core`, num lugar só.

- **Onde a regra é aplicada:** ao salvar pelo formulário e ao abrir. A leitura do banco e a importação de backup guardam o texto como veio, sem recusar: se a lista de extensões encolher numa versão futura, uma tarefa antiga não pode travar o app inteiro nem recusar um backup. Isso é seguro porque `open_article` revalida antes de pedir qualquer coisa ao sistema; um artigo gravado que não passa mais na regra mostra a mesma mensagem de recusa ao clicar, e editar a tarefa pede para corrigir.

- **Normalização ao salvar:** tira espaços nas pontas e um par de aspas duplas em volta (o "Copiar como caminho" do Explorer copia com aspas). Vazio depois disso = sem artigo.
- **Link:** começa com `http://` ou `https://` (sem diferenciar maiúsculas no esquema) e tem um endereço depois, sem espaços nem barras invertidas. Qualquer outro esquema (`file:`, `javascript:`, `mailto:` …) é recusado.
- **Arquivo:** caminho absoluto, julgado por uma regra fixa que não depende do sistema em que o app roda: letra de unidade (`C:\…` ou `C:/…`) ou POSIX (`/…`). `\a.pdf` é relativo, e `:` depois da unidade é recusado (fluxos alternativos do NTFS). **Caminho de rede é recusado** (`\\servidor\…`, `//servidor/…`): abrir um faria o próprio app acessar a rede e poderia enviar as credenciais do Windows a outro computador (decidido pelo usuário em 2026-12-23, depois da revisão final). Vale para qualquer texto que comece com dois separadores, inclusive `\\?\` e `\\.\`. Uma unidade de rede mapeada (`Z:\`) não se distingue de um disco local e é aceita (limite conhecido). Assim o resultado é o mesmo em qualquer máquina e nos testes. O caminho é guardado como foi digitado, com extensão na lista de leitura, sem diferenciar maiúsculas: `.pdf`, `.epub`, `.doc`, `.docx`, `.odt`, `.pptx`, `.txt`, `.md`, `.html`, `.htm`. Qualquer outra é recusada. Caracteres de controle são recusados em links e caminhos. A lista vive no core; a mensagem de erro e o filtro do seletor de arquivos saem dela.
- **Ao salvar, não se confere se o arquivo existe** (um pendrive desconectado não pode impedir a edição). A existência é conferida só ao abrir.
- **Mensagens (pt-BR),** mostradas embaixo do campo, como os outros erros do formulário. Para isso, o formulário chama antes de salvar um comando de checagem do core (`check_article`, no mesmo padrão de `estimate_minutes`), que devolve o texto normalizado ou a mensagem; o salvar continua validando no core, como rede de segurança, e um erro ali cai no aviso do formulário. O contrato de erro dos comandos de salvar não muda.
  - caminho de rede: "Caminho de rede não é aceito. Copie o arquivo para o computador e use o caminho local.";
  - tipo não aceito: "Tipo de arquivo não aceito. Use PDF, EPUB, DOC, DOCX, ODT, PPTX, TXT, MD ou HTML, ou um link que comece com http:// ou https://." (texto do mock `artigo.html`; a lista de extensões vem da lista do core);
  - link com espaço ou barra invertida, caminho relativo, e texto que não é caminho nem link: uma mensagem própria para cada um, no mesmo tom (`ArticleError`, em `article.rs`).

## 6. Abrir

- Comando Tauri `open_article { id }`. Lê a tarefa gravada, revalida o artigo e:
  - link → abre no navegador padrão;
  - arquivo → se não existe, devolve "Arquivo não encontrado: <caminho>. Ele pode ter sido movido ou apagado. Edite a tarefa para apontar o novo lugar." (aviso do topo, mock `artigo.html`); se existe, abre no programa padrão.
- Abrir não altera dados e não devolve retrato.
- O pedido ao sistema passa pelo `tauri-plugin-opener`, chamado só do Rust. Nenhuma permissão do `opener` é dada à tela em `capabilities`.
- **Escolher arquivo…** chama um comando do Rust que abre o seletor de arquivos com o filtro da lista do core e devolve o caminho escolhido (ou nada, se cancelado). A tela só põe o caminho no campo; quem valida é o salvar.

## 7. Dados

- **Banco:** migração 2 adiciona a coluna do artigo (texto, nula = sem artigo). A leitura não aplica a regra do artigo (seção 5, "Onde a regra é aplicada"); as outras faixas continuam revalidadas.
- **Antes da migração 2,** a cópia `paper-ranker.db.v{n}.bak` antes de migrar, com teste (regra em `.agents/persistence.md`; tira a pendência da seção 13 do spec). Ela nunca sobrescreve uma cópia que já existe: se o nome já estiver ocupado (uma tentativa anterior interrompida), a nova leva data e hora no nome, no padrão de `danificado-AAAAMMDD-HHMMSS-mmm`. Se a cópia falhar, o banco não é migrado e a mensagem em pt-BR diz o motivo. Banco novo (versão 0, sem dados) não ganha cópia.
- **Fixture:** `crates/pr-store/tests/fixtures/v2.db` e o teste dela; `v1.db` continua abrindo, com as tarefas sem artigo.
- **Backup JSON:** `BACKUP_VERSION` sobe para 2, com `backup-v2.json` e o teste dele. Arquivos v1 continuam importando (sem artigo). Subir a versão faz um app antigo recusar o arquivo novo com a mensagem de "versão mais nova", em vez de importar e perder o campo em silêncio.
- **Retrato e contrato da tela:** a tarefa leva o artigo; as fixtures de `ui/fixtures/` são regeradas pelo teste de contrato, e o diff deve ser só esse campo.

## 8. Tela

- Layout, textos e lugar de cada coisa: os mocks.
- O ícone e o botão são botões de verdade (teclado e leitor de tela), com nome acessível "Abrir artigo de <título>" e dica com o endereço.
- Clicar no ícone abre o artigo e **não** abre o editor da linha; o toque segue a regra de `useRowReveal` (`.agents/ui.md`) só para os botões que aparecem com o mouse; o ícone fica sempre visível e age no primeiro toque.
- Um erro ao abrir aparece no aviso único do app (`Notice`), como no mock.
- Caminho longo no campo corta com reticências (mock); a dica do campo e a do ícone mostram o endereço inteiro.

## 9. Decisões que tomei e o usuário pode revisar

- Lista de extensões (seção 5), incluindo `.htm`.
- Ícone também na lista de Concluídas (o mock não mostra essa lista).
- Esquema do link sem diferenciar maiúsculas; outros esquemas recusados.
- Seletor de arquivo pelo Rust, com o filtro da lista do core.
- Leitura do banco e importação de backup não recusam artigo fora da regra; a recusa fica no salvar e no abrir (seção 5).
- Erro do campo embaixo dele via `check_article` antes de salvar (seção 5).
- Cópia `.bak` com data e hora quando o nome já existe; sem cópia para banco novo (seção 7).
- Caminho absoluto por regra fixa, igual em qualquer sistema (seção 5).
- Caminho de rede recusado (decidido pelo usuário, seção 5).

## 10. Pronto quando

- Testes pela interface pública de cada camada: normalização e recusas no core; migração 1→2 com a cópia `.bak`; ida e volta do backup v2 e leitura do v1; `open_article` com link, arquivo existente, arquivo sumido e artigo inválido gravado (o pedido ao sistema fica atrás de uma interface que o teste substitui); tela com o ícone, o botão, o erro do formulário e o aviso.
- `npm run check` com exit 0 e zero avisos.
- App real nos dois temas, lado a lado com os mocks, com um PDF local e um link de verdade abrindo; arquivo renomeado mostrando o aviso.
- Docs: seção 3 e 5 do spec principal, `.agents/core.md`, `.agents/persistence.md`, `.agents/ui.md` e `docs/instalacao.md` (se citar o formulário).
- Instalador gerado de novo.
