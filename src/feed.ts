// Pure functions: no network or file access in this module.
import {XMLParser} from 'fast-xml-parser';

export interface Post {
  guid: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  html: string;
}

export interface Episode extends Omit<Post, 'html'> {
  originalUrl: string;
  audioUrl: string;
  audioBytes: number;
}

const text = (value: unknown): string =>
  value === undefined || value === null ? '' : String(value);

export function parseSource(xml: string): {imageUrl: string; posts: Post[]} {
  const parser = new XMLParser({
    processEntities: false,
    parseTagValue: false,
    isArray: name => name === 'item'
  });
  const channel = parser.parse(xml)?.rss?.channel;
  if(!channel) {
    throw new Error('Source is not an RSS feed.');
  }
  const items: Record<string, unknown>[] = channel.item ?? [];
  return {
    imageUrl: text(channel.image?.url),
    posts: items.map(item => ({
      guid: text(item.guid),
      title: text(item.title),
      description: text(item.description),
      link: text(item.link),
      pubDate: text(item.pubDate),
      html: text(item['content:encoded'])
    }))
  };
}

export function findOriginalUrl(html: string): string | null {
  const anchors = [...html.matchAll(
    /<a\b[^>]*\bhref="(https?:\/\/(?:www\.)?writersalmanac\.org\/[^"]+)"[^>]*>(.*?)<\/a>/gis
  )];
  const match =
    anchors.find(([, , label]) => /original|audio/i.test(label ?? '')) ??
    anchors[0];
  return match?.[1]?.replaceAll('&amp;', '&') ?? null;
}

export function findAudioUrl(html: string): string | null {
  const urls = [...html.matchAll(/["']((?:https?:)?\/\/[^"'\s<>]+\.mp3)["']/gi)]
    .flatMap(([, url]) => url ? [url] : []);
  const url = urls.find(u => u.includes('//download.')) ?? urls[0];
  return url ? url.replace(/^(?:https?:)?\/\//i, 'https://') : null;
}

export function mergeEpisodes(known: Episode[], added: Episode[]): Episode[] {
  const byGuid = new Map([...known, ...added].map(e => [e.guid, e]));
  return [...byGuid.values()]
    .sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));
}

const escapeXml = (value: string): string => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

function buildItem(episode: Episode): string {
  const notes = `<p>${episode.description}</p>` +
    `<p><a href="${escapeXml(episode.link)}">Read on Substack</a> | ` +
    `<a href="${escapeXml(episode.originalUrl)}">Original page</a></p>`;
  return `    <item>
      <title>${escapeXml(episode.title)}</title>
      <description>${escapeXml(notes)}</description>
      <link>${escapeXml(episode.link)}</link>
      <guid isPermaLink="false">${escapeXml(episode.guid)}</guid>
      <pubDate>${escapeXml(episode.pubDate)}</pubDate>
      <enclosure url="${escapeXml(episode.audioUrl)}" length="${episode.audioBytes}" type="audio/mpeg"/>
    </item>`;
}

export function buildFeed({episodes, imageUrl, feedUrl}: {
  episodes: Episode[];
  imageUrl: string;
  feedUrl?: string | undefined;
}): string {
  const self = feedUrl ? `
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>` : '';
  const image = imageUrl ? `
    <itunes:image href="${escapeXml(imageUrl)}"/>` : '';
  // itunes:block matches the source feed and keeps this copy out of directories.
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>The Writer's Almanac (original recordings)</title>
    <description>Unofficial feed of the original recordings linked from The Writer's Almanac on Substack.</description>
    <link>https://thewritersalmanac.substack.com</link>
    <language>en</language>
    <itunes:author>Garrison Keillor</itunes:author>
    <itunes:explicit>false</itunes:explicit>
    <itunes:block>Yes</itunes:block>${self}${image}
${episodes.map(buildItem).join('\n')}
  </channel>
</rss>
`;
}
