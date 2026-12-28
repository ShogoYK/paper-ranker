# Gerenciamento de tags — design

Pedido do usuário em 2026-12-24 (item "Tags totalmente personalizáveis" do `roadmap.md`). As regras abaixo foram decididas com o usuário. O que está marcado *(minha decisão)* foi proposto por mim e pode ser corrigido. A aparência sai dos mocks (seção 8), que são a fonte da verdade do que a tela mostra. Este documento guarda o que eles não mostram.

## 1. Por quê

A estudante quer organizar as tarefas por área de conhecimento, tipo de tarefa e tipo de leitura, e filtrar a visão Tarefas por essas categorias. Hoje só existe a tag de sistema "Conhecimento extra", e não há tela para gerenciar tags.

## 2. O que é

- **Tags do usuário:** cada uma tem nome e cor. Podem ser criadas, renomeadas, recoloridas e excluídas. Uma tarefa pode ter várias tags ou nenhuma.
- **Conhecimento extra** continua sendo uma tag à parte:
  - o nome continua "Conhecimento extra", não pode ser trocado e a tag não pode ser excluída;
  - só a cor pode ser editada;
  - no formulário ela continua sendo um checkbox próprio, separado do campo das outras tags;
  - continua mudando o ranqueamento (tira a tarefa da fila principal e manda para o painel de extras, seção 4 do spec principal). As tags do usuário **não mudam** o ranqueamento.
- **Cor:** escolhida num seletor livre e guardada em hexadecimal.
- **Onde aparecem:** na Recomendação (bloco "Próxima tarefa", cartão em andamento, linhas de Depois, Conhecimento extra e Concluídas) e na visão Tarefas.
  - No bloco e no cartão, por extenso, na linha das etiquetas, depois de U/I.
  - Nas linhas, logo depois do título (opção escolhida pelo usuário entre três), no máximo 2 e "+N". Sem espaço, a nota cinza encolhe primeiro e pode sumir; depois o título corta com reticências. As tags não encolhem. No painel Conhecimento extra, a própria tag Conhecimento extra não aparece (o painel já diz).
  - Na coluna Tags da visão Tarefas, no máximo 2 e "+N"; a dica mostra todas.
- **Onde se gerenciam:** em dois lugares (decisão do usuário):
  1. na janela **Tags**, aberta pelo menu ⋯ (onde fica o Backup): lista, criar, renomear, trocar a cor e excluir;
  2. no **formulário da tarefa**: o campo de tags busca entre as existentes e, quando o nome digitado não existe, oferece "Criar tag “nome”".
- **Filtro** na visão Tarefas: marcar várias tags, com critério **OU** (a tarefa tem qualquer uma delas) ou **E** (a tarefa tem todas).

## 3. Metas, não metas e o que seria fracasso

- **Meta:** criar uma tag sem sair do formulário, ver as tags da tarefa nas duas telas e filtrar a tabela por uma combinação de tags.
- **Não metas:** tags mudarem o ranqueamento; hierarquia de tags (tag dentro de tag); filtro por tag na Recomendação; ícones ou descrição nas tags; renomear ou excluir "Conhecimento extra".
- **Fracasso, mesmo funcionando:**
  - uma cor deixar o nome da etiqueta ilegível em algum dos temas;
  - excluir uma tag apagar ou corromper tarefas, ou deixar IDs órfãos;
  - perder as tags ou as cores num backup exportado e importado;
  - um backup antigo (v1, v2) deixar de importar.

## 4. Abordagens consideradas

- **A. Tag como entidade própria no core** *(escolhida, aceita pelo usuário)*. O `pr-core` ganha `Tag { id, name, color }` com a validação, e a `Library` ganha os comandos de tag. A tarefa continua guardando só os IDs. Aproveita as tabelas `tags` e `task_tags` que já existem desde a migração inicial (seção 7 do spec principal: "quando chegarem as tags personalizáveis, nada precisa ser migrado").
- **B. Nome e cor gravados dentro de cada tarefa.** Renomear uma tag reescreveria todas as tarefas que a usam, e as tabelas existentes ficariam sem uso. Descartada.
- **C. Tags guardadas só na interface (`localStorage`).** Ficariam fora do backup e fora da fonte única da verdade. Descartada.
- **Cor:** o usuário escolheu seletor livre em vez de uma paleta fixa. A legibilidade fica garantida pela cor do texto (seção 6).
- **Campo de tags no formulário:** o combobox do seletor de pré-requisitos (`PrerequisitePicker`) é extraído para um componente comum, usado pelos dois campos com o mesmo teclado e a mesma acessibilidade *(minha decisão)*.

