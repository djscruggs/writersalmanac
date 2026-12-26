# Writer's Almanac feed

Builds a podcast feed of the original recordings linked from
[The Writer's Almanac on Substack](https://thewritersalmanac.substack.com/).

The work is split in two, because Substack blocks requests from GitHub's servers:

- **Fetch (on a Mac):** `scripts/update.sh` reads the Substack feed, finds posts
  that link to `writersalmanac.org`, and gets the MP3 address from each original
  page. It saves new episodes to `data/episodes.json` and pushes them.
- **Publish (on GitHub):** each push to `main` runs the `Update feed` workflow,
  which builds `feed.xml` from the saved episodes and deploys it to GitHub Pages.

Audio streams from the publisher. This project does not copy it.

## Run by hand

Requires Node.js 24 or later.

```bash
npm ci
npm run fetch   # Update data/episodes.json
npm run build   # Write _site/feed.xml
```

To fetch, commit, and push in one step, run `bash scripts/update.sh` from a clean
clone on `main`.
