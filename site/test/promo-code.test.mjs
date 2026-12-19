// The "promo code" pages (her go 19 Dec 2026): /bible-chat-promo-code/ and the "Hallow promo code?" and
// "Glorify promo code?" sections. Each test is a reviewer's fail written down: "free" without its 5-message
// and teen limit, a missing not-affiliated or care line, coupon schema, an invented code, a "cheaper than
// Bible Chat" claim (both sell $39.99 a year), the 50 in a headline, store buttons below the fold, an
// undated or unsourced competitor price, a page missing from the sitemap.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PAGES } from "../content/questions.mjs";
import { FREE_LIMIT, PROMO_READ } from "../content/promo-code.mjs";
import { decodeEntities, extractHtmlText } from "../../scripts/lib/html-text.mjs";

const pub = join(new URL("../../", import.meta.url).pathname, "site/public/");
const html = (rel) => readFileSync(join(pub, rel, "index.html"), "utf8");
const plain = (h) => decodeEntities(extractHtmlText(h, { skipElements: ["script"], tagJoiner: " ", skipJoiner: " ", commentJoiner: " " }), { amp: "&", "#39": "'", quot: '"', nbsp: " " }).replace(/\s+/g, " ");

const PROMO = "bible-chat-promo-code/";
const promo = html(PROMO);
const hallow = html("questions/hallow-app-cost/");
const glorify = html("questions/glorify-app-reviews/");
const BIBLE_CHAT = "https://apps.apple.com/us/app/bible-chat-daily-devotional/id6448849666";
const LIMIT_PLAIN = "one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day)";

// The text of one section: from its h2 to the next h2.
const section = (h, title) => {
  const i = h.indexOf(`<h2>${title}</h2>`);
  assert.ok(i >= 0, `section "${title}" is missing`);
  const j = h.indexOf("<h2>", i + 4);
  return h.slice(i, j < 0 ? undefined : j);
};
// Every paragraph, list item and FAQ answer on a page, as words (JSON-LD answers included).
const blocks = (h) => [
  ...[...(h.includes("<main") ? h.slice(h.indexOf("<main"), h.indexOf("</main>")) : h).matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => plain(m[2])),
  ...[...h.matchAll(/"acceptedAnswer":\{"@type":"Answer","text":"((?:[^"\\]|\\.)*)"/g)].map((m) => plain(JSON.parse(`"${m[1]}"`))),
];
const ours = (b) => /free (version|for good|bible chat|bible app)|no code needed|needs no code/i.test(b) && /peace be still|free version|free for good|no trial/i.test(b);

test("the page is built, neutral door, in the sitemap and the page list", () => {
  assert.ok(PAGES.some((p) => p.path === "/bible-chat-promo-code/"), "not in PAGES");
  assert.match(promo, /<meta name="pbs:door" content="neutral"/);
  assert.match(plain(promo.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), /^Bible Chat promo code\? Skip the \$4\.99-a-week plan: Peace Be Still has a free version with no trial$/, "the H1 must lead with our offer, not repeat the rival's query alone");
  assert.match(readFileSync(join(pub, "sitemap.xml"), "utf8"), /<loc>https:\/\/peacebestillapp\.com\/bible-chat-promo-code\/<\/loc>/);
});

