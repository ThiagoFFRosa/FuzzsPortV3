# FUZZS OS 3.0

Research & Development Edition é a estação de trabalho do portfólio de Thiago Felipe Ferreira Rosa. A interface apresenta os projetos como arquivos de pesquisa e aplicativos de uma estação industrial fictícia.

## Executar localmente

Use Node.js 22.12+ ou 20.19+ com npm.

~~~sh
npm ci
npm run dev
~~~

Abra a URL exibida pelo Vite. Português é o idioma inicial. O idioma, a aparência e os efeitos são ajustáveis em Configurações.

## Verificar a distribuição

~~~sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
~~~

O Playwright testa a distribuição produzida em `dist/`. Use `PLAYWRIGHT_CHANNEL=chrome` se preferir executar com o Chrome instalado. O servidor de prévia da suíte usa a porta 4173.

## Organização

- `src/data.ts` contém os registros bilíngues dos projetos, os dados de contato e os nomes dos aplicativos.
- `src/session.ts` controla a geometria, a ordem, os estados das janelas e a normalização de preferências.
- `src/boot.tsx` sincroniza o ciclo artístico de inicialização com o carregamento das fontes e imagens. A experiência simplificada mantém os projetos e o contato acessíveis quando a preparação falha.
- `src/graphics.tsx` e `public/` contêm os vetores da estação. Os ícones auxiliares vêm de Lucide, e Barlow Condensed é distribuída localmente via Fontsource.
- `src/app.tsx` reúne as ações de sessão, inicialização, aplicativos e interações do CORE. Esses pontos são o lugar para conectar áudio opcional na sequência de uma ação do visitante.

A compilação gera um frontend estático em `dist/`. A estação simula login, terminal, arquivos e energia no navegador. O armazenamento local guarda as preferências de exibição e a marca de visita. O domínio definitivo é `fuzzs.dev`.
