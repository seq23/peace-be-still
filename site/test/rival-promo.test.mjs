// The promo code pages for rivals someone searches by name (content/rival-promo.mjs, 28 Dec 2026): they answer
// the code question first, put our price and a download card beside it, link and date every rival fact, invent
// nothing, share no sentences with another rival page, and can be found. Read from the built files.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RIVAL_PROMO_PAGES, HALLOW_PAGE, HEADSPACE_PAGE, READ } from "../content/rival-promo.mjs";
import { STELLA_PAGES } from "../content/stella.mjs";
import { APPS } from "../content/blitz-apps.mjs";
import { facts } from "../content/parts.mjs";
import { extractHtmlText } from "../../scripts/lib/html-text.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const file = (path) => readFileSync(`${PUB}${path.replace(/^\//, "")}index.html`, "utf8");
const seen = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const main = (h) => h.slice(h.indexOf("<main"), h.indexOf("</main>"));
const hrefs = (h) => [...h.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
const STORE = /apps\.apple\.com|\/go\/|play\.google\.com|class="stores"/;
const F = facts();

// What each approved page must say at the top, and where its rival facts come from.
const WANT = {
  [HALLOW_PAGE]: {
    rival: "Hallow", door: "faith", card: "hallowplus",
    h1: `Hallow promo code or discount? Where real ones work, and a ${F.yearly} year without one`,
    first: "Yes, Hallow takes promo codes, on its own website at hallow.com/redeem.",
    small: "We don't sell Hallow codes. Peace Be Still is not affiliated with Hallow, Inc.",
    prices: ["$9.99", "$69.99"],
    facts: ["https://apps.apple.com/us/app/hallow-prayer-meditation/id1405323394", "https://hallow.com/redeem/", "https://hallow.com/students/"],
    linkedFrom: ["/questions/hallow-app-cost/", "/questions/hallow-app-review/", "/questions/is-hallow-only-for-catholics/", "/bible-chat-promo-code/"],
  },
  [HEADSPACE_PAGE]: {
    rival: "Headspace", door: "mindset", card: "headspaceplus",
    h1: `Headspace promo code? Students pay $9.99 a year. For everyone else, ours is ${F.yearly}`,
    first: "Yes, Headspace takes promo codes, on its own website at headspace.com/code.",
    small: "We have no Headspace codes to sell. Peace Be Still is not affiliated with Headspace Inc.",
    prices: ["$12.99", "$69.99", "$9.99"],
    facts: ["https://apps.apple.com/us/app/headspace-sleep-meditation/id493145008", "https://www.headspace.com/code", "https://www.headspace.com/studentplan", "https://www.headspace.com/subscriptions"],
    linkedFrom: ["/questions/how-to-cancel-headspace-subscription/", "/compare/manifestation-apps/"],
  },
};

test("every rival promo page is listed here, so none ships unchecked", () => {
  assert.deepEqual(RIVAL_PROMO_PAGES.map((p) => p.path), Object.keys(WANT));
});

test("each page answers the code question first, with the not-affiliated line straight under it", () => {
  for (const [path, w] of Object.entries(WANT)) {
    const h = file(path);
    assert.equal(seen(h.match(/<h1>([\s\S]*?)<\/h1>/)[1]).trim(), w.h1, `${path}: heading`);
    const lead = h.slice(h.indexOf("</h1>")).match(/<p class="lead" id="what">([\s\S]*?)<\/p>/);
    assert.ok(lead && seen(lead[1]).trim().startsWith(w.first), `${path}: the first line is not the answer`);
    assert.ok(seen(lead[1]).includes(F.yearly), `${path}: the answer does not say our price`);
    const small = h.match(/<p class="lead" id="what">(?:(?!<\/p>)[\s\S])*<\/p>\s*<p class="muted fine not-affiliated first-screen">([^<]*)<\/p>/);
    assert.equal(small && seen(small[1]).trim(), w.small, `${path}: small print`);
    assert.match(h, new RegExp(`<link rel="canonical" href="https://peacebestillapp\\.com${path}">`), `${path}: canonical`);
    assert.doesNotMatch(h, /noindex/, `${path}: noindex`);
    assert.match(h, new RegExp(`<meta name="pbs:door" content="${w.door}">`), `${path}: door`);
  }
});

test("the side by side comes first, with our price in it and our download card straight under it", () => {
  for (const [path, w] of Object.entries(WANT)) {
    const h = main(file(path));
    const table = h.indexOf(`data-label="${w.rival}"`), card = h.indexOf(`id="signup-${w.card}"`);
    const next = h.indexOf("<h2>", table);
    assert.ok(table > 0 && card > table && next > card, `${path}: table, then the download card, then the rest`);
    assert.match(h.slice(card, next), STORE, `${path}: the card has no store button`);
    const first = seen(h.slice(h.indexOf('<table class="t">'), h.indexOf("</table>")));
    assert.ok(first.includes(F.yearly) && first.includes(F.monthly), `${path}: our price is not in the first table`);
    for (const price of w.prices) assert.ok(first.includes(price), `${path}: ${price} is not in the first table`);
  }
});

test("every rival fact has a linked source and the day it was read, and nothing is invented", () => {
  for (const [path, w] of Object.entries(WANT)) {
    const h = file(path), said = seen(main(h));
    for (const source of w.facts) assert.ok(hrefs(h).includes(source), `${path}: no link to ${source}`);
    assert.ok(said.includes(`read ${READ}`) && said.includes(`Read on ${READ}`), `${path}: the facts are not dated`);
    // A code we could not read on the rival's own page is never printed, and "same features" is never claimed.
    assert.doesNotMatch(said, /\b(?:[Uu]se|[Ee]nter|[Aa]pply|[Tt]ype) (?:the )?(?:promo |discount )?code [A-Z0-9]{4,}\b/, `${path}: prints a code`);
    assert.doesNotMatch(said, /same features|everything \w+ (?:has|does)/i, `${path}: claims more than we proved`);
    assert.doesNotMatch(said, new RegExp(`${w.rival} (?:has|offers) no (?:AI|chat)`, "i"), `${path}: says ${w.rival} has no chat`);
  }
});

test("each page is found: in the sitemap, the llms file and linked from the pages about that app", () => {
  const sitemap = readFileSync(`${PUB}sitemap.xml`, "utf8"), llms = readFileSync(`${PUB}llms.txt`, "utf8");
  const config = JSON.parse(readFileSync(new URL("../../search-loop.config.json", import.meta.url), "utf8"));
  for (const [path, w] of Object.entries(WANT)) {
    assert.ok(sitemap.includes(`<loc>https://peacebestillapp.com${path}</loc>`), `${path}: not in the sitemap`);
    assert.ok(llms.includes(`https://peacebestillapp.com${path}`), `${path}: not in llms.txt`);
    for (const from of w.linkedFrom) assert.ok(hrefs(file(from)).includes(path), `${from} does not link ${path}`);
    for (const words of [`${w.rival} promo`, `${w.rival} discount`, `${w.rival} coupon`, `${w.rival} code`])
      assert.ok(config.find.exclude_words.includes(words.toLowerCase()), `the search loop could write its own page for "${words}"`);
  }
});

// Her rule for the Mindset door: these pages never talk about a weekly plan or a free trial (faith words are
// refused by mindset.test.mjs).
test("a Mindset-door rival page says neither weekly plan nor free trial", () => {
  const mindset = Object.entries(WANT).filter(([, w]) => w.door === "mindset");
  assert.ok(mindset.length > 0, "no Mindset rival page was read");
  for (const [path] of mindset) assert.doesNotMatch(seen(file(path)), /weekly plan|free trial/i, path);
});

// Search engines drop near-copies: no run of three sentences may appear on two of the pages that name a rival.
const sentences = (path) =>
  // The download cards are the one shared block by design, so they are not page copy.
  extractHtmlText((file(path).match(/<main[\s\S]*?<\/main>/) || [""])[0].replace(/<!-- signup:start [\s\S]*?<!-- signup:end -->/g, "").replace("<h2>What is the short answer?</h2>", "").replace(/<\/(p|li|h1|h2|h3|td|th|summary|div|a|dd|dt)>/g, "\n"), { tagJoiner: " " })
    .split(/\n|(?<=[.?!])\s+/).map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s.length > 12);
const runs = (list) => list.slice(2).map((_, i) => list.slice(i, i + 3).join(" | "));

test("no page shares three sentences in a row with another page that names a rival", () => {
  const others = [...RIVAL_PROMO_PAGES, ...STELLA_PAGES, ...APPS].map((p) => p.path);
  for (const path of Object.keys(WANT)) {
    const mine = sentences(path);
    assert.ok(mine.length > 30, `${path}: only ${mine.length} sentences read`);
    for (const other of others.filter((o) => o !== path)) {
      const theirs = new Set(runs(sentences(other)));
      assert.deepEqual(runs(mine).filter((r) => theirs.has(r)), [], `${path} and ${other} share copy`);
    }
  }
});
