#!/bin/bash
# Fetches new episodes and pushes them to main. Run this from a dedicated clone.
set -euo pipefail
cd "$(dirname "$0")/.."
date

# Wi-Fi can take a while to reconnect after the Mac wakes.
for _ in {1..12}; do
  curl --silent --head --max-time 5 --output /dev/null https://github.com && break
  sleep 5
done

git pull --ff-only --quiet
npm ci --silent
status=0
npm run --silent fetch || status=$?
if ! git diff --quiet -- data/episodes.json; then
  git commit --quiet -m 'Add new episodes.' -- data/episodes.json
fi
# Push even without a new commit, in case an earlier push failed.
git push --quiet
exit "$status"
