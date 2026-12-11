#!/bin/bash
# coverage-badge-action always writes badges/coverage.svg. Copy that file
# to a per-service name so the backend and frontend badges can both stay
# on gh-pages.
set -euo pipefail

name="${1:?badge name required}"
branch="${GITHUB_REF#refs/heads/}"

git fetch origin gh-pages
git switch -C gh-pages origin/gh-pages
mkdir -p badges
cp badges/coverage.svg "badges/${name}.svg"
git add "badges/${name}.svg"
if git diff --cached --quiet; then
  echo "${name} badge unchanged"
else
  git commit -m "Publish ${name} coverage badge [skip ci]"
  git push origin gh-pages
fi
git switch "$branch"
