# Notas com negrito e itálico — design

Pedido do usuário em 2026-12-24; abordagem escolhida por ele (B, editor visual). Design e mock do formulário aprovados pelo usuário em 2026-12-24. Aparência: `docs/superpowers/mocks/formulario.html` (barra de formatação, seção 6). Os mocks são a fonte da verdade do que a tela mostra; este documento guarda o que eles não mostram.

## 1. Por quê

A estudante vai usar negrito e itálico em quase todas as notas: para destacar o que importa e para nomes de obras e autores. Por ser constante, escrever com formatação precisa ser tão confortável quanto num editor de texto comum, e o destaque precisa aparecer em todo lugar onde as notas aparecem.

## 2. O que é

- O campo **Notas** do formulário (criar e editar) vira um editor que mostra a formatação enquanto ela digita.
- Só duas formatações: **negrito** e *itálico*, combináveis (negrito e itálico no mesmo trecho).
- Como formatar:
  - selecionar e apertar **Ctrl+B** / **Ctrl+I** (no macOS, Cmd);
  - ou clicar nos botões **B** e *I*, pequenos, acima do texto, dentro da borda do campo; o botão fica marcado (`aria-pressed`) quando o cursor está num trecho com aquela formatação;
  - sem seleção, o atalho liga a formatação para o que for digitado em seguida, como em qualquer editor.
- **Enter** começa uma nova linha, como hoje. Linhas em branco são mantidas.
- **Colar** texto de fora (Word, navegador, PDF) traz só o texto, o negrito e o itálico; títulos, listas, links, cores, tamanhos e imagens são descartados. Colar texto puro funciona como hoje.
- As notas aparecem formatadas em todo lugar onde já aparecem (seção 5 do spec principal):
  - inteiras no bloco "Próxima tarefa" e no cartão em andamento;
  - cortadas numa linha nas linhas de Depois, de Conhecimento extra e de Concluídas, depois dos pré-requisitos.
- O placeholder "O que lembrar sobre esta tarefa" continua.

## 3. Metas, não metas e o que seria fracasso

- **Meta:** formatar uma palavra em um gesto (seleção + Ctrl+B) e ver o resultado ali mesmo e nos cartões.
- **Não metas:** títulos, listas, links, sublinhado, cores, tamanhos de fonte, imagens; formatação no título da tarefa; atalhos de Markdown enquanto digita (digitar `**` não vira negrito); migrar notas antigas (o app só foi usado para testes, decisão do usuário).
- **Fracasso, mesmo funcionando:**
  - perder ou trocar a formatação ao salvar, reabrir, exportar ou importar um backup;
  - um asterisco digitado de propósito virar formatação, ou sumir;
  - o app usar rede (o editor vai no pacote, sem CDN);
  - conteúdo colado executar algo ou trazer HTML para o banco.

## 4. Abordagens consideradas

- **A. Marcadores no texto** (`**negrito**`, `*itálico*`) num campo de texto simples, com botões que inserem os marcadores. Pequeno e sem dependência, mas ela veria os asteriscos ao escrever; para uso constante, feio e fácil de errar. Descartada.
- **B. Editor visual guardando marcadores** (escolhida pelo usuário). Editor Tiptap (MIT, grátis, offline, sobre ProseMirror), restrito a negrito e itálico. O texto guardado continua uma string com marcadores, então core, banco e backup não mudam.
- **C. Editor visual guardando HTML ou JSON.** Mesma experiência de B, mas muda o formato no banco e no backup e, no caso de HTML, exige sanitização. Sem ganho sobre B. Descartada.
- Biblioteca: Tiptap no lugar de Lexical (mais código à mão para o mesmo resultado), ProseMirror puro (mesmo motor, mais código nosso), Slate e Quill (mais trabalho manual / orientado a HTML). Escolha minha, aceita pelo usuário.

## 5. Formato guardado

O campo `notes` continua `String` no core, no banco e no backup. Nada muda em Rust, nas migrações nem no `BACKUP_VERSION`.

Regras do texto (minha decisão; parecem Markdown para quem abrir um backup):

