# Paper Ranker — Documento de design (v1)

Data: 2026-12-19 · Status: aprovado

## 1. O que é o projeto

Um app desktop com dois papéis igualmente centrais para o estudante pesquisador:

1. **Recomendar a próxima etapa.** Ele cadastra suas leituras e tarefas (artigos, livros, relatórios, assuntos a dominar) com urgência, importância e atributos de tamanho, e o app monta uma fila ranqueada.
2. **Mostrar todas as tarefas e seus atributos.** A recomendação é uma sugestão, não uma ordem. Se ele quiser seguir com outra tarefa, precisa conseguir olhar para todas as tarefas e para os atributos de cada uma e decidir por conta própria.

### Por quê

Pesquisadores acumulam leituras, entregas e assuntos novos ao mesmo tempo; artigos dependem de outros artigos; há prazos. A usuária inicial já organiza leituras em caderno + Obsidian e isso não a incomoda. **A dor real é ter que decidir, toda vez que tem tempo livre, qual é a próxima etapa.** O app toma essa decisão por ela quando ela quiser. Quando preferir escolher sozinha, o app dá a visão completa das tarefas e dos atributos para ela decidir rápido.

### Para quem

- **v1:** uma pessoa (amiga do autor), num computador Windows 11.
- **Futuro:** qualquer estudante. A v1 não implementa isso, mas não pode fechar esse caminho (ver Restrições).

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos da v1**
- Ao abrir o app, ela vê de imediato **a próxima tarefa** e a fila completa em ordem.
- Toda tarefa mostra visivelmente todos os seus atributos: grau de urgência, grau de importância e as tags, inclusive a de conhecimento extra (além de prazo, páginas, tempo estimado, dificuldade e pré-requisitos, quando preenchidos).
- Uma visão de **todas as tarefas** em que ela compara os atributos lado a lado, ordena e filtra por qualquer atributo e consegue começar ou concluir qualquer tarefa, não só a recomendada.
- Criar, editar, concluir e excluir tarefas é rápido.
- A ordem segue as regras da seção 4, de forma previsível.

**Não-objetivos (fora da v1, alguns planejados para depois)**
- Contas, login, sincronização, servidor, uso por vários estudantes.
- Urgência automática ou híbrida baseada em prazo (o prazo é guardado já pensando nisso).
- Considerar energia/disposição do dia.
- Algoritmo próprio para os extras (incluindo intercalar extras rápidos entre leituras importantes).
- Integração com Obsidian, kanban, app mobile.

**Anti-objetivos (falharia mesmo funcionando)**
- Uma fila que muda de ordem sem ela entender por quê. Toda posição herdada precisa ser explicada na tela (ex.: "pré-requisito de Artigo 1").
- Ter que preencher muitos campos para cadastrar uma tarefa: só título, urgência e importância são obrigatórios.
- Esconder atributos atrás de cliques: se ela precisa abrir uma tarefa para saber a urgência ou a importância, a visão falhou.
- Tratar a recomendação como obrigatória: escolher outra tarefa precisa ser tão fácil quanto seguir a recomendada.
- Perder os dados dela.

## 3. Modelo de tarefa

| Campo | Valores | Obrigatório | Origem |
|---|---|---|---|
| Título | texto | sim | |
| Urgência | 1, 3 ou 5 | sim | decisão do usuário |
| Importância | 1 a 5 | sim | decisão do usuário |
| Conhecimento extra | tag de sistema (aplicada ou não) | não | decisão do usuário; guardada como tag genérica, ver seção 7 |
| Tags | lista de tags do usuário (nome e cor) | não | decisão do usuário (2026-12-24); não mudam a ordem; regras em `docs/superpowers/specs/2026-12-24-gerenciamento-de-tags-design.md` |
| Páginas | inteiro > 0 | não | decisão do usuário |
| Dificuldade | 1 (simples/conhecido), 2 (normal), 3 (denso/novo, ex.: Foucault) | não | manual, decisão do usuário; escala 1–3 é minha decisão |
| Tempo estimado (min) | inteiro > 0; no formulário, digitado como `hh:mm` (03:00 = 3 horas) | não | decisão do usuário; formato `hh:mm` pedido em 2026-12-24 |
| Prazo | data | não | informativo na v1 |
| Pré-requisitos | lista de outras tarefas | não | |
| Notas | texto livre, com negrito e itálico, guardado com marcadores | não | minha decisão; formatação pedida em 2026-12-24, regras em `docs/superpowers/specs/2026-12-24-notas-com-negrito-e-italico-design.md` |
| Artigo | um caminho de arquivo no computador ou um link `http(s)` | não | decisão do usuário (2026-12-23); regras em `docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md` |
| Status | `pendente`, `em andamento` ou `concluída` | nada a preencher | muda só pelas ações: criar → pendente · **Começar** → em andamento · **Pausar** → pendente · **Concluir** → concluída · **Reabrir** → pendente |
| Criada em / concluída em | data e hora | nada a preencher | registrado em silêncio pelo app; não aparece no formulário nem na tabela por padrão; usado só como último desempate |

