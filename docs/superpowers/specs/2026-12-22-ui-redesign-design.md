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
- **Etiquetas de importância:** tons de grafite, do mais claro (1) ao mais escuro (5).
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
- **⋯** é um botão discreto de ícone que abre o menu com "Exportar dados…" e "Importar dados…". O botão "Backup" sai da barra, porque é um recurso quase sem uso. Os avisos de sucesso e erro do backup continuam como hoje.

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
  - A troca é só por mouse, sem atalhos. A borda continua sendo um botão, para leitores de tela.
- **Embaixo, dois painéis arredondados lado a lado:** "Depois" (a fila numerada, mais largo) e "Conhecimento extra" (mais estreito). O painel de extras só aparece se houver extras, e então a fila ocupa a largura toda.
- **Concluídas (n):** o botão continua abaixo dos painéis e abre a lista, como hoje.
- **Estados especiais:**
  - sem nenhuma tarefa: "Nenhuma tarefa ainda." com o botão de criar;
  - fila vazia, mas com tarefas em andamento: o bloco mostra "A fila está vazia." no lugar da Próxima tarefa.

### 4.5 Formulário de criar e editar (janela no centro)

Referência: `docs/superpowers/mocks/formulario.html` (aprovado em 2026-12-23): ao abrir, preenchido com "Mais detalhes" aberto, e editando com a seção fechada. Ele fixa os textos, os exemplos dentro dos campos e o layout; o que segue é o que o mock não mostra ou o que mudou em relação ao app de 2026-12-22.

- Abre como janela modal no centro, por cima da tela escurecida. Título da janela: "Nova tarefa" ao criar e "Editar tarefa" ao editar, sem subtítulo. Botão final: "Criar tarefa" ao criar e "Salvar" ao editar.
- **Ordem fixa dos campos:** Título, Urgência e Importância (lado a lado), Pré-requisitos, Notas, Conhecimento extra (sempre visível, com a dica "fora da fila principal") e "Mais detalhes".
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
- **Filtros** são pílulas com ▾; um filtro ativo ganha contorno forte e um contador com o número de opções marcadas. O filtro "Tag" mantém as opções de hoje (todas, só extras, sem extras).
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

Cada V é uma entrega no sentido do `CLAUDE.md`: no fim de cada uma há revisor frio, commit e linha datada em "Onde paramos" (seção 9). A seção 13 do spec principal ganha um ponteiro para a seção 9 daqui, sem repetir o progresso.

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

### V1 — Fundação visual
- [x] Tokens Papel e Escuro (nível Suave), grafite e lavanda
- [x] Fraunces e Inter empacotadas, sem rede
- [x] Botão de tema, que segue o Windows até o primeiro clique e salva a escolha
- [x] Barra nova com o menu ⋯ (Exportar dados…, Importar dados…)
- [x] Componentes base reestilizados
- [x] Contraste AA medido nos dois temas

### V2 — Recomendação
- [x] Bloco "Próxima tarefa" com Em andamento à direita
- [x] Baralho de tarefas em andamento (borda acima, clique alterna, contador)
- [x] Painéis Depois e Conhecimento extra, com linhas completas e ações ao passar o mouse
- [x] Editar e Excluir no menu ⋯ de cada tarefa
- [x] Concluídas e estados especiais
- [x] Exemplo de segunda-feira conferido no app real nos dois temas

### V3 — Formulário
- [x] Ordem dos campos da seção 4.5
- [x] Botões segmentados para urgência, importância e dificuldade
- [x] "Mais detalhes" fechado por padrão, com resumo
- [x] Erro em campo escondido abre a seção

### V4 — Tarefas, diálogos e fechamento
- [x] Visão Tarefas no estilo novo
- [x] Diálogos e avisos no estilo novo
- [x] Seção 5 do spec principal e `.agents/ui.md` atualizados
- [x] Critérios da E3 conferidos no app real nos dois temas

### V5 — Alinhar aos mocks
- [x] Mock da barra e da Recomendação aprovado (`docs/superpowers/mocks/recomendacao.html`)
- [x] Mock do formulário aprovado (`docs/superpowers/mocks/formulario.html`)
- [x] Mock da visão Tarefas e dos diálogos aprovado (`docs/superpowers/mocks/tarefas.html`)
- [x] App ajustado aos mocks e conferido lado a lado nos dois temas
- [x] Instalador gerado de novo

