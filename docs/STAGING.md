# Staging

Every server change runs on a staging copy before production. Same pattern as ApprovalPrep's
`docs/STAGING.md`, built for this repo's two Cloudflare Workers.

## What staging is

| | Production | Staging |
|---|---|---|
| Site Worker | `peace-be-still-site` on peacebestillapp.com | `peace-be-still-site-staging`, https://peace-be-still-site-staging.seq-taylor.workers.dev |
| Site D1 | `peace-be-still` | `peace-be-still-staging` (its own; migrations on every release) |
| Chat Worker | `peace-be-still-chat` on peacebestillapp.com/api/... routes, hourly cron | `peace-be-still-chat-staging`, https://peace-be-still-chat-staging.seq-taylor.workers.dev, no routes, no cron |
| Chat D1 | `peace-be-still-chat` | `peace-be-still-chat-staging` (its own; migrations and Bible rows on every release) |
| Chat R2 | `pbs-story-art` | `pbs-story-art-staging` |
| Rate-limit counters | their own namespaces | their own namespaces (never shared) |
| Workers AI | bound | **not bound**: this account bills every neuron past the free 10,000 (`worker/scripts/free-ai.mjs`) |
| Chat secrets | production keys | only its own random `CHAT_TOKEN_SECRET` and `IP_HASH_SECRET` (made by the release the first time). No model keys, no RevenueCat key (a RevenueCat Test Store key, `test_...`, is the only one it would accept), no Apple, review, admin or alert keys |
| Search | indexed | the site copy answers `X-Robots-Tag: noindex, nofollow` (`site/src/app.js`, `APP_ENV` `staging`) |

Both are `env.staging` in each `wrangler.jsonc`; the top level of each file is production and is unchanged by
staging. The chat copy's `vars` equal production's plus `APP_ENV` (`scripts/test/release.test.mjs` keeps them
equal). $0 more: no model can answer on staging, so a chat message there gets a fixed reply (the free-chat
consent card or "resting"), never an AI one.

**No live key on staging, enforced twice.** The chat Worker refuses every request on staging with a 503
`STAGING_LIVE_KEY` while any production-only secret (`OPENROUTER_API_KEY`, `PBS_GEMINI_API_KEY`, the Apple
DeviceCheck keys, `REVIEW_CODE`, `BOSS_OPEN_LOOPS_TOKEN`, `CHAT_ADMIN_TOKEN`, `CHAT_TEST_KEY`), a
RevenueCat key that is not a Test Store key, or the Workers AI binding is on it (`worker/src/staging.mjs`).
And the release reads the staging secret names before it deploys anything and stops on the same list.

## The deploy path

| Worker | Deployed only by | When |
|---|---|---|
| site | `.github/workflows/site.yml` job `deploy` | every push to `main` touching `site/` or `scripts/deploy/` |
| chat | `.github/workflows/chat-release.yml` | every push to `main` touching `worker/`, `app/src/`, the Bible loader or `scripts/deploy/`; or by hand: `gh workflow run chat-release.yml --ref main` |

Both run `scripts/deploy/release.mjs <site|chat> --production`:

1. **chat only, before anything changes:** the prompts and crisis lists must be unlocked (never deploy
   ciphertext, `PROMPTS_LOCKED`); staging must hold no production-only secret (`STAGING_LIVE_KEY`);
   production must already hold `CHAT_TOKEN_SECRET`, `IP_HASH_SECRET` and `PBS_FREE_GEMINI_API_KEY`
   (`PRODUCTION_SECRET_MISSING`: no key, no deploy). The chat workflow also runs the Worker's typecheck and
   tests first.
2. migrations on the **staging** D1 (chat: then the Bible rows and the Made for you runs, both skipped when
   already loaded), deploy the staging copy (`STAGING_CANDIDATE:<sha>`),
3. the **TEST smoke** on the staging copy. Site: home 200 with a title and `noindex`; `/api/social-visits`
   reads the staging D1; a marked TEST sign-up on `/api/waitlist` is refused 410 (the list is closed);
   `/api/go/app-store` sends a 302 to the listing. Chat: `POST /api/token` gives a fresh install a token;
   `/api/memory` accepts that signed token and refuses a forged one (401); one marked TEST chat message
   answers 200 and is **not** on the paid lane (the paid check fails closed with no live RevenueCat key).
   An unreachable host or any other answer is a failure, and the smoke refuses any host that is not this
   Worker's `*.workers.dev` staging copy, so it can never touch peacebestillapp.com.
4. only then the same steps on **production**, deployed with the message `STAGING_GREEN:<sha>`. The site
   workflow then runs its live smoke (pages, www redirect, waitlist 405, social visits, store link); the chat
   release ends with a read-only live check (`/api/memory` with no token answers the chat Worker's own 401).

Any failure before step 4 exits 1 with a named stop (`STAGING_TOKEN_MISSING`, `STAGING_MIGRATE_FAILED`,
`STAGING_BIBLE_FAILED`, `STAGING_DEPLOY_FAILED`, `STAGING_SMOKE_RED`, `STAGING_LIVE_KEY`, ...): production is
not deployed and the run is red. There is no bypass flag.

**Nothing else deploys a Worker.** `scripts/test/release.test.mjs` scans every workflow and script and fails
if anything but `release.mjs` deploys a Worker (a `wrangler deploy`, `versions deploy` or a wrangler-action
`command: deploy`), and pins that `release.mjs` deploys production only after the staging smoke is green.
It runs on every PR (`App checks` / `free-ai`). `scripts/worker-secrets.sh` (`npm run worker:secrets`, was
`worker-deploy.sh`) only puts production secrets from the vault; it never deploys.

**The token lives only in GitHub**: the `reviewed-main` environment's secrets `CF_RELEASE_API_TOKEN` and
`CF_RELEASE_ACCOUNT_ID` (set from the vault's `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` by name), so
only `main` jobs can read it. It is never a Worker variable or secret: the live server code can read those.

## Previews

The phone app preview (`.github/workflows/mobile-preview.yml`) is built with `EXPO_PUBLIC_CHAT_API` set to the
staging chat Worker, on the build step only (Dream Wedding #326: a job-wide staging flag reached a production
step). The website's PR preview is a local capture and calls no server. The chat Worker cannot be built on a
PR (its prompts stay encrypted off `main`, #140), so its staging run is on `main`, before production, or by hand.

## Run it by hand (staging only)

```sh
cd ~/GitHub/boss-os && npm run -s vault:run -- sh -c 'cd ~/GitHub/peace-be-still && npm run deploy:staging -- site'
cd ~/GitHub/boss-os && npm run -s vault:run -- sh -c 'cd ~/GitHub/peace-be-still && npm run deploy:staging -- chat'
```

Production is never deployed from a Mac (`PRODUCTION_FROM_LOCAL`). The chat run needs the clone unlocked
(`scripts/git-crypt-unlock.sh`) and `app/` installed (the Made for you loader uses its esbuild).
