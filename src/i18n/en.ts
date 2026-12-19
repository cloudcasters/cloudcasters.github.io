import type { TranslationKey } from './pt-br';

export const en: Record<TranslationKey, string> = {
  // Navigation & Site Chrome
  'nav.home': 'Home',
  'nav.episodes': 'Episodes',
  'nav.about': 'About',
  'nav.privacy': 'Privacy',
  'nav.skipToContent': 'Skip to main content',
  'nav.openMenu': 'Open navigation menu',
  'nav.closeMenu': 'Close navigation menu',
  'nav.primaryLabel': 'Primary navigation',

  // Theme Toggle
  'theme.switchToDark': 'Switch to dark mode',
  'theme.switchToLight': 'Switch to light mode',
  'theme.light': 'Light',
  'theme.dark': 'Dark',

  // Home
  'home.eyebrow': 'Cloud Engineering & Architecture Podcast',
  'home.latestBadge': 'Latest episode',
  'home.listenNow': 'Listen now',
  'home.viewEpisode': 'View show notes',
  'home.recentTitle': 'Recent episodes',
  'home.recentSubtitle':
    'Technical conversations on cloud architecture, DevOps, and distributed systems.',
  'home.viewAllEpisodes': 'View all episodes',
  'home.aboutCta': 'Meet the hosts',
  'home.emptyTitle': 'New episodes coming soon',
  'home.emptyDescription':
    'We are preparing the first episodes of Cloud Casters. Subscribe on your favorite platform to catch the launch.',

  // Subscribe Platforms
  'subscribe.heading': 'Listen and subscribe on',
  'subscribe.spotify': 'Spotify',
  'subscribe.apple': 'Apple Podcasts',
  'subscribe.youtube': 'YouTube',
  'subscribe.pocketCasts': 'Pocket Casts',
  'subscribe.rss': 'RSS Feed',

  // Episodes Archive
  'episodes.title': 'All episodes',
  'episodes.description':
    'Browse the complete Cloud Casters catalog, filter by topic or season, and listen right in your browser.',
  'episodes.filterAll': 'All',
  'episodes.seasonLabel': 'Season {season}',
  'episodes.emptyFilteredTitle': 'No episodes found',
  'episodes.emptyFilteredDescription': 'No episodes match the selected filters.',
  'episodes.clearFilters': 'Clear filters',
  'episodes.emptyCatalogTitle': 'No episodes published yet',
  'episodes.emptyCatalogDescription':
    'New episodes coming soon. Subscribe to the feed for updates.',
  'episodes.playingNow': 'Now playing',
  'episodes.playEpisode': 'Play episode',
  'episodes.pauseEpisode': 'Pause episode',

  // Episode Detail
  'episode.numberLabel': 'Episode #{number}',
  'episode.modeAudio': 'Listen (Audio)',
  'episode.modeVideo': 'Watch (Video)',
  'episode.modeGroupLabel': 'Playback mode',
  'episode.showNotesTitle': 'Show notes',
  'episode.resourcesTitle': 'Links & Resources',
  'episode.previousEpisode': 'Previous episode',
  'episode.nextEpisode': 'Next episode',
  'episode.backToArchive': 'Back to all episodes',
  'episode.videoFallbackText': 'Unable to load the YouTube player in this browser.',
  'episode.videoFallbackLink': 'Watch directly on YouTube',

  // Persistent Audio Player
  'player.regionLabel': 'Podcast audio player',
  'player.play': 'Play',
  'player.pause': 'Pause',
  'player.loading': 'Loading audio…',
  'player.skipBack': 'Rewind 15 seconds',
  'player.skipForward': 'Forward 15 seconds',
  'player.speedLabel': 'Playback speed',
  'player.volumeLabel': 'Volume',
  'player.mute': 'Mute',
  'player.unmute': 'Unmute',
  'player.seekLabel': 'Episode progress',
  'player.minimize': 'Minimize player',
  'player.expand': 'Expand player',
  'player.close': 'Close player',
  'player.errorMessage': 'Could not load audio.',
  'player.retry': 'Try again',
  'player.openEpisode': 'Open episode page',

  // About / Hosts
  'about.title': 'About Cloud Casters',
  'about.missionTitle': 'Our mission',
  'about.hostsTitle': 'Meet the hosts',

  // Privacy & LGPD Consent
  'privacy.title': 'Privacy & Cookies (LGPD)',
  'privacy.intro':
    'Cloud Casters respects your privacy and complies with Brazil’s General Data Protection Law (LGPD).',
  'privacy.analyticsHeading': 'Analytics Cookies (Google Analytics 4)',
  'privacy.analyticsBody':
    'We use Google Analytics 4 only with your explicit consent to understand which episodes are most listened to or watched and which links are helpful. By default, analytics cookies stay disabled until you click Accept.',
  'privacy.localStorageHeading': 'Data stored locally on your device',
  'privacy.localStorageBody':
    'To improve your experience without collecting personal data, we only store local preferences in your browser localStorage: light/dark theme (cc-theme), your cookie consent choice (cc-consent), and audio player playback state (cc-player-state). This data never leaves your device.',
  'privacy.preferencesHeading': 'Your cookie preferences',
  'privacy.statusLabel': 'Current analytics cookies status:',
  'privacy.statusGranted': 'Enabled',
  'privacy.statusDenied': 'Disabled',
  'privacy.statusUndecided': 'Not set (disabled by default)',

  // Consent Banner
  'consent.bannerLabel': 'Privacy and cookies notice',
  'consent.message':
    'We use Google Analytics 4 cookies to measure clicks, plays, and episode watches. You can accept or reject at any time.',
  'consent.accept': 'Accept',
  'consent.reject': 'Reject',
  'consent.learnMore': 'Learn more',
  'consent.manageCookies': 'Manage cookies',

  // 404
  'notFound.code': '404',
  'notFound.title': 'Page not found',
  'notFound.description':
    'The page you are looking for moved or does not exist. Head back home or browse our episodes.',
  'notFound.backHome': 'Back to home',
  'notFound.browseEpisodes': 'Browse episodes',

  // Footer
  'footer.tagline': 'A podcast about cloud architecture, engineering, and modern systems.',
  'footer.rights': '© {year} Cloud Casters. All rights reserved.',
};