test("the first screen: offer-led H1, free with both limits, one small disclosure line, both store buttons, before any section", () => {
  const first = promo.slice(promo.indexOf("<h1"), promo.indexOf('<section class="qa">'));
  const text = plain(first);
  // 1. offer first: the H1 sells the free, no-trial point; the lead right under it carries free + both limits
  assert.match(plain(first.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), /\$4\.99-a-week plan: Peace Be Still has a free version with no trial/);
  assert.match(plain(promo), /then choose our weekly plan at \$4\.99/, "the $4.99 in the H1 must be the figure Bible Chat's dated listing states");
  const lead = plain(first.match(/<p class="lead"[^>]*>([\s\S]*?)<\/p>/)[1]).trim();
  assert.match(lead, /^The free version stays free, with no trial and no weekly plan/);
  assert.ok(lead.includes(LIMIT_PLAIN), "lead: free without its 5-message and teen limit");
  assert.ok(first.indexOf('class="lead"') < first.indexOf("hero-cta:start") && first.indexOf("hero-cta:start") < first.indexOf("not-affiliated"), "order must be H1, lead, store buttons, small print");
  // 2. ONE small-print line: no code sold, none found, not affiliated; small class, not the faint muted-only style
  const small = [...first.matchAll(/<p class="([^"]*)">([^<]*)<\/p>/g)].filter((m) => /not-affiliated/.test(m[1]));
  assert.equal(small.length, 1, "exactly one small disclosure line on the first screen");
  assert.match(small[0][1], /\bfine\b/, "disclosure line is not the small class");
  assert.match(plain(small[0][2]), /We don't sell Bible Chat codes and found no public one/);
  assert.match(plain(small[0][2]), /not affiliated with Bible Chat or Book Vitals Inc\./);
  assert.ok(plain(small[0][2]).length < 260, "the disclosure should stay one short line");
  assert.match(text, /no weekly plan/);
  assert.doesNotMatch(plain(first.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), /code is|no code found|we found no/i, "the disclosure belongs in small print, not the H1");
  // 3. store buttons above the fold
  assert.match(first, /href="\/api\/go\/app-store\?ct=bible-chat-promo-code"/, "App Store button below the fold");
  assert.match(first, /href="\/api\/go\/google-play\?ct=bible-chat-promo-code"/, "Google Play button below the fold");
  // 4. title and description search-matched, offer-led, never the word free (no room for the limits)
  assert.match(promo.match(/<title>([^<]*)/)[1], /^Bible Chat promo code\? Skip the \$4\.99\/week plan · Peace Be Still$/);
});

test("the Hallow and Glorify sections lead with the offer, carry one small disclosure line, and no cheaper-than-Bible-Chat claim", () => {
  for (const [h, title, rival] of [[hallow, "Hallow promo code?", "Hallow"], [glorify, "Glorify promo code?", "Glorify"]]) {
    const s = section(h, title);
    assert.match(plain(s).trim(), /^Hallow promo code\? Skip the code: Peace Be Still's free version stays free, with no trial to cancel|^Glorify promo code\? Skip the code: Peace Be Still's free version stays free, with no trial to cancel/, `${title}: does not open with the offer`);
    const small = [...s.matchAll(/<p class="muted fine">([\s\S]*?)<\/p>/g)];
    assert.equal(small.length, 1, `${title}: one small line`);
    assert.match(plain(small[0][1]), new RegExp(`We don't sell ${rival} codes and found none in its listing`));
    assert.match(plain(small[0][1]), new RegExp(`not affiliated with ${rival}`));
  }
});

test("wherever our free version is named it carries the 5-message limit AND the teen limit", () => {
  for (const [name, h] of [["promo page", promo], ["Hallow section", section(hallow, "Hallow promo code?")], ["Glorify section", section(glorify, "Glorify promo code?")]]) {
    const mine = blocks(h).filter(ours);
    assert.ok(mine.length >= 1, `${name}: found no free-version sentence to check`);
    for (const b of mine) assert.ok(b.includes("up to 5 messages") && b.includes("ages 13 to 17: one AI answer a day"), `${name}: free without both limits: ${b.slice(0, 120)}`);
  }
  assert.equal(plain(FREE_LIMIT), LIMIT_PLAIN, "the shared limit string drifted from the approved wording");
  for (const meta of [promo.match(/<title>([^<]*)/)[1], promo.match(/<meta name="description" content="([^"]*)"/)[1]]) assert.doesNotMatch(meta, /\bfree\b/i, "free in a title or description carries no room for the limits");
});

test("the 988 care line and the not-affiliated line are on the page; nothing implies it replaces church", () => {
  const text = plain(promo);
  assert.match(text, /988/);
  assert.match(text, /Peace Be Still is not affiliated with Bible Chat or Book Vitals Inc\./);
  assert.match(plain(promo.slice(promo.lastIndexOf('<footer'))), /988/, "care line missing from the footer");
  assert.doesNotMatch(text, /instead of (going to )?church|replace(s)? (your )?(church|pastor)|no need (for|to go to) church|skip church/i);
  for (const h of [hallow, glorify]) assert.match(plain(section(h, h === hallow ? "Hallow promo code?" : "Glorify promo code?")), /Peace Be Still's yearly plan/);
});

test("no Coupon or discount schema; one price-0 Offer for the free version; no invented code", () => {
  const ld = [...promo.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  assert.doesNotMatch(ld, /"@type":"(Coupon|DiscountOffer|Discount)"|discountCode|"discount"|promoCode|"priceSpecification"/i);
  const graph = JSON.parse(ld.match(/\{"@context"[\s\S]*?"@graph":\[[\s\S]*\]\}/)?.[0] || ld.split("\n").find((l) => l.includes('"@graph"')));
  const offers = graph["@graph"].filter((n) => n["@type"] === "Offer");
  assert.equal(offers.length, 1, "exactly one Offer");
  assert.equal(offers[0].price, "0");
  assert.match(offers[0].description, /up to 5 messages \(ages 13 to 17: one AI answer a day\)/);
  const text = plain(promo);
  assert.doesNotMatch(text, /\b([Uu]se|[Ee]nter|[Aa]pply|[Pp]romo|[Cc]oupon|[Rr]edeem) code:?\s+[A-Z0-9]{4,}\b/, "an invented code");
  assert.doesNotMatch(text, /\b[A-Z]{3,}[0-9]{2,}\b|\b[0-9]{2,}[A-Z]{3,}\b/, "a coupon-looking token");
  assert.doesNotMatch(text, /\b\d{1,3}% off\b/i, "a discount percentage");
});

test("no 'cheaper than Bible Chat' claim: both sell $39.99 a year, and the page says so", () => {
  const text = plain(promo);
  assert.doesNotMatch(text, /cheaper|cheapest|undercut|lower price than|less than Bible Chat|save (money )?(with|over|vs)|better deal/i);
  assert.match(text, /Bible Chat sells a \$39\.99 yearly plan too, so Peace Be Still is not the lower price per year/);
});

test("the 50 is small print: never in a headline, title, description or lead", () => {
  for (const h of [promo, hallow, glorify]) {
    for (const m of h.matchAll(/<(h1|h2|h3)[^>]*>([\s\S]*?)<\/\1>/g)) assert.doesNotMatch(plain(m[2]), /\b50\b|unlimited/i, `headline: ${plain(m[2])}`);
  }
  assert.doesNotMatch(promo.match(/<title>([^<]*)/)[1] + promo.match(/<meta name="description" content="([^"]*)"/)[1], /\b50\b/);
  assert.doesNotMatch(plain(promo.slice(promo.indexOf('<p class="lead"'), promo.indexOf("</p>", promo.indexOf('<p class="lead"')))), /\b50\b/);
  // the paid line, where it appears, is the approved claim in full
  assert.match(plain(section(promo, "What if I want more chat?")), /With a paid plan: unlimited Bible chat\. Private for your first 50 messages each day; after that, chat keeps going, just not private\. Your private chats are never used to train AI\./);
});

test("every rival price is dated and linked to its own listing", () => {
  assert.equal(PROMO_READ, "19 Dec 2026");
  assert.ok(promo.includes(`href="${BIBLE_CHAT}"`), "Bible Chat listing not linked");
  assert.match(plain(promo), /read 19 Dec 2026/);
  for (const [h, title, host] of [[hallow, "Hallow promo code?", "id1405323394"], [glorify, "Glorify promo code?", "id1490587079"]]) {
    const s = section(h, title);
    assert.ok(s.includes(`apps.apple.com/us/app/`) && s.includes(host), `${title}: listing link missing`);
    assert.match(plain(s), /read 19 Dec 2026/, `${title}: the date is missing`);
    assert.match(plain(s), /App Store listing\s*\)\. Peace Be Still is not affiliated with \w+\. Prices change/, `${title}: the dated source line is missing`);
    assert.match(plain(h), /Updated 19 Dec 2026/, `${title}: byline not refreshed`);
    assert.match(h, /"dateModified":"2026-12-19"/);
  }
  assert.match(plain(html("bible-chat-alternative/")), /Updated 19 Dec 2026/, "the comparison page's byline date was not refreshed");
  assert.match(plain(html("bible-chat-alternative/")), /checked 19 Dec 2026/, "the comparison page's checked date was not refreshed");
  const srcs = promo.slice(promo.indexOf("<h2>Sources</h2>"));
  assert.ok(srcs.includes(`href="${BIBLE_CHAT}"`), "Bible Chat listing missing from the Sources list");
  assert.match(html("bible-chat-alternative/"), /"dateModified":"2026-12-19"/);
});

test("the page links the comparison, the alternative page and the Hush Harbor page, and they exist", () => {
  for (const href of ["/bible-chat-alternative/", "/compare/peace-be-still-vs-bible-chat/", "/black-bible-chat/"]) {
    assert.ok(promo.includes(`href="${href}"`), `no link to ${href}`);
    assert.ok(existsSync(join(pub, href, "index.html")), `${href} does not exist`);
  }
  assert.doesNotMatch(promo, /<table/, "a table on the promo page (no duplicated comparison tables)");
  assert.doesNotMatch(plain(promo), /Black Bible Stories/);
});