### Onde paramos
- 2026-12-23: **V5 concluída** (commits `7a6381a`..HEAD na `main`; a tag `pre-v5` marca o commit anterior). Plano: `docs/superpowers/plans/2026-12-23-v5-alinhar-aos-mocks.md`, executado em modo nativo, com revisor frio em cada tarefa e na V5 inteira (aprovados).
  - Evidência:
    - `npm run check` com exit 0: 151 testes Rust e 204 de UI;
    - cada tela conferida no app real lado a lado com o PNG do mock, nos dois temas (barra, Recomendação, linhas, formulário nos três estados, visão Tarefas, confirmação de exclusão). A confirmação de importação só abre depois do diálogo nativo de arquivo, que o CDP não alcança: conferida pelos testes;
    - **critérios da E3 no app real**, com o exemplo de segunda-feira cadastrado pelo formulário (pré-requisito pela busca, extra, notas, "Mais detalhes", prazo digitado em dd/mm/aaaa): fila Artigo paralelo 1 → Artigo 1 → Relatório mensal → Assunto X → Assunto Y, "* herdado de Artigo 1" na Próxima tarefa, Livro Y em andamento, extra Curiosidade Foucault; concluir a Próxima subiu Artigo 1; na visão Tarefas, todos os atributos sem abrir nada, ordenação nos dois sentidos, urgência 1 e só extras → Curiosidade Foucault, começar Assunto Y o pôs no baralho e pausar o devolveu, concluir Relatório mensal o tirou da fila e da tabela; tabela sem rolagem lateral a 1250 px, também com um DOI e com dois pré-requisitos longos;
    - instalador novo: `target/release/bundle/nsis/Paper Ranker_1.0.0_x64-setup.exe` (288 MiB). Banco real devolvido; o da verificação ficou como `paper-ranker.db.v5-verificacao`. As importações da verificação deixaram cópias prévias em `backups/` na pasta de dados.
  - Achados no app real e corrigidos: num notebook com tela de toque, um toque na etiqueta de uma linha concluía a tarefa (o `:hover` revelava os botões antes do clique), agora `useRowReveal` decide e um toque em botão escondido só o mostra; no WebView2, Espaço num rádio marcado não gera clique, e a Dificuldade não desmarcava pelo teclado.
  - Fechadas da V4: a Dificuldade apertada em "Mais detalhes" (grade `1fr 5.5em`) e o formato de data do WebView (`--lang=pt-BR` no `tauri.conf.json`).
  - Escolhas do construtor para o usuário ver: desmarcar a Dificuldade com clique ou Espaço no nível escolhido; o formulário sem ✕ (fecha por Cancelar ou Esc); pré-requisitos pelo teclado (↑/↓, Enter, Esc, Backspace); o filtro Tag anunciado pela opção escolhida.
  - Continuam abertas: o lampejo claro ao abrir no Escuro (V1), o foco que não vai ao campo com erro e a mensagem de campo sem região viva no formulário.
  - **Próximo passo:** o usuário instala o instalador novo e confere as telas; depois, funcionalidades do `roadmap.md`.
