# Changelog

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
