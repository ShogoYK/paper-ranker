# Instalar o Paper Ranker

Guia para quem vai usar o app. Não precisa de internet nem de permissão de administrador.

## Instalar

1. Copie o arquivo `Paper Ranker_<versão>_x64-setup.exe` para o computador por pen drive ou link de nuvem. Ele é grande demais para anexo de e-mail.
2. Dê dois cliques no arquivo.
3. O Windows pode mostrar a tela azul "O Windows protegeu o computador". Isso acontece porque o app não tem assinatura digital paga. Clique em **Mais informações** e depois em **Executar assim mesmo**.
4. Siga o instalador até o fim. O app aparece no Menu Iniciar como **Paper Ranker**, e também na Área de Trabalho se a caixa de atalho estiver marcada no fim.

## Primeiro uso

- Abra o Paper Ranker e clique em **+ Nova tarefa**. Só título, urgência e importância são obrigatórios.
- A aba **Recomendação** mostra o que fazer agora. A aba **Tarefas** mostra todas as tarefas com todos os atributos.
- Tudo fica guardado no próprio computador e continua lá ao fechar e abrir o app.
- O botão da lua (ou do sol) no topo troca entre o tema claro e o escuro. Até o primeiro clique, o app segue o modo do Windows.

## Backup

- **Engrenagem (Mais opções) → Exportar dados** grava um arquivo `.json` com todas as tarefas. Guarde uma cópia fora do computador de vez em quando.
- **Engrenagem (Mais opções) → Importar dados** troca todas as tarefas atuais pelas do arquivo, depois de pedir confirmação. Antes de trocar, o app guarda sozinho uma cópia dos dados atuais.

## Atualizar

Instale a versão nova por cima, do mesmo jeito. As tarefas continuam.

## Desinstalar

Configurações → Aplicativos → Aplicativos instalados → Paper Ranker → Desinstalar.

A caixa **Remover dados do programa** vem desmarcada. Desmarcada, as tarefas ficam guardadas e voltam se o app for instalado de novo. Marcada, as tarefas e as cópias automáticas de backup são apagadas para sempre: exporte um backup antes.

## Roteiro de conferência num computador novo

Para quem entrega o app. Faça num Windows 11 sem ferramentas de desenvolvimento, de preferência o computador de quem vai usar.

1. Com a internet desligada, instale. O instalador termina sem pedir administrador e sem baixar nada.
2. O app abre pelo atalho do Menu Iniciar e mostra "Nenhuma tarefa ainda.".
3. Crie uma tarefa, feche o app e abra de novo: a tarefa continua.
4. Exporte um backup, exclua a tarefa, importe o backup: a tarefa volta.
5. Peça que ela cadastre as tarefas da semana sozinha, sem ajuda, e anote onde ela travou.

Se o passo 2 falhar com erro de DLL, o computador não tem algo que o app espera. Anote a mensagem exata.
