#!/usr/bin/env bash
# Creates a NEW public repository under the current gh user. Never modifies an existing repository.
set -euo pipefail
cd "$(dirname "$0")"
owner="$(gh api user --jq '.login')"
repo=band-venue-match
target="$owner/$repo"
test -s docs/index.html && test -s docs/app.js || { echo "Run npm ci and npm run build first."; exit 1; }
if gh repo view "$target" --json name >/dev/null 2>&1; then
  echo "$target already exists. No changes made."
  exit 1
fi
if [[ ! -d .git ]]; then
  git init -b main
  git add .gitignore assets build.mjs config.js docs index.html package.json package-lock.json publish-pages.sh README.md serve.mjs src supabase tests
  git -c user.name="$owner" -c user.email="$owner@users.noreply.github.com" commit -m "Publish gig marketplace"
fi
git diff --quiet && git diff --cached --quiet || { echo "Commit your changes before publishing."; exit 1; }
gh repo create "$target" --public --description "A marketplace for bands and live music venues"
git -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' push "https://github.com/$target.git" HEAD:main
gh api -X POST "repos/$target/pages" -f 'source[branch]=main' -f 'source[path]=/docs' --jq .html_url
for attempt in {1..36}; do
  state="$(gh api "repos/$target/pages" --jq .status)"
  if [[ "$state" == "built" ]]; then
    url="$(gh api "repos/$target/pages" --jq .html_url)"
    curl -fsSL --retry 4 "$url" -o /dev/null
    echo "Published to $url"
    exit 0
  fi
  [[ "$state" != "errored" ]] || break
  sleep 5
done
echo "Check the Pages build at https://github.com/$target/actions"
exit 1
