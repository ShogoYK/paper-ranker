# Redesenho da interface — design

Data: 2026-12-22. Decidido com o usuário numa sessão de brainstorming com mockups no navegador. Este documento é a fonte das decisões visuais. **A referência de aparência são os mocks aprovados em `docs/superpowers/mocks/`** (HTML que abre offline, com um PNG ao lado). Onde um mock existe, ele vale para layout, textos e hierarquia; este documento guarda só o que um mock não mostra: comportamento, estados, acessibilidade e contraste. Telas ainda sem mock seguem o texto daqui até o mock delas ser aprovado. A seção 5 do spec principal (`2026-12-19-paper-ranker-design.md`) continua dizendo **o que** cada visão mostra e passa a apontar para cá sobre **como** ela se parece.

## 1. Por que

O usuário achou a interface atual "horrível". Ele reclamou da cara geral (tema simples demais, sem cor, fonte fraca) e do formulário de criar tarefa (campos obrigatórios misturados com os opcionais). O app funciona, e o objetivo é que dê vontade de abrir todo dia, sem mudar o que ele faz.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Uma identidade visual própria, com dois temas (claro e escuro) e uma cor de destaque.
- Uma Recomendação que mostre "o que fazer agora" com destaque e aproveite a largura da tela.
- Um formulário em que o obrigatório vem primeiro e o raro fica escondido.

**Não-objetivos**
- Mudar a regra de ranqueamento, os dados, os comandos ou o contrato com o core.
- Mudar o que cada visão mostra (seção 5 do spec principal), além do que está listado na seção 4 abaixo.
- Atalhos de teclado novos.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- Texto difícil de ler: contraste abaixo de WCAG AA.
- Qualquer recurso carregado da rede (fonte, ícone, CSS): o app continua 100% offline.
- Regra de negócio na UI. A UI continua só exibindo o `Snapshot`.
- Testes ajustados só para ficar verde. Um teste muda só quando o texto ou a estrutura muda de propósito, e com o spec junto.

## 3. Abordagens consideradas

1. **Refazer a camada visual sobre o que existe (escolhida).** Os tokens de cor viram variáveis com dois conjuntos de valores, as fontes entram empacotadas, os componentes shadcn são reestilizados e três telas são reorganizadas. Os 93 testes de UI, que consultam por papel e texto, continuam valendo onde o texto não muda.
2. **Reescrever a UI do zero.** Descartada: perde testes e a integração com o core, que estão funcionando, sem ganho visual.
3. **Trocar a biblioteca de componentes.** Descartada: o shadcn já aceita qualquer visual, então a troca só traria risco.

## 4. Decisões

### 4.1 Tema e cores

- **Dois temas:** "Papel" (claro, creme quente) e "Escuro" (escuro quente), ambos no nível de contraste "Suave", sem branco nem preto puros.
- **Escolha do tema:** um botão de ícone na barra alterna entre os dois, e a escolha fica salva. Antes do primeiro clique, o app segue o modo do Windows (`prefers-color-scheme`).
- **Cores:** a base é grafite. A **lavanda** é a única cor de destaque e aparece no botão Concluir (ação principal), no "+ Nova tarefa" e na palavra "RANKER" do nome do app. A aba ativa não usa lavanda (seção 4.3).
- **Bloco "Próxima tarefa":** grafite no Papel. No Escuro ele inverte e fica claro.
- **Etiquetas de importância:** tons de grafite, do mais claro (1) ao mais escuro (5) no Papel. No Escuro a ordem inverte, do tom perto do fundo (1) ao mais claro (5), acompanhando a inversão do bloco Próxima.
- **Etiquetas de urgência:** continuam vermelha (5) e amarela (3), em todos os temas, porque são alerta e não marca. A de nível 1 fica neutra.
- **Etiqueta "extra":** deixa de ser verde e vira grafite com contorno, porque a lavanda é a única cor de destaque. Escolha do construtor.
- **Valores de referência dos mockups** (o construtor ajusta para passar no contraste):