## 5. Regras (core)

Tudo nesta seção mora em `crates/pr-core`.

- **Tag:** `id` (UUID), `name`, `color`. "Conhecimento extra" continua com o ID fixo `TagId::EXTRA`.
- **Nome** *(minha decisão)*: espaços nas pontas são removidos; não pode ficar vazio; no máximo 40 caracteres; não pode repetir o de outra tag, sem diferenciar maiúsculas de minúsculas, e isso inclui "Conhecimento extra".
- **Cor:** `#RRGGBB`. Aceita minúsculas ou maiúsculas e guarda sempre a mesma forma (maiúsculas, *minha decisão*). Qualquer outro formato é recusado.
- **Conhecimento extra:** renomear ou excluir é recusado pelo core, não só escondido na tela.
- **Tarefa:** só aceita IDs de tags que existem. A regra de hoje ("só `TagId::EXTRA`", `task.rs`) passa a consultar as tags gravadas.
- **Excluir tag:** tira a tag de todas as tarefas que a usam, inclusive concluídas, na mesma gravação. As tarefas não mudam em mais nada.
- **Comandos novos da `Library`:** criar, editar (nome e cor) e excluir tag. Cada um devolve o retrato completo, como os demais (seção 7 do spec principal).
- **Retrato:** passa a trazer a lista de tags (`tags: [{ id, name, color }]`). A Conhecimento extra é reconhecida pelo ID fixo, como hoje (`EXTRA_TAG_ID` na UI). Cada tarefa continua com a lista de IDs. A ordem de exibição não vem do core (ver "Ordem das tags").
- **Erros** em pt-BR, no `Display`, como os de hoje. Exemplos: "Já existe uma tag com esse nome.", "Dê um nome à tag.", "A cor precisa estar no formato #RRGGBB.", "A tag Conhecimento extra não pode ser renomeada nem excluída."

## 6. Interface

- **Etiqueta de tag:** fundo na cor da tag, texto preto ou branco, o que tiver mais contraste com o fundo. Com qualquer cor, a melhor das duas passa de 4,5:1, então a etiqueta é sempre legível. Essa conta é apresentação: mora numa função única da UI, coberta pelo teste de contraste (`contrast.test.ts`), e não vai para o core *(minha decisão)*. Quando o fundo da etiqueta se confunde com o da superfície (por exemplo, uma tag grafite dentro do bloco escuro), vale a borda `--badge-edge` que já existe.
- **Conhecimento extra** passa a usar a cor guardada, e não mais o token `--color-extra` nem a etiqueta contornada "extra". A cor inicial é `#CDC3E6` (lavanda clara), aprovada no mock.
- **Forma:** pílula arredondada (as etiquetas U/I são quadradas), 20 px de altura, nome por extenso. "+N" é uma pílula contornada, sem fundo.
- **Cores iniciais em rodízio:** `#7FA7D9`, `#8CC5A3`, `#E8A87C`, `#D98FB0`, `#E4CF7A`, `#9FD0D6`, `#B39DDB`, `#C9A27E`.
- **Largura da tabela:** com a coluna Tags, a tabela continua cabendo a 1280 px sem rolagem lateral; para isso as células ficam mais justas e Pré-requisitos corta mais cedo (dica com o texto inteiro), como no `tarefas.png`.
- **Ordem das tags** numa tarefa e nas listas: por nome em pt-BR, com `Intl.Collator("pt-BR")` numa função única da UI *(minha decisão no plano: é ordem de exibição, não regra de negócio, e o Rust sem ICU ordenaria "Ética" depois de "Zoologia")*. A Conhecimento extra, quando aparece junto, vem primeiro.
- **Janela Tags** (menu ⋯ → "Tags"):
  - Conhecimento extra no topo, só com a cor editável;
  - abaixo, as tags do usuário, cada uma com a cor (`<input type="color">` nativo, que funciona offline no WebView2, com um campo de hex ao lado para colar um código), o nome editável e um botão vermelho com ícone de lixeira (pedido do usuário; nome acessível "Excluir tag <nome>", dica "Excluir");
  - um botão "Nova tag";
  - excluir uma tag em uso pede confirmação dentro do app (o mesmo `ConfirmDialog` da exclusão de tarefas), dizendo em quantas tarefas ela está ("Ela sai de 4 tarefas."). Uma tag sem uso também pede confirmação *(minha decisão: um padrão só)*;
  - erros do core aparecem junto do campo, como no formulário.
