export type Locale = 'pt' | 'en'
export type Phrase = readonly [pt: string, en: string]
export const say = (locale: Locale, pt: string, en: string) => locale === 'pt' ? pt : en
export const read = (locale: Locale, phrase: Phrase) => phrase[locale === 'pt' ? 0 : 1]

export const applications = {
  computer: ['Meu Computador', 'My Computer'],
  projects: ['Projetos', 'Projects'],
  about: ['Sobre Mim', 'About Me'],
  contact: ['Contato', 'Contact'],
  terminal: ['Terminal', 'Terminal'],
  core: ['CORE Assistant', 'CORE Assistant'],
  settings: ['Configurações', 'Settings'],
  recycle: ['Lixeira', 'Recycle Bin'],
  games: ['Jogos', 'Games'],
  mines: ['Campo Minado', 'Minesweeper'],
  snake: ['Cobrinha', 'Snake'],
  media: ['FUZZS Media Player', 'FUZZS Media Player'],
} as const
export type AppId = keyof typeof applications
export const gameIds = ['mines', 'snake'] as const satisfies readonly AppId[]
export const desktopIds = ['computer', 'projects', 'about', 'contact', 'terminal', 'core', 'settings', 'recycle', 'games', 'media'] as const satisfies readonly AppId[]
export const startIds = ['computer', 'projects', 'about', 'terminal', 'core', 'settings', 'contact', 'games', ...gameIds, 'media'] as const satisfies readonly AppId[]

export const projectMarks = ['activity', 'car', 'sliders', 'blocks', 'flask', 'document'] as const
interface Project {
  name: string
  mark: (typeof projectMarks)[number]
  color: string
  category: Phrase
  blurb: Phrase
  problem: Phrase
  solution: Phrase
  features: Phrase[]
  status: Phrase
  stack?: string[]
  link?: string
}

export const projects = {
  fuzcontrol: {
    name: 'FuzControl', mark: 'activity', color: '#2778aa',
    category: ['Gestão esportiva', 'Sports management'],
    blurb: ['Sistema especializado em gestão de competições de ginástica.', 'A system for managing gymnastics competitions.'],
    problem: ['Competições exigem coordenar inscrições, entidades, participantes e músicas na mesma operação.', 'Competitions require organizers to coordinate registrations, organizations, participants and music in the same operation.'],
    solution: ['Um sistema especializado reúne fluxos administrativos e operacionais das competições de ginástica.', 'A dedicated system brings administrative and operational workflows together for gymnastics competitions.'],
    features: [['Gestão de competições', 'Competition management'], ['Entidades e participantes', 'Organizations and participants'], ['Gerenciamento de músicas', 'Music management'], ['Automação operacional', 'Operational automation'], ['Painéis administrativos', 'Administrative panels']],
    status: ['Site oficial disponível', 'Official site available'],
    link: 'https://fuzcontrol.com',
  },
  seuvalet: {
    name: 'SeuValet', mark: 'car', color: '#b7772d',
    category: ['Operações de valet', 'Valet operations'],
    blurb: ['Digitalização de operações de estacionamento valet.', 'Digital workflows for valet parking operations.'],
    problem: ['A equipe precisa acompanhar veículos e solicitações de retirada durante o atendimento.', 'Staff need to track vehicles and retrieval requests during service.'],
    solution: ['Uma interface de atendimento centraliza a gestão operacional de veículos e pedidos de retirada.', 'A service interface centralizes vehicle operations and retrieval requests.'],
    features: [['Gestão operacional', 'Operational management'], ['Controle de veículos', 'Vehicle tracking'], ['Solicitações de retirada', 'Retrieval requests'], ['Automação de processos', 'Process automation'], ['Interfaces de atendimento', 'Service interfaces']],
    status: ['Registro de produto', 'Product record'],
  },
  fuzzdeck: {
    name: 'Fuzz Deck', mark: 'sliders', color: '#277c76',
    category: ['Automação pessoal', 'Personal automation'],
    blurb: ['Estação touchscreen para controlar aplicações, áudio e automações.', 'A touchscreen station for applications, audio and automation.'],
    problem: ['Atalhos, áudio e controles de aplicativos costumam ficar distribuídos entre várias interfaces.', 'Shortcuts, audio and application controls are often spread across multiple interfaces.'],
    solution: ['Um painel de controle touchscreen reúne ações frequentes e se comunica com o computador.', 'A touchscreen control panel brings frequent actions together and communicates with the computer.'],
    features: [['Controle de aplicações e áudio', 'Application and audio control'], ['Integração com Voicemeeter', 'Voicemeeter integration'], ['Macros e automação', 'Macros and automation'], ['Assistente de inteligência artificial', 'AI assistant'], ['Comunicação entre dispositivos', 'Device communication']],
    status: ['Projeto tecnológico pessoal', 'Personal technology project'],
    stack: ['Touchscreen', 'Voicemeeter'],
  },
  minewardrobe: {
    name: 'MineWardrobe', mark: 'blocks', color: '#61844e',
    category: ['Personalização de jogos', 'Game customization'],
    blurb: ['Projeto de criação e personalização de skins de Minecraft.', 'A project for creating and customizing Minecraft skins.'],
    problem: ['A personalização de skins envolve visualizar como as mudanças aparecem no personagem.', 'Skin customization involves seeing how changes appear on the character.'],
    solution: ['O projeto explora fluxos de criação e personalização de skins.', 'The project explores workflows for creating and customizing skins.'],
    features: [['Em avaliação: editor e visualização', 'Under evaluation: editor and preview'], ['Em avaliação: roupas e exportação', 'Under evaluation: outfits and export']],
    status: ['Escopo e disponibilidade em confirmação', 'Scope and availability pending confirmation'],
  },
  tgneonatal: {
    name: 'TG Neonatal', mark: 'flask', color: '#80679b',
    category: ['Pesquisa acadêmica', 'Academic research'],
    blurb: ['Pesquisa com dados do SINASC e aprendizado de máquina sobre peso ao nascer.', 'Machine learning research on birth weight using SINASC data.'],
    problem: ['Investigar condições associadas ao peso ao nascer em uma base populacional.', 'Investigate conditions associated with birth weight in a population dataset.'],
    solution: ['Trabalho de Engenharia de Computação com processamento de dados do SINASC, Random Forest, análise dos resultados e desenvolvimento de aplicação acadêmica.', 'A Computer Engineering project covering SINASC data processing, Random Forest, analysis and an academic application.'],
    features: [['Processamento de dados do SINASC', 'SINASC data processing'], ['Análise com Random Forest', 'Random Forest analysis'], ['Desenvolvimento de aplicação', 'Application development']],
    status: ['Trabalho acadêmico', 'Academic project'],
    stack: ['SINASC', 'Random Forest'],
  },
} satisfies Record<string, Project>

export type ProjectId = keyof typeof projects
export const projectIds = Object.keys(projects) as ProjectId[]
export const getProject = (id: ProjectId): Project => projects[id]
export type WindowId = AppId | ProjectId | `project:${string}` | `asset:${string}` | 'admin'
export const isProject = (id: WindowId): id is ProjectId => Object.hasOwn(projects, id)
export const titleOf = (locale: Locale, id: WindowId) => {
  if (isProject(id)) return projects[id].name
  if (id === 'admin') return say(locale, 'Painel de Controle Administrativo', 'Administrator Control Panel')
  return Object.hasOwn(applications, id) ? read(locale, applications[id as AppId]) : id
}
export const contact = { email: 'contato@fuzzs.dev', github: 'https://github.com/ThiagoFFRosa' }
