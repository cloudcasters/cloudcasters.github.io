import { XMLParser } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import {
  buildCategoryRssXml,
  buildChaptersJson,
  buildMasterRssXml,
  computePodcastGuid,
  stripIllegalXmlChars,
  truncateUnicode,
  validateFeedEpisodes,
  wrapCdata,
  type RssEpisodeInput,
} from '../../src/lib/rss';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: false,
  processEntities: true,
});

function makeEpisode(overrides: Partial<RssEpisodeInput> = {}): RssEpisodeInput {
  return {
    slug: 'ep-001-bem-vindo',
    title: 'Bem-vindo ao Cloud Casters',
    episodeNumber: 1,
    season: 1,
    pubDate: new Date('2026-01-15T12:00:00.000Z'),
    duration: '38:45',
    durationSeconds: 2325,
    summary: 'Resumo prático sobre arquitetura cloud.',
    coverImage: '/images/podcast-cover.png',
    audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-001.mp3',
    audioLength: 37_200_000,
    audioMimeType: 'audio/mpeg',
    category: 'cloudcasters',
    guid: 'cloudcasters:cloudcasters/ep-001.mp3',
    explicit: false,
    episodeType: 'full',
    tags: ['cloud', 'arquitetura'],
    takeaways: ['Comece simples com monólito modular.'],
    chapters: [
      { time: '12:30', title: 'Segundo bloco' },
      { time: '00:00', title: 'Abertura' },
    ],
    resources: [
      {
        title: 'CNCF',
        url: 'https://www.cncf.io/',
        description: 'Mapa cloud-native.',
      },
    ],
    draft: false,
    ...overrides,
  };
}