O campo "Tipo" (leitura/outra) **foi removido por enquanto**: todos os campos de tamanho são opcionais em qualquer tarefa.

Significado da urgência: **1** não é urgente · **3** não é urgente agora, mas preciso para a próxima etapa · **5** urgente imediato.

O campo "Importante: sim/não" das primeiras conversas **foi removido**: a importância de 1 a 5 cobre isso.

**Tempo estimado** (decisão do usuário, 2026-12-24): vale só o que ela informou. O app **nunca** preenche nem calcula o tempo, nem pelas páginas e dificuldade, nem como sugestão no formulário. Sem tempo informado, a tarefa fica sem estimativa. Leitura "rápida" vs "demorada" (limite proposto de 45 min) só será usada quando o algoritmo dos extras for definido.

## 4. Regra de ranqueamento

**Em andamento.** Tarefas em andamento (inclusive extras) ficam **fixadas no topo** da Recomendação, acima de qualquer sugestão, até ela concluir ou pausar. Pode haver mais de uma ao mesmo tempo (minha decisão: ela pode ler dois livros em paralelo); entre elas vale a mesma ordem da regra abaixo. Uma tarefa em andamento continua repassando herança aos seus pré-requisitos, e também recebe herança (para a tela dizer de onde veio enquanto ela trabalha; isso só afeta a ordem entre as em andamento).

A fila principal contém as tarefas **pendentes sem a tag de extra**.

1. **Urgência efetiva 5 vem sempre no topo.**
2. Todo o resto vem depois, ordenado **pela importância efetiva**. Urgência 1 com importância 5 vem antes de urgência 3 com importância 4.
3. Dentro de cada grupo, a ordem é: importância efetiva (maior primeiro) → urgência efetiva (maior primeiro) → prazo (mais próximo primeiro; sem prazo por último) → tempo estimado (menor primeiro; sem estimativa por último) → data de criação (mais antiga primeiro).

**Pré-requisitos (herança)**, proposta minha que foi aceita como direção:
- Uma tarefa pendente herda a **maior urgência e a maior importância** das tarefas pendentes que ela destrava, inclusive de forma indireta (A destrava B, B destrava C).
- Um pré-requisito sempre aparece **antes** da tarefa que ele destrava, mesmo empatado.
- A tela mostra a origem da herança: a etiqueta herdada leva `*` ("U5*") e o texto diz de onde veio ("herdada de Artigo 1"; com origens diferentes, "U5 herdada de Artigo 1 · I5 herdada de Relatório mensal").
- Concluir ou excluir a tarefa destravada remove a herança.
- Dependências circulares são recusadas ao salvar, com mensagem clara.
- Uma tarefa com tag de extra que é pré-requisito de uma tarefa da fila principal **entra na fila principal** (minha decisão: senão a tarefa principal nunca fica realmente pronta para ser feita).

**Extras.** Tarefas com a tag ficam numa seção separada, abaixo da fila, ordenadas provisoriamente por importância efetiva e depois por data de criação. O algoritmo real dos extras está no `roadmap.md`.

**Exemplo de aceitação (o cenário de segunda-feira):**
- Artigo 1: U5, I4, prazo sexta, 30 páginas, dificuldade 3
- Artigo paralelo 1: U1, I3, 8 páginas, pré-requisito de Artigo 1
- Relatório mensal: U3, I5, prazo quarta da semana seguinte
- Assunto X: U1, I5 · Assunto Y: U1, I4

Ordem esperada: **Artigo paralelo 1 → Artigo 1 → Relatório mensal → Assunto X → Assunto Y**.

## 5. Como o usuário usa

Uma janela, em português (pt-BR), com **duas visões de mesmo peso**, alternadas por abas no topo: **Recomendação** e **Tarefas**.

Aparência: os mocks aprovados em `docs/superpowers/mocks/` são a fonte da verdade de cada tela; o que eles não mostram (temas, comportamento, acessibilidade) está em `docs/superpowers/specs/2026-12-22-ui-redesign-design.md`.

### Visão "Recomendação"

Referência: `docs/superpowers/mocks/recomendacao.html`, que é a fonte da verdade para o que a tela mostra e como.