- 2026-12-23: **V5 aberta.** O usuário viu o app instalado e apontou que layout e formulário não seguiam os mockups aprovados. Causa: ao escrever este documento, troquei decisões dos mockups por versões minhas (por exemplo, urgência com o significado de cada nível, "Adicionar pré-requisito" no lugar da busca, linhas de duas ou três alturas), e V1–V4 foram conferidas contra este texto, não contra os mockups. Os mockups do brainstorm também misturavam rodadas: algumas decisões finais ("Próxima tarefa", baralho, linhas da opção B) vieram depois do último mockup, só por texto.
  - Mocks refeitos com cores e fontes reais e guardados em `docs/superpowers/mocks/` (fontes e licenças OFL junto, para abrir offline).
  - Aprovados em 2026-12-23: Recomendação no layout AB1 com rótulos em caixa-alta e linhas de uma altura; abas como controle segmentado (A); nome "PAPER RANKER" em Inter caixa-alta, "RANKER" em lavanda, com espaço maior entre as palavras (G1).
  - Decididos pelo usuário: urgência no formulário com os níveis 1, 3 e 5 do core, só com o número (sem mudar a regra de ranqueamento); largura do conteúdo mantida em ~1150 px.
  - Formulário aprovado em 2026-12-23 (`docs/superpowers/mocks/formulario.html`): base `formulario-v4` do brainstorm com seta ▸/▾, "Mais detalhes" em 2×2 com Páginas estreito e centralizado, urgência 1, 3 e 5 só com o número, busca de pré-requisitos com etiquetas, exemplos dentro dos campos e a dica "fora da fila principal". Confirmadas pelo usuário três escolhas minhas: botão escolhido na cor do texto, "Mais detalhes" listando os campos quando vazio e resumindo quando preenchido, e "Criar tarefa"/"Salvar". Escolha minha ainda não mostrada: desmarcar a Dificuldade clicando de novo no nível escolhido.
  - Visão Tarefas e diálogos aprovados em 2026-12-23 (`docs/superpowers/mocks/tarefas.html`). Decididos pelo usuário: sem as colunas Fila e Status, com mais espaço para as outras; coluna e filtro "Extra" renomeados para "Tag"; sem filtro de status e sem marca de "em andamento" (só o título); concluídas nunca aparecem na tabela (continuam no banco e em "Concluídas (n)"); seção 5 do spec principal e critério da E3 exatamente como o mock. Confirmadas pelo usuário: botões das linhas só com o mouse ou foco, títulos em Inter, filtros como pílulas com contador, confirmação em vermelho.
  - Os mocks passaram a ser a fonte da verdade também no spec principal: a seção 5 traz o desenho de cada visão copiado do mock, e os desenhos antigos em texto saíram daqui (seção 4.4). No mock da Recomendação, "Relatório mensal" aparecia ao mesmo tempo atrás no baralho e em Depois, o que o core não produz (tarefa começada sai da fila); a de trás passou a ser "Assunto X", que saiu de Depois.
  - Esboço do plano da V5 mostrado ao usuário, ainda sem aprovação: `docs/superpowers/plans/2026-12-23-v5-alinhar-aos-mocks.md` (oito tarefas: barra, bloco da Recomendação, listas, campos do formulário, pré-requisitos e "Mais detalhes", Tarefas, diálogos, fechamento; e cinco casos para os testes pegarem). O código do app ainda não mudou desde a V4.
  - O instalador gerado em 2026-12-23 (`target/release/bundle/nsis/Paper Ranker_1.0.0_x64-setup.exe`) é de antes da V5 e está instalado no computador do usuário.
  - **Próximo passo:** confirmar o esboço com o usuário; com o ok, criar a tag `pre-v5`, escrever o plano detalhado no mesmo arquivo (skill writing-plans) e executar por subagentes, conferindo cada tela no app real lado a lado com o PNG do mock.
- 2026-12-22: **V4 concluída; redesenho fechado** (commits `38101cd`..`a2e332b` na `main`; o redesenho inteiro vai de `d02bcae` até aqui, e a tag `pre-redesign-ui` marca o commit anterior a ele).
  - Evidência:
    - `npm run check` com exit 0: 148 testes Rust e 169 de UI;
    - **critérios da E3 no app real**, com o exemplo de segunda-feira cadastrado pelo formulário (pré-requisito por busca, extra, notas, "Mais detalhes"): "Próxima tarefa" Artigo paralelo 1 com "U5 e I4 herdados de Artigo 1", Livro Y em andamento, fila Artigo 1, Relatório mensal, Assunto X, Assunto Y, extra Curiosidade Foucault; criar só com os obrigatórios; concluir a Próxima subiu Artigo 1; na visão Tarefas, todos os atributos sem abrir nada, ordenação asc/desc em cada coluna ordenável, filtros combinados (urgência 1 e só extras → Curiosidade Foucault), começar Assunto Y fora da recomendação o tirou da fila e o pôs no baralho, pausar o devolveu, concluir Relatório mensal atualizou a fila, e a coluna Fila bateu com a Recomendação. Nos dois temas, com screenshots conferidos;
    - tabela a 1280 px sem rolagem lateral (1102/1102), inclusive com um título que é um DOI; um caminho longo do Windows quebra dentro do aviso de erro. Banco real devolvido; o da verificação ficou como `paper-ranker.db.v4-verificacao`.
  - Achados no app real e corrigidos: com as ações numa linha, o título era espremido até quebrar letra a letra e a tabela rolava para o lado (largura mínima no título, Fila e Status quebrando "em andamento", espaçamento `px-2`, largura máxima igual à mínima).
  - O revisor frio achou o aviso de erro transbordando com caminho longo, além de menores: título de uma palavra alargando a tabela, `bg-black/50` fora dos tokens (agora `scrim`), hover do botão destrutivo sem medida e a seção 5 do spec principal repetindo o design. Todos foram corrigidos.
  - Decisões do construtor: um só aviso de erro (`Notice`) para a faixa do app, a recusa do formulário e os dados danificados; a seção 5 do spec principal diz o que cada visão mostra e aponta para a seção 4 daqui para aparência e comportamento.
  - Continuam abertas: o lampejo claro ao abrir no Escuro (V1), o foco que não vai ao campo com erro e a mensagem de campo sem região viva no formulário, a Dificuldade apertada na grade de "Mais detalhes" e o formato de data do WebView.
