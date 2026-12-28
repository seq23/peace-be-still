// The one Mindset comparison page (site/content/compare.mjs mindsetComparePages, data in compare-mindset.json
// from site/scripts/read-mindset-listings.mjs). Each test is a reviewer's fail written down: a rival claim with
// no listing link or date, a row the read listing does not back, a typed price, an unread page shown as a
// fact, zero rivals passing, our own label drifting from the "we" rows, and a vs page on a neutral list.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MOVED } from "../src/app.js";
import { mindsetComparePages, appCells, selfFindings, pageFacts, MINDSET_DATA, MINDSET_INDEX, HAND_WRITTEN } from "../content/compare.mjs";
import { refresh, parsePage } from "../scripts/read-mindset-listings.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const SRC = readFileSync(new URL("../content/compare.mjs", import.meta.url), "utf8");
const real = pageFacts();
const pages = mindsetComparePages();
// A hand-written page (HAND_WRITTEN, content/stella.mjs) answers at its own path.
const handPath = (slug) => `/compare/peace-be-still-vs-${slug}/`;
const live = pages.filter((p) => !MOVED[p.path]);
const built = (p) => readFileSync(`${PUB}${p.path.replace(/^\//, "")}index.html`, "utf8");
const money = (s) => [...String(s).matchAll(/\$\d[\d,]*(?:\.\d\d)?/g)].map((m) => m[0]);
const clone = () => structuredClone(MINDSET_DATA);
test("a rival whose version notes name a sleep page shows that page, never a blank or a no", () => {
  const data = JSON.parse(readFileSync(new URL("../content/compare-mindset.json", import.meta.url), "utf8"));
  const mantra = data.apps.find((r) => r.slug === "mantra");
  assert.match(mantra.sleepNote.quote, /sleep/i);
  assert.equal(mantra.listing.mentions.sleep, false, "the description still does not say it: the version note is what the cell rests on");
  const cells = appCells(mantra);
  assert.match(cells.sleep, /sleep page \(version notes/);
  assert.equal(cells.weekly, "None on its list", "Mantra's list has no weekly item since the 28 Dec 2026 read");
});

const rival = (listing, row = {}) => ({ slug: "x", name: "X", appStoreId: 1, bedtime: { text: "Stories", quote: "stories" }, write: { text: "Journal", quote: "journal" }, better: "you want X.", listing: { app: "X", owner: "X Inc.", url: "https://apps.apple.com/us/app/x/id1", read: "2026-11-29", tracks: [], purposes: ["App Functionality"], iap: [{ name: "Yearly", price: "$59.99" }], mentions: { sleep: true }, ...listing }, ...row });

test("a price with no period is never called not-weekly, and Stella's weekly price is the one our Stella pages give", () => {
  const cell = (...names) => appCells(rival({ iap: names.map((name) => ({ name, price: "$4.99" })) })).weekly;
  assert.equal(cell("Premium"), "Its list names no period");
  assert.equal(cell("Annual", "Premium"), "None named; some prices name no period");
  assert.equal(cell("Annual", "Premium For Life"), "None on its list");
  const answer = pages[0].faq.find(([q]) => q.includes("do not bill by the week"))[1];
  const unnamed = MINDSET_DATA.apps.filter((a) => a.listing.iap.some((i) => !/year|annual|month|week|life/i.test(i.name)));
  assert.ok(unnamed.some((a) => a.name === "Stella") && unnamed.some((a) => a.name === "Calm"), "read no list with an unnamed period");
  for (const a of unnamed) assert.doesNotMatch(answer, new RegExp(`\\b${a.name}\\b`), `${a.name} is called not-weekly`);
  const row = built(pages[0]).match(/<tr><th scope="row"><a href="\/compare\/peace-be-still-vs-stella\/">[\s\S]*?<\/tr>/)[0];
  const [, weekly] = row.match(/data-label="Billed weekly">Yes, (\$\d+\.\d\d) on its payment screen/);
  for (const path of ["/stella-promo-code/", "/questions/is-stella-manifest-app-free/", "/compare/peace-be-still-vs-stella/"]) {
    assert.ok(built({ path }).includes(`${weekly} a week`), `${path} does not give ${weekly} a week`);
  }
});

test("one comparison page holds every compared app, on the Mindset door; the old one-app addresses still move to it", () => {
  assert.ok(MINDSET_DATA.apps.length >= 12, `only ${MINDSET_DATA.apps.length} apps compared`);
  assert.deepEqual(pages.map((p) => p.path), [MINDSET_INDEX]);
  assert.deepEqual(live.map((p) => p.path), [MINDSET_INDEX]);
  const moved = Object.keys(MOVED).filter((from) => MOVED[from] === MINDSET_INDEX);
  assert.ok(moved.length >= 9, `old one-app addresses that still move: ${moved}`);
  // Only Stella has its own page: its old redirect is gone, its page is built and the table links it.
  assert.deepEqual([...HAND_WRITTEN], ["stella"]);
  for (const slug of HAND_WRITTEN) {
    assert.ok(!MOVED[handPath(slug)], `${handPath(slug)} still redirects`);
    assert.match(built({ path: handPath(slug) }), /<meta name="pbs:door" content="mindset">/);
    assert.ok(built(pages[0]).includes(`href="${handPath(slug)}"`), `the index does not link ${handPath(slug)}`);
  }
  const [p] = live;
  assert.equal(p.door, "mindset", p.path);
  const html = built(p);
  assert.match(html, /<meta name="pbs:door" content="mindset">/, p.path);
  assert.match(html, /<h1>Manifesting and affirmation apps compared: /, p.path);
});

test("the merged page and every other kept comparison page say we make the app they pick", () => {
  const kept = readdirSync(`${PUB}compare`).map((d) => `/compare/${d}/`).filter((path) => !MOVED[path]);
  assert.ok(kept.includes(MINDSET_INDEX) && kept.length >= 3, `kept comparison pages: ${kept}`);
  for (const path of kept) assert.ok(built({ path }).includes("We make Peace Be Still, so weigh our pick accordingly"), path);
});

test("the merged page keeps what the Mindset door holds, with the free chat privacy note", () => {
  const html = built({ path: MINDSET_INDEX });
  assert.ok(html.includes("What the Mindset door holds"), "no section");
  assert.ok(html.includes("uses a free AI service that may keep what you type"), "no free chat note");
});

test("zero apps, or an app with no read listing, stops the build by name (Rule 0)", () => {
  const none = clone(); none.apps = [];
  assert.throws(() => mindsetComparePages(real, none), /NAMED STOP \[NO_RIVALS\]/);
  const unread = clone(); delete unread.apps[0].listing;
  assert.throws(() => mindsetComparePages(real, unread), new RegExp(`NAMED STOP \\[APP_UNREAD\\] ${unread.apps[0].slug}: no listing`));
});

test("each cell is what the read listing backs; an app with a cell's source missing stops the build", () => {
  const cells = (l, row) => appCells(rival(l, row));
  const base = cells({});
  assert.equal(base.price, "$59.99 a year");
  assert.equal(base.weekly, "None on its list");
  assert.equal(base.track, "None on its label");
  assert.equal(cells({ iap: [{ name: "Pro Monthly", price: "$9.99" }] }).price, "$9.99 a month; no yearly item on its list");
  assert.equal(cells({ iap: [{ name: "Premium", price: "$4.99" }, { name: "Premium Plus", price: "$99.99" }] }).price, "$4.99 to $99.99; its list names no period");
  assert.equal(cells({ iap: [{ name: "Annual", price: "$59.99" }, { name: "Weekly", price: "$4.99" }] }).weekly, "Yes, $4.99");
  assert.match(cells({ tracks: ["Identifiers"] }).track, /Identifiers/);
  assert.throws(() => cells({ iap: [] }), /APP_UNREAD\] x: no purchases list/);
  assert.throws(() => cells({}, { bedtime: undefined }), /APP_UNREAD\] x: no bedtime words/);
  assert.throws(() => cells({}, { write: undefined }), /APP_UNREAD\] x: no writing words/);
  assert.throws(() => cells({}, { better: undefined }), /APP_UNREAD\] x: no better-pick line/);
});