| Papel claro | | Escuro |
|---|---|---|
| fundo | `#ebe5d8` | `#262522` |
| painel | `#f2ede2` | `#2f2e2a` |
| texto | `#3a342a` | `#d6d1c6` |
| bloco Próxima | `#48433a` | `#cfc9bd` |
| lavanda (fundo do botão) | `#8a78b0` | `#b3a3d6` |
| lavanda (texto e aba) | `#6e5d96` | `#c2b4e0` |

### 4.2 Tipografia

**Fraunces** nos títulos (título da Próxima tarefa, das tarefas em andamento e do formulário) e **Inter** no resto, incluindo o nome do app (seção 4.3) e os rótulos de seção em caixa-alta. As duas entram como arquivos dentro do bundle, pelos pacotes `@fontsource-variable/*` (licença OFL), e nada vem da rede. Escolha do construtor confirmada sem objeção.

### 4.3 Barra do topo

Referência: `docs/superpowers/mocks/recomendacao.html` (aprovado em 2026-12-23).

- Nome do app, abas e botões têm a aparência do mock: nome em Inter com "RANKER" em lavanda (escolha G1 de 2026-12-23) e abas como controle segmentado, sem lavanda nem sublinhado (escolha A de 2026-12-23).
- **◐** alterna o tema.
- **Mais opções** é um botão discreto de ícone que abre o menu com o backup (Exportar e Importar dados) e a janela Tags. O botão "Backup" sai da barra, porque é um recurso quase sem uso. Os avisos de sucesso e erro do backup continuam como hoje.
- A largura do conteúdo fica em cerca de 1150 px (decidido pelo usuário em 2026-12-23).

### 4.4 Visão Recomendação (layout "AB1")

Referência: `docs/superpowers/mocks/recomendacao.html` (aprovado em 2026-12-23). O mock é a fonte da verdade para layout, textos e hierarquia; o texto abaixo só registra o que ele não mostra. O que o mock fixa e o app de 2026-12-22 não seguia:

- **Linhas de Depois e Conhecimento extra com uma linha só de altura:** número (só em Depois), título, notas cortadas em cinza logo depois do título e, encostados à direita, etiquetas e os atributos em texto (`~4h · 30 pág. · dif. 3 · sex 25/12`). Pré-requisitos entram nesse mesmo texto cinza como "depois de …", antes das notas e separados delas por " · " (escolha do construtor: o mock só mostra uma tarefa com pré-requisito e sem notas). Com o mouse sobre a linha ou com foco, os botões de status e o ⋯ ocupam o lugar dos atributos da direita. Os botões ficam por cima da direita da linha, sobre o fundo dela, e os atributos somem enquanto eles aparecem; fora disso, a largura da linha é só a dos atributos, sem espaço reservado para os botões (escolha do construtor). Num toque, o primeiro toque numa linha só mostra os botões, e o seguinte age: um toque nunca aciona um botão que não estava à vista. Numa linha, a herança aparece só como `*` na etiqueta; o nome acessível e a dica da etiqueta dizem a origem. No painel Conhecimento extra, as linhas não repetem a etiqueta "extra", como no mock.
- **Bloco "Próxima tarefa":** ações na ordem Concluir (lavanda), Começar, ⋯. A linha cinza ao lado das etiquetas segue a ordem tempo, páginas, dificuldade, prazo, "depois de …" (pré-requisitos) e, por último, a origem da herança: "* herdada de X" quando tudo o que é herdado vem da mesma tarefa, ou "* U5 herdada de X · I5 herdada de Y" com origens diferentes (escolhas do construtor; o mock só mostra o primeiro caso). O cartão em andamento usa a mesma linha.
- **Bloco escuro arredondado no topo**, com margem. À esquerda fica a **"Próxima tarefa"**: título grande em Fraunces, etiquetas, tempo, origem da herança, notas e ações. "Próxima tarefa" substitui o rótulo "Próxima".
- **Em andamento**, à direita do bloco, separada por uma linha. Só aparece se houver tarefa em andamento. Sem ela, a Próxima tarefa ocupa o bloco inteiro.
- **Ações de cada tarefa (decidido pelo usuário):**
  - Editar e Excluir ficam num botão compacto **⋯** que abre um menu, em toda tarefa e nas duas visões. Por consistência, isso vale também para as linhas da tabela; é escolha do construtor.
  - As ações de status (Começar, Pausar, Concluir, Reabrir) continuam como botões e vêm de `actions` no retrato, como hoje.
  - Na Próxima tarefa e no cartão em andamento da frente, os botões ficam sempre visíveis, com Concluir em destaque em lavanda.
  - Nas linhas de Depois, Conhecimento extra e Concluídas, os botões aparecem quando o mouse passa sobre a linha ou quando ela recebe foco.
