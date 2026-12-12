// Every Search Loop seed ends in one of three true outcomes, and this check holds the ledger to them:
// a new page that ships, answered by a page that ships, or queued (with a reason and a date) behind
// the page cap. PR #143 recorded "a new seed page is live by 2026-12-11"; the engine instead matched
// two seeds to pages that already answer them and held the rest behind a full cap, and nothing in the
// repo read seeds.json, so the wrong outcome line stood for two weeks (12 Dec 2026). See
// docs/search-loop-outcomes.md for the outcome line a search-loop PR records instead.
//
// Fails: a seed that names a route missing from the built sitemap; a live engine page missing from
// the sitemap; a queued seed with no reason or date; a seed queued 14+ days while the cap has room.
// Warns only: a seed status this check does not know yet (no-petty-tests: the engine may add one).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, root), "utf8"));

const KNOWN = new Set(["answered_by", "queued", "built", "live", "dropped", "redirected"]);
const STUCK_DAYS = 14;

const pathOf = (u) => {
  try { return new URL(u, "https://peacebestillapp.com").pathname.replace(/\/+$/, "") || "/"; }
  catch { return null; }
};

export function locsOf(xml) {
  return new Set([...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => pathOf(m[1])));
}

export function seedFindings({ seeds, pages, cap, locs, today }) {
  const fails = [];
  const warns = [];
  const live = (pages.pages || []).filter((p) => p.status === "live");
  const room = live.length < Number(cap.max_live_pages);
  for (const p of live) {
    const route = p.route || p.url;
    if (!route || !locs.has(pathOf(route))) fails.push(`live engine page "${p.slug}" (${route || "no route"}) is not in the sitemap`);
  }
  for (const s of Object.values(seeds.seeds || {})) {
    const name = `seed "${s.query}"`;
    if (!KNOWN.has(s.status)) warns.push(`${name} has a status this check does not know yet: ${s.status}`);
    const route = s.route || s.url;
    if (route && !locs.has(pathOf(route))) fails.push(`${name} is ${s.status} ${route}, which is not in the sitemap`);
    if (s.status === "answered_by" && !route) fails.push(`${name} is answered_by but names no page`);
    if (s.status === "queued") {
      if (!s.reason || !s.at) { fails.push(`${name} is queued with no reason or date`); continue; }
      const days = (Date.parse(today) - Date.parse(s.at)) / 86400000;
      if (!(days >= 0)) fails.push(`${name} has an unreadable or future queue date: ${s.at}`);
      else if (days >= STUCK_DAYS && room) fails.push(`${name} has been queued ${Math.floor(days)} days (since ${s.at}) while the cap has room (${live.length} live of ${cap.max_live_pages})`);
    }
  }
  return { fails, warns, live: live.length, room };
}

const today = new Date().toISOString().slice(0, 10);

test("the committed seed ledger holds: every answered seed and live page ships in the sitemap", () => {
  const seeds = readJson("data/search-loop/seeds.json");
  const pages = readJson("data/search-loop/pages.json");
  const cap = readJson("data/search-loop/cap.json");
  const locs = locsOf(readFileSync(new URL("site/public/sitemap.xml", root), "utf8"));
  assert.ok(Object.keys(seeds.seeds || {}).length > 0, "seeds.json has no seeds: the check would pass while reading nothing");
  assert.ok((pages.pages || []).length > 0, "pages.json has no pages: the check would pass while reading nothing");
  assert.ok(locs.size > 0, "the sitemap has no <loc>: the check would pass while reading nothing");
  const r = seedFindings({ seeds, pages, cap, locs, today });
  for (const w of r.warns) console.warn(`warn: ${w}`);
  assert.deepEqual(r.fails, []);
});

// Negative proofs: a check that cannot fail proves nothing.
const B = "https://peacebestillapp.com";
const xml = (...routes) => routes.map((r) => `<url><loc>${B}${r}</loc></url>`).join("");
const livePage = (slug) => ({ slug, status: "live", route: `/questions/${slug}/` });
const fixture = (over = {}) => ({
  seeds: { seeds: { a: { query: "bible app for black christians", status: "answered_by", route: "/black-bible-app/", reason: "same intent", at: "2026-11-30" } } },
  pages: { pages: [livePage("p1"), livePage("p2")] },
  cap: { max_live_pages: 2 },
  locs: locsOf(xml("/black-bible-app/", "/questions/p1/", "/questions/p2/")),
  today: "2026-12-12",
  ...over,
});

test("passes on a clean ledger", () => {
  assert.deepEqual(seedFindings(fixture()).fails, []);
});

test("fails when an answered_by route is missing from the sitemap", () => {
  const r = seedFindings(fixture({ locs: locsOf(xml("/questions/p1/", "/questions/p2/")) }));
  assert.equal(r.fails.length, 1);
  assert.match(r.fails[0], /black-bible-app/);
});

test("fails when a live engine page is missing from the sitemap", () => {
  const r = seedFindings(fixture({ locs: locsOf(xml("/black-bible-app/", "/questions/p1/")) }));
  assert.equal(r.fails.length, 1);
  assert.match(r.fails[0], /p2/);
});

test("fails when a seed sits queued 14+ days while the cap has room; passes behind a full cap", () => {
  const seeds = { seeds: { q: { query: "christian app for falling asleep to scripture", status: "queued", reason: "on this week's list for BUILD", at: "2026-11-20" } } };
  assert.equal(seedFindings(fixture({ seeds, cap: { max_live_pages: 5 } })).fails.length, 1);
  assert.deepEqual(seedFindings(fixture({ seeds })).fails, [], "a full cap is an honest hold, not a stuck seed");
  assert.deepEqual(seedFindings(fixture({ seeds: { seeds: { q: { ...seeds.seeds.q, at: "2026-12-07" } } }, cap: { max_live_pages: 5 } })).fails, []);
});

test("fails when a queued seed has no reason or date", () => {
  const seeds = { seeds: { q: { query: "x", status: "queued" } } };
  assert.equal(seedFindings(fixture({ seeds })).fails.length, 1);
});

test("a status it does not know yet warns, never fails", () => {
  const seeds = { seeds: { q: { query: "x", status: "parked_for_review" } } };
  const r = seedFindings(fixture({ seeds }));
  assert.deepEqual(r.fails, []);
  assert.equal(r.warns.length, 1);
});
