#!/usr/bin/env bash
# Puts the PRODUCTION chat Worker's secrets from the Boss OS vault (it never deploys: docs/STAGING.md).
#   cd ~/GitHub/boss-os && npm run -s vault:run -- bash <repo>/scripts/worker-secrets.sh
# Run it when a key is new or rotated. Deploys go only through .github/workflows/chat-release.yml (staging,
# TEST smoke, then production; it refuses to deploy while CHAT_TOKEN_SECRET, IP_HASH_SECRET or
# PBS_FREE_GEMINI_API_KEY is missing). To redeploy main by hand: gh workflow run chat-release.yml --ref main
# Order: secrets check -> free-lane key -> RevenueCat key check and sync -> DeviceCheck key check and sync -> review code
# -> R2 bucket -> made-for-you (only once the release with its off switch is live).
set -euo pipefail
cd "$(dirname "$0")/.."
W="npx --prefix worker wrangler"
CFG="--config worker/wrangler.jsonc"
if grep -q '"database_id": "00000000-0000-0000-0000-000000000000"' worker/wrangler.jsonc; then
  echo "NAMED STOP D1_DATABASE_ID_MISSING: run '$W d1 create peace-be-still-chat' and commit the id in worker/wrangler.jsonc"; exit 3
fi
secrets=$($W secret list $CFG --format json 2>/dev/null || echo '[]')
for name in CHAT_TOKEN_SECRET IP_HASH_SECRET; do
  echo "$secrets" | grep -q "\"$name\"" || { echo "NAMED STOP ${name}_MISSING: openssl rand -base64 48 | $W secret put $name $CFG"; exit 3; }
done
for name in PBS_GEMINI_API_KEY OPENROUTER_API_KEY; do
  echo "$secrets" | grep -q "\"$name\"" || echo "NOTE ${name}_MISSING: that rung or check is skipped and counted (cd ~/GitHub/boss-os && npm run -s vault:run -- sh -c 'printf %s \"\$$name\" | $W secret put $name $CFG')"
done
# The free lane's Gemini (worker/src/index.ts geminiRung): the unbilled "PBS free chat" project's key, put from the
# vault on every deploy. Without it free chat has only Workers AI's few answers a day, then tells everyone it is
# resting (28-29 Nov 2026: #150 moved the free lane to this name and no deploy ever put it). The release refuses
# to deploy production without it (worker/src/staging.mjs PRODUCTION_REQUIRED_SECRETS).
[ -n "${PBS_FREE_GEMINI_API_KEY:-}" ] || { echo "NAMED STOP PBS_FREE_GEMINI_API_KEY_MISSING: the vault has no PBS_FREE_GEMINI_API_KEY; free chat would rest for everyone. Nothing put."; exit 3; }
printf %s "$PBS_FREE_GEMINI_API_KEY" | $W secret put PBS_FREE_GEMINI_API_KEY $CFG >/dev/null
echo "OUTPUT free-lane: PBS_FREE_GEMINI_API_KEY put from the vault"
# Plans (worker/src/entitlement.ts): the RevenueCat v2 secret key, probed read-only first (NAMED STOP, nothing
# put), then put from the vault through a pipe. v1 answers this key 403, and every payer then reads as free.
node scripts/revenuecat-probe.mjs
printf %s "$REVENUECAT_PBS_V2_SECRET_KEY" | $W secret put REVENUECAT_SECRET_KEY $CFG >/dev/null
echo "OUTPUT revenuecat: REVENUECAT_SECRET_KEY put from the vault"
# The private first chat's Apple DeviceCheck key (worker/src/firstprivate.ts): checked with Apple first
# (401 = NAMED STOP DEVICECHECK_KEY_REJECTED, nothing put), then put from the vault through a pipe.
node scripts/devicecheck-probe.mjs
printf %s "$APPLE_DEVICECHECK_KEY" | $W secret put APPLE_DEVICECHECK_KEY $CFG >/dev/null
printf %s "$APPLE_DEVICECHECK_KEY_ID" | $W secret put APPLE_DEVICECHECK_KEY_ID $CFG >/dev/null
printf %s "$APPLE_TEAM_ID_PBS" | $W secret put APPLE_TEAM_ID $CFG >/dev/null
echo "OUTPUT devicecheck: 3 Worker secrets put from the vault"
# Store review access (worker/src/review.ts): the code is the vault's PBS_PLAY_REVIEW_CODE (10 digits), so the
# Play Console App access note and the Worker never differ; the used-up alert files Open Loops with BOSS_OPEN_LOOPS_TOKEN.
if printf %s "${PBS_PLAY_REVIEW_CODE:-}" | grep -Eqx '[0-9]{10}'; then
  printf %s "$PBS_PLAY_REVIEW_CODE" | $W secret put REVIEW_CODE $CFG >/dev/null && echo "OUTPUT review: REVIEW_CODE put from the vault"
else echo "NOTE PBS_PLAY_REVIEW_CODE_MISSING: review code not refreshed (the Worker keeps its own; no window opens without one)"; fi
if [ -n "${BOSS_OPEN_LOOPS_TOKEN:-}" ]; then printf %s "$BOSS_OPEN_LOOPS_TOKEN" | $W secret put BOSS_OPEN_LOOPS_TOKEN $CFG >/dev/null
else echo "NOTE BOSS_OPEN_LOOPS_TOKEN_MISSING: a used-up review code is logged (REVIEW_DEVICE_CAP) but files no Open Loops row"; fi
# Story artwork (worker/src/storyart.ts): the R2 bucket, made once.
# `bucket list` shows only the first 20 buckets of the account, so ask for this one by name.
$W r2 bucket info pbs-story-art $CFG >/dev/null 2>&1 || $W r2 bucket create pbs-story-art $CFG
# Made for you (worker/src/madeForYou.mount.ts): five values from the vault, under the same names. Today's
# Worker stays closed until MADE_FOR_YOU_OPEN is "on", but a Worker from BEFORE that switch opens the feature to
# everyone the moment the five are set. So none is put until the last successful production release carries it.
MFY="PBS_MADE_FOR_YOU_RUNNER_SECRET CF2_ACCOUNT_ID PBS_MFY_R2_ACCESS_KEY_ID PBS_MFY_R2_SECRET_ACCESS_KEY PBS_MFY_R2_BUCKET"
for name in $MFY; do
  [ -n "${!name:-}" ] || { echo "NAMED STOP ${name}_MISSING: the vault has no $name. No made-for-you secret put."; exit 3; }
done
live=$(gh run list --repo seq23/peace-be-still --workflow chat-release.yml --branch main --status success --limit 1 --json headSha --jq '.[0].headSha' 2>/dev/null || true)
released=""
if [ -n "$live" ]; then git fetch -q origin main 2>/dev/null || true; released=$(git show "$live:worker/src/madeForYou.mount.ts" 2>/dev/null || true); fi
case "$released" in
  *"MADE_FOR_YOU_OPEN === 'on'"*) ;;
  *) echo "NAMED STOP MADE_FOR_YOU_SWITCH_NOT_DEPLOYED: the last successful production release (${live:-unread}) is not shown to have the off switch; wait for chat-release.yml to go green on main. No made-for-you secret put."; exit 3 ;;
esac
for name in $MFY; do printf %s "${!name}" | $W secret put "$name" $CFG >/dev/null; done
echo "OUTPUT made-for-you: 5 Worker secrets put from the vault (the feature stays off until MADE_FOR_YOU_OPEN is on)"
echo "OUTPUT worker: production secrets checked and put; deploy with: gh workflow run chat-release.yml --ref main"