- **Formulário:**
  - o checkbox Conhecimento extra fica como está;
  - um campo **Tags** novo, com o combobox comum (seção 4): busca entre as tags do usuário, as escolhidas aparecem como etiquetas coloridas, e Backspace com o campo vazio tira a última;
  - "Criar tag “nome”" aparece quando o texto digitado não bate com nenhuma tag. Escolher cria a tag na hora (comando de criar tag) e já a coloca no campo. Se o formulário for cancelado depois, a tag criada continua existindo *(minha decisão: é uma tag real que ela quis criar)*;
  - a cor inicial de uma tag criada pelo formulário ou por "Nova tag" vem de uma lista curta de cores padrão, em rodízio, para tags seguidas não saírem iguais *(minha decisão; a lista sai do mock)*;
  - o campo fica logo abaixo do checkbox Conhecimento extra, com o placeholder "Buscar ou criar tag…".
- **Visão Tarefas:**
  - a coluna Tag mostra todas as tags da tarefa, Conhecimento extra incluída;
  - ela deixa de ser ordenável *(minha decisão: a coluna tem vários valores)*;
  - **Conhecimento extra ganha um filtro próprio** (decisão do usuário): a pílula **Extras**, com "Todas / Só extras / Sem extras"; ativa, o rótulo vira a escolha ("Sem extras"), o mesmo comportamento do filtro Tag de hoje. Assim continua dando para ver só as tarefas da fila principal;
  - o filtro **Tag** vira uma lista de marcar só com as tags do usuário, mais um seletor "Qualquer uma (OU)" / "Todas (E)". OU é o padrão. Sem nenhuma marcada, o filtro não filtra. A pílula ativa diz quantas estão marcadas, como as outras ("Tag, 2 marcadas");
  - os dois filtros se combinam entre si e com Urgência e Importância (por exemplo "Sociologia OU Método, sem extras");
  - o filtro de tags é filtro de tela, não regra de ranqueamento: fica na visão Tarefas, junto dos filtros de Urgência e Importância.
- **Estado salvo:** `paper-ranker:tasks-view` sobe para a versão 3, com o filtro de extras, as tags marcadas e o critério. Um estado v2 é convertido: o `tag` de hoje (`all | only | none`) vira o filtro de extras, e o resto segue como está *(minha decisão: a escolha dela não se perde na atualização)*. Ao ler, IDs de tags que não existem mais são descartados um a um, como já acontece com as outras entradas inválidas. Uma ordenação salva pela coluna Tag, que deixa de ser ordenável, volta à ordenação padrão.

## 7. Banco e backup

