import {mkdir, writeFile} from 'node:fs/promises';
import {buildFeed} from './feed.ts';
import {readStore} from './store.ts';

process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

const SITE_DIR = new URL('../_site/', import.meta.url);

const ROBOTS = `User-agent: *
Disallow: /
Noindex: /
`;

const store = await readStore();
await mkdir(SITE_DIR, {recursive: true});
await writeFile(
  new URL('feed.xml', SITE_DIR),
  buildFeed({...store, feedUrl: process.env.FEED_URL}));
await writeFile(new URL('robots.txt', SITE_DIR), ROBOTS);
console.log(`Built feed with ${store.episodes.length} episodes.`);
