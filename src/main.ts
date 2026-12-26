import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {
  buildFeed, findAudioUrl, findOriginalUrl, mergeEpisodes, parseSource
} from './feed.ts';
import type {Episode, Post} from './feed.ts';

process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const SOURCE_URL = 'https://thewritersalmanac.substack.com/feed';
const DATA_FILE = new URL('../data/episodes.json', import.meta.url);
const SITE_DIR = new URL('../_site/', import.meta.url);

async function request(url: string, method = 'GET'): Promise<Response> {
  const response = await fetch(url, {
    method,
    headers: {'user-agent': 'Mozilla/5.0 (compatible; rss-feed-builder/1.0)'},
    signal: AbortSignal.timeout(30_000)
  });
  if(!response.ok) {
    throw new Error(`${method} ${url} returned ${response.status}.`);
  }
  return response;
}

async function readKnown(): Promise<Episode[]> {
  try {
    return JSON.parse(await readFile(DATA_FILE, 'utf8')) as Episode[];
  } catch(error) {
    if((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function resolveEpisode(
  {html, ...post}: Post, originalUrl: string
): Promise<Episode> {
  const audioUrl = findAudioUrl(await (await request(originalUrl)).text());
  if(!audioUrl) {
    throw new Error(`No audio found at ${originalUrl}.`);
  }
  const length = (await request(audioUrl, 'HEAD')).headers.get('content-length');
  return {
    ...post, originalUrl, audioUrl, audioBytes: length ? Number(length) : 0
  };
}

const known = await readKnown();
const knownGuids = new Set(known.map(e => e.guid));
const {imageUrl, posts} = parseSource(await (await request(SOURCE_URL)).text());

const candidates = posts.flatMap(post => {
  const originalUrl = findOriginalUrl(post.html);
  return originalUrl ? [{post, originalUrl}] : [];
});
if(candidates.length === 0) {
  throw new Error('No posts link to a recording. The source format may have changed.');
}

const results = await Promise.allSettled(candidates
  .filter(({post}) => !knownGuids.has(post.guid))
  .map(({post, originalUrl}) => resolveEpisode(post, originalUrl)));
const added = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
const failures = results.flatMap(r => r.status === 'rejected' ? [r.reason] : []);

const episodes = mergeEpisodes(known, added);
await mkdir(new URL('.', DATA_FILE), {recursive: true});
await writeFile(DATA_FILE, JSON.stringify(episodes, null, 2) + '\n');
await mkdir(SITE_DIR, {recursive: true});
await writeFile(new URL('feed.xml', SITE_DIR), buildFeed({
  episodes, imageUrl, feedUrl: process.env.FEED_URL
}));

console.log(`Added ${added.length}, failed ${failures.length}, total ${episodes.length}.`);
// Failed episodes stay out of the data file, so the next run retries them.
for(const reason of failures) {
  console.error('Skipped episode:', reason);
}
if(failures.length > 0 && added.length === 0) {
  process.exitCode = 1;
}