- 2026-12-22: **V3 concluída** (commits `c391ded`..`a3dce16` na `main`).
  - Evidência:
    - `npm run check` com exit 0: 148 testes Rust e 166 de UI;
    - testes novos: ordem exata dos campos da seção 4.5 (posição no DOM), `*` fora do nome acessível e "opcional", níveis vindos de `api/types.ts`, "Mais detalhes" fechado ao criar e ao editar, resumo (`details.test.ts`), abrir pelo teclado, erro em campo escondido abrindo a seção, data pela metade com a seção fechada, salvar sem abrir mantendo os detalhes, e a lista `DETAIL_FIELDS` igual aos campos da seção;
    - **app real** nos dois temas: ordem e Urgência/Importância lado a lado; resumo "Mais detalhes · dificuldade 3, 30 páginas, prazo sex 25/12" ao editar Artigo 1, fechado; grade 2×2 sobre o fundo da página; "2,5" em Páginas com a seção fechada abriu a seção com a mensagem; criar "Revisão do capítulo 2" só com os obrigatórios a pôs na fila; Tab e setas mostram o anel de foco por fora do segmento escolhido. Banco real devolvido; o da verificação ficou como `paper-ranker.db.v3-verificacao`.
  - O revisor frio achou o anel de foco invisível no segmento escolhido (1,08:1 no Papel), expressões repetidas entre `details.ts` e `draft.ts` e a lista `DETAIL_FIELDS` sem amarra com os campos da seção. Todos foram corrigidos; o par texto de erro sobre o painel entrou no teste de contraste (Escuro: `--urgency-5` `#e2726a` → `#e6786f`).
  - Decisões do construtor: botão "Criar tarefa" ao criar (como no desenho da 4.5) e "Salvar" ao editar; o primeiro segmento de Dificuldade mostra "—" e se chama "Sem dificuldade"; "Mais detalhes" usa o fundo da página (`paper`) sobre o painel do diálogo; os campos escondidos ficam montados com `hidden`; uma recusa do core sobre um campo de detalhe não abre a seção (a mensagem do core é texto livre e aparece abaixo dela).
  - Observações: a Dificuldade fica apertada na célula da grade ("simples ou conhecido" em três linhas); o campo de data segue o formato do WebView (`12/25/2026`), como antes do redesenho; o formulário não leva o foco ao campo com erro.
  - **Próximo passo:** executar a V4 pelo plano `docs/superpowers/plans/2026-12-22-v4-tarefas-dialogos.md`.
- 2026-12-22: **V2 concluída** (commits `80b8128`..`60cbd51` na `main`).
  - Evidência:
    - `npm run check` com exit 0 e zero avisos: 148 testes Rust e 151 de UI;
    - testes novos para "Próxima tarefa", baralho (borda traz para a frente, Pausar e Concluir na da frente, "1 de 3", nova entra no fim, a ordem sobrevive à troca de aba, o foco vai para o cartão trazido), menu ⋯ com Editar e Excluir (também na tabela, sem abrir o editor pela linha), linhas com todos os atributos e notas, painéis e estados vazios; fixtures `monday-two-started` e `monday-three-started` geradas pelo core;
    - **app real** (`npm run tauri dev` com CDP, screenshots conferidos), nos dois temas, com o exemplo de segunda-feira: layout AB1; botões das linhas com opacidade 0 fora, 1 com o mouse, com foco e com o menu ⋯ aberto (`getComputedStyle`); borda do baralho trazendo "Relatório mensal" para a frente pelo clique e pelo Enter, com o foco no cartão; Pausar agindo sobre a da frente; Concluídas e menu ⋯ dentro do bloco. O banco real foi devolvido; o da verificação ficou como `paper-ranker.db.v2-verificacao`.
  - Achados no app real e corrigidos com teste: botões da linha sumiam com o menu ⋯ aberto; etiqueta I5 sem contorno dentro do bloco (a cor era igual à do bloco no Papel), agora com `--badge-edge`; hover dentro do bloco quase invisível no Papel (`--graphite-soft` `#575146` → `#3d3931`, mais escuro que o bloco, como no Escuro).
  - O revisor frio achou a ordem do baralho perdida ao trocar de aba, o foco perdido ao usar a borda, um teste que lia classes no fonte e pares latentes sem medida, mais menores. Todos foram corrigidos (`DeckProvider` acima das abas; foco no cartão; pares medidos em `contrast.test.ts`; `--graphite-soft` ajustado; regiões "Próxima tarefa" e "Em andamento" irmãs). Fica de propósito: o baralho não segue uma reordenação do core feita sem ação da pessoa (seção 4.4: a troca vale na sessão).
  - Decisões do construtor: a borda de trás mostra só o título, num botão "Trazer “…” para a frente"; o contador fica no canto de "Em andamento"; nas linhas, as notas ficam numa linha só, com o texto inteiro no `title`.
  - A observação do lampejo claro ao abrir no Escuro (entrada da V1) continua aberta.
  - **Próximo passo:** executar a V3 pelo plano `docs/superpowers/plans/2026-12-22-v3-formulario.md`.
