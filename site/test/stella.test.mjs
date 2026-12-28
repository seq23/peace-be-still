// The three Stella pages (content/stella.mjs, 27 Dec 2026): they answer first, every Stella fact is linked and
// dated, nothing is invented, the markup offers only our free version, and they can be found. Read from the
// built files, so what is checked is what a visitor and a crawler get.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { STELLA_PROMO, STELLA_FREE, STELLA_VS, STELLA_PAGES, READ } from "../content/stella.mjs";
import { MINDSET_DATA, MINDSET_INDEX } from "../content/compare.mjs";
import { facts } from "../content/parts.mjs";
import { MOVED } from "../src/app.js";

const PUB = new URL("../public/", import.meta.url).pathname;
const ROOT = new URL("../../", import.meta.url).pathname;
const PATHS = [STELLA_PROMO, STELLA_FREE, STELLA_VS];
const file = (path) => readFileSync(`${PUB}${path.replace(/^\//, "")}index.html`, "utf8");
const html = Object.fromEntries(PATHS.map((p) => [p, file(p)]));
// What a reader sees: no scripts, no store blocks, no tags.
const seen = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const main = (h) => h.slice(h.indexOf("<main"), h.indexOf("</main>"));
const hrefs = (h) => [...h.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
const STELLA = MINDSET_DATA.apps.find((a) => a.slug === "stella");
const F = facts();

test("each page is built at its own address with the approved title and heading, and answers first", () => {
  assert.deepEqual(STELLA_PAGES.map((p) => p.path), PATHS);
  const want = {
    [STELLA_PROMO]: ["Stella Manifestation App Promo, Discount or Referral Code?", `Stella manifest app promo code? We found none. Our whole year is ${F.yearly}`, `We looked on ${READ} and found no public promo, discount or referral code for the Stella manifest app.`],
    [STELLA_FREE]: ["Is the Stella Manifest App Free? What It Costs in 2026", "Is the Stella manifest app free? To download, yes. Here is every App Store price", "Stella is free to download, and its website offers a free 7-day trial;"],
    [STELLA_VS]: ["Apps Like Stella: a Manifesting App With a Free Version", "Looking for an app like Stella? Peace Be Still has a free version that stays free", "Peace Be Still is a manifesting app like Stella for people who want a free version that stays free:"],
  };
  for (const [path, [title, h1, first]] of Object.entries(want)) {
    const h = html[path];
    assert.ok(h.includes(`<title>${title}</title>`), `${path}: title`);
    assert.equal(seen(h.match(/<h1>([\s\S]*?)<\/h1>/)[1]).trim(), h1, `${path}: heading`);
    // The first paragraph after the heading is the answer, in the page source, with no script run.
    const lead = h.slice(h.indexOf("</h1>")).match(/<p class="lead" id="what">([\s\S]*?)<\/p>/);
    assert.ok(lead && seen(lead[1]).trim().startsWith(first), `${path}: the first line is not the answer`);
    assert.match(h, new RegExp(`<link rel="canonical" href="https://peacebestillapp\\.com${path}">`), `${path}: canonical`);
    assert.doesNotMatch(h, /noindex/, `${path}: noindex`);
    assert.match(h, /<meta name="pbs:door" content="mindset">/, `${path}: door`);
  }
});

test("the top of each page is the answer, then not-affiliated, then what is free, then the store buttons", () => {
  for (const path of PATHS) {
    const h = html[path];
    // Straight under the answer, so it is on a phone's first screen (scripts/check-phone.mjs measures it).
    const small = h.match(/<p class="lead" id="what">(?:(?!<\/p>)[\s\S])*<\/p>\s*<p class="muted fine not-affiliated first-screen">([^<]*)<\/p>/);
    assert.ok(small, `${path}: no small print straight under the answer`);
    assert.match(seen(small[1]), /Peace Be Still is not affiliated with Stella or Perl Productions LLC\./, `${path}: small print`);
    const free = h.indexOf("<b>Free: your daily line, a private journal,");
    assert.ok(free > small.index && free < h.indexOf('class="stores"'), `${path}: the free version is not said above the first store button`);
  }
});

test("the side by side has our download card right under the first table, before the price table", () => {
  const h = html[STELLA_VS];
  const table = h.indexOf('data-label="Stella"'), card = h.indexOf('id="signup-stellaplus"'), next = h.indexOf("Prices, free use and privacy, side by side");
  assert.ok(table > 0 && card > table && next > card, "first table, then the download card, then prices");
  assert.match(h.slice(card, next), /apps\.apple\.com|\/go\/|play\.google\.com|class="stores"/, "the card has no store button");
});

test("the code page shows what we offer beside Stella first, with a download button under it, and stays honest", () => {
  const h = html[STELLA_PROMO], said = seen(main(h));
  const first = h.indexOf("Like Stella? Affirmations, dream-life sessions and offline listening, plus more"), button = h.indexOf('id="signup-stellaplus"'), next = h.indexOf("Is there a Stella promo code right now?");
  assert.ok(first > 0 && button > first && next > button, "comparison, then the download card, then the rest");
  assert.match(h.slice(button, next), /apps\.apple\.com|\/go\/|play\.google\.com|class="stores"/, "the card has no store button");
  for (const row of ["Hear your dream life", "Affirmations", "Made from what you want", "Listen offline", "Plus: made for falling asleep", "Plus: a chat"]) assert.ok(said.includes(row), `no row: ${row}`);
  // Stella writes a full story; ours is one short moment. The page must keep saying so.
  assert.ok(said.includes("You want a new story made for you") && said.includes("one short moment"), "the real difference is not said");
  // Stella's update notes (2.3.19, 2.3.20) mention journal responses and recording your own voice (read 28 Dec 2026).
  assert.doesNotMatch(said, /Plus: (your own voice|a private journal)/, "says Stella lacks something its update notes name");
  assert.doesNotMatch(said, /same features|everything Stella/i, "claims more than we proved");
});

// Her ask, 28 Dec 2026: our price is in the first table a visitor meets on every Stella page (the live checker's rule).
test("the first table on each page carries our yearly price beside Stella's, once, with the download card right under it", () => {
  for (const path of [STELLA_PROMO, STELLA_FREE, STELLA_VS]) {
    const h = html[path], start = h.indexOf('<table class="t">'), end = h.indexOf("</table>", start);
    const table = h.slice(start, end), after = h.slice(end).split("<h2>")[0];
    assert.ok(table.includes("A year of paying") && seen(table).includes(F.yearly), `${path}: our price is not in the first table`);
    assert.match(after, /id="signup-stellaplus"/, `${path}: no download card right under the first table`);
    assert.equal(h.match(/<td>A year of paying<\/td>/g).length, 1, `${path}: the year of paying is said twice`);
    assert.ok((table.match(/<tr\b/g).length - 1) <= 9, `${path}: too many rows for a phone`);
  }
  // No Stella price is lost in the merged row.
  const first = html[STELLA_FREE].slice(html[STELLA_FREE].indexOf('<table class="t">'), html[STELLA_FREE].indexOf("</table>"));
  for (const { name, price } of STELLA.listing.iap) assert.ok(seen(first).includes(price) && seen(first).includes(name), `${name} ${price} dropped from the price page`);
});

test("a year of paying Stella is never compared as if its plan lengths were known", () => {
  // Its listing shows prices up to $29.99 with no period, which could be a longer, cheaper plan.
  const high = `$${Math.max(...STELLA.listing.iap.map((i) => Number(i.price.slice(1)))).toFixed(2)}`;
  const said = seen(main(html[STELLA_VS]));
  assert.ok(said.includes(`Its listing also shows prices up to ${high} with no period stated, so a longer plan could cost less: check its payment screen.`), "the year row hides the unexplained prices");
  assert.ok(said.includes("It depends on the Stella plan you pick."), "the yearly question answers as if one plan were known");
});

test("every Stella fact is linked and dated, and the listing read is the one the pages say they read", () => {
  // A later listing read without a new READ would show new prices under an old date.
  const [y, m, d] = STELLA.listing.read.split("-").map(Number);
  assert.equal(`${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`, READ, "the Stella listing was read again: re-read the other sources too, then change READ in content/stella.mjs");
  assert.equal(STELLA.listing.iap.length, 10);
  for (const path of PATHS) {
    const h = html[path];
    assert.ok(h.includes(`<h2>Where these facts come from</h2><p>All read on ${READ}.</p>`), `${path}: sources heading and date`);
    const sources = h.slice(h.indexOf("Where these facts come from"));
    for (const u of [STELLA.listing.url, "https://downloadstella.com/", "https://downloadstella.com/terms", "https://screensdesign.com/showcase/stella-manifest-anything"]) assert.ok(sources.includes(`href="${u}"`), `${path}: ${u} is not in the sources`);
    for (const m of main(h).matchAll(/<a\b[^>]*href="(https?:\/\/(?!peacebestillapp\.com)[^"]*(?:stella|screensdesign|priestess)[^"]*)"[^>]*>/gi)) assert.match(m[0], /rel="nofollow noopener"/, `${path}: a followed link to ${m[1]}`);
  }
  // Every Stella cell of the side by side carries its own link and date; our price rows come from facts().
  const rows = [STELLA_VS, STELLA_FREE].flatMap((p) => [...html[p].matchAll(/<td data-label="Stella">([\s\S]*?)<\/td>/g)].map((m) => m[1]));
  assert.ok(rows.length >= 8, `only ${rows.length} rows`);
  for (const cell of rows) assert.ok(/<a\b[^>]*href="https:/.test(cell) && cell.includes(`read ${READ}`), `a Stella cell with no link and date: ${seen(cell)}`);
});

test("a referral-code searcher is told the sign-up asks for one, with the walkthrough that shows it", () => {
  const page = main(html[STELLA_PROMO]);
  const said = seen(page);
  assert.ok(said.includes("Stella's sign-up does ask for one."), "the page does not say the sign-up has a referral box");
  assert.ok(said.includes("A referral code goes in that sign-up box."), "the page does not say where a referral code goes");
  assert.ok(said.includes("Its sign-up has a box for one, with a Skip button"), "the referral question's answer does not say there is a box");
  assert.ok(new Set(hrefs(page)).has("https://screensdesign.com/apps/stella-manifest-anything/"), "the walkthrough that shows the box is not linked");
});

test("no dollar amount is invented: each is in Stella's listing, a multiple of the walkthrough week, or ours", () => {
  const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
  const ok = new Set([...STELLA.listing.iap.map((i) => i.price), F.monthly, F.yearly, ...[1, 4, 6, 52].map((n) => usd(699 * n))]);
  for (const path of PATHS) {
    const amounts = seen(main(html[path])).match(/\$\d[\d,]*(?:\.\d\d)?/g) || [];
    assert.ok(amounts.length >= 3, `${path}: no prices read`);
    for (const a of amounts) assert.ok(ok.has(a), `${path}: ${a} has no source`);
  }
});

test("nothing is promised or claimed that was not ruled: no code, no coupon, no put-down, nothing switched off", () => {
  for (const path of PATHS) {
    const text = seen(html[path]);
    assert.doesNotMatch(text, /use (the )?code\s+[A-Z0-9]{3,}/, `${path}: a code`);
    assert.doesNotMatch(text, /no free version|\bscam\b|\btrap\b|\bhidden\b|\bsave\b|\bguarantee|\bbest\b/i, `${path}: a banned word`);
    assert.doesNotMatch(html[path], /Audio written for you|Made for you|Hear from your future self/, `${path}: names something that is not on`);
    assert.match(text, /not affiliated with Stella or Perl Productions LLC/, `${path}: affiliation`);
    assert.match(text, /We make Peace Be Still/, `${path}: who wrote it`);
    // Stella's own lines are said in our words, never copied.
    assert.doesNotMatch(text, /Start your free 7-day trial|Some features require a paid subscription|Have a referral code\?/, `${path}: copies the rival's words`);
  }
  assert.ok(seen(html[STELLA_VS]).includes("We make Peace Be Still, so weigh our pick accordingly."));
});

test("the markup is a page, its crumbs, its questions and one free offer of our app: no coupon, rating or review", () => {
  for (const path of PATHS) {
    const blocks = [...html[path].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.equal(blocks.length, 1, `${path}: ${blocks.length} blocks`);
    const graph = blocks[0]["@graph"];
    assert.deepEqual(graph.map((n) => n["@type"]).sort(), ["BreadcrumbList", "FAQPage", "SoftwareApplication", "WebPage"], path);
    const app = graph.find((n) => n["@type"] === "SoftwareApplication");
    assert.equal(app.name, "Peace Be Still", path);
    assert.deepEqual([app.offers["@type"], app.offers.price, app.offers.priceCurrency], ["Offer", "0", "USD"], path);
    assert.doesNotMatch(JSON.stringify(blocks[0]), /Coupon|"Review"|AggregateRating|ratingValue|DiscountCode/, path);
    // The questions in the markup are the ones on the page.
    for (const q of graph.find((n) => n["@type"] === "FAQPage").mainEntity) assert.ok(seen(html[path]).includes(q.name), `${path}: ${q.name} is not shown`);
  }
});

test("the three link each other and are linked from the two related pages and the compare index, not from faith pages", () => {
  for (const path of PATHS) for (const other of PATHS.filter((p) => p !== path)) assert.ok(hrefs(main(html[path])).includes(other), `${path} does not link ${other}`);
  for (const path of ["/mindset/", "/questions/manifestation-app/"]) {
    assert.ok(hrefs(main(html[STELLA_VS])).includes(path), `${STELLA_VS} does not link ${path}`);
    assert.ok(hrefs(main(file(path))).includes(STELLA_VS), `${path} does not link the side by side`);
  }
  assert.ok(hrefs(main(file(MINDSET_INDEX))).includes(STELLA_VS), "the compare index does not link it");
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}${e.name}/`) : e.name.endsWith(".html") ? [`${dir}${e.name}`] : []));
  let faith = 0;
  for (const f of walk(PUB)) {
    const h = readFileSync(f, "utf8");
    if (!/<meta name="pbs:door" content="(word|faith)">/.test(h)) continue;
    faith++;
    for (const path of PATHS) assert.ok(!h.includes(`href="${path}"`), `${f.slice(PUB.length)} links ${path}`);
  }
  assert.ok(faith >= 20, `only ${faith} God's Word pages read`);
});

test("they can be found: no old redirect, in the sitemap and llms.txt, and the search loop leaves the name alone", () => {
  const sitemap = readFileSync(`${PUB}sitemap.xml`, "utf8");
  const llms = readFileSync(`${PUB}llms.txt`, "utf8");
  const labels = { [STELLA_PROMO]: "Stella app promo code or discount code?", [STELLA_FREE]: "Is the Stella app free?", [STELLA_VS]: "Peace Be Still and Stella compared" };
  for (const path of PATHS) {
    assert.ok(!MOVED[path], `${path} redirects`);
    assert.ok(sitemap.includes(`<loc>https://peacebestillapp.com${path}</loc>`), `${path} is not in the sitemap`);
    const at = llms.indexOf(`- [${labels[path]}](https://peacebestillapp.com${path}): `);
    assert.ok(at > 0 && at < llms.indexOf("## Pages"), `${path} is not near the top of llms.txt`);
  }
  const config = JSON.parse(readFileSync(`${ROOT}search-loop.config.json`, "utf8"));
  assert.ok(JSON.stringify(config).includes('"exclude_words":["stella",'), "the search loop could write its own Stella page");
});
