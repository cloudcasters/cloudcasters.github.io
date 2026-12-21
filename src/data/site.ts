import type { Locale } from '../i18n/config';

export type SubscribePlatformId = 'spotify' | 'apple' | 'youtube' | 'pocket_casts' | 'rss';

export interface SubscribePlatform {
  id: SubscribePlatformId;
  labelKey:
    | 'subscribe.spotify'
    | 'subscribe.apple'
    | 'subscribe.youtube'
    | 'subscribe.pocketCasts'
    | 'subscribe.rss';
  url: string;
}

export interface HostSocialLink {
  label: string;
  url: string;
}

export interface HostProfile {
  name: string;
  initials: string;
  role: Record<Locale, string>;
  bio: Record<Locale, string>;
  avatarUrl?: string;
  socials: HostSocialLink[];
}

export interface TopicBentoItem {
  id: string;
  tag: string;
  kind: 'waveform' | 'episodes' | 'standard';
  title: Record<Locale, string>;
  description: Record<Locale, string>;
}

export interface FaqItem {
  id: string;
  question: Record<Locale, string>;
  answer: Record<Locale, string>;
}

export interface PhilosophyPillar {
  id: string;
  title: Record<Locale, string>;
  description: Record<Locale, string>;
}

export interface PodcastCategoryConfig {
  readonly slug: string;
  readonly name: Record<Locale, string>;
  readonly description: Record<Locale, string>;
  readonly rssImage?: string;
}

export interface PodcastRssConfig {
  readonly author: string;
  readonly ownerName: string;
  readonly ownerEmail: string;
  readonly copyrightHolder: string;
  readonly primaryCategory: 'Technology';
  readonly secondaryCategory?: string;
  readonly explicit: boolean;
  readonly type: 'episodic' | 'serial';
  readonly locked: boolean;
}