```
 PRÓXIMA TAREFA                                       │ EM ANDAMENTO              1 de 2
 Artigo paralelo 1                                    │  ┌ Assunto X ────────────┐
 U5* I4*  ~40min · 8 pág. · * herdada de Artigo 1     │ ┌────────────────────────┐
 Ler seções 2 e 3 antes da reunião.                   │ │ Livro Y                │
 [Concluir] [Começar] [↗ Abrir artigo] [⋯]            │ │ U1 I5 ~6h              │
                                                      │ │ [Pausar] [Concluir] [⋯]│
 DEPOIS                                               CONHECIMENTO EXTRA
 2  Artigo 1  depois de Artigo paralelo 1   U5 I4 ~4h · 30 pág. · dif. 3 · sex 25/12
 3  Relatório mensal  Mandar para a orientadora…        Curiosidade Foucault  Ler com calma  U1 I3 ~1h30
 4  Assunto Y                               U1 I4       Teoria do caos                       U1 I2
 ▸ Concluídas (1)
```

- **"Próxima tarefa"** em destaque, com a tarefa nº 1, as notas inteiras e os botões Concluir e Começar. Ao lado, **Em andamento**, com as tarefas começadas; com duas ou mais, elas formam um baralho, e Pausar e Concluir agem sobre a da frente.
- **Depois** (a fila, a partir do nº 2) e **Conhecimento extra** ficam lado a lado; sem extras, a fila ocupa a largura toda. Cada tarefa ocupa uma linha: título, pré-requisitos e notas cortados, e à direita as etiquetas e os atributos.
- **Etiquetas** de urgência e importância sempre visíveis, com cor por nível. Valores herdados aparecem marcados, com a origem.
- **Tags** em pílulas com a cor de cada uma: por extenso no bloco e no cartão; nas linhas, logo depois do título, no máximo 2 e "+N". No painel Conhecimento extra, a própria tag não se repete.
- **Notas** aparecem no cartão de cada tarefa, quando preenchidas (decidido pelo usuário em 2026-12-19): inteiras na Próxima tarefa e no cartão em andamento, cortadas numa linha nas listas, sempre com o negrito e o itálico que ela escreveu. Na tabela da visão Tarefas, ficam na janela da tarefa.
- **Janela da tarefa:** clicar numa tarefa (linha, bloco Próxima tarefa ou cartão em andamento) abre a janela da tarefa, que mostra tudo sobre ela, com Editar no topo. Regras: `docs/superpowers/specs/2026-12-25-visualizador-da-tarefa-design.md`; aparência: `docs/superpowers/mocks/tarefa.html`.
- **Editar e Excluir** ficam no menu ⋯ de cada tarefa; Editar também fica no topo da janela da tarefa.
- **Artigo:** tarefa com artigo mostra "Abrir artigo" na Próxima tarefa e um ícone ao lado do título nas outras; um clique abre o link no navegador ou o arquivo no programa padrão. Avisos: `docs/superpowers/mocks/artigo.html`. Regras: `docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md`.
- **Formulário** de criar e editar, numa janela no centro (`docs/superpowers/mocks/formulario.html`): título, urgência e importância em destaque, pré-requisitos num campo de busca com as escolhidas em etiquetas, notas, artigo (caminho ou link, com "Escolher arquivo…"), Conhecimento extra, Tags (buscar ou criar na hora), e os campos opcionais restantes em "Mais detalhes".
- Como cada parte se parece: os mocks. Como se comporta (baralho, botões que aparecem ao passar o mouse, "Mais detalhes"): seção 4 do design novo.

### Visão "Tarefas"

As tarefas pendentes e em andamento numa tabela, com **todos os atributos em colunas**, sem precisar abrir nenhuma. Referência: `docs/superpowers/mocks/tarefas.html`.

```
 [Urgência ▾] [Importância ▾] [Extras ▾] [Tag ▾]                      [⌕ Buscar pelo título]
 TÍTULO               URG  IMP ↓  TAGS                          PÁG  DIF.  TEMPO   PRAZO      PRÉ-REQUISITOS
 Assunto X             1    5
 Livro Y               1    5     Fichamento Teoria                         ~6h
 Artigo 1              5    4     Fichamento Metodologia +1     30   3     ~4h     sex 25/12  Artigo paralelo…   [Começar][Concluir][⋯]
 Assunto Y             1    4
 Curiosidade Foucault  1    3     Conhecimento extra Teoria     12   3     ~1h30
```

