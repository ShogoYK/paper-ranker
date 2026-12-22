# Plano da E5: distribuição (instalador Windows)

Objetivo: um `.exe` que a amiga instala e usa num Windows 11 sem ferramentas de desenvolvimento, offline e sem ajuda técnica.

## Decisões propostas (revisar antes de começar)
- Só o instalador NSIS (`.exe`), sem `.msi`: `bundle.targets = ["nsis"]`.
- `installMode: currentUser`: instala sem pedir administrador.
- Instalador em pt-BR (`languages: ["PortugueseBR"]`).
- WebView2 em modo `offlineInstaller`: o instalador fica maior, mas não depende de rede (regra de 100% offline).
- Desinstalador: a caixa "apagar dados do app" fica desmarcada por padrão. Desinstalar não apaga as tarefas, a não ser que ela marque.
- Runtime do C++: o CRT entra estático no binário, sem depender do VC++ Redistributable. Vou conferir pelas importações do `.exe`.
- Sem assinatura de código: o SmartScreen vai avisar. O guia de instalação mostra "Mais informações → Executar assim mesmo".
- Versão `1.0.0`, vivendo só em `src-tauri/Cargo.toml` (o `tauri.conf.json` fica sem a chave e o `package.json` também). Ícone: o provisório continua, a não ser que você me passe um PNG 1024×1024.

## Tarefas
1. Configurar o bundle NSIS em `tauri.conf.json` com as decisões acima. Adicionar o script `npm run bundle` (`tauri build`).
2. Gerar o instalador. Conferir o tamanho e que o `.exe` do app não importa `vcruntime140.dll` nem `msvcp140.dll`.
3. Instalar nesta máquina. Conferir a pasta em `%LOCALAPPDATA%\Paper Ranker`, o atalho no Menu Iniciar, que o app abre e lê o banco existente, e que funciona sem rede.
4. Atualizar por cima (instalar o mesmo `.exe` de novo, ou um 1.0.1 de teste): os dados continuam.
5. Desinstalar com a caixa desmarcada: os dados ficam. Reinstalar e conferir que voltam. Desinstalar com a caixa marcada: a pasta some. (Antes de tudo, o banco real vai para o lado.)
6. Máquina limpa (só na teoria por enquanto). Aqui confiro o que dá para provar: o `.exe` não importa o runtime do C++, o instalador contém o WebView2 offline e o app abre sem rede. Escrevo em `docs/instalacao.md` um roteiro de conferência para fazer no computador dela depois.
7. Escrever o guia curto em pt-BR para a amiga (`docs/instalacao.md`): baixar, aviso do SmartScreen, primeiro uso, backup, desinstalar.
8. Docs: seção de distribuição em `.agents/build-and-test.md` e tirar as pendências da E5 da seção 13.
9. Rodar `npm run check`, depois o revisor frio (DoD da E5) e corrigir o que ele achar. Commit.
10. Na seção 13, marco só "Instalador Windows gerado". "Instalado num Windows 11 sem ferramentas" e "a amiga usa sem ajuda" ficam desmarcados, com o roteiro da tarefa 6 em "Pendências abertas". A E5 fica parcial até esse teste.