- `**` liga ou desliga o negrito; `*` liga ou desliga o itálico. Na leitura, `**` tem prioridade sobre `*` (`***` = `**` + `*`). Como cada marcador só alterna um estado, a ordem em que negrito e itálico abrem e fecham não muda o resultado.
- `\*` é um asterisco literal; `\\` é uma barra invertida literal. Uma `\` antes de qualquer outro caractere é mantida como está.
- `\n` separa linhas. Toda formatação termina no fim da linha: um marcador que ficou aberto fecha sozinho ali.
- Ao gravar, o app escreve sempre a forma canônica: um marcador só onde a formatação muda, nenhum marcador em trecho vazio, formatação fechada no fim de cada linha, `*` e `\` do texto escapados.
- Ida e volta sem perda: gravar o que foi lido de um texto canônico devolve o mesmo texto; ler o que foi gravado devolve os mesmos trechos e formatações.
- Notas antigas sem marcadores continuam valendo como texto puro. Uma nota antiga com `*` pode aparecer formatada; aceito pelo usuário.
- "Nota vazia" continua sendo texto em branco (o que a UI já testa com `trim()`); o editor vazio grava `""`.

**Onde mora:** um único módulo da UI, `ui/notes/` (nome final do builder), com: ler o texto em linhas de trechos `{ text, bold, italic }`, gravar a partir do documento do editor, e o texto puro sem marcadores. O editor, os cartões, as linhas e as dicas de texto (`title`) usam só esse módulo. É formatação de exibição, não regra de negócio; por isso fica na UI e o core segue tratando notas como texto (minha decisão).

## 6. Interface

- **Editor:** Tiptap com só documento, parágrafo, texto, negrito e itálico, mais histórico (Ctrl+Z / Ctrl+Y). Sem quebra de linha suave (Shift+Enter se comporta como Enter). Sem regras de digitação do Markdown.
- Aparência do campo igual ao `Textarea` atual (borda, foco, altura mínima, cresce com o texto, placeholder), com a barrinha **B** / *I* no topo, dentro da borda. O desenho da barrinha está no `formulario.html` (aprovado em 2026-12-24): dois botões de 24×22 px: "B" em letra, em negrito, e o ícone `Italic` do lucide (o "I" em letra parecia uma barra; ajuste pedido pelo usuário), separados do texto por uma linha fina; o botão ativo ganha fundo e fica escuro. O usuário aprovou o mock antes de qualquer código (decisão dele), e o `formulario.png` já foi gerado de novo.
- O `recomendacao.html` passa a mostrar a nota de exemplo com um trecho em negrito e um em itálico (no bloco "Próxima tarefa", no cartão em andamento e numa linha cortada), e o `recomendacao.png` é gerado de novo, para a conferência no app real ter contra o que comparar (minha decisão).
- Acessibilidade: o editor tem papel de caixa de texto com várias linhas e nome "Notas" (o rótulo do campo), e os botões têm nome "Negrito" e "Itálico". A ordem de Tab continua: Notas → Artigo.
- **Exibição:** negrito em `<strong>`, itálico em `<em>`, sem HTML vindo do texto (os trechos viram elementos React). No bloco "Próxima tarefa" e no cartão em andamento, as linhas viram quebras, como hoje (`whitespace-pre-line`).
- **Linha cortada:** a nota aparece formatada na mesma linha, depois dos pré-requisitos e do " · ", com reticências no fim. A dica ao passar o mouse (`title`) mostra o texto puro, sem marcadores.

## 7. Testes

- Módulo de formato: ida e volta (tabela de casos com negrito, itálico, os dois, trechos colados, asterisco e barra literais, linhas em branco, marcador sem fechar), forma canônica, texto puro.
- Formulário, pela tela: escrever, selecionar e aplicar Ctrl+B / Ctrl+I e os botões; salvar envia a string com marcadores; editar uma tarefa abre com a formatação; colar HTML com título e link guarda só texto, negrito e itálico. Se o jsdom não suportar seleção do ProseMirror o bastante, o builder decide quanto disso vai para um teste no app real, sem afrouxar a asserção.
- Exibição: o bloco "Próxima tarefa", o cartão e a linha cortada mostram `strong`/`em` nos trechos certos; o `title` da linha mostra o texto puro.
- Backup: exportar e importar mantém a string com marcadores (já coberto se o teste comparar `notes`; o builder confere).
- Conferir no app real, nos dois temas, contra o mock.

## 8. Fica para o builder

- Nomes de arquivos e funções, e a versão exata do Tiptap (pacotes mínimos: `@tiptap/react`, `@tiptap/pm` e as extensões necessárias, ou o `starter-kit` com o resto desligado).
- Confirmar que `scripts/check-offline-bundle.mjs` continua passando.

## 9. Como a entrega anda

- Feature fora das entregas E0–E5, como o campo Artigo: plano próprio em `docs/superpowers/plans/`, linha datada em "Onde paramos" (seção 13 do spec principal), revisor frio no fim, commit (minha decisão, seguindo o precedente do Artigo).
- Docs atualizados no fim: `.agents/ui.md` (o módulo de notas e o editor), seção 5 do spec principal (notas formatadas) e a linha de Notas na tabela da seção 3.
