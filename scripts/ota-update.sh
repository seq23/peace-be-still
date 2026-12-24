#!/usr/bin/env bash
# Over-the-air fix for Peace Be Still (EAS Update, free tier). Sends main's JS bundle to every phone on the SAME app
# version (runtimeVersion = appVersion); a phone fetches it at launch and runs it on the next launch.
# Never for a native change (new package, permission, plugin, icon): that is a new store version.
# Run through the vault so both purchase keys and EXPO_TOKEN are present (app.config.ts otaKeyStop refuses otherwise):
#   cd ~/GitHub/boss-os && npm run -s vault:run -- bash ~/GitHub/peace-be-still/scripts/ota-update.sh "what this fixes"
# One fix without everything else on main: from a branch on the store commit, add OTA_STORE_COMMIT=<sha the stores
# have> and OTA_TREE=<that branch's worktree>, and run main's copy of this script.
# OTA_CHECK_ONLY=1 runs every check and sends nothing.
# Undo: `npx eas-cli@27.11.0 update:republish --group <previous group id>` (or update:rollback) from app/.
set -euo pipefail
msg="${1:-}"
[ -n "$msg" ] || { echo "NAMED STOP OTA_MESSAGE_MISSING: say what this update fixes" >&2; exit 2; }
cd "${OTA_TREE:-$(dirname "$0")/..}/app"
[ -n "${EXPO_TOKEN:-}" ] || { echo "NAMED STOP EXPO_TOKEN_MISSING: run through the vault" >&2; exit 2; }
git fetch -q origin main
[ -z "$(git status --short --untracked-files=no)" ] || { echo "NAMED STOP OTA_DIRTY_TREE: only landed code goes out" >&2; exit 2; }
if [ -n "${OTA_STORE_COMMIT:-}" ]; then
  # Hotfix: one landed fix on top of the commit the stores have now, so nothing unreleased goes out with it.
  # HEAD must sit on that commit, be pushed, and change only JS under app/src, each file exactly as it is on main.
  git merge-base --is-ancestor "$OTA_STORE_COMMIT" origin/main || { echo "NAMED STOP OTA_STORE_COMMIT_UNKNOWN: it is not on main" >&2; exit 2; }
  [ "$(git merge-base HEAD origin/main)" = "$(git rev-parse "$OTA_STORE_COMMIT^{commit}")" ] || { echo "NAMED STOP OTA_HOTFIX_BASE: HEAD does not sit on the store commit" >&2; exit 2; }
  [ -n "$(git branch -r --contains HEAD)" ] || { echo "NAMED STOP OTA_NOT_PUSHED: push the hotfix branch first" >&2; exit 2; }
  changed="$(git diff --name-only --no-relative "$OTA_STORE_COMMIT" HEAD)"
  [ -n "$changed" ] || { echo "NAMED STOP OTA_HOTFIX_EMPTY: nothing differs from the store commit" >&2; exit 2; }
  while IFS= read -r file; do
    case "$file" in app/src/*|app/test/*) ;; *) echo "NAMED STOP OTA_HOTFIX_SCOPE: $file is outside app/src" >&2; exit 2 ;; esac
    git diff --quiet HEAD origin/main -- ":/$file" || { echo "NAMED STOP OTA_NOT_LANDED: $file is not what landed on main" >&2; exit 2; }
  done <<< "$changed"
  echo "OUTPUT hotfix on $(git rev-parse --short "$OTA_STORE_COMMIT"): $(tr '\n' ' ' <<< "$changed")"
else
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "NAMED STOP OTA_NOT_MAIN: check out origin/main first" >&2; exit 2; }
fi
[ -z "${OTA_CHECK_ONLY:-}" ] || { echo "OUTPUT checks passed; nothing sent"; exit 0; }
npm run -s library
export PBS_OTA_UPDATE=1
unset REVENUECAT_PBS_TEST_STORE
npx --yes eas-cli@27.11.0 update --channel production --platform all --environment production \
  --message "$msg ($(git rev-parse --short HEAD))" --non-interactive
