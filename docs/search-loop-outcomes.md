# Search Loop seeds: the three honest outcomes

A seed is a search we hand the Search Loop engine (`search-loop.config.json`). The engine records what
happened to each one in `data/search-loop/seeds.json`. A seed ends in one of three outcomes, and only
the first one makes a new page:

1. **A new page** — the engine built a question page for it; it lists in `data/search-loop/pages.json`
   as `live` and its route is in `site/public/sitemap.xml`.
2. **Answered by a live page** (`answered_by`) — a page we already have answers the same search, so the
   engine refuses to build a duplicate. The seed names that page's route.
3. **Queued** (`queued`) — waiting, with a reason and a date: usually behind the page cap
   (`data/search-loop/cap.json`, `max_live_pages`), which grows weekly with Google impressions, or
   dropped by the page gate and tried again later. Raising the cap by hand is the owner's call.

## The outcome line a search-loop PR records

Never "a new seed page is live by <date>": the engine may answer the seed with an existing page or hold
it behind a full cap, and both are correct. Record instead that every seed reached the engine and that
each answered seed lands on a page that ships:

```
Outcome: every seed has an honest outcome and every answered seed lands on a live page -
check: node --test site/test/search-loop-seeds.test.mjs (CI), then
curl -fsS https://peacebestillapp.com/sitemap.xml | grep -c -E '<answering routes>' - expect: one per route
```

`site/test/search-loop-seeds.test.mjs` runs on every PR and before every deploy. It fails when a seed
names a route that is not in the sitemap, when a live engine page is not in the sitemap, when a queued
seed has no reason or date, or when a seed has been queued 14 days or more while the cap has room. A
status it does not know yet only warns.