- 2026-12-22: **V1 concluída** (commits `d02bcae`..HEAD na `main`).
  - Evidência:
    - `npm run check` com exit 0 e zero avisos: 146 testes Rust e 119 de UI, mais `scripts/check-offline-bundle.mjs`, que exige a Fraunces e a Inter no bundle e recusa URL remota (provado com `@import` e `url()` remotos e sem o import da Fraunces);
    - teste vermelho antes de cada comportamento; mutações conferidas: seguir o Windows com escolha salva, ignorar o armazenamento e tirar o `bootTheme` do `mountApp` derrubam os testes esperados;
    - **app real** (`npm run tauri dev` com CDP, screenshots conferidos): com o Windows escuro e sem escolha, abriu no Escuro; o botão trocou para o Papel sem nenhum pedaço escuro (barra, abas, tabela, formulário, menu ⋯, confirmação de exclusão); de volta ao Escuro nas mesmas telas; fechar e reabrir trouxe o Escuro e os dados; `document.fonts` confirmou as duas fontes. O banco real foi devolvido; o da verificação ficou como `paper-ranker.db.v1-verificacao`.
  - O menu ⋯ abriu com "Exportar dados…" e "Importar dados…" no app real; a gravação e a leitura passam pelos testes de `BackupMenu`, e o diálogo nativo de arquivo não pode ser dirigido por CDP (`.agents/ui.md`).
  - **Contraste medido** pelo `ui/theme/contrast.test.ts` (texto 4,5:1; borda 3:1):
    - Papel: texto/fundo 9,82; texto/painel 10,55; apagado/painel 5,48; apagado/muted 4,55; botão principal 5,86 (hover 4,77); lavanda de texto/fundo 5,41; bloco Próxima 8,41; U5 6,08; U3 6,32; U1 8,45; importância (mín.) 5,29; borda/painel 3,43; borda/fundo 3,19.
    - Escuro: texto/fundo 10,07; texto/painel 8,93; apagado/painel 5,03; apagado/muted 4,68; botão principal 6,66 (hover 5,66); lavanda de texto/fundo 7,95; bloco Próxima 8,83; U5 5,48; U3 7,89; U1 6,40; importância (mín.) 4,88; borda/painel 3,23; borda/fundo 3,64.
  - O revisor frio achou o anel de foco a 50% (2,08:1 no Papel) e o boot do tema sem teste, mais menores (lavanda e apagado sem par medido, hover do botão a 4,43, contorno de herdado a 2,69, query duplicada no stub, script aceitando uma fonte só, "Close" em inglês). Todos foram corrigidos com teste vermelho antes. Os screenshots são de antes desse ajuste fino: lavanda do Papel `#6e5d96` → `#68578f` e `rule-soft` do Escuro `#3a3934` → `#34332f`.
  - Decisões do construtor:
    - no Escuro, a importância vai do tom perto do fundo (1) ao mais claro (5), acompanhando a inversão do bloco Próxima;
    - as classes `dark:` do shadcn saíram, e os tokens cobrem os dois temas;
    - o script de bundle não varre o JS, porque lá a CSP barra a rede;
    - o boot não protege o `localStorage` com try/catch (risco visto pelo revisor, não reproduzido).
  - Observação para a V2: no build, o CSS do `<head>` pinta o Papel antes do módulo rodar o `bootTheme`, e quem usa o Escuro pode ver um lampejo claro ao abrir. A CSP sem `'unsafe-inline'` impede um script inline; se incomodar, a saída é um script externo pequeno no `<head>`.
  - **Próximo passo:** escrever o plano da V2 (Recomendação).
- 2026-12-22: design decidido e aprovado pelo usuário (mockups em `.superpowers/brainstorm/`, fora do git). Plano da V1 escrito em `docs/superpowers/plans/2026-12-22-v1-fundacao-visual.md`. **Próximo passo:** executar a V1 a partir da Task 1, depois de confirmar o modo de execução (recomendado: nativo).