test("quoted words that have left a listing are marked at the next read, and the row is refused", async () => {
  const d = clone();
  const label = { privacyTypes: { items: [{ $kind: "PrivacyType", identifier: "DATA_USED_TO_TRACK_YOU", categories: [{ title: "Identifiers" }] }] } };
  const html = `<script type="application/json" id="serialized-server-data">${JSON.stringify({ data: [{ data: { shelfMapping: { ...label, information: { items: [{ $kind: "Annotation", title: "In-App Purchases", summary: "Yes", items: [{ $kind: "textPair", leadingText: "Yearly", trailingText: "$59.99" }] }] } } } }] })}</script>`;
  const get = async (u) => u.includes("/lookup")
    ? { ok: true, json: async () => ({ results: [{ description: "Rewritten from scratch.", trackName: "X", sellerName: "X Inc.", trackViewUrl: "https://apps.apple.com/us/app/x/id1", userRatingCount: 1 }] }) }
    : { ok: true, text: async () => html };
  await refresh(d, { get, today: "2027-01-05", pause: 0 });
  assert.deepEqual(d.apps[0].listing.goneQuotes, ["bedtime", "write"]);
  assert.throws(() => appCells(d.apps[0]), /APP_UNREAD\] .*: no quoted words \(bedtime, write\)/);
});

