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

**Em andamento.** Tarefas em andamento (inclusive extras) ficam **fixadas no topo** da Recomendação, acima de qualquer sugestão, até ela concluir ou pausar. Pode haver mais de uma ao mesmo tempo (minha decisão: ela pode ler dois livros em paralelo); entre elas vale a mesma ordem da regra abaixo. Uma tarefa em andamento continua repassando herança aos seus pré-requisitos.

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

**Extras.** Tarefas com a tag ficam numa seção separada, abaixo da fila, ordenadas provisoriamente por importância e depois por data de criação. O algoritmo real dos extras está no `roadmap.md`.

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

O trabalho vai se estender por várias sessões. **Cada sessão começa lendo esta seção e termina atualizando-a.** Só marque um item com evidência, por exemplo testes rodados ou a tela conferida. Ao fechar uma sessão no meio de uma entrega, registre em "Onde paramos" o que falta e qualquer decisão tomada.

### Planejamento
- [x] Documento de design escrito
- [x] Documento de design aprovado (2026-12-19)
- [x] Plano de E0 + E1 escrito (`docs/superpowers/plans/2026-12-19-e0-e1-fundacao-e-core.md`)
- [x] Plano de E2 (`docs/superpowers/plans/2026-12-19-e2-persistencia.md`)
- [x] Plano de E3 (`docs/superpowers/plans/2026-12-19-e3-interface.md`)
- [x] Plano de E4 (`docs/superpowers/plans/2026-12-19-e4-backup.md`)
- [x] Plano de E5 (`docs/superpowers/plans/2026-12-22-e5-distribuicao.md`)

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
Progresso e "Onde paramos" do redesenho: `docs/superpowers/specs/2026-12-22-ui-redesign-design.md`, seção 9. Mocks de referência: `docs/superpowers/mocks/`. Planos: `docs/superpowers/plans/2026-12-22-v1-fundacao-visual.md`, `…-v2-recomendacao.md`, `…-v3-formulario.md`, `…-v4-tarefas-dialogos.md`, `…/2026-12-23-v5-alinhar-aos-mocks.md`.

### Correções da auditoria (2026-12-28)
Plano, com o "pronto quando" de cada tarefa: `docs/superpowers/plans/2026-12-28-correcoes-da-auditoria.md`.
- [x] 1. Caminhos do backup ficam no Rust
- [x] 2. Erros com tipo no IPC
- [x] 3. Invariantes do core garantidas pelo tipo
- [x] 4. Fonte única da verdade
- [x] 5. Qualidade do código da UI
- [x] 6. Testes
- [ ] 7. Documentação

### v1
- [ ] Uma semana real de uso pela amiga, e o que ela relatar foi registrado

### Pendências abertas

Lista única do que falta e não é item de entrega. Ao resolver um item, tire-o daqui e registre em "Onde paramos".

