import assert from 'node:assert/strict';
import {test} from 'node:test';
import {XMLParser, XMLValidator} from 'fast-xml-parser';
import {
  buildFeed, findAudioUrl, findOriginalUrl, mergeEpisodes, parseSource
} from '../feed.ts';
import type {Episode} from '../feed.ts';

const ORIGINAL = 'https://www.writersalmanac.org/index.html%3Fp=7234.html';

function episode(overrides: Partial<Episode> = {}): Episode {
  return {
    guid: 'https://example.com/p/one',
    title: 'Friday, December 25, 2015',
    description: 'A poem',
    link: 'https://example.com/p/one',
    pubDate: 'Fri, 25 Dec 2026 12:01:27 GMT',
    originalUrl: ORIGINAL,
    audioUrl: 'https://example.com/one.mp3',
    audioBytes: 2416478,
    ...overrides
  };
}

const item = (n: number) => `<item><title><![CDATA[Title ${n} & more]]></title>
  <description><![CDATA[Text ${n}]]></description>
  <link>https://example.com/p/${n}</link>
  <guid isPermaLink="false">https://example.com/p/${n}</guid>
  <pubDate>Fri, 25 Dec 2026 12:01:27 GMT</pubDate>
  <content:encoded><![CDATA[<a href="${ORIGINAL}">ORIGINAL AUDIO</a>]]></content:encoded>
  </item>`;
const source = (items: string) => `<?xml version="1.0"?><rss><channel>
  <image><url>https://example.com/art.png</url></image>${items}</channel></rss>`;

test('parseSource reads the artwork and every post', () => {
  const {imageUrl, posts} = parseSource(source(item(1) + item(2)));
  assert.equal(imageUrl, 'https://example.com/art.png');
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], {
    guid: 'https://example.com/p/1',
    title: 'Title 1 & more',
    description: 'Text 1',
    link: 'https://example.com/p/1',
    pubDate: 'Fri, 25 Dec 2026 12:01:27 GMT',
    html: `<a href="${ORIGINAL}">ORIGINAL AUDIO</a>`
  });
});

test('parseSource handles a feed with one post', () => {
  assert.equal(parseSource(source(item(1))).posts.length, 1);
});

test('parseSource rejects a response that is not RSS', () => {
  assert.throws(() => parseSource('<html><body>Blocked</body></html>'), /RSS/);
});

test('findOriginalUrl prefers the link labeled as the original', () => {
  const html = `<a href="https://www.writersalmanac.org/bookshelf">Books</a>
    <a class="x" href="${ORIGINAL}"><strong>ORIGINAL TEXT AND AUDIO - 2015</strong></a>`;
  assert.equal(findOriginalUrl(html), ORIGINAL);
});

test('findOriginalUrl returns null for posts without a recording', () => {
  assert.equal(findOriginalUrl('<a href="https://example.com">AUDIO</a>'), null);
});

test('findAudioUrl prefers the download link and upgrades it to HTTPS', () => {
  const html = `<div data-src='//play.publicradio.org/a/twa_64.mp3'></div>
    <a href="http://download.publicradio.org/podcast/twa_64.mp3">Download</a>`;
  assert.equal(
    findAudioUrl(html), 'https://download.publicradio.org/podcast/twa_64.mp3');
});

test('findAudioUrl falls back to the embedded player', () => {
  assert.equal(
    findAudioUrl(`<div data-src='//play.publicradio.org/a/twa_64.mp3'></div>`),
    'https://play.publicradio.org/a/twa_64.mp3');
});

test('findAudioUrl returns null when the page has no audio', () => {
  assert.equal(findAudioUrl('<p>Nothing</p>'), null);
});

test('mergeEpisodes keeps history, removes duplicates, and sorts newest first',
  () => {
    const older = episode({guid: 'a', pubDate: 'Thu, 24 Dec 2026 12:00:00 GMT'});
    const newer = episode({guid: 'b'});
    const merged = mergeEpisodes([older], [newer, {...older}]);
    assert.deepEqual(merged.map(e => e.guid), ['b', 'a']);
  });

test('buildFeed writes valid RSS with escaped text and audio enclosures', () => {
  const xml = buildFeed({
    episodes: [episode({title: 'Tom & "Jerry" <3'})],
    imageUrl: 'https://example.com/art.png?a=1&b=2',
    feedUrl: 'https://example.com/feed.xml'
  });
  assert.equal(XMLValidator.validate(xml), true);
  const parsed = new XMLParser({ignoreAttributes: false}).parse(xml);
  const out = parsed.rss.channel.item;
  assert.equal(out.title, 'Tom & "Jerry" <3');
  assert.equal(out.enclosure['@_url'], 'https://example.com/one.mp3');
  assert.equal(out.enclosure['@_length'], '2416478');
  assert.equal(out.enclosure['@_type'], 'audio/mpeg');
  assert.match(out.description, /p=7234/);
  assert.equal(parsed.rss.channel['itunes:block'], 'Yes');
});
