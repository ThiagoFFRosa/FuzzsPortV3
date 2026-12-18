# Changelog

## 2026-12-18 · Parte 03 · Modo administrador e CMS

- Adicionou autenticação administrativa pelo login manual da estação, com sessões expiráveis, verificação de origem, CSRF e limitação de tentativas no servidor.
- Adicionou o painel de aplicativos, desktop, arquivos, projetos, perfil, aparência, sistema, publicação e backups. O editor de documentos usa blocos bilíngues e ações predefinidas.
- Separou o rascunho da versão pública em SQLite. A prévia usa as regras de visibilidade do visitante. A publicação troca o snapshot em uma única transação.
- Adicionou armazenamento privado, publicação de mídia com requisições Range, associações de arquivos ao visualizador e ao Media Player, exportação JSON e backup de banco e mídia.
- Build, 14 testes unitários, 2 testes de integração da API e 24 cenários Playwright passaram no Chrome desktop e mobile emulado. A suíte verificou permissões, publicação entre contextos independentes, mídia, persistência após reinício e restauração.

## 2026-12-17 · Parte 02 · Jogos e Media Player

- Adicionou a pasta Jogos ao desktop e os atalhos para Campo Minado, Cobrinha e FUZZS Media Player ao menu Iniciar.
- Implementou três tabuleiros de Campo Minado, primeira abertura segura, bandeiras por mouse, teclado ou toque longo e recordes por dificuldade.
- Implementou Cobrinha com Canvas 2D, velocidade progressiva, controles direcionais, gestos e pausa em segundo plano.
- Adicionou player com reprodução local, timeline, volume, tela cheia, reprodução minimizada opcional e catálogo estático vazio. Os arquivos locais são liberados ao trocar de vídeo ou fechar a janela.
- Validou o build, 14 testes unitários e 23 cenários Playwright em Chrome desktop e mobile emulado. A reprodução usou um WebM sintético de teste, fora da biblioteca pública. Safari, Firefox e celulares físicos seguem pendentes.

## 2026-12-16 · FUZZS OS 3.0

- Criou a Workstation 03 como frontend 2D estático em React, TypeScript e Vite.
- Implementou inicialização CRT, login fictício automático, carregamento de fontes e vetores e acesso simplificado em caso de falha.
- Entregou desktop, barra de tarefas, menu Iniciar, sistema de janelas, explorador e cinco registros de projetos. FuzControl abre como seleção inicial do explorador.
- Adicionou perfil, contato, terminal com comandos internos, lixeira fictícia, CORE BLUE e AMBER, preferências de vídeo e ações de energia simuladas.
- Validou o build, 4 testes unitários e 13 cenários Playwright em Chrome desktop e mobile emulado. O teste de arraste e resize foi executado apenas em desktop, pois as janelas mobile ocupam toda a área de trabalho.
- Manteve como pendências as capturas e marcas oficiais dos projetos, fatos editoriais por confirmar e a verificação em dispositivos físicos e navegadores adicionais.
