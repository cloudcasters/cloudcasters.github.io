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

export const SITE = {
  name: 'Cloud Casters',
  siteUrl: 'https://cloudcasters.github.io',
  rssFeedUrl: 'https://cloudcasters.github.io/rss.xml', // Replace with external podcast host RSS URL
  youtubeChannelUrl: 'https://www.youtube.com/@cloudcasters',
  defaultCoverImage: '/images/podcast-cover.svg',
  tagline: {
    'pt-br': 'Arquitetura cloud, engenharia moderna e sistemas distribuídos direto ao ponto.',
    en: 'Cloud architecture, modern engineering, and distributed systems straight to the point.',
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
  platforms: [
    {
      id: 'spotify',
      labelKey: 'subscribe.spotify',
      url: 'https://open.spotify.com/',
    },
    {
      id: 'apple',
      labelKey: 'subscribe.apple',
      url: 'https://podcasts.apple.com/',
    },
    {
      id: 'youtube',
      labelKey: 'subscribe.youtube',
      url: 'https://www.youtube.com/@cloudcasters',
    },
    {
      id: 'pocket_casts',
      labelKey: 'subscribe.pocketCasts',
      url: 'https://pocketcasts.com/',
    },
    {
      id: 'rss',
      labelKey: 'subscribe.rss',
      url: 'https://cloudcasters.github.io/rss.xml',
    },
  ] satisfies SubscribePlatform[],
  hosts: [
    {
      name: 'Fabricio Sanchez',
      initials: 'FS',
      role: {
        'pt-br': 'Host & Engenheiro Cloud',
        en: 'Host & Cloud Engineer',
      },
      bio: {
        'pt-br':
          'Apaixonado por arquitetura cloud, plataformas distribuídas e compartilhar aprendizados reais de engenharia com a comunidade.',
        en: 'Passionate about cloud architecture, distributed platforms, and sharing real-world engineering lessons with the community.',
      },
      socials: [
        { label: 'GitHub', url: 'https://github.com/cloudcasters' },
        { label: 'YouTube', url: 'https://www.youtube.com/@cloudcasters' },
      ],
    },
  ] satisfies HostProfile[],
} as const;