test("our own live listing must still match the 'we' rows, or the pages are refused", () => {
  assert.deepEqual(selfFindings(MINDSET_DATA.self, real), [], "our listing as read today does not match the pages");
  const drift = (change) => { const d = clone(); change(d.self.listing); return () => mindsetComparePages(real, d); };
  assert.throws(drift((l) => { l.tracks = ["Identifiers"]; }), /SELF_LISTING_CHANGED.*track you/);
  assert.throws(drift((l) => { l.purposes = ["App Functionality", "Analytics"]; }), /SELF_LISTING_CHANGED.*beyond App Functionality/);
  assert.throws(drift((l) => { l.iap = [...l.iap, { name: "Peace Be Still · Weekly", price: "$2.99" }]; }), /SELF_LISTING_CHANGED.*purchases list/);
  assert.throws(drift((l) => { l.mentions.sleep = false; }), /SELF_LISTING_CHANGED.*sleep/);
  const never = clone(); delete never.self.listing;
  assert.throws(() => mindsetComparePages(real, never), /SELF_LISTING_CHANGED.*never read/);
});

test("a listing that cannot be read keeps its last sourced row and old date, marked couldn't read", async () => {
  const d = clone();
  d.apps[0].listing.read = "2026-11-29";
  const before = structuredClone(d.apps[0].listing);
  const down = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => "" });
  const failed = await refresh(d, { get: down, today: "2027-01-05", pause: 0 });
  assert.equal(failed.length, d.apps.length + 1);
  assert.deepEqual(d.apps[0].listing, before, "the last sourced row was changed");
  assert.equal(d.apps[0].listing.read, before.read);
  assert.deepEqual(d.apps[0].lastTry, { date: "2027-01-05", result: "couldn't read", error: "no listing in the lookup API" });
  // The pages still build from the kept rows, with their old date.
  assert.ok(JSON.stringify(mindsetComparePages(real, d)[0].sections).includes(`${d.apps[0].name} listing</a>, 29 Nov 2026`));
});

test("a listing page with no privacy label or purchases line is unread, never 'no tracking'", async () => {
  assert.throws(() => parsePage("<html></html>"), /no page data/);
  const page = (shelf) => `<script type="application/json" id="serialized-server-data">${JSON.stringify({ data: [{ data: { shelfMapping: shelf } }] })}</script>`;
  assert.throws(() => parsePage(page({ information: { items: [] } })), /no privacy label/);
  const label = { privacyTypes: { items: [{ $kind: "PrivacyType", identifier: "DATA_USED_TO_TRACK_YOU", categories: [{ title: "Identifiers" }] }] } };
  assert.throws(() => parsePage(page({ ...label, information: { items: [] } })), /no In-App Purchases line/);
  const ok = parsePage(page({ ...label, information: { items: [{ $kind: "Annotation", title: "In-App Purchases", summary: "Yes", items: [{ $kind: "textPair", leadingText: "Pro Weekly", trailingText: "$4.99" }] }] } }));
  assert.deepEqual(ok.tracks, ["Identifiers"]);
  assert.deepEqual(ok.iap, [{ name: "Pro Weekly", price: "$4.99" }]);
  // A label with data linked to you but no purposes read is a parse miss, not "App Functionality only".
  const noPurpose = { privacyTypes: { items: [{ $kind: "PrivacyType", identifier: "DATA_LINKED_TO_YOU", categories: [{ title: "Usage Data" }] }] }, information: { items: [{ $kind: "Annotation", title: "In-App Purchases", summary: "No" }] } };
  assert.throws(() => parsePage(page(noPurpose)), /no purposes for DATA_LINKED_TO_YOU/);
  // And refresh turns a throw like that into couldn't read.
  const d = clone();
  const half = async (u) => (new URL(u).hostname === "itunes.apple.com" ? { ok: true, json: async () => ({ results: [{ description: "x", trackName: "X", sellerName: "X", trackViewUrl: "https://apps.apple.com/us/app/x/id1" }] }) } : { ok: true, text: async () => page(noPurpose) });
  await refresh(d, { get: half, today: "2027-01-05", pause: 0 });
  assert.equal(d.apps[0].lastTry.result, "couldn't read");
  assert.equal(d.apps[0].listing.read, MINDSET_DATA.apps[0].listing.read);
});