- **E5, computador novo:** instalar e usar num Windows 11 sem ferramentas de desenvolvimento, de preferência o computador da amiga, seguindo o roteiro de `docs/instalacao.md`. Só na teoria por enquanto: o usuário não tem acesso a esse computador. A falta do VC++ Redistributable foi descartada pelas importações do `.exe`. Instalar e abrir sem rede não foi testado: aqui o WebView2 já existia e a rede estava ligada. Isso foi inferido pela configuração `offlineInstaller` e pelas origens que a tela carrega, e só esse teste prova.
- **Cópia antes de migrar:** enquanto uma migração continuar falhando, cada comando tenta abrir o banco de novo e deixa mais um `.bak` datado. Nada se perde, mas os arquivos se acumulam. A falha do `VACUUM INTO` por outro motivo que não banco danificado não tem teste: não há forma portável de provocá-la.
- **Artigo em unidade de rede mapeada** (`Z:\`): é aceito e, ao abrir, acessa a rede.
- **Artigo, telas diferentes do mock, à espera da escolha do usuário** (ajustar o mock ou os componentes): o aviso de arquivo não encontrado usa o `Notice` do app (16px, botão "Fechar") e o erro do campo usa o `FieldMessage` (14px), e `artigo.html` desenha 13px sem botão. Na linha de Curiosidade Foucault do exemplo, o app corta o título e esconde a nota, que o mock mostra inteiros (a linha leva também páginas e dificuldade, que o mock não tem).
- **Artigo no app instalado:** abrir um PDF e um link foi conferido só no modo dev.
- **Menores adiados da E4:** não há teto de tamanho para o arquivo importado; exportar trunca um `<destino>.tmp` que já exista; o aviso de sucesso fica no cabeçalho até a próxima ação de backup; "Começar do zero" não tem trava contra duplo clique.
- **Menores adiados das tags:** o filtro Tag poda um ID excluído num efeito, então um quadro pode filtrar pela tag morta; o collator da UI pode divergir do `to_lowercase` do Rust com texto em NFD; sem teste de importar v1/v2 por cima de tags do usuário na `Library`.
- **Conferir no app real:** títulos longos sem espaço no bloco "Próxima tarefa" e no baralho quebram a linha; o jsdom não mede layout. Nas linhas da Recomendação e na tabela de Tarefas, título e pré-requisitos cortam com reticências numa linha (conferido no app real na V5, com um DOI). O título da tabela de Tarefas ganhou o anel de foco dos outros títulos, num botão com `truncate`: conferir com o teclado que o anel aparece inteiro.
- **Conferir no app real, aparência que os testes não medem** (jsdom não aplica CSS; comparar com os mocks de `docs/superpowers/mocks/`, nos dois temas):
  - cabeçalho: "PAPER RANKER" em maiúsculas, fora da Fraunces, com "RANKER" na cor de destaque; a aba ativa sem sublinhado nem texto em destaque (`recomendacao.png`);
  - confirmações de importar e de excluir com o título na Fraunces (sem mock: seguir o título das outras janelas);
  - Recomendação: o bloco escuro tem uma coluna sem tarefa em andamento e duas (a segunda com 300px) com alguma; os rótulos das seções em maiúsculas (`recomendacao.png`);
  - linhas: tudo numa linha só, título e nota com reticências (também a nota de várias linhas), atributos à direita sem encolher, as tags sem encolher e a nota encolhendo antes do título;
  - ícone do artigo na cor de destaque, preenchido no hover (`artigo.html`);
  - notas do bloco e do cartão mantêm as quebras e linhas em branco;
  - Tarefas: o cabeçalho "Ações" não aparece; a seta de ordenação na cor de destaque; título (fora da Fraunces) e pré-requisitos cortam com reticências sem alargar a tabela; os botões de cada linha ficam invisíveis até a linha ser revelada (`tarefas.png`).

### Onde paramos
- 2026-12-19: design escrito e revisado com o usuário (duas visões, status em andamento, sem campo Tipo). Próximo passo: aprovação do design e depois o plano de implementação.
- 2026-12-19: `CLAUDE.md` e `roadmap.md` criados; seção 11 virou ponteiro para o roadmap; preparações de tags genéricas e ordenação por lista de critérios adicionadas à seção 7.
- 2026-12-19: **E0 concluído.** Evidência: `npm run check` com exit 0 e zero avisos; `npm run tauri dev` abriu a janela "Paper Ranker" com o título (screenshot conferido). Revisor frio rodou; achados corrigidos: lint `unused_dependencies = "deny"` no workspace (o `-D warnings` não pegava dependência sem uso; provado RED→GREEN), `vite build` adicionado ao gate, plano alinhado, lista de comandos duplicada removida dos docs.
  - Decisões tomadas na execução: dependências do `pr-core` entram só na Task 3; `src-tauri` só passa a depender do `pr-core` na E2; `.gitattributes` força LF; ícones são provisórios.
  - Estado do git: branch `main`, E0 commitado em `5ab4233` a pedido do usuário.
  - **Próximo passo:** E1, começando pela Task 3 do plano `docs/superpowers/plans/2026-12-19-e0-e1-fundacao-e-core.md` (os passos das Tasks 1–2 já estão marcados lá). Execução nativa, com TDD, e revisor frio no fim da E1.
- 2026-12-19: **E1 concluído** (Tasks 3–8 do plano). Evidência: `cargo test -p pr-core`, 9 binários de teste verdes, incluindo o exemplo de segunda-feira; `npm run check` com exit 0 e zero avisos; mutações (sem restrição de pré-requisito, sem U5 no topo, sem `CreatedAt`, herança com `>=`) derrubam os testes esperados. O revisor frio achou 2 bugs na ordenação: uma tarefa sem relação passava à frente da cadeia pré-requisito→dependente, e um pré-requisito indireto via tarefa em andamento saía depois do dependente. Os dois foram corrigidos com teste RED→GREEN.
  - Decisões: tarefas em andamento também recebem herança, para mostrar "herdado de" enquanto ela trabalha; isso só afeta a ordem entre elas. A seção de extras ordena pela importância efetiva. Erros do core têm mensagem em pt-BR. Urgência, importância e dificuldade vão no JSON como números.
  - Pendências: a exclusão de referências órfãs foi resolvida na E2; as demais estão em "Pendências abertas".
  - Git: o usuário autorizou commitar ao fim de cada entrega (E0–E5), sem pedir de novo. E1 commitado.
  - **Próximo passo:** escrever o plano da E2 (persistência).
- 2026-12-19: **E2 concluído.**
  - O plano passou antes por dois revisores, um de spec e público e um técnico, e os achados viraram a seção "Ajustes da revisão" do plano.
  - Evidência:
    - `npm run check` com exit 0 e zero avisos;
    - testes de banco em pasta temporária (migração em banco novo, reaberto, de versão mais nova e danificado, e uma fixture `v1.db` real), ida e volta de todos os campos, rollback de commit, e os 8 comandos invocados pelo IPC do Tauri;
    - mutações (commit sem transação, `pause` ligado a `reopen`, exclusão sem limpar referências) derrubam os testes esperados;
    - `npm run tauri dev` criou `%LOCALAPPDATA%\com.paperranker.desktop\paper-ranker.db` com o schema 1 e a tag de sistema, e abrir o app de novo só trouxe a janela existente para a frente.
  - O revisor frio achou três problemas, corrigidos antes do commit:
    - duas instâncias podiam sobrescrever edições uma da outra; agora há instância única;
    - o banco ficava na pasta Roaming; agora fica na Local;
    - a mensagem de banco danificado prometia um backup que ainda não existe.
  - Decisões tomadas sem o usuário: revisadas na entrada "Decisões revisadas com o usuário". Pendências: em "Pendências abertas".
  - **Próximo passo:** plano da E3 (interface).
- 2026-12-19: **E3 concluído.**
  - Evidência:
    - `npm run check` com exit 0 e zero avisos (69 testes de UI, mais os do Rust);
    - contrato UI ↔ core: `crates/pr-core/tests/ui_contract.rs` gera `ui/fixtures/*.json` e falha se o JSON mudar;
    - mutações (sem trava de ação, `sortUndefined` removido, filtro pela urgência própria, `new Date(string)` no prazo) derrubam os testes esperados;
    - **app real** (`npm run tauri dev` dirigido por CDP do WebView2, screenshots conferidos). O exemplo de segunda-feira foi cadastrado pela tela e deu Artigo paralelo 1 → Artigo 1 → Relatório mensal → Assunto X → Assunto Y, com "U5 e I4 herdados de Artigo 1". Também conferido no app real:
      - a coluna Fila bate;
      - começar Assunto Y pela tabela o fixou no topo, e pausar o devolveu;
      - concluir a Próxima subiu Artigo 1;
      - o ciclo foi recusado com mensagem;
      - a exclusão pediu confirmação;
      - dados, ordenação e filtros sobreviveram a fechar e reabrir.
  - A conferência no app real achou um bug: o campo de data aceita ano de 6 dígitos e o Tauri respondia em inglês. Agora o formulário recusa antes de enviar.
  - O revisor frio achou dois problemas, corrigidos com teste RED→GREEN:
    - a tabela não mostrava pré-requisitos;
    - um prazo digitado pela metade era apagado sem aviso.
  - Decisões tomadas sem o usuário: revisadas na entrada "Decisões revisadas com o usuário". Pendências: em "Pendências abertas". Os menores adiados foram resolvidos no checkup seguinte.
  - O banco de dados real da E2 foi devolvido; o da verificação ficou ao lado, como `paper-ranker.db.e3-verificacao`.
  - **Próximo passo:** plano da E4 (backup).
- 2026-12-19: **Checkup geral e correções.** Evidência: `npm run check` com exit 0 e zero avisos (108 testes Rust, 75 de UI); cada correção entrou com teste vermelho antes, e uma mutação no clique da linha derrubou o teste esperado.
  - Resolvidos os menores adiados da E2 e da E3:
    - o core recusa tag desconhecida;
    - erros de banco travado, somente leitura e disco cheio chegam em pt-BR;
    - associação para tarefa inexistente vira erro em vez de pânico;
    - commit gravado com releitura falha avisa que a alteração foi gravada;
    - os botões de status vêm do core (`actions` no retrato);
    - ação ignorada não conta como salva;
    - Excluir → Cancelar volta ao editor sem perder a edição;
    - pré-requisito concluído aparece marcado;
    - número acima de u32 é recusado em pt-BR;
    - clicar em qualquer ponto da linha abre o editor;
    - títulos longos quebram a linha.
  - Organização: helpers de teste em `pr_core::testing` (feature `testing`), usados pelos três crates; o cenário de segunda-feira é montado num só lugar; níveis de urgência, importância e dificuldade vivem numa lista só na UI; pendências e decisões a revisar foram reunidas em "Pendências abertas".
  - O contrato do retrato ganhou `actions`; as fixtures foram regeradas e o diff é só esse campo.
  - **Próximo passo:** revisar com o usuário as decisões em "Pendências abertas" e escrever o plano da E4 (backup).
- 2026-12-19: **Decisões revisadas com o usuário.** Aprovadas: banco danificado fica intacto e só mostra a mensagem; cópia antes de migrar junto com a migração 2; dados em `%LOCALAPPDATA%`; "+ Nova tarefa" no cabeçalho; urgência e importância começam sem nada marcado; concluídas escondidas por padrão na tabela; TanStack Table na 8. Mudada: as notas passam a aparecer no cartão de cada tarefa (seção 5). Evidência: `npm run check` com exit 0 e zero avisos (76 testes de UI), com teste vermelho antes da mudança.
  - **Próximo passo:** plano da E4 (backup).
- 2026-12-19: **Plano da E4 escrito** (`docs/superpowers/plans/2026-12-19-e4-backup.md`), ainda não revisado pelo usuário. Ele cobre os dois itens da E4 em "Pendências abertas". Decisões propostas no plano:
  - formato `{ app, version, exportedAt, tasks }`, validado no core com a mesma regra do formulário;
  - confirmação mostra quantas tarefas o arquivo tem e quantas serão substituídas;
  - antes de importar, cópia automática dos dados atuais em `backups/`;
  - menu Backup no cabeçalho, dentro do app;
  - banco danificado: "Começar do zero" renomeia o arquivo e o journal, sem apagar.
  - Aprovado pelo usuário, com execução nativa.
- 2026-12-19: **E4 concluída.**
  - Evidência:
    - `npm run check` com exit 0 e zero avisos;
    - ida e volta pelo IPC com SQLite real (`src-tauri/tests/backup.rs`) e no core;
    - arquivo inválido recusado sem alterar nada (tarefa ruim no meio, BOM, não UTF-8, versão mais nova, IDs repetidos, ciclos);
    - fixture `backup-v1.json`;
    - mutações (excluir todos os IDs no import, ignorar a cópia prévia, gravar direto no destino, renomear sem os companheiros, sem desfazer) derrubam os testes esperados.
  - **App real** (`npm run tauri dev` com CDP, screenshots conferidos):
    - menu Backup;
    - exportar;
    - apagar tudo;
    - importar pelo diálogo nativo, com o arquivo escolhido pelo usuário, e confirmar devolveu a mesma tela, com herança e notas;
    - cópia prévia em `backups/`;
    - banco danificado mostrou o caminho, e "Começar do zero" guardou o arquivo como `danificado-*` e abriu vazio.
  - O banco real foi devolvido.
  - A conferência no app achou um bug de texto: "substituir as nenhuma tarefa atuais". O texto foi refeito, com teste vermelho antes.
  - Revisor frio: sem críticos. Os importantes foram corrigidos com teste vermelho antes:
    - cancelar durante a importação fingia cancelar;
    - "Começar do zero" podia separar o banco do journal;
    - três proteções não tinham teste;
    - o atalho que regerava a fixture saiu.
  - Os menores adiados estão em "Pendências abertas".
  - Decisões:
    - formato `{ app, version, exportedAt, tasks }`;
    - cópia automática antes de importar;
    - menu Backup dentro do app;
    - o diálogo nativo não pode ser dirigido por CDP (ver `.agents/ui.md`).
  - **Próximo passo:** plano da E5 (distribuição).
- 2026-12-22: **E5 parcial: instalador gerado e testado nesta máquina.** O teste num computador novo ficou só na teoria, a pedido do usuário, que não tem acesso ao computador da amiga.
  - Evidência:
    - `npm run check` com exit 0 e zero avisos (146 testes Rust, 93 de UI);
    - `npm run bundle` gerou `Paper Ranker_1.0.0_x64-setup.exe` (288 MiB);
    - o `.exe` do app não importa `vcruntime140.dll` nem `msvcp140.dll`, só a UCRT do Windows;
    - instalação silenciosa sem administrador em `%LOCALAPPDATA%\Paper Ranker`, com atalhos e registro em "Aplicativos instalados";
    - o app instalado (por CDP, screenshot conferido) criou uma tarefa, e ela sobreviveu a fechar e reabrir; a tela só carrega de `tauri.localhost` e `ipc.localhost` (com a rede ligada, sem teste offline);
    - atualizar por cima manteve os dados; desinstalar sem a caixa manteve os dados e reinstalar os trouxe de volta; desinstalar com `/DELETEAPPDATA` apagou a pasta de dados, o app e os atalhos;
    - os dados reais (banco vazio) foram guardados antes e devolvidos.
  - Decisões: só NSIS, por usuário, em pt-BR; WebView2 `offlineInstaller` (instalador grande, sem depender de rede); caixa "Remover dados do programa" desmarcada por padrão; sem assinatura de código (o guia explica o aviso do SmartScreen); versão 1.0.0 (onde ela vive: `.agents/build-and-test.md`); ícone ainda provisório.
  - **Próximo passo:** rodar o roteiro de `docs/instalacao.md` no computador da amiga, quando houver acesso, e depois a semana real de uso da v1.
  - Guia de quem usa e roteiro de conferência: `docs/instalacao.md`.
- 2026-12-22: **Redesenho da interface decidido com o usuário** (design em `docs/superpowers/specs/2026-12-22-ui-redesign-design.md`, commit `9ad4d64`). Temas Papel e Escuro, grafite com lavanda, Fraunces e Inter, layout novo da Recomendação, formulário reordenado e Backup no menu ⋯. São quatro entregas, V1 a V4.
  - Plano da V1 escrito: `docs/superpowers/plans/2026-12-22-v1-fundacao-visual.md`. O usuário ainda não escolheu o modo de execução; a recomendação é nativo.
  - **Próximo passo:** executar o plano da V1, começando pela Task 1. Primeiro confirme com o usuário o modo de execução.
- 2026-12-22: **V1 do redesenho concluída** (temas Papel e Escuro, fontes empacotadas, botão de tema, menu ⋯). Evidência e decisões: seção 9 do design novo. `docs/instalacao.md` passou a citar o menu ⋯ e o botão de tema. **Próximo passo:** plano da V2 (Recomendação).
- 2026-12-22: **V2 do redesenho concluída** (Recomendação no layout AB1, baralho de tarefas em andamento, menu ⋯ por tarefa). Evidência e decisões: seção 9 do design novo. **Próximo passo:** executar o plano da V3 (formulário).
- 2026-12-22: **V3 do redesenho concluída** (formulário na ordem nova, botões segmentados, "Mais detalhes" recolhível com resumo). Evidência e decisões: seção 9 do design novo. **Próximo passo:** executar o plano da V4.
- 2026-12-22: **V4 do redesenho concluída; redesenho fechado** (visão Tarefas e avisos no estilo novo, seção 5 atualizada, critérios da E3 conferidos no app real nos dois temas). Evidência, decisões e o que ficou aberto: seção 9 do design novo. Rollback geral do redesenho: tag `pre-redesign-ui`. **Próximo passo:** gerar de novo o instalador (o de E5 é anterior ao redesenho) e seguir com as pendências de E5.
- 2026-12-23: **V5 do redesenho aberta** (alinhar o app aos mocks). O app de V1–V4 seguia o texto do design, que divergia dos mockups aprovados. Os mocks foram refeitos com cores e fontes reais em `docs/superpowers/mocks/`; o da barra e da Recomendação está aprovado. Instalador gerado em 2026-12-23 antes da V5; precisa ser gerado de novo depois dela. Depois, os mocks da Recomendação, do formulário e da visão Tarefas foram aprovados e a seção 5 passou a segui-los (sem colunas Fila e Status, "Extra" vira "Tag"). **Próximo passo:** confirmar com o usuário o esboço `docs/superpowers/plans/2026-12-23-v5-alinhar-aos-mocks.md` e executar a V5. Detalhes: seção 9 do design novo.
- 2026-12-23: **V5 do redesenho concluída** (app alinhado aos mocks de `docs/superpowers/mocks/`, conferido lado a lado nos dois temas; critérios da E3 no app real; instalador gerado de novo). Evidência e decisões: seção 9 do design novo. **Próximo passo:** o usuário instala e confere; depois, `roadmap.md`.
- 2026-12-23: **Artigo da tarefa concluído** (campo opcional com caminho de arquivo ou link; design em `docs/superpowers/specs/2026-12-23-artigo-da-tarefa-design.md`, plano em `docs/superpowers/plans/2026-12-23-artigo-da-tarefa.md`). Evidência: `npm run check` com exit 0 e zero avisos (228 testes de UI, mais os do Rust); app real nos dois temas, comparado com os mocks: PDF e link abriram de verdade, arquivo sumido mostrou o aviso, `.exe` e caminho de rede foram recusados, e a cópia do banco real migrou deixando o `.v1.bak`; revisão final fria sem pendências. O usuário decidiu recusar caminhos de rede. Instalador gerado de novo depois da feature (`npm run bundle`, `Paper Ranker_1.0.0_x64-setup.exe`, 288,5 MiB). **Próximo passo:** o usuário instala e confere (abrir um PDF e um link pelo app instalado); depois, `roadmap.md`.
- 2026-12-24: **Tempo estimado deixou de ser automático** (pedido do usuário): saíram a conta páginas × dificuldade do core (`estimate.rs`), o campo `estimatedMinutes` do retrato, o comando `estimate_minutes` e o exemplo "(pelas páginas)" do formulário; ordenação, tabela e linhas usam só `task.minutes`. Evidência: `npm run check` com exit 0; teste novo no core (páginas nunca viram tempo) e no formulário (criar com páginas e dificuldade envia `minutes: null`). O `formulario.png` dos mocks ainda mostra o exemplo antigo. **Próximo passo:** o usuário confere; instalador precisa ser gerado de novo.
- 2026-12-24: **Tempo estimado digitado em `hh:mm`** (pedido do usuário): o campo usa uma máscara (só dígitos; os dois-pontos entram sozinhos depois de 2 dígitos; "3:" vira "03:"), abre uma tarefa salva como `hh:mm` e envia minutos ao core, que não mudou. Formato incompleto ou minutos acima de 59 mostram "Use horas e minutos, como 03:00 para 3 horas." no campo. Evidência: `npm run check` com exit 0 (246 testes de UI). Não conferido no app real. **Próximo passo:** o usuário confere a digitação no app; instalador precisa ser gerado de novo.
- 2026-12-24: **Notas com negrito e itálico: design e mock aprovados** (`docs/superpowers/specs/2026-12-24-notas-com-negrito-e-italico-design.md`; barra "B" + ícone de itálico no `formulario.html`, `formulario.png` gerado de novo). Editor Tiptap, notas guardadas como texto com marcadores `**`/`*`, core e backup sem mudança. **Próximo passo:** plano de implementação, depois executar.
- 2026-12-24: **Notas com negrito e itálico concluídas** (branch `feat/notas-formatadas`; plano `docs/superpowers/plans/2026-12-24-notas-com-negrito-e-italico.md`). Evidência: `npm run check` com exit 0 e zero avisos (308 testes de UI, mais os do Rust); revisão por tarefa e revisão final fria, achados corrigidos (rótulo Notas foca o editor, teste de edição que não editava, PNG da Recomendação cortado, `<br>` colado vira linha nova). App real (`npm run tauri dev`, CDP, banco do usuário guardado e devolvido), nos dois temas: seleção parcial com Shift+setas + Ctrl+B e Ctrl+I funcionou, botões marcados (`aria-pressed`), clicar no rótulo foca o editor, Inter itálica real carregada, salvar gravou `Le**r seções 2 e** 3 …\nComparar com  *Vigiar e punir *…`, reabrir mostrou a formatação, bloco "Próxima tarefa" formatado. Não conferido: acento por tecla morta/IME de verdade (o texto foi inserido pelo CDP) e colar do Word no WebView2. Observado: dois espaços seguidos aparecem no editor, mas o bloco "Próxima tarefa" junta em um (`whitespace-pre-line`, como antes). **Próximo passo:** o usuário confere e decide o merge na `main`; instalador precisa ser gerado de novo.
- 2026-12-24: **Gerenciamento de tags: design e mocks aprovados** (`docs/superpowers/specs/2026-12-24-gerenciamento-de-tags-design.md`; tags nos mocks `recomendacao`, `tarefas` e `formulario`, e o mock novo `tags.html` com a janela Tags). Os mocks são o DoD e a fonte da verdade visual (decisão do usuário). **Próximo passo:** plano detalhado e execução na branch `feat/tags`.
- 2026-12-24: **Gerenciamento de tags concluído** na branch `feat/tags` (plano `docs/superpowers/plans/2026-12-24-gerenciamento-de-tags.md`). Core com tags de nome e cor, migração 3, backup v3, comandos de tag, pílulas nas duas telas, filtros Extras e Tag (OU/E), campo Tags com criação no formulário e janela Tags no menu ⋯. Evidência: `npm run check` com saída 0 (348 testes de UI); app real a 1280 px nos dois temas conferido contra `recomendacao.png`, `tarefas.png`, `formulario.png` e `tags.png`, com exportar v3, importar v2 e importar v3 pelos comandos; banco do usuário devolvido intacto (mesmo sha256). Revisor frio: 2 achados importantes corrigidos (cor do seletor perdida ao fechar rápido; comando de tag descartado durante outro). Menores adiados no fim da seção "Pendências abertas". Instalador gerado de novo (`npm run bundle`). Branch integrada à `main` com merge em 2026-12-24 (`npm run check` com saída 0 na `main`). **Próximo passo:** os menores adiados das tags, ou o próximo item do `roadmap.md`.
- 2026-12-25: **Sugestões antes de digitar nos campos Pré-requisitos e Tags** (pedido do usuário): focar ou clicar no campo abre a lista com todas as opções; Pré-requisitos só oferece tarefas ativas (sem concluídas). Regra em `2026-12-22-ui-redesign-design.md`, seção 4.5. Evidência: testes novos vermelhos antes e verdes depois; `npm run check` com saída 0. Não conferido no app real. **Próximo passo:** o usuário confere no app; instalador precisa ser gerado de novo.
- 2026-12-25: **Visualizador da tarefa: design e mock aprovados** (`docs/superpowers/specs/2026-12-25-visualizador-da-tarefa-design.md`; mock novo `tarefa.html`). Clicar numa tarefa abre a janela no modo ver (mesma moldura do formulário, "Mais detalhes" aberto); Editar troca para o formulário na mesma janela, e Salvar/Cancelar voltam ao modo ver. **Próximo passo:** plano de implementação, depois executar.
- 2026-12-25: **Visualizador da tarefa concluído** na branch `feat/visualizador-tarefa` (plano `docs/superpowers/plans/2026-12-25-visualizador-da-tarefa.md`). Clicar na linha, no título, no bloco Próxima tarefa, no cartão em andamento ou numa linha da tabela abre a janela no modo ver; Editar troca para o formulário na mesma janela, com "Mais detalhes" aberto; Salvar e Cancelar voltam ao ver. Botões, links e seleção de texto não abrem a janela, e num notebook com toque o primeiro toque numa linha só revela os botões. Evidência: `npm run check` com saída 0 (381 testes de UI); revisão final fria sem achado crítico, achados corrigidos com teste vermelho antes. App real (`npm run tauri dev`, CDP, 1280 px, banco do usuário guardado e devolvido, `backup-v1.json` importado), nos dois temas: Artigo 1, Artigo paralelo 1 (herança) e Curiosidade Foucault (extra como primeira tag, campos vazios com "—") batem com `tarefa.png`; Editar mantém o mesmo nó da janela; uma nota de 80 linhas salva volta ao ver com Páginas 31 e foco no Editar, e a janela inteira rola até o rodapé; Cancelar volta ao ver; clique na linha da tabela abre a janela. Fica para depois: a janela de uma tarefa que some e volta por importação pode reabrir sozinha (mesmo padrão de editar/excluir). **Próximo passo:** versão 1.0.1.
- 2026-12-28: **Auditoria do projeto** (arquitetura, comentários, atalhos, testes, duplicação, docs). Nenhum comentário nem supressão de lint no código; os achados viraram o plano `docs/superpowers/plans/2026-12-28-correcoes-da-auditoria.md`, com sete tarefas. Alguns já estavam nas pendências acima (campos públicos do `Backup`, "Conhecimento extra" escrito no `TagPicker`, collator da UI); cada tarefa diz qual pendência fecha. Só documentação mudou. **Próximo passo:** Tarefa 1 do plano, numa branch nova.
- 2026-12-28: **Correções da auditoria, Tarefa 1** (branch `fix/correcoes-da-auditoria`): exportar e importar abrem o diálogo nativo no Rust, nenhum comando recebe caminho, e a importação recusa um arquivo que mudou depois da confirmação. Evidência: testes IPC e de UI vermelhos antes e verdes depois; `npm run check` com saída 0. Não conferido no app real: os diálogos nativos (título, nome sugerido, filtro). **Próximo passo:** Tarefa 2 do plano.
- 2026-12-28: **Correções da auditoria, Tarefa 2**: toda recusa de comando chega como `{ field?, message }`, o formulário salva com uma chamada só e mostra a recusa embaixo do campo apontado (agora também Título e Tags), e `check_article` saiu. Enquanto o salvar está em curso, o formulário não fecha. Evidência: testes IPC e de UI vermelhos antes e verdes depois; `npm run check` com saída 0. Não conferido no app real. **Próximo passo:** Tarefa 3 do plano.
- 2026-12-28: **Correções da auditoria, Tarefa 4**: cada regra num lugar só. O retrato traz em `affectedByDeletion` o que excluir cada tarefa afeta (a mesma regra de `Library::delete`), o armazenamento usa os nomes do serde para o status e não ordena mais as tags, o texto de herança passou a "herdada de …" em toda a tela, e as confirmações usam um só `ConfirmDialog`. Evidência: teste novo do core vermelho antes e verde depois; `npm run check` com saída 0. Não conferido no app real. `recomendacao.png` foi gerado de novo a partir do HTML (Edge headless, 1250×1420). **Próximo passo:** Tarefa 5 do plano.
- 2026-12-28: **Correções da auditoria, Tarefa 5**: o `LibraryProvider` tem uma fila de comandos (nada é descartado; só a repetição do último pendente é fundida), toda recusa é normalizada em `api/commands.ts`, os índices de títulos são montados uma vez por retrato, e os `!` de busca saíram. Evidência: testes novos vermelhos antes e verdes depois, e vermelhos de novo sem a fusão ou sem a fila; `npm run check` com saída 0. Não conferido no app real. **Próximo passo:** Tarefa 6 do plano.
- 2026-12-28: **Correções da auditoria, Tarefa 6** (testes): as asserções de classe Tailwind saíram (ficou só a classe `dark` do tema), e o que só o layout prova entrou em "Conferir no app real"; cada variante de erro tem o texto pt-BR conferido num só lugar, e os demais testes conferem a variante; a ida e volta pelo IPC com SQLite em `src-tauri` passou a cobrir tags. Evidência: mutações (exportar sem uma tag, importar sem as tags, importar mantendo tags que o arquivo não tem) derrubam esse teste; `npm run check` com saída 0. A aparência listada acima não foi conferida no app real. **Próximo passo:** Tarefa 7 do plano.