- Colunas: Título, Urg, Imp, Tags (não ordena), Pág, Dif., Tempo, Prazo e Pré-requisitos. Não há coluna de fila nem de status.
- Filtros: Urgência, Importância, Extras (Todas / Só extras / Sem extras) e Tag (as tags do usuário, com "Qualquer uma (OU)" ou "Todas (E)"), combinando entre si, e busca pelo título. Não há filtro de status.
- **Concluídas não aparecem na tabela.** Elas continuam salvas e ficam em "Concluídas (n)" na Recomendação.
- Clicar no cabeçalho ordena por aquela coluna.
- Clicar numa linha abre a janela da tarefa (a mesma da Recomendação), com Editar no topo.
- Cada linha tem ações diretas: começar/pausar e concluir, com editar e excluir no menu ⋯; elas aparecem ao passar o mouse sobre a linha (a linha "Artigo 1" acima). É assim que ela escolhe uma tarefa diferente da recomendada.
- Ordenação e filtros escolhidos são lembrados entre aberturas do app (minha decisão).

### Comum às duas visões

- **Concluídas** ficam numa lista própria, com opção de reabrir.
- **Excluir** pede confirmação dentro do app (não um diálogo nativo).
- **Backup:** exportar e importar um arquivo JSON pelo menu Mais opções (engrenagem).
- **Tags:** a janela Tags, no mesmo menu, cria, renomeia, troca a cor e exclui tags; da Conhecimento extra só muda a cor. Referência: `docs/superpowers/mocks/tags.html`.

## 6. Abordagens consideradas

- **A) Tauri 2 + Rust + interface web com framework, dados em SQLite.** *Escolhida.* Instalador pequeno, app leve, ranqueamento em Rust testável e reaproveitável num futuro servidor, framework deixa a interface rica mais fácil.
- **B) Electron + TypeScript.** Uma linguagem só e ecossistema maduro, mas instalador ~100 MB+, mais memória, e deixa o Rust de fora.
- **C) Rust puro com interface nativa (egui/iced).** O mais leve, mas uma interface caprichada dá muito mais trabalho, e boa visualização é requisito.
- O usuário considerou copiar o Gray Matter Desktop (TypeScript puro), mas escolheu usar framework porque aqui a interface é o produto.
- **Framework: React + TypeScript**, escolhido pelo usuário em vez de Svelte 5. O Svelte daria menos código e um pacote menor, mas o React tem ecossistema mais maduro justamente nas partes difíceis desta interface (tabela com ordenação e filtros, seletor com busca, componentes acessíveis), e o usuário já tem familiaridade com ele.

## 7. Arquitetura (decidido)

Estrutura no estilo do `gray-matter-desktop`:

- `crates/pr-core/`: Rust puro, sem Tauri nem banco. Contém o modelo de tarefa, a validação, o tempo estimado, a herança de pré-requisitos, a detecção de ciclos e o ranqueamento. Também contém o que cada comando faz (`Library`) e a interface de armazenamento (trait `Store`), para poder trocá-la por um servidor no futuro. Toda a regra de negócio fica aqui.
- `crates/pr-store/`: implementa `Store` com SQLite (`rusqlite` com SQLite embutido no executável e migrações versionadas). Só converte tarefas em linhas e de volta. Fica fora do `src-tauri` para ser testado sem o Tauri (decidido na E2).
- `src-tauri/`: casca do Tauri 2. Abre o banco na pasta de dados do app e expõe comandos (listar fila, criar, editar, começar, pausar, concluir, reabrir, excluir, exportar, importar) que só chamam a `Library`.
- `ui/`: React + TypeScript + Vite. Exibe o que o core devolve e **não reimplementa o ranqueamento**.
- O core devolve a fila já ordenada, com a origem de cada valor herdado.
- **Sincronização UI ↔ Rust (decidido pelo usuário):** todo comando que altera dados devolve o **retrato completo** já calculado (em andamento, fila, extras, todas as tarefas). A UI guarda esse retrato num Context do React e só o substitui; não há cache nem invalidação. O acesso fica atrás de um único hook, para trocar por TanStack Query se um dia houver servidor. Estado só de tela (aba, filtros, ordenação da tabela, modal) fica em estado local do React; filtros e ordenação são persistidos para a próxima abertura.
- **Bibliotecas (minha decisão):** TanStack Table para a visão Tarefas (ordenação e filtros combinados sem código próprio para testar); shadcn/ui (Radix) para modal e menus; o seletor de pré-requisitos é um combobox próprio, acessível (padrão ARIA 1.2); `rusqlite` com migrações em SQL; Vitest + React Testing Library.

