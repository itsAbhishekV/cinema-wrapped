#!/usr/bin/env bash
# Publishes what is committed on main to GitHub Pages.
# Usage: ./scripts/deploy.sh          build and publish
#        DRY=1 ./scripts/deploy.sh    build only, publish nothing
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
REPO=https://github.com/itsAbhishekV/cinema-wrapped.git
HELPER='!f() { echo username=itsAbhishekV; echo password=$(gh auth token -u itsAbhishekV); }; f'
remote_git() { git -c credential.helper= -c credential.helper="$HELPER" "$@"; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# A clean copy leaves out ignored files: local keys and the personal-use font.
git clone -q "$ROOT" "$WORK/src"
cd "$WORK/src"
npm ci --silent
VITE_SITE_URL=https://itsabhishekv.github.io/cinema-wrapped/ \
VITE_TMDB_PROXY=https://aftercredits-tmdb.abhishekverma7t.workers.dev \
  npx vite build
touch dist/.nojekyll

if [ "${DRY:-}" = 1 ]; then
  echo "Dry run: built, nothing published."
  exit 0
fi

git -C "$ROOT" push origin main
remote_git clone -q --branch gh-pages --single-branch "$REPO" "$WORK/site"
find "$WORK/site" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$WORK/site/"
cd "$WORK/site"
git config user.name itsAbhishekV
git config user.email 70279771+itsAbhishekV@users.noreply.github.com
git add -A
if git diff --cached --quiet; then
  echo "The live site is already up to date."
  exit 0
fi
git commit -q -m "Deploy site"
remote_git push -q origin gh-pages
echo "Published. Live in a minute or two: https://itsabhishekv.github.io/cinema-wrapped/"