- **O que cada linha mostra:** todos os atributos de hoje (etiquetas, tempo, páginas, dificuldade, prazo, pré-requisitos) e as notas. As notas ficam cortadas em uma linha nas listas e inteiras na Próxima tarefa e no cartão em andamento. Isso mantém a decisão de 2026-12-19, de mostrar as notas no cartão de cada tarefa.
- **Baralho de tarefas em andamento:**
  - Com mais de uma, elas se empilham. A da frente aparece inteira, com Pausar, Concluir e ⋯.
  - A de trás aparece **acima** do cartão da frente, só como uma borda com o título. Clicar nela traz essa tarefa para a frente.
  - Com três ou mais, aparecem até duas bordas, e um contador "1 de n" mostra o total.
  - A da frente começa sendo a primeira que o core devolve. A troca vale só na sessão e não é salva.
  - Clicar numa borda troca aquela tarefa de lugar com a da frente. Se a da frente for pausada ou concluída, a que estava logo atrás assume. Uma tarefa começada agora entra no fim da pilha. Escolha do construtor.
  - O baralho não acompanha uma reordenação do core feita sem ação da pessoa.
  - A troca é só por mouse, sem atalhos. A borda continua sendo um botão, para leitores de tela.
- **Embaixo, dois painéis arredondados lado a lado:** "Depois" (a fila numerada, mais largo) e "Conhecimento extra" (mais estreito). O painel de extras só aparece se houver extras, e então a fila ocupa a largura toda.
- **Concluídas (n):** o botão continua abaixo dos painéis e abre a lista, como hoje.
- **Estados especiais:**
  - sem nenhuma tarefa: "Nenhuma tarefa ainda." com o botão de criar;
  - fila vazia, mas com tarefas em andamento: o bloco mostra "A fila está vazia." no lugar da Próxima tarefa.

### 4.5 Formulário de criar e editar (janela no centro)

Referência: `docs/superpowers/mocks/formulario.html` (aprovado em 2026-12-23): ao abrir, preenchido com "Mais detalhes" aberto, e editando com a seção fechada. Ele fixa os textos, os exemplos dentro dos campos e o layout; o que segue é o que o mock não mostra ou o que mudou em relação ao app de 2026-12-22.