**Preparações para o roadmap** (aprovadas; quase sem custo na v1):
- **Tags genéricas.** Tags ficam numa tabela própria, ligada às tarefas por uma tabela de associação. "Conhecimento extra" é uma tag de sistema, criada pela migração inicial e identificada por um ID fixo, não pelo nome. Desde 2026-12-24 a usuária cria as próprias tags (nome e cor); a migração 3 só acrescentou a cor. Regras: `docs/superpowers/specs/2026-12-24-gerenciamento-de-tags-design.md`.
- **Ordenação por lista de critérios.** O `pr-core` ordena a partir de uma lista ordenada de critérios (ex.: urgência 5 no topo, importância, urgência, prazo, tempo, criação), em vez de uma comparação fixa no código. A v1 usa uma única lista padrão, que é exatamente a regra da seção 4. A futura configuração de pesos passa a ser trocar essa lista. A lista não é persistida nem exposta na UI na v1, e é interna ao `pr-core` (`pub(crate)`) até o item do roadmap ganhar spec. Por isso os testes cobrem a ordem pelo comportamento de `snapshot`, e não a troca da lista: a lista padrão em `crates/pr-core/tests/ranking.rs` e a dos extras em `extras_live_in_their_own_section_by_importance_then_creation`.

## 8. Restrições

- Windows 11 primeiro, sem usar APIs que impeçam macOS/Linux depois.
- 100% offline: sem rede, sem CDN.
- Dados locais; IDs estáveis (UUID) desde já, para facilitar uma futura sincronização.
- Regra de ranqueamento num único lugar (`pr-core`).

## 9. Entregas

**E0 — Esqueleto**
Workspace Cargo (`pr-core` + `src-tauri`) e React/TypeScript/Vite. Ao final, `npm run tauri dev` abre uma janela vazia e todos os comandos de teste e lint rodam. Inclui `CLAUDE.md` e `.agents/*.md` como índice.

**E1 — Core de ranqueamento**
Modelo, validação, tempo estimado, herança, ciclos e ordenação, com testes unitários cobrindo cada regra da seção 4 e o exemplo de aceitação.

**E2 — Persistência**
SQLite com migrações e comandos Tauri de CRUD, concluir/reabrir e a fila. Testes de integração com banco temporário.

**E3 — Interface**
Visão Recomendação (cartão "Próxima", fila, seção de extras), visão Tarefas (tabela com todos os atributos, ordenação, filtros, busca), etiquetas, formulário, concluídas e confirmação de exclusão.

**E4 — Backup**
Exportar e importar JSON (importar substitui os dados, depois de confirmação), com o arquivo versionado.

**E5 — Distribuição**
Instalador Windows (`.msi` ou `.exe` do Tauri) instalado e testado no computador dela.

## 10. Definição de pronto (DoD)

**Toda entrega**
- `npm run check` passa sem erros nem avisos (o que ele cobre: `.agents/build-and-test.md`).
- Docs em `.agents/` continuam verdadeiras.
- Nenhuma regra de ranqueamento fora do `pr-core`.

**Por entrega**
- **E0:** janela abre; todos os comandos acima rodam num projeto vazio.
- **E1:** existe um teste para cada regra da seção 4 (topo U5, importância acima de urgência, cada desempate, herança direta e indireta, pré-requisito antes do dependente, recusa de ciclo, extra que é pré-requisito entra na fila, em andamento fixado no topo, transições de status); a ordenação vem de uma lista de critérios (como é testada: seção 7, "Ordenação por lista de critérios"); o exemplo de segunda-feira produz exatamente a ordem esperada.
- **E2:** a tag "Conhecimento extra" existe após a migração e é aplicada e removida pela associação; dados sobrevivem a fechar e reabrir o app; migração roda em banco novo e em banco existente; nenhum comando perde dados em caso de erro.
- **E3:** com o exemplo de segunda-feira cadastrado pela interface, a tela mostra a ordem esperada; todos os atributos aparecem em todas as tarefas; herança mostra a origem; criar uma tarefa só com título, urgência e importância funciona; concluir a "Próxima" sobe a seguinte. Na visão Tarefas: todos os atributos de todas as tarefas aparecem sem abrir nenhuma; ordenar por cada coluna e combinar filtros funciona; começar uma tarefa que não é a recomendada a fixa no topo da Recomendação, e pausar a devolve à fila; concluir qualquer tarefa funciona, a fila se atualiza e a tarefa concluída sai da tabela.
- **E4:** exportar → apagar dados → importar devolve exatamente o mesmo estado; arquivo inválido é recusado sem alterar nada.
- **E5:** a amiga instala e usa o app sem ajuda técnica, num Windows 11 sem ferramentas de desenvolvimento.

**v1 pronta:** E0–E5 cumpridas e a amiga usou o app em pelo menos uma semana real de estudos para escolher o que fazer.

## 11. Depois da v1

Tudo o que vem depois da v1, incluindo as pendências levantadas nesta conversa, está em `roadmap.md`.

