# Writer's Almanac feed

Builds a podcast feed of the original recordings linked from
[The Writer's Almanac on Substack](https://thewritersalmanac.substack.com/).

Each run does the following:

1. Reads the Substack feed and finds posts that link to `writersalmanac.org`.
1. Gets the MP3 address from each original page.
1. Adds new episodes to `data/episodes.json`, which keeps the full history.
1. Writes the feed to `_site/feed.xml`.

Audio streams from the publisher. This project does not copy it.

## Run locally

Requires Node.js 24 or later.

```bash
npm ci
npm run build
```

## Publish

The `Update feed` workflow runs daily and deploys to GitHub Pages. In the
repository settings, set **Pages > Source** to **GitHub Actions**.