- Abre como janela modal no centro, por cima da tela escurecida. Título da janela: "Nova tarefa" ao criar e "Editar tarefa" ao editar, sem subtítulo. Botão final: "Criar tarefa" ao criar e "Salvar" ao editar.
- **Ordem fixa dos campos:** Título, Urgência e Importância (lado a lado), Pré-requisitos, Notas, Artigo, Conhecimento extra (sempre visível, com a dica "fora da fila principal"), Tags e "Mais detalhes".
- Ao criar, urgência e importância começam sem nada marcado (decidido com o usuário em 2026-12-19).
- **Obrigatórios** (título, urgência, importância) levam `*`. Pré-requisitos e notas levam "opcional".
- **Urgência, importância e dificuldade** são fileiras de botões segmentados que mostram **só o número**. Os níveis vêm de `api/types.ts`: urgência 1, 3 e 5, importância de 1 a 5, dificuldade de 1 a 3, sem segmento "—". O significado de cada nível continua no nome acessível do botão. O botão escolhido fica preenchido na cor do texto (escuro no Papel, claro no Escuro); a lavanda fica só no botão final. Dificuldade é opcional: clicar de novo no nível escolhido o desmarca (escolha do construtor, já que o "—" saiu).
- O formulário não tem ✕ no canto (o mock não tem): fecha por Cancelar ou Esc.
- **Pré-requisitos** são um campo de busca ("Buscar tarefa…"): as tarefas escolhidas viram etiquetas com ✕ dentro do próprio campo, e a lista logo abaixo abre ao focar o campo, antes de digitar, com todas as tarefas ativas (pendentes e em andamento, nunca as concluídas nem a própria tarefa); digitar filtra essa lista (decisão do usuário, 2026-12-25; o campo Tags segue a mesma regra e, vazio, sugere todas as tags ainda não escolhidas). Um pré-requisito já concluído continua no campo como etiqueta "(concluída)". Sai o botão "Adicionar pré-requisito". Pelo teclado (escolhas do construtor): ↑/↓ andam pelas opções, Enter escolhe, Esc fecha só a lista e Backspace com o campo vazio remove a última etiqueta; sem nenhuma tarefa que combine, a lista diz "Nenhuma tarefa encontrada.".
- **"Mais detalhes"** usa uma seta (▸ fechado, ▾ aberto) e começa sempre fechado, também ao editar. Fechado e vazio, o título lista o que tem dentro ("· dificuldade, páginas, tempo, prazo"); com algo preenchido, resume o que foi preenchido ("· dificuldade 3, 30 páginas, prazo sex 25/12"). Aberto, o título é só "Mais detalhes", como no mock, e mostra duas linhas sobre um fundo levemente diferente: Dificuldade e Páginas (estreito, para até 4 dígitos, com o número centralizado), depois Tempo estimado e Prazo, meio a meio.
- **Erro de validação num campo escondido:** a seção abre sozinha para mostrar a mensagem. Escolha do construtor, para nunca esconder um erro.

### 4.6 Visão Tarefas e diálogos

Referência: `docs/superpowers/mocks/tarefas.html` (aprovado em 2026-12-23). O que a visão mostra está na seção 5 do spec principal, que segue o mock exatamente. O que o mock não mostra:

- **Botões das linhas** (status e ⋯) só aparecem com o mouse sobre a linha ou com foco nela, numa coluna reservada no fim da tabela, sem cabeçalho. Fora disso a coluna fica vazia e não cobre nenhum dado.
- **Títulos** em Inter, como nas listas da Recomendação. Cabeçalho em caixa-alta pequena; a coluna ordenada mostra a seta (↑ ou ↓) em lavanda.
- **Filtros** são pílulas com ▾; um filtro ativo ganha contorno forte e um contador com o número de opções marcadas. O que os filtros Extras e Tag oferecem: design das tags (`2026-12-24-gerenciamento-de-tags-design.md`, seção 6).
- **Concluídas não aparecem nesta tabela**, nunca; elas ficam em "Concluídas (n)" na Recomendação, onde dá para reabrir. Concluir não apaga a tarefa do banco.
- As confirmações (excluir, importar) usam o texto do mock, e o aviso de banco danificado mantém o de hoje; título em Fraunces e o botão de confirmação em vermelho (a cor da urgência 5).

## 5. Restrições

- Offline: fontes e ícones empacotados. A CSP atual (`default-src 'self'`) continua sem exceção.
- Contraste WCAG AA nos dois temas: 4,5:1 para texto normal, incluindo etiquetas e texto sobre botões, e 3:1 para bordas de controles. Onde um valor da tabela 4.1 não passar, escureça ou clareie a cor mantendo o tom.
- `prefers-reduced-motion` continua respeitado. As animações (troca do baralho, abrir "Mais detalhes") são curtas e desligam com ele.
- Windows primeiro, sem nada que impeça macOS e Linux.

## 6. O que fica para o construtor

Espaçamentos, raios, sombras, ícones (uma biblioteca já presente, `lucide-react`), a duração das animações, o desenho exato do baralho, o texto do contador, o resumo de "Mais detalhes", a chave de armazenamento do tema e os valores finais de cor dentro da direção da seção 4.1.

## 7. Entregas