test("every rival cell is in that app's own row, with its listing link, the checked date and a column name", () => {
  const html = built(pages[0]).replace(/&amp;/g, "&");
  const rows = html.match(/<tr><th scope="row">[\s\S]*?<\/tr>/g) || [];
  assert.equal(rows.length, MINDSET_DATA.apps.length + 1, "one row per app and ours");
  assert.match(rows[0], /<th scope="row">Peace Be Still</, "ours is not the first row");
  for (const a of MINDSET_DATA.apps) {
    const row = rows.find((r) => r.startsWith(`<tr><th scope="row">${a.name}</th>`) || r.includes(`">${a.name}</a></th>`));
    assert.ok(row, `${a.name}: no row`);
    const { url, checked, ...cells } = appCells(a);
    assert.match(url, /^https:\/\/apps\.apple\.com\/us\/app\//);
    assert.match(checked, /^\d{1,2} [A-Z][a-z]{2} 20\d\d$/);
    for (const [k, v] of Object.entries(cells)) assert.ok(row.includes(`>${v}</td>`), `${a.slug}: ${k} is not in its row`);
    assert.ok(row.includes(`href="${url}"`) && row.includes(`</a>, ${checked}</td>`), `${a.slug}: no listing link and date in its row`);
  }
  for (const r of rows) assert.equal((r.match(/<td\b/g) || []).length, (r.match(/<td data-label="[^"]+">/g) || []).length, `a cell with no column name: ${r.slice(0, 80)}`);
});

test("our prices and counts come from facts(); every other dollar amount is the rival's own", () => {
  const fake = { ...real, free: 97, paid: 431, monthly: "$1.23", yearly: "$45.67" };
  const fakeSelf = clone(); fakeSelf.self.listing.iap = [{ name: "M", price: "$1.23" }, { name: "Y", price: "$45.67" }];
  for (const p of mindsetComparePages(fake, fakeSelf)) {
    // Another app's row quotes that app's own prices, which may equal ours: it is left out here.
    const w = JSON.stringify(p, (k, v) => (typeof v === "string" ? v.replace(/<tr><th scope="row">(?!Peace Be Still)[\s\S]*?<\/tr>/g, "") : v));
    for (const v of [fake.monthly, fake.yearly]) assert.ok(w.includes(v), `${p.path}: ${v} from facts() is missing`);
    for (const v of [real.monthly, real.yearly]) assert.ok(!money(w.replace(/at \$\d+\.\d\d/g, "")).includes(v), `${p.path}: ${v} is typed in, not read from facts()`);
  }
  for (const v of [real.monthly, real.yearly]) assert.ok(!SRC.includes(v), `compare.mjs types ${v}`);
  const theirs = new Set(MINDSET_DATA.apps.flatMap((a) => a.listing.iap.map((i) => i.price)));
  for (const p of live) {
    const html = built(p).replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
    const stray = money(html).filter((m) => m !== real.monthly && m !== real.yearly && !theirs.has(m));
    assert.deepEqual([...new Set(stray)], [], `${p.path}: amounts from neither facts() nor a listing`);
    assert.ok(html.includes(real.monthly) && html.includes(real.yearly), `${p.path}: our prices are missing`);
  }
});

test("the comparison page is listed; an old one-app address is on no list", () => {
  const questions = readFileSync(`${PUB}questions/index.html`, "utf8");
  const llms = readFileSync(`${PUB}llms.txt`, "utf8");
  assert.ok(questions.includes(`href="${MINDSET_INDEX}"`), "the neutral index does not list the Mindset compare index");
  assert.ok(llms.includes(`${MINDSET_INDEX})`), "llms.txt does not list the Mindset compare index");
  for (const from of Object.keys(MOVED).filter((f) => MOVED[f] === MINDSET_INDEX)) {
    assert.ok(!questions.includes(`href="${from}"`), `${from} is on the neutral questions index`);
    assert.ok(!llms.includes(from), `${from} is in llms.txt`);
  }
});

test("no logo or implied link: names belong to their owners, nothing but our own images", () => {
  for (const p of live) {
    const html = built(p);
    assert.match(html, /belong to their owners/);
    assert.match(html, /is not affiliated with/);
    for (const m of html.matchAll(/<img\b[^>]*src="([^"]+)"/g)) assert.match(m[1], /^\/(brand|icon)/, `${p.path}: an image from outside the site (${m[1]})`);
    for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/(?!peacebestillapp\.com)[^"]+)"[^>]*>/g)) assert.match(m[0], /rel="nofollow noopener"/, `${p.path}: a followed outside link (${m[1]})`);
  }
});

test("a page that prints a price read off a payment screen never says every fact is from the listing", () => {
  const shown = MINDSET_DATA.apps.filter((a) => a.paymentScreen);
  assert.ok(shown.length, "no app carries a payment-screen price, so this checks nothing");
  const everyFact = /every fact about (?:another|other) apps?[^.<]*listing/i;
  for (const p of live) {
    const html = built(p);
    if (!/payment screen/.test(html)) continue;
    assert.doesNotMatch(html, everyFact, `${p.path} says every fact is from a listing beside a price that is not`);
    assert.match(html, /except Stella's weekly price, which is from a published walkthrough/);
  }
  assert.match("Every fact about another app is from its own US App Store listing", everyFact, "the old sentence no longer trips the check");
});