export const SITE = {
  name: 'Cloud Casters',
  siteUrl: 'https://cloudcasters.org',
  rssFeedUrl: 'https://cloudcasters.org/rss.xml',
  mediaBaseUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev',
  youtubeChannelUrl: 'https://www.youtube.com/channel/UClDeebNSDBBr9SkdqkS7bjQ',
  defaultCoverImage: '/images/podcast-cover.png',
  rssCoverImage: '/images/podcast-cover-rss.png',
  podcast: {
    author: 'Fabricio Sanchez e Evilazaro Alves',
    ownerName: 'Fabricio Sanchez e Evilazaro Alves',
    ownerEmail: 'cloud.casters@outlook.com',
    copyrightHolder: 'Cloud Casters',
    primaryCategory: 'Technology',
    explicit: false,
    type: 'episodic',
    locked: true,
  } satisfies PodcastRssConfig,
  categories: {
    cloudcasters: {
      slug: 'cloudcasters',
      name: {
        'pt-br': 'Cloud Casters',
        en: 'Cloud Casters',
      },
      description: {
        'pt-br': 'Seu podcast sobre cloud computing e transformação digital.',
        en: 'Your podcast about cloud computing and digital transformation.',
      },
    },
    xp: {
      slug: 'xp',
      name: {
        'pt-br': 'Cloud Casters & XP',
        en: 'Cloud Casters & XP',
      },
      description: {
        'pt-br':
          'Série especial Cloud Casters em parceria com a XP Inc. sobre engenharia, produtos financeiros, dados, SRE, design systems e arquitetura em escala.',
        en: 'Cloud Casters & XP special series covering engineering, financial products, data platforms, SRE, design systems, and cloud architecture at scale.',
      },
    },
  } satisfies Record<string, PodcastCategoryConfig>,
  tagline: {
    'pt-br':
      'Conversas técnicas, diretas ao ponto, sobre arquitetura cloud, Inteligência Artificial, engenharia moderna e sistemas distribuídos.',
    en: 'Direct technical conversations on cloud architecture, Artificial Intelligence, modern engineering, and distributed systems.',
  } satisfies Record<Locale, string>,
  description: {
    'pt-br':
      'Cloud Casters é um podcast técnico em português sobre computação em nuvem, DevOps, arquitetura de software e bastidores de sistemas em produção.',
    en: 'Cloud Casters is a technical podcast on cloud computing, DevOps, software architecture, and real-world production systems.',
  } satisfies Record<Locale, string>,
  mission: {
    'pt-br':
      'Compartilhar conversas práticas, profundas e sem jargão vazio com engenheiros, arquitetos e construtores que operam sistemas em nuvem no dia a dia.',
    en: 'Share practical, deep, hype-free conversations with engineers, architects, and builders running cloud systems in production.',
  } satisfies Record<Locale, string>,
  aboutStory: {
    'pt-br': [
      'O Cloud Casters nasceu da vontade de registrar as conversas reais de engenharia que acontecem nos bastidores de times que constroem e sustentam sistemas críticos na nuvem.',
      'Em vez de repetir slides genéricos ou modismos passageiros, cada episódio mergulha em trade-offs concretos: arquitetura, resiliência, custos de infraestrutura, observabilidade e decisões que realmente mudam o jogo em produção.',
    ],
    en: [
      'Cloud Casters started from the desire to capture the real engineering conversations happening behind the scenes of teams building and running critical cloud systems.',
      'Instead of repeating generic slide decks or passing hype, every episode dives into concrete trade-offs: architecture, resilience, infrastructure costs, observability, and decisions that actually matter in production.',
    ],
  } satisfies Record<Locale, readonly string[]>,
  topicsBento: [
    {
      id: 'arquitetura-cloud',
      tag: 'arquitetura',
      kind: 'waveform',
      title: {
        'pt-br': 'Arquitetura Cloud & Sistemas Distribuídos',
        en: 'Cloud Architecture & Distributed Systems',
      },
      description: {
        'pt-br':
          'Decisões reais entre monólito modular e microserviços, isolamento de falhas, filas e padrões para escalar com previsibilidade.',
        en: 'Real trade-offs between modular monoliths and microservices, fault isolation, queues, and predictable scaling.',
      },
    },
    {
      id: 'producao-finops',
      tag: 'finops',
      kind: 'episodes',
      title: {
        'pt-br': 'Engenharia em Produção & FinOps',
        en: 'Production Engineering & FinOps',
      },
      description: {
        'pt-br':
          'Custos invisíveis de transferência entre zonas, eficiência de compute e práticas que mantêm a fatura sob controle.',
        en: 'Hidden cross-AZ data transfer costs, compute efficiency, and practices that keep cloud bills under control.',
      },
    },
    {
      id: 'inteligencia-artificial',
      tag: 'ai',
      kind: 'standard',
      title: {
        'pt-br': 'Inteligência Artificial & GenAI',
        en: 'Artificial Intelligence & GenAI',
      },
      description: {
        'pt-br':
          'Modelos fundacionais, agentes, IA generativa e como levar cargas de trabalho de IA do protótipo à produção na nuvem.',
        en: 'Foundation models, agents, generative AI, and taking AI workloads from prototype to cloud production.',
      },
    },
    {
      id: 'inteligencia-artificial',
      tag: 'ai',
      kind: 'standard',
      title: {
        'pt-br': 'Inteligência Artificial & GenAI',
        en: 'Artificial Intelligence & GenAI',
      },
      description: {
        'pt-br':
          'Modelos fundacionais, agentes, IA generativa e como levar cargas de trabalho de IA do protótipo à produção na nuvem.',
        en: 'Foundation models, agents, generative AI, and taking AI workloads from prototype to cloud production.',
      },
    },
    {
      id: 'cloud-native',
      tag: 'cloud',
      kind: 'standard',
      title: {
        'pt-br': 'Cloud Native & Kubernetes',
        en: 'Cloud Native & Kubernetes',
      },
      description: {
        'pt-br':
          'Contêineres, orquestração, platform engineering e quando adotar (ou evitar) camadas extras de abstração.',
        en: 'Containers, orchestration, platform engineering, and when to adopt—or skip—extra abstraction layers.',
      },
    },
    {
      id: 'resiliencia-sre',
      tag: 'resiliencia',
      kind: 'standard',
      title: {
        'pt-br': 'SRE, Resiliência & Observabilidade',
        en: 'SRE, Resilience & Observability',
      },
      description: {
        'pt-br':
          'SLOs, tracing distribuído, incidentes às 3h da manhã e cultura de post-mortems sem caça às bruxas.',
        en: 'SLOs, distributed tracing, 3 a.m. incidents, and blameless post-mortem engineering culture.',
      },
    },
    {
      id: 'carreira-lideranca',
      tag: 'carreira',
      kind: 'standard',
      title: {
        'pt-br': 'Carreira & Liderança Técnica',
        en: 'Career & Technical Leadership',
      },
      description: {
        'pt-br':
          'Comunicação arquitetural, influência técnica como Staff/Principal e evolução de engenheiros em times de produto.',
        en: 'Architectural communication, Staff/Principal technical influence, and growing engineers on product teams.',
      },
    },
  ] satisfies TopicBentoItem[],
  audiencePills: {
    'pt-br': [
      'Arquitetos Cloud',
      'Engenheiros de Software',
      'AI Engineers',
      'Engenheiros de Dados',
      'SREs & DevOps',
      'Platform Engineers',
      'Cybersecurity & SecOps',
      'Tech Leads & Staff Engineers',
      'Engineering Managers',
      'Product Managers',
      'Consultores de Tecnologia',
      'CTOs',
      'CIOs',
      'Business Development',
      'Quem opera sistemas em produção',
    ],
    en: [
      'Cloud Architects',
      'Software Engineers',
      'AI Engineers',
      'Data Engineers',
      'SREs & DevOps',
      'Platform Engineers',
      'Cybersecurity & SecOps',
      'Tech Leads & Staff Engineers',
      'Engineering Managers',
      'Product Managers',
      'Tech Consultants',
      'CTOs',
      'CIOs',
      'Business Development',
      'Production System Builders',
    ],
  } satisfies Record<Locale, readonly string[]>,
  philosophyPillars: [
    {
      id: 'no-hype',
      title: {
        'pt-br': 'Sem jargão vazio',
        en: 'Zero empty hype',
      },
      description: {
        'pt-br':
          'Conversas francas sobre o que funcionou e o que quebrou em produção, sem pitch disfarçado.',
        en: 'Candid conversations about what worked and what broke in production, with zero disguised sales pitches.',
      },
    },
    {
      id: 'practical-depth',
      title: {
        'pt-br': 'Profundidade prática',
        en: 'Practical depth',
      },
      description: {
        'pt-br':
          'Foco em arquitetura aplicável, números reais, trade-offs de custo e exemplos concretos.',
        en: 'Focused on applicable architecture, real numbers, cost trade-offs, and concrete engineering examples.',
      },
    },
    {
      id: 'useful-notes',
      title: {
        'pt-br': 'Notas realmente úteis',
        en: 'Genuinely useful show notes',
      },
      description: {
        'pt-br':
          'Cada episódio traz capítulos clicáveis, pontos-chave e curadoria de links para consulta rápida.',
        en: 'Every episode ships with clickable chapters, key takeaways, and curated links for quick reference.',
      },
    },
    {
      id: 'audio-video',
      title: {
        'pt-br': 'Áudio ou vídeo, no seu ritmo',
        en: 'Audio or video, your way',
      },
      description: {
        'pt-br':
          'Ouça no player persistente enquanto navega pelo site ou assista em vídeo direto no YouTube.',
        en: 'Listen in the persistent browser player as you browse or switch to video directly on YouTube.',
      },
    },
  ] satisfies PhilosophyPillar[],
  faqItems: [
    {
      id: 'where-to-listen',
      question: {
        'pt-br': 'Onde posso ouvir ou assistir ao Cloud Casters?',
        en: 'Where can I listen to or watch Cloud Casters?',
      },
      answer: {
        'pt-br':
          'Você pode ouvir gratuitamente aqui no site (o player continua tocando enquanto você navega entre páginas), no Spotify, Apple Podcasts, Pocket Casts, via Feed RSS ou assistir em vídeo no nosso canal do YouTube.',
        en: 'You can listen free right here on the site (playback persists across pages), on Spotify, Apple Podcasts, Pocket Casts, via RSS feed, or watch video episodes on our YouTube channel.',
      },
    },
    {
      id: 'who-is-it-for',
      question: {
        'pt-br': 'Preciso ser especialista em uma nuvem específica para acompanhar?',
        en: 'Do I need to specialize in a specific cloud provider to follow along?',
      },
      answer: {
        'pt-br':
          'Não. Embora citemos serviços reais de AWS, GCP, Azure e ecossistema CNCF, o foco está sempre nos fundamentos de sistemas distribuídos, resiliência, custos e engenharia aplicáveis a qualquer provedor.',
        en: 'No. While we discuss real services across AWS, GCP, Azure, and the CNCF ecosystem, the focus stays on distributed-systems fundamentals, resilience, costs, and engineering patterns that transfer anywhere.',
      },
    },
    {
      id: 'audio-vs-video',
      question: {
        'pt-br': 'Todos os episódios têm versão em vídeo no YouTube?',
        en: 'Do all episodes include a YouTube video version?',
      },
      answer: {
        'pt-br':
          'Os episódios gravados em vídeo exibem um seletor Áudio / Vídeo na página do episódio. Já os episódios gravados somente em áudio carregam diretamente o player de áudio com capítulos e notas completas.',
        en: 'Episodes recorded on video feature an Audio / Video switcher on the episode page. Audio-only episodes render the streamlined inline audio player with chapters and full show notes.',
      },
    },
    {
      id: 'privacy-player',
      question: {
        'pt-br': 'O site salva meu progresso de reprodução? Como funciona a privacidade?',
        en: 'Does the site remember my playback position, and how is privacy handled?',
      },
      answer: {
        'pt-br':
          'Sim. Sua posição, velocidade e preferência de tema ficam salvas apenas no localStorage do seu navegador e nunca saem do dispositivo. Cookies de análise (GA4) ficam desativados por padrão segundo a LGPD.',
        en: 'Yes. Your playback position, speed, and theme preference stay strictly in your browser localStorage and never leave your device. Analytics cookies (GA4) stay disabled by default under LGPD.',
      },
    },
  ] satisfies FaqItem[],
  platforms: [
    {
      id: 'spotify',
      labelKey: 'subscribe.spotify',
      url: 'https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G',
    },
    {
      id: 'apple',
      labelKey: 'subscribe.apple',
      url: 'https://podcasts.apple.com/',
    },
    {
      id: 'rss',
      labelKey: 'subscribe.rss',
      url: 'https://cloudcasters.org/rss.xml',
    },
    {
      id: 'youtube',
      labelKey: 'subscribe.youtube',
      url: 'https://www.youtube.com/channel/UClDeebNSDBBr9SkdqkS7bjQ',
    },
  ] satisfies SubscribePlatform[],
  hosts: [
    {
      name: 'Fabricio Sanchez',
      initials: 'FS',
      role: {
        'pt-br': 'Co-Host & Chief Architect',
        en: 'Co-Host & Chief Architect',
      },
      bio: {
        'pt-br':
          'Arquiteto Chefe para clientes de setor público no Google. Pai do Ben e marido da Maria Angélica. Apaixonado por tecnologia, livros, cinema, música e tênis. Escritor e Podcaster.',
        en: 'Chief Customer Architect at Google. Ben’s daddy and Angie’s husband. Crazy about tech, books, cinema, music and tennis. Writter and Podcaster.',
      },
      avatarUrl: '/images/host-fabricio-sanchez.jpg',
      socials: [
        { label: 'GitHub', url: 'https://github.com/fabriciosanchez' },
        { label: 'YouTube', url: 'https://www.youtube.com/channel/UC6il5eEbwInXJ8X3Ip7QMQw' },
        { label: 'Website', url: 'https://fabriciosanchez.com' },
        { label: 'LinkedIn', url: 'https://linkedin.com/in/fabriciosanchez' },
      ],
    },
    {
      name: 'Evilazaro Alves',
      initials: 'EA',
      role: {
        'pt-br': 'Co-Host & Principal Architect',
        en: 'Co-Host & Principal Architect',
      },
      bio: {
        'pt-br':
          'Sou apaixonado por tecnologia, inovação e transformação de sistemas complexos em soluções de impacto. Com mais de 30 anos de experiência na indústria de software, já passei por posições que vão desde engenheiro de sistemas júnior até CTO.',
        en: 'I’m passionate about technology, innovation, and transforming complex systems into impactful solutions. With over 30 years of experience in the software industry, I’ve held roles from junior systems engineer to CTO.',
      },
      avatarUrl: '/images/host-evilazaro-alves.jpeg',
      socials: [
        { label: 'GitHub', url: 'https://github.com/Evilazaro' },
        { label: 'LinkedIn', url: 'https://www.linkedin.com/in/evilazaro/' },
      ],
    },
  ] satisfies HostProfile[],
} as const;

export function formatFallbackCategoryName(slug: string): string {
  return slug
    .trim()
    .split('-')
    .filter(Boolean)
    .map((part) => (part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
}

export function getPodcastCategoryMeta(
  slug: string,
  locale: Locale,
): { slug: string; name: string; description: string; rssImage: string } {
  const registered = (SITE.categories as Record<string, PodcastCategoryConfig | undefined>)[slug];
  if (registered) {
    return {
      slug: registered.slug,
      name: registered.name[locale],
      description: registered.description[locale],
      rssImage: registered.rssImage ?? SITE.rssCoverImage,
    };
  }

  return {
    slug,
    name: formatFallbackCategoryName(slug),
    description: SITE.description[locale],
    rssImage: SITE.rssCoverImage,
  };
}