**V1 — Fundação visual.** Tokens dos dois temas, fontes empacotadas, botão de tema salvo, barra nova com o menu ⋯ no lugar de "Backup", e componentes base reestilizados (botões, etiquetas, abas, campos, diálogos, menus, avisos).

**V2 — Recomendação.** Layout AB1, "Próxima tarefa", baralho de tarefas em andamento, painéis Depois e Conhecimento extra, Concluídas e estados especiais.

**V3 — Formulário.** Nova ordem dos campos, botões segmentados, "Mais detalhes" recolhível com resumo, e abrir sozinho em caso de erro.

Cada V é uma entrega no sentido do `CLAUDE.md`: no fim de cada uma há revisor frio, commit e linha datada em "Onde paramos" (seção 13 do spec principal).

**V4 — Tarefas, diálogos e fechamento.** Visão Tarefas e diálogos no estilo novo, seção 5 do spec principal apontando para este documento, `.agents/ui.md` atualizado e conferência no app real nos dois temas.

**V5 — Alinhar aos mocks.** Aberta em 2026-12-23, porque V1–V4 foram construídas e conferidas contra o texto deste documento, que divergia dos mockups aprovados no brainstorm. Os mocks são refeitos com cores e fontes reais, aprovados tela por tela e guardados em `docs/superpowers/mocks/`; depois o app é ajustado a eles. Telas: barra e Recomendação (mock aprovado), formulário, Tarefas e diálogos.

## 8. Definição de pronto

**Toda entrega**
- `npm run check` passa sem erros nem avisos.
- Nenhuma regra de ranqueamento na UI. Nenhum recurso de rede.
- Teste vermelho antes de cada comportamento novo. Os testes existentes só mudam onde o texto ou a estrutura muda de propósito, e a mudança aparece no spec.
- Docs em `.agents/` continuam verdadeiros.
- Conferido no app real (`npm run tauri dev` com CDP, screenshot) nos dois temas.

**Por entrega**
- **V1:** o tema segue o Windows antes do primeiro clique. O botão alterna o tema, e a escolha sobrevive a fechar e reabrir o app. O build de produção contém os arquivos das fontes e nenhuma URL externa. "Exportar dados…" e "Importar dados…" funcionam pelo menu ⋯. O contraste AA foi medido e anotado para texto, etiquetas e botões nos dois temas.
- **V2:**
  - o exemplo de segunda-feira mostra Artigo paralelo 1 em "Próxima tarefa" e a fila na ordem do core;
  - com duas tarefas em andamento, clicar na borda de trás a traz para a frente, e Pausar e Concluir agem sobre a da frente;
  - Editar e Excluir ficam no menu ⋯ de cada tarefa, e os botões das linhas aparecem ao passar o mouse ou com foco;
  - as linhas mostram todos os atributos e as notas;
  - com três, o contador mostra "1 de 3";
  - com uma tarefa em andamento não há baralho, e sem nenhuma a coluna some;
  - sem extras, a fila ocupa a largura toda;
  - os estados vazios aparecem como descrito.
- **V3:**
  - a ordem dos campos é exatamente a da seção 4.5;
  - "Mais detalhes" começa fechado ao criar e ao editar;
  - o resumo lista os campos preenchidos;
  - um erro num campo escondido abre a seção;
  - criar uma tarefa só com título, urgência e importância funciona;
  - Conhecimento extra fica visível sem abrir nada.
- **V4:** todos os critérios da E3 no spec principal continuam valendo no app real. A seção 5 do spec principal e o `.agents/ui.md` estão atualizados.
- **V5:**
  - cada tela tem mock aprovado em `docs/superpowers/mocks/`, com PNG;
  - screenshot do app real, no mesmo exemplo e na mesma largura, lado a lado com o PNG do mock, nos dois temas, sem diferença de layout, texto ou hierarquia;
  - o revisor frio recebe os PNGs dos mocks, não só este documento;
  - todos os critérios da E3 continuam valendo no app real;
  - o instalador é gerado de novo depois da V5.

## 9. Progresso

Na seção 13 do spec principal (`2026-12-19-paper-ranker-design.md`), "Redesenho da interface".