## 12. O que fica para quem constrói

Layout exato, cores e tipografia (seguindo a seção 5); nomes internos; formato do JSON de backup; como a lista de pré-requisitos é selecionada; tema claro/escuro.

## 13. Progresso das entregas

O trabalho vai se estender por várias sessões. **Cada sessão começa lendo esta seção e termina atualizando-a.** Só marque um item com evidência, por exemplo testes rodados ou a tela conferida. Ao fechar uma sessão no meio de uma entrega, registre em "Onde paramos" (a regra de escrita está lá) o que falta e qualquer decisão tomada.

### Planejamento
- [x] Documento de design escrito
- [x] Documento de design aprovado (2026-12-19)
- [x] Planos de E0 a E5 escritos (concluídos e removidos; ver `git log`)

### E0 — Esqueleto
- [x] Workspace Cargo com `crates/pr-core` e `src-tauri`
- [x] Frontend React + TypeScript + Vite
- [x] `npm run tauri dev` abre uma janela vazia
- [x] `npm run check` passa sem erros nem avisos
- [x] `CLAUDE.md` criado
- [x] `.agents/*.md` das áreas criadas no E0, com linhas no roteamento do `CLAUDE.md`

### E1 — Core de ranqueamento (`pr-core`)
- [x] Modelo de tarefa e validação (campos obrigatórios, faixas de valores)
- [x] Tempo estimado (só o informado; nunca derivado das páginas, desde 2026-12-24)
- [x] Transições de status (pendente, em andamento, concluída)
- [x] Herança de pré-requisitos, direta e indireta, com origem
- [x] Recusa de dependência circular
- [x] Ordenação montada a partir de uma lista de critérios; a lista padrão reproduz a seção 4
- [x] Ordenação: em andamento no topo, depois U5, depois importância, depois desempates
- [x] Pré-requisito sempre antes do dependente; extra que é pré-requisito entra na fila
- [x] Seção de extras ordenada (regra provisória)
- [x] Teste do exemplo de segunda-feira passando

### E2 — Persistência
- [x] SQLite com migrações versionadas
- [x] Tabela de tags e associação tarefa↔tag; tag de sistema "Conhecimento extra" criada pela migração
- [x] Armazenamento atrás de uma trait
- [x] Comandos Tauri: fila, criar, editar, começar, pausar, concluir, reabrir, excluir
- [x] Dados sobrevivem a fechar e reabrir o app
- [x] Migração testada em banco novo e em banco existente

### E3 — Interface
- [x] Abas Recomendação e Tarefas
- [x] Recomendação: seção Em andamento, cartão "Próxima", fila, seção de extras
- [x] Etiquetas de atributos com marcação de herança e origem
- [x] Tarefas: tabela com todos os atributos
- [x] Tarefas: ordenação por coluna, filtros combinados, busca
- [x] Ordenação e filtros lembrados entre aberturas
- [x] Formulário de criar e editar, com seletor de pré-requisitos
- [x] Ações Começar, Pausar, Concluir, Reabrir e Excluir (com confirmação no app)
- [x] Lista de concluídas
- [x] Exemplo de segunda-feira cadastrado pela interface mostra a ordem esperada

### E4 — Backup
- [x] Exportar JSON versionado
- [x] Importar com confirmação, substituindo os dados
- [x] Ida e volta (exportar → apagar → importar) devolve o mesmo estado
- [x] Arquivo inválido é recusado sem alterar nada

### E5 — Distribuição
- [x] Instalador Windows gerado
- [ ] Instalado e aberto num Windows 11 sem ferramentas de desenvolvimento
- [ ] A amiga usa o app sem ajuda técnica

### Redesenho da interface (V1–V5)
Design: `docs/superpowers/specs/2026-12-22-ui-redesign-design.md`. Mocks de referência: `docs/superpowers/mocks/`.

#### V1 — Fundação visual
- [x] Tokens Papel e Escuro (nível Suave), grafite e lavanda
- [x] Fraunces e Inter empacotadas, sem rede
- [x] Botão de tema, que segue o Windows até o primeiro clique e salva a escolha
- [x] Barra nova com o menu ⋯ (Exportar dados…, Importar dados…)
- [x] Componentes base reestilizados
- [x] Contraste AA medido nos dois temas

#### V2 — Recomendação
- [x] Bloco "Próxima tarefa" com Em andamento à direita
- [x] Baralho de tarefas em andamento (borda acima, clique alterna, contador)
- [x] Painéis Depois e Conhecimento extra, com linhas completas e ações ao passar o mouse
- [x] Editar e Excluir no menu ⋯ de cada tarefa
- [x] Concluídas e estados especiais
- [x] Exemplo de segunda-feira conferido no app real nos dois temas