- **Migração 0003:** `color` na tabela `tags`, com a cor inicial da Conhecimento extra para a linha que já existe. Rodar em banco novo e em banco existente, guardando a cópia `.vN.bak` como as migrações anteriores.
- **`Store`:** `load` passa a trazer as tags junto das tarefas, e `Changes` passa a gravar e excluir tags. A unicidade do nome é regra do core; o banco não repete essa regra *(minha decisão: fonte única)*. `task_tags.tag_id` não tem `ON DELETE CASCADE`, então excluir uma tag (e importar um v3) apaga primeiro as associações, na mesma transação.
- **Backup v3:** o envelope ganha `tags: [{ id, name, color }]`, com Conhecimento extra incluída (o arquivo leva a cor dela). As tarefas continuam com os IDs.
  - Importar um v3 substitui também as tags, no mesmo commit. O arquivo passa pelas mesmas regras da seção 5, e uma tarefa com ID de tag que não está no arquivo faz o backup ser recusado. O nome da Conhecimento extra vindo do arquivo é ignorado: só a cor vale. Um v3 sem a entrada da Conhecimento extra, ou com uma tag do usuário usando o ID fixo dela, é recusado.
  - v1 e v2 continuam importando: as tags do usuário ficam vazias e a Conhecimento extra fica com a cor padrão.
  - Um app que só conhece o v2 recusa o v3 como versão mais nova (já é o comportamento de hoje).
  - Nova fixture `backup-v3.json`, que nunca é regerada (`.agents/persistence.md`).

## 8. Mocks

Mocks em `docs/superpowers/mocks/` (feitos em 2026-12-24):
- `recomendacao.html`: tags no bloco "Próxima tarefa", no cartão em andamento e nas linhas (opção 2A, escolhida pelo usuário);
- `tarefas.html`: coluna Tags com várias tags e as pílulas Extras e Tag;
- `formulario.html`: o campo Tags nos três estados;
- `tags.html` (novo): as etiquetas e as cores iniciais, os filtros abertos, o campo Tags buscando e criando, e a janela Tags com a confirmação;
- os PNGs gerados de novo, nos dois temas.

O usuário aprova os mocks antes do plano, e o plano só é escrito depois disso, com todas as tarefas (core, banco, backup e UI) *(minha decisão)*. A cor inicial da Conhecimento extra (`#CDC3E6`) é o valor da migração 0003 e o padrão dos backups v1/v2.

## 9. Testes

- **Core:** criar, renomear, recolorir e excluir tag; nome vazio, longo ou repetido (variando maiúsculas, e contra "Conhecimento extra") é recusado; cor fora de `#RRGGBB` é recusada e a cor é guardada numa forma só; renomear ou excluir a Conhecimento extra é recusado; excluir tira a tag das tarefas, concluídas incluídas; tarefa com tag inexistente é recusada; tags do usuário não mudam a ordem da fila.
- **Store:** migração 0003 em banco novo e em banco existente (a Conhecimento extra ganha a cor); tags e associações sobrevivem a fechar e reabrir; excluir tag não deixa linha órfã em `task_tags`.
- **Backup:** ida e volta do v3 com tags e cores; v1 e v2 importam; ID de tag que não está no arquivo é recusado; nome repetido no arquivo é recusado.
- **UI, pela tela:** janela Tags (criar, renomear, recolorir, excluir com a contagem na confirmação, erro do core no campo); formulário (escolher tags, criar pelo combobox, Backspace, salvar envia os IDs, editar abre com as tags); filtro OU e E com várias tags, combinado com "Só extras" e "Sem extras"; estado salvo v3 descarta tag excluída e um v2 é convertido; etiquetas aparecem nas duas telas.
- **Contraste:** a função da cor do texto dá pelo menos 4,5:1 numa amostra de cores (preto, branco, cinzas médios, cores saturadas, cores perto do limiar de troca).
- Conferir no app real, nos dois temas, contra os mocks.

## 10. Fica para o builder

- Nomes de arquivos, tipos e comandos; o formato exato de `tags` no retrato.
- Como o combobox comum é extraído do `PrerequisitePicker` sem mudar o comportamento dele (os testes atuais dele continuam passando).

## 11. Como a entrega anda

- Feature fora das entregas E0–E5, como o Artigo e as Notas: mocks aprovados, plano próprio em `docs/superpowers/plans/`, linha datada em "Onde paramos" (seção 13 do spec principal), revisor frio no fim e commit.
- Docs atualizados no fim: `.agents/core.md` (tags e a regra de tarefa com tag), `.agents/persistence.md` (migração 0003, backup v3), `.agents/ui.md` (etiqueta de tag, janela Tags, combobox comum, estado salvo v3), seções 3, 5 e 7 do spec principal, e o item do `roadmap.md` marcado.
