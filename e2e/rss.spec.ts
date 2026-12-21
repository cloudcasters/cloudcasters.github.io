import { expect, test } from '@playwright/test';
import { XMLParser } from 'fast-xml-parser';
import { loadPtBrCatalog } from './helpers/catalog';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

const catalog = loadPtBrCatalog();

test.describe('Podcast RSS & JSON Chapters static endpoints', () => {
  test('serves valid master RSS 2.0 + Apple + Podcasting 2.0 XML at /rss.xml with all 50 published episodes and zero drafts', async ({
    request,
  }) => {
    const response = await request.get('/rss.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type'] ?? '').toMatch(/xml/i);

    const xml = await response.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).not.toContain('itunes:summary');
    expect(xml).toContain('<itunes:category text="Technology" />');
    for (const draft of catalog.drafts) {
      expect(xml).not.toContain(draft.data.title);
    }

    const parsed = xmlParser.parse(xml);
    const channel = parsed.rss.channel;
    expect(channel.title).toBe('Cloud Casters');
    expect(channel.link).toBe('https://cloudcasters.org/');
    expect(channel['atom:link']['@_href']).toBe('https://cloudcasters.org/rss.xml');
    expect(channel['itunes:owner']['itunes:email']).toBe('cloud.casters@outlook.com');
    expect(channel['itunes:image']['@_href']).toBe(
      'https://cloudcasters.org/images/podcast-cover-rss.png',
    );
    expect(channel['podcast:locked']['@_owner']).toBe('cloud.casters@outlook.com');
    expect(channel['podcast:guid']).toMatch(/^[0-9a-f-]{36}$/);

    const items = Array.isArray(channel.item) ? channel.item : [channel.item];
    expect(items).toHaveLength(catalog.published.length);
    for (const item of items) {
      expect(item.guid['@_isPermaLink']).toBe('false');
      expect(Number(item.enclosure['@_length'])).toBeGreaterThan(0);
      expect(item.enclosure['@_url']).toMatch(
        /^https:\/\/pub-7ed25cc5e9064788bdd225755fb863d9\.r2\.dev\//,
      );
    }

    // Episodes with custom per-episode cover art emit <itunes:image> pointing to an existing cover
    const customCoverEpisodes = catalog.published.filter((ep) =>
      ep.data.coverImage.startsWith('/images/episodes/'),
    );
    expect(customCoverEpisodes.length).toBeGreaterThan(0);
    const itemsByGuid = new Map(
      items.map((item: { guid: { '#text': string }; 'itunes:image'?: { '@_href': string } }) => [
        item.guid['#text'],
        item,
      ]),
    );
    for (const ep of customCoverEpisodes) {
      const item = itemsByGuid.get(ep.data.guid) as
        { 'itunes:image'?: { '@_href': string } } | undefined;
      expect(item?.['itunes:image']?.['@_href']).toBe(
        `https://cloudcasters.org${ep.data.coverImage}`,
      );
    }
    const sampleCoverResp = await request.get(customCoverEpisodes[0]!.data.coverImage);
    expect(sampleCoverResp.status()).toBe(200);
    expect(sampleCoverResp.headers()['content-type'] ?? '').toMatch(/image\/jpeg/i);
  });

  test('serves scoped per-category RSS feeds at /rss/cloudcasters.xml (42) and /rss/xp.xml (8) and 404 for unknown categories', async ({
    request,
  }) => {
    const ccExpected = catalog.published.filter((e) => e.data.category === 'cloudcasters').length;
    const xpExpected = catalog.published.filter((e) => e.data.category === 'xp').length;

    const ccResp = await request.get('/rss/cloudcasters.xml');
    expect(ccResp.status()).toBe(200);
    const ccChannel = xmlParser.parse(await ccResp.text()).rss.channel;
    expect(ccChannel['atom:link']['@_href']).toBe('https://cloudcasters.org/rss/cloudcasters.xml');
    expect(ccChannel.item).toHaveLength(ccExpected);

    const xpResp = await request.get('/rss/xp.xml');
    expect(xpResp.status()).toBe(200);
    const xpChannel = xmlParser.parse(await xpResp.text()).rss.channel;
    expect(xpChannel.title).toBe('Cloud Casters & XP');
    expect(xpChannel['atom:link']['@_href']).toBe('https://cloudcasters.org/rss/xp.xml');
    expect(xpChannel.item).toHaveLength(xpExpected);

    const unknownResp = await request.get('/rss/unknown-category.xml');
    expect(unknownResp.status()).toBe(404);
  });

  test('serves valid Podcasting 2.0 JSON Chapters 1.2.0 for episodes with chapters', async ({
    request,
  }) => {
    const resp = await request.get(`/chapters/${catalog.withChapters.slug}.json`);
    expect(resp.status()).toBe(200);
    expect(resp.headers()['content-type'] ?? '').toMatch(/json/i);

    const payload = (await resp.json()) as {
      version: string;
      chapters: Array<{ startTime: number; title: string }>;
    };
    expect(payload.version).toBe('1.2.0');
    expect(payload.chapters.length).toBeGreaterThan(0);
    expect(payload.chapters[0]?.startTime).toBe(0);
  });
});