describe('Podcast RSS & JSON Chapters builder (src/lib/rss.ts)', () => {
  describe('computePodcastGuid (Podcasting 2.0 UUIDv5)', () => {
    it('matches the official Podcasting 2.0 test vector for podnews.net/rss', () => {
      expect(computePodcastGuid('https://podnews.net/rss/')).toBe(
        '9b024349-ccf0-5f69-a609-6b82873eab3c',
      );
      expect(computePodcastGuid('http://podnews.net/rss')).toBe(
        '9b024349-ccf0-5f69-a609-6b82873eab3c',
      );
      expect(computePodcastGuid('HTTPS://podnews.net/rss///')).toBe(
        '9b024349-ccf0-5f69-a609-6b82873eab3c',
      );
    });

    it('produces distinct deterministic UUIDv5 values for master and category feeds', () => {
      const master = computePodcastGuid('https://cloudcasters.org/rss.xml');
      const xp = computePodcastGuid('https://cloudcasters.org/rss/xp.xml');

      expect(master).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(xp).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(master).not.toBe(xp);
    });
  });

  describe('stripIllegalXmlChars and truncateUnicode', () => {
    it('strips XML 1.0 illegal control characters, noncharacters, and lone surrogates', () => {
      const dirty = `Hello\u0000\u0008\u000B\u000C\u001F\t\nWorld\uFFFE\uFFFF\uD800End`;
      expect(stripIllegalXmlChars(dirty)).toBe('Hello\t\nWorldEnd');
    });

    it('truncates long strings safely on Unicode code-point boundaries without splitting emoji', () => {
      const emojis = '🚀'.repeat(4005);
      const truncated = truncateUnicode(emojis, 4000);
      expect(Array.from(truncated).length).toBe(4000);
      expect(truncated.endsWith('…')).toBe(true);
      // Verify no lone surrogates remain
      expect(stripIllegalXmlChars(truncated)).toBe(truncated);
    });
  });

  describe('validateFeedEpisodes', () => {
    it('defensively ignores draft episodes even when draft omits audioLength or has placeholder URLs', () => {
      const published = makeEpisode();
      const draft = makeEpisode({
        slug: 'draft-ep',
        guid: 'cloudcasters:draft/ep',
        audioUrl: '/audio/wip.mp3',
        audioLength: undefined,
        draft: true,
      });

      expect(() => validateFeedEpisodes([published, draft])).not.toThrow();
    });

    it('rejects duplicate guid across published episodes', () => {
      const ep1 = makeEpisode({ slug: 'ep-1', guid: 'dup-guid' });
      const ep2 = makeEpisode({
        slug: 'ep-2',
        guid: 'dup-guid',
        audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-002.mp3',
      });

      expect(() => validateFeedEpisodes([ep1, ep2])).toThrow(/duplicate.*guid/i);
    });

    it('rejects duplicate audioUrl across published episodes', () => {
      const ep1 = makeEpisode({ slug: 'ep-1', guid: 'g-1' });
      const ep2 = makeEpisode({ slug: 'ep-2', guid: 'g-2' });

      expect(() => validateFeedEpisodes([ep1, ep2])).toThrow(/duplicate.*audioUrl/i);
    });

    it('rejects non-HTTPS audioUrl, whitespace in audioUrl, and missing/out-of-range audioLength', () => {
      expect(() =>
        validateFeedEpisodes([makeEpisode({ audioUrl: 'http://example.com/ep.mp3' })]),
      ).toThrow(/https/i);
      expect(() =>
        validateFeedEpisodes([makeEpisode({ audioUrl: 'https://example.com/ep 1.mp3' })]),
      ).toThrow(/audioUrl/i);
      expect(() => validateFeedEpisodes([makeEpisode({ audioLength: undefined })])).toThrow(
        /audioLength/i,
      );
      expect(() => validateFeedEpisodes([makeEpisode({ audioLength: 1_073_741_825 })])).toThrow(
        /audioLength/i,
      );
    });
  });

  describe('buildMasterRssXml and buildCategoryRssXml', () => {
    it('emits valid RSS 2.0 + Apple + Spotify + Atom + Content + Podcasting 2.0 XML without deprecated tags', () => {
      const ep1 = makeEpisode({
        slug: 'ep-001-cloud',
        episodeNumber: 1,
        pubDate: new Date('2026-01-15T12:00:00.000Z'),
        category: 'cloudcasters',
        guid: 'cloudcasters:cloudcasters/ep-001.mp3',
        audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-001.mp3',
      });
      const ep2 = makeEpisode({
        slug: 'ep-002-xp',
        title: 'Carreira & Liderança',
        episodeNumber: 2,
        pubDate: new Date('2026-02-01T12:00:00.000Z'),
        category: 'xp',
        guid: 'cloudcasters:xp/ep-002.mp3',
        audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep-002.mp3',
        audioLength: 44_480_000,
        chapters: [],
      });
      const draft = makeEpisode({
        slug: 'ep-003-draft',
        title: 'Rascunho Secreto',
        episodeNumber: 3,
        guid: 'cloudcasters:draft/ep-003',
        audioLength: undefined,
        draft: true,
      });

      const xml = buildMasterRssXml({
        locale: 'pt-br',
        episodes: [ep1, ep2, draft],
        siteUrl: 'https://cloudcasters.org/',
      });

      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).not.toContain('itunes:summary');
      expect(xml).toContain('<itunes:category text="Technology" />');
      expect(xml).not.toContain('Rascunho Secreto');
      expect(xml).not.toContain('https://cloudcasters.org//');

      const parsed = xmlParser.parse(xml);
      const rss = parsed.rss;
      expect(rss['@_version']).toBe('2.0');
      expect(rss['@_xmlns:itunes']).toBe('http://www.itunes.com/dtds/podcast-1.0.dtd');
      expect(rss['@_xmlns:atom']).toBe('http://www.w3.org/2005/Atom');
      expect(rss['@_xmlns:content']).toBe('http://purl.org/rss/1.0/modules/content/');
      expect(rss['@_xmlns:podcast']).toBe('https://podcastindex.org/namespace/1.0');

      const channel = rss.channel;
      expect(channel.title).toBe('Cloud Casters');
      expect(channel.link).toBe('https://cloudcasters.org/');
      expect(channel.language).toBe('pt-br');
      expect(channel.copyright).toBe('© 2026 Cloud Casters');
      expect(channel.lastBuildDate).toBe(new Date('2026-02-01T12:00:00.000Z').toUTCString());
      expect(channel['atom:link']['@_href']).toBe('https://cloudcasters.org/rss.xml');
      expect(channel['atom:link']['@_rel']).toBe('self');
      expect(channel['itunes:author']).toBe('Fabricio Sanchez e Evilazaro Alves');
      expect(channel['itunes:owner']['itunes:email']).toBe('cloud.casters@outlook.com');
      expect(channel['itunes:explicit']).toBe(false);
      expect(channel['itunes:image']['@_href']).toBe(
        'https://cloudcasters.org/images/podcast-cover-rss.png',
      );
      expect(channel['podcast:locked']['@_owner']).toBe('cloud.casters@outlook.com');
      expect(channel['podcast:locked']['#text']).toBe('yes');
      expect(channel['podcast:guid']).toBe(computePodcastGuid('https://cloudcasters.org/rss.xml'));

      // Sorted newest first: ep2 then ep1
      expect(Array.isArray(channel.item)).toBe(true);
      expect(channel.item).toHaveLength(2);
      expect(channel.item[0].title).toBe('Carreira & Liderança');
      expect(channel.item[0].guid['@_isPermaLink']).toBe('false');
      expect(channel.item[0].guid['#text']).toBe('cloudcasters:xp/ep-002.mp3');
      expect(channel.item[0].enclosure['@_length']).toBe('44480000');
      expect(channel.item[0]['podcast:chapters']).toBeUndefined();

      expect(channel.item[1].title).toBe('Bem-vindo ao Cloud Casters');
      expect(channel.item[1]['podcast:chapters']['@_url']).toBe(
        'https://cloudcasters.org/chapters/ep-001-cloud.json',
      );
      expect(channel.item[1]['podcast:chapters']['@_type']).toBe('application/json+chapters');
      expect(channel.item[1]['itunes:episode']).toBe(1);
    });

    it('builds per-category RSS XML scoped to one category with category-specific self link and podcast:guid', () => {
      const epCloud = makeEpisode({ slug: 'ep-1', category: 'cloudcasters', guid: 'g-1' });
      const epXp = makeEpisode({
        slug: 'ep-2',
        category: 'xp',
        guid: 'g-2',
        audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep-002.mp3',
      });

      const xml = buildCategoryRssXml({
        locale: 'pt-br',
        category: 'xp',
        episodes: [epCloud, epXp],
        siteUrl: 'https://cloudcasters.org',
      });

      const channel = xmlParser.parse(xml).rss.channel;
      expect(channel.title).toBe('Cloud Casters & XP');
      expect(channel['atom:link']['@_href']).toBe('https://cloudcasters.org/rss/xp.xml');
      expect(channel['podcast:guid']).toBe(
        computePodcastGuid('https://cloudcasters.org/rss/xp.xml'),
      );
      expect(channel.item.guid['#text']).toBe('g-2');
    });

    it('omits lastBuildDate when zero published episodes exist and keeps copyright deterministic', () => {
      const xml = buildMasterRssXml({
        locale: 'pt-br',
        episodes: [makeEpisode({ draft: true, audioLength: undefined })],
        siteUrl: 'https://cloudcasters.org',
      });

      const channel = xmlParser.parse(xml).rss.channel;
      expect(channel.lastBuildDate).toBeUndefined();
      expect(channel.copyright).toBe('© 2026 Cloud Casters');
      expect(channel.item).toBeUndefined();
    });

    it('omits itunes:episode feed-wide on (season, episodeNumber) collisions and on trailer/bonus items, while allowing multi-season reuse', () => {
      // Collision: both in season 1, episodeNumber 1
      const collidingXml = buildMasterRssXml({
        locale: 'pt-br',
        episodes: [
          makeEpisode({
            slug: 'cc-1',
            category: 'cloudcasters',
            season: 1,
            episodeNumber: 1,
            guid: 'g-1',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/1.mp3',
          }),
          makeEpisode({
            slug: 'xp-1',
            category: 'xp',
            season: 1,
            episodeNumber: 1,
            guid: 'g-2',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/1.mp3',
          }),
          makeEpisode({
            slug: 'cc-2',
            category: 'cloudcasters',
            season: 1,
            episodeNumber: 2,
            guid: 'g-3',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/2.mp3',
          }),
        ],
      });
      expect(collidingXml).not.toContain('<itunes:episode>');

      // Multi-season non-collision + trailer item
      const multiSeasonXml = buildMasterRssXml({
        locale: 'pt-br',
        episodes: [
          makeEpisode({
            slug: 's1-e1',
            season: 1,
            episodeNumber: 1,
            guid: 'g-s1',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/s1.mp3',
          }),
          makeEpisode({
            slug: 's2-e1',
            season: 2,
            episodeNumber: 1,
            guid: 'g-s2',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/s2.mp3',
          }),
          makeEpisode({
            slug: 'trailer',
            season: 2,
            episodeNumber: 1,
            episodeType: 'trailer',
            guid: 'g-tr',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/tr.mp3',
          }),
        ],
      });
      const items = xmlParser.parse(multiSeasonXml).rss.channel.item;
      const trailerItem = items.find(
        (i: { guid: { '#text': string } }) => i.guid['#text'] === 'g-tr',
      );
      const s2Item = items.find((i: { guid: { '#text': string } }) => i.guid['#text'] === 'g-s2');
      expect(trailerItem['itunes:episode']).toBeUndefined();
      expect(trailerItem['itunes:episodeType']).toBe('trailer');
      expect(s2Item['itunes:episode']).toBe(1);
    });

    it('handles falsy-zero durationSeconds, custom HTTPS PNG/JPG itunes:image, and rejects SVG/WebP/HTTP/default item images', () => {
      const xml = buildMasterRssXml({
        locale: 'pt-br',
        episodes: [
          makeEpisode({
            slug: 'ep-zero-sec',
            durationSeconds: 0,
            duration: '10:05',
            coverImage: 'https://cloudcasters.org/images/podcast-cover.png',
            guid: 'g-1',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/1.mp3',
          }),
          makeEpisode({
            slug: 'ep-svg-cover',
            durationSeconds: 0,
            duration: '00:00',
            coverImage: '/images/podcast-cover.svg',
            guid: 'g-2',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/2.mp3',
          }),
          makeEpisode({
            slug: 'ep-http-cover',
            coverImage: 'http://example.com/custom.png',
            guid: 'g-3',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/3.mp3',
          }),
          makeEpisode({
            slug: 'ep-custom-cover',
            coverImage: '/images/ep-custom.JPG?v=2',
            guid: 'g-4',
            audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/4.mp3',
          }),
        ],
      });

      const items = xmlParser.parse(xml).rss.channel.item;
      const byGuid = (g: string) =>
        items.find((i: { guid: { '#text': string } }) => i.guid['#text'] === g);

      expect(byGuid('g-1')['itunes:duration']).toBe(605);
      expect(byGuid('g-1')['itunes:image']).toBeUndefined();
      expect(byGuid('g-2')['itunes:duration']).toBeUndefined();
      expect(byGuid('g-2')['itunes:image']).toBeUndefined();
      expect(byGuid('g-3')['itunes:image']).toBeUndefined();
      expect(byGuid('g-4')['itunes:image']['@_href']).toBe(
        'https://cloudcasters.org/images/ep-custom.JPG?v=2',
      );
    });

    it('sanitizes CDATA ]]> sequences, HTML-escapes fields, blocks javascript: resource URLs, and localizes content:encoded headings', () => {
      const ep = makeEpisode({
        summary: 'Use <tag> & ]]> safely',
        takeaways: ['Evite <script>alert(1)</script>'],
        resources: [
          {
            title: 'Safe & Sound',
            url: 'https://example.com/a?x=1&y=2',
            description: '<b>desc</b>',
          },
          { title: 'Evil', url: 'javascript:alert(1)' },
        ],
      });

      expect(wrapCdata('raw ]]> sequence')).toBe('<![CDATA[raw ]]]]><![CDATA[> sequence]]>');

      const ptXml = buildMasterRssXml({ locale: 'pt-br', episodes: [ep] });
      expect(ptXml).toContain(']]&gt;');
      expect(ptXml).toContain('Principais aprendizados');
      expect(ptXml).toContain('Links e Recursos');
      expect(ptXml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(ptXml).toContain('&lt;b&gt;desc&lt;/b&gt;');
      expect(ptXml).not.toContain('javascript:alert(1)');

      const enXml = buildMasterRssXml({ locale: 'en', episodes: [ep] });
      expect(enXml).toContain('<language>en-us</language>');
      expect(enXml).toContain('Key takeaways');
      expect(enXml).toContain('Links &amp; Resources');
    });

    it('rejects invalid pubDate values before rendering RSS XML', () => {
      expect(() =>
        buildMasterRssXml({
          episodes: [makeEpisode({ pubDate: new Date('invalid-date') })],
        }),
      ).toThrow(/pubDate/i);
    });
  });

  describe('buildChaptersJson (Podcasting 2.0 JSON Chapters 1.2.0)', () => {
    it('serializes chapters sorted ascending by startTime in seconds', () => {
      const json = buildChaptersJson([
        { time: '12:30', title: 'Segundo bloco' },
        { time: '00:00', title: 'Abertura' },
        { time: '1:05:00', title: 'Encerramento' },
      ]);

      expect(json).toEqual({
        version: '1.2.0',
        chapters: [
          { startTime: 0, title: 'Abertura' },
          { startTime: 750, title: 'Segundo bloco' },
          { startTime: 3900, title: 'Encerramento' },
        ],
      });
    });
  });
});