#### V3 — Formulário
- [x] Ordem dos campos da seção 4.5
- [x] Botões segmentados para urgência, importância e dificuldade
- [x] "Mais detalhes" fechado por padrão, com resumo
- [x] Erro em campo escondido abre a seção

#### V4 — Tarefas, diálogos e fechamento
- [x] Visão Tarefas no estilo novo
- [x] Diálogos e avisos no estilo novo
- [x] Seção 5 do spec principal e `.agents/ui.md` atualizados
- [x] Critérios da E3 conferidos no app real nos dois temas

#### V5 — Alinhar aos mocks
- [x] Mock da barra e da Recomendação aprovado (`docs/superpowers/mocks/recomendacao.html`)
- [x] Mock do formulário aprovado (`docs/superpowers/mocks/formulario.html`)
- [x] Mock da visão Tarefas e dos diálogos aprovado (`docs/superpowers/mocks/tarefas.html`)
- [x] App ajustado aos mocks e conferido lado a lado nos dois temas
- [x] Instalador gerado de novo

### Correções da auditoria (2026-12-28)
Plano concluído e removido; ver `git log`.
- [x] 1. Caminhos do backup ficam no Rust
- [x] 2. Erros com tipo no IPC
- [x] 3. Invariantes do core garantidas pelo tipo
- [x] 4. Fonte única da verdade
- [x] 5. Qualidade do código da UI
- [x] 6. Testes
- [x] 7. Documentação

### v1
- [ ] Uma semana real de uso pela amiga, e o que ela relatar foi registrado

### Pendências abertas

Lista única do que falta e não é item de entrega. Ao resolver um item, tire-o daqui e registre em "Onde paramos" (a regra de escrita está lá).

