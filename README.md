# FUZZS OS 3.0

Research & Development Edition é a estação de trabalho do portfólio de Thiago Felipe Ferreira Rosa. A interface apresenta os projetos como arquivos de pesquisa e aplicativos de uma estação industrial fictícia.

## Executar localmente

Use Node.js 22.15+ com npm para executar a estação e o CMS.

~~~sh
npm ci
npm run dev
~~~

Abra a URL exibida pelo Vite. Português é o idioma inicial. O idioma, a aparência e os efeitos são ajustáveis em Configurações.

Para administrar conteúdo, configure a API em um segundo terminal e execute `npm run dev:api`. Se a API estiver indisponível, o portfólio continua acessível com o conteúdo padrão. O [guia do CMS](docs/cms.md) explica autenticação, edição, publicação e backup.

## Jogos e mídia

Abra **Jogos** no desktop ou no menu Iniciar para acessar Campo Minado e Cobrinha. O Campo Minado aceita clique direito, tecla F ou toque longo para colocar bandeiras. Na Cobrinha, use setas, WASD, o controle direcional ou deslize no tabuleiro. O jogo pausa ao perder o foco. Recordes e preferências ficam no navegador.

O **FUZZS Media Player** abre vídeos do dispositivo e vídeos cadastrados na estação. Ao selecionar um arquivo local, o navegador reproduz o arquivo no dispositivo e libera a referência quando ele é substituído ou quando o player fecha. A opção **Reproduzir minimizado** mantém a reprodução em segundo plano e começa desativada.

Para cadastrar um vídeo na biblioteca, coloque o MP4 ou WebM em `public/media/videos/` e adicione uma entrada a `mediaLibrary` em `src/media-library.ts`.

~~~ts
{
  id: 'tour',
  title: 'Visita à estação',
  description: 'Apresentação da Workstation 03',
  path: '/media/videos/tour.webm',
  thumbnail: '/media/videos/tour.jpg',
  category: 'Demonstrações',
}
~~~

`description` e `thumbnail` são opcionais. Use um ID único e um codec compatível com os navegadores desejados. A biblioteca começa vazia.

## Verificar a distribuição

~~~sh
npm run build
npm test
npm run test:api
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

A compilação gera o frontend em `dist/`. O terminal, a energia e o login de visitante fazem parte da simulação. O login administrativo é validado pela API. SQLite e o diretório privado de mídia mantêm o conteúdo compartilhado entre visitantes. O domínio definitivo é `fuzzs.dev`.