- **E5, computador novo:** instalar e usar num Windows 11 sem ferramentas de desenvolvimento, de preferência o computador da amiga, seguindo o roteiro de `docs/instalacao.md`. Só na teoria por enquanto: o usuário não tem acesso a esse computador. A falta do VC++ Redistributable foi descartada pelas importações do `.exe`. Instalar e abrir sem rede não foi testado: aqui o WebView2 já existia e a rede estava ligada. Isso foi inferido pela configuração `offlineInstaller` e pelas origens que a tela carrega, e só esse teste prova.
- **Cópia antes de migrar:** enquanto uma migração continuar falhando, cada comando tenta abrir o banco de novo e deixa mais um `.bak` datado. Nada se perde, mas os arquivos se acumulam. A falha do `VACUUM INTO` por outro motivo que não banco danificado não tem teste: não há forma portável de provocá-la.
- **Artigo em unidade de rede mapeada** (`Z:\`): é aceito e, ao abrir, acessa a rede.
- **Artigo, telas diferentes do mock, à espera da escolha do usuário** (ajustar o mock ou os componentes): o aviso de arquivo não encontrado usa o `Notice` do app (16px, botão "Fechar") e o erro do campo usa o `FieldMessage` (14px), e `artigo.html` desenha 13px sem botão. Na linha de Curiosidade Foucault do exemplo, o app corta o título e esconde a nota, que o mock mostra inteiros (a linha leva também páginas e dificuldade, que o mock não tem).
- **Artigo no app instalado:** abrir um PDF e um link foi conferido só no modo dev.
- **Menores adiados da E4:** não há teto de tamanho para o arquivo importado; exportar trunca um `<destino>.tmp` que já exista; o aviso de sucesso fica no cabeçalho até a próxima ação de backup; "Começar do zero" não tem trava contra duplo clique.
- **Menores adiados das tags:** o filtro Tag poda um ID excluído num efeito, então um quadro pode filtrar pela tag morta; o collator da UI pode divergir do `to_lowercase` do Rust com texto em NFD; sem teste de importar v1/v2 por cima de tags do usuário na `Library`; em `ui/tags/TagRow.tsx` (`useTagSave`), um novo nome enfileirado atrás de uma cor ainda gravando manda a cor antiga e a desfaz, porque cada gravação envia `{ name, color }` inteiro a partir da `tag` atual.
- **Formulário:** o foco não vai ao campo com erro, e a mensagem de campo não é uma região viva.
- **Lampejo claro ao abrir no Escuro:** o CSS do `<head>` pinta o Papel antes de o módulo rodar o `bootTheme`. A CSP sem `'unsafe-inline'` impede um script inline; se incomodar, a saída é um script externo pequeno no `<head>`.
- **Menores adiados do redesenho e das telas:** o `bootTheme` não protege o `localStorage` com try/catch (risco visto pelo revisor, não reproduzido); a janela de uma tarefa que some e volta por importação pode reabrir sozinha (o mesmo padrão vale para editar e excluir); dois espaços seguidos nas notas aparecem no editor, mas o bloco "Próxima tarefa" junta em um (`whitespace-pre-line`).
- **Caminho pessoal nos mocks:** `artigo.html`, `formulario.html` e `tarefa.html` mostram a pasta de usuário do autor; trocar pela das fixtures (`C:\Users\estudante\…`) e gerar os PNGs de novo (`.agents/ui.md`, "Mocks de referência").
- **Escolhas do construtor na V5, à espera do olhar do usuário:** a Dificuldade desmarca no nível já escolhido; o formulário não tem ✕ (fecha por Cancelar ou Esc); os pré-requisitos funcionam pelo teclado (seção 4.5 do design do redesenho); o filtro anunciado pela opção escolhida (hoje o Extras).
- **Conferir no app real, comportamento ainda não visto** (só testes automáticos até aqui):
  - os diálogos nativos de exportar e importar (título, nome sugerido, filtro);
  - a recusa do salvar embaixo do campo apontado e o formulário preso enquanto salva;
  - o texto "herdada de …", as confirmações e os cliques seguidos (fila de comandos);
  - a digitação do Tempo estimado em `hh:mm`;
  - as sugestões ao focar Pré-requisitos e Tags;
  - nas notas, acento por tecla morta ou IME e colar do Word no WebView2.
- **Conferir no app real, o que os testes não medem** (jsdom não aplica CSS nem mede layout; comparar com os mocks de `docs/superpowers/mocks/`, nos dois temas):
  - cabeçalho: "PAPER RANKER" em maiúsculas, fora da Fraunces, com "RANKER" na cor de destaque; a aba ativa sem sublinhado nem texto em destaque (`recomendacao.png`);
  - confirmações de importar e de excluir com o título na Fraunces (sem mock: seguir o título das outras janelas);
  - Recomendação: o bloco escuro tem uma coluna sem tarefa em andamento e duas (a segunda com 300px) com alguma; os rótulos das seções em maiúsculas (`recomendacao.png`);
  - títulos longos sem espaço no bloco "Próxima tarefa" e no baralho quebram a linha;
  - linhas: tudo numa linha só, título e nota com reticências (também a nota de várias linhas), atributos à direita sem encolher, as tags sem encolher e a nota encolhendo antes do título;
  - ícone do artigo na cor de destaque, preenchido no hover (`artigo.html`);
  - notas do bloco e do cartão mantêm as quebras e linhas em branco;
  - Tarefas: o cabeçalho "Ações" não aparece; a seta de ordenação na cor de destaque; título (fora da Fraunces) e pré-requisitos cortam com reticências sem alargar a tabela (conferido no app real na V5, com um DOI); os botões de cada linha ficam invisíveis até a linha ser revelada (`tarefas.png`); com o teclado, o anel de foco do título aparece inteiro apesar do corte.

### Onde paramos

Aqui ficam só a última entrada e as decisões que ainda valem e não têm outro documento. Uma nova linha datada substitui a "Última entrada"; antes disso, o que ainda vale da anterior passa para "Decisões que ainda valem" ou para o design dela, e o que ainda falta, para "Pendências abertas". O histórico está no `git log`.

**Decisões que ainda valem**
- 2026-12-19: o usuário autorizou commitar ao fim de cada entrega, sem pedir de novo.

**Última entrada**
- 2026-12-28: **Correções da auditoria, tarefas 1 a 7** (branch `fix/correcoes-da-auditoria`). Exportar e importar abrem o diálogo nativo no Rust e nenhum comando recebe caminho; toda recusa chega como `{ field?, message }`; `Backup` e `Snapshot` têm as invariantes garantidas pelo tipo; cada regra ficou num lugar só (o retrato traz `affectedByDeletion`, o texto de herança é "herdada de …" e o armazenamento lê as tags com `ORDER BY id`, só por determinismo, porque a ordem de exibição é da UI); a UI ganhou uma fila de comandos; os testes deixaram de conferir classes e a ida e volta do backup pelo IPC cobre tags; a documentação perdeu os planos concluídos, o histórico antigo e as repetições. Evidência: `npm run check` com saída 0; testes vermelhos antes e verdes depois nas tarefas 1, 2, 4 e 5, e mutações derrubando o teste de ida e volta na 6. Nada foi conferido no app real (ver "Pendências abertas"). Revisor frio do plano inteiro: pronto para merge, sem achado crítico ou importante; os menores foram corrigidos (`299e557`). **Próximo passo:** merge na `main` e, depois, versão e instalador novos (o 1.0.1 é anterior a estas correções).
