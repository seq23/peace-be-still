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
const HALLOW_H2 = "Hallow promo code? Peace Be Still is $30 less a year.";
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
  assert.equal(plain(promo.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]).trim(), "Bible Chat promo code or discount code? We found none. Start free instead", "the panel's H1");
  assert.match(readFileSync(join(pub, "sitemap.xml"), "utf8"), /<loc>https:\/\/peacebestillapp\.com\/bible-chat-promo-code\/<\/loc>/);
});

test("the first screen: the answer, free with both limits, sign-up with both store buttons, one small disclosure line", () => {
  const h1 = promo.indexOf("<h1");
  const first = promo.slice(h1, promo.indexOf('<figure class="shot"', h1));
  const lead = plain(first.match(/<p class="lead"[^>]*>([\s\S]*?)<\/p>/)[1]).trim();
  assert.match(lead, /^We looked on 28 Dec 2026 and found no public Bible Chat promo code\./);
  assert.match(lead, /up to 5 messages every day, no trial\. Ages 13 to 17: one AI answer a day\.$/, "lead: free without its 5-message and teen limit");
  assert.ok(first.indexOf('class="lead"') < first.indexOf("not-affiliated") && first.indexOf("not-affiliated") < first.indexOf('id="signup-nocode"'), "order must be H1, lead, small print, sign-up block");
  assert.match(first, /href="\/api\/go\/app-store\?ct=bible-chat-promo-code"/, "App Store button not in the top block");
  assert.match(first, /href="\/api\/go\/google-play\?ct=bible-chat-promo-code"/, "Google Play button not in the top block");
  const small = [...first.matchAll(/<p class="([^"]*)">([^<]*)<\/p>/g)].filter((m) => /not-affiliated/.test(m[1]));
  assert.equal(small.length, 1, "exactly one small disclosure line on the first screen");
  assert.match(small[0][1], /\bfine\b/, "disclosure line is not the small class");
  assert.match(plain(small[0][2]), /^We make Peace Be Still\. We don't sell Bible Chat codes, and we are not affiliated with Bible Chat or Book Vitals Inc\./);
  assert.equal(promo.match(/<title>([^<]*)/)[1], "Bible Chat Promo Code or Discount Code? Start Free Instead");
});

test("the Hallow and Glorify sections lead with the offer, carry one small disclosure line, and no cheaper-than-Bible-Chat claim", () => {
  for (const [h, title, rival] of [[hallow, HALLOW_H2, "Hallow"], [glorify, "Glorify promo code?", "Glorify"]]) {
    const s = section(h, title);
    assert.match(plain(s).trim(), /^Hallow promo code\? Peace Be Still is \$30 less a year\. Hallow does take codes\. You redeem one at hallow\.com\/redeem|^Glorify promo code\? Skip the code: Peace Be Still's free version stays free, with no trial to cancel/, `${title}: does not open with the offer`);
    const small = [...s.matchAll(/<p class="muted fine">([\s\S]*?)<\/p>/g)];
    assert.equal(small.length, 1, `${title}: one small line`);
    assert.match(plain(small[0][1]), new RegExp(rival === "Hallow" ? "We don't sell Hallow codes\\." : `We don't sell ${rival} codes and found none in its listing`));
    if (rival === "Hallow") assert.doesNotMatch(plain(s), /found none|found no code in/, "Hallow takes codes: the page may only say we found no public one");
    assert.match(plain(small[0][1]), new RegExp(`not affiliated with ${rival}`));
  }
});

test("wherever our free version is named it carries the 5-message limit AND the teen limit", () => {
  for (const [name, h] of [["promo page", promo], ["Hallow section", section(hallow, HALLOW_H2)], ["Glorify section", section(glorify, "Glorify promo code?")]]) {
    const mine = blocks(h).filter(ours);
    assert.ok(mine.length >= 1, `${name}: found no free-version sentence to check`);
    for (const b of mine) assert.ok(b.includes("up to 5 messages") && b.includes("ages 13 to 17: one AI answer a day"), `${name}: free without both limits: ${b.slice(0, 120)}`);
  }
  assert.equal(plain(FREE_LIMIT), LIMIT_PLAIN, "the shared limit string drifted from the approved wording");
  const desc = promo.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(desc, /up to 5 free Bible chat messages a day/, "free in the description without the daily limit");
});

test("the 988 care line and the not-affiliated line are on the page; nothing implies it replaces church", () => {
  const text = plain(promo);
  assert.match(text, /988/);
  assert.match(text, /We make Peace Be Still, so weigh our pick accordingly\. We are not affiliated with Bible Chat or Book Vitals Inc\./);
  assert.match(plain(promo.slice(promo.lastIndexOf('<footer'))), /988/, "care line missing from the footer");
  assert.doesNotMatch(text, /instead of (going to )?church|replace(s)? (your )?(church|pastor)|no need (for|to go to) church|skip church/i);
  for (const h of [hallow, glorify]) assert.match(plain(section(h, h === hallow ? HALLOW_H2 : "Glorify promo code?")), /Peace Be Still's yearly plan/);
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
  // the one "cheapest" allowed is the panel's heading about Bible Chat's own plans, never about us
  const text = plain(promo).replaceAll("The cheapest way to pay for Bible Chat", "");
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
  assert.match(plain(section(promo, "What if I want more chat?")), /With a paid plan: unlimited Bible chat\. Up to 50 messages a day that the AI service does not use to improve its AI\. After that, if you say yes, chat keeps going on free AI services that may use what you type, when they are available\. What you type in messages the paid AI service answers is not used to improve its AI\./);
});

test("every rival price is dated and linked to its own listing", () => {
  assert.equal(PROMO_READ, "19 Dec 2026");
  assert.ok(promo.includes(`href="${BIBLE_CHAT}"`), "Bible Chat listing not linked");
  // One honest check date on the Bible Chat promo page: nothing on it is dated earlier than its last read (19 Dec is the publish date).
  assert.match(plain(promo), /read 28 Dec 2026/);
  assert.deepEqual([...new Set(plain(promo).match(/\b\d{1,2} Dec 2026\b/g))].sort(), ["19 Dec 2026", "28 Dec 2026"]);
  for (const [h, title, host, read, day] of [[hallow, HALLOW_H2, "id1405323394", "28 Dec 2026", "2026-12-28"], [glorify, "Glorify promo code?", "id1490587079", "19 Dec 2026", "2026-12-19"]]) {
    const s = section(h, title);
    assert.ok(s.includes(`apps.apple.com/us/app/`) && s.includes(host), `${title}: listing link missing`);
    assert.ok(plain(s).includes(`read ${read}`), `${title}: the date is missing`);
    assert.match(plain(s), /App Store listing\s*\)\. Peace Be Still is not affiliated with \w+\. Prices change/, `${title}: the dated source line is missing`);
    assert.ok(plain(h).includes(`Updated ${read}`), `${title}: byline not refreshed`);
    assert.ok(h.includes(`"dateModified":"${day}"`), `${title}: dateModified`);
  }
  assert.match(plain(html("bible-chat-alternative/")), /Updated 28 Dec 2026/, "the comparison page's byline date was not refreshed");
  assert.match(plain(html("bible-chat-alternative/")), /checked 28 Dec 2026/, "the comparison page's checked date was not refreshed");
  const srcs = promo.slice(promo.indexOf("<h2>Sources</h2>"));
  assert.ok(srcs.includes(`href="${BIBLE_CHAT}"`), "Bible Chat listing missing from the Sources list");
  assert.match(html("bible-chat-alternative/"), /"dateModified":"2026-12-28"/);
});

test("the page links the comparison, the alternative page and the Hush Harbor page, and they exist", () => {
  for (const href of ["/bible-chat-alternative/", "/compare/peace-be-still-vs-bible-chat/", "/black-bible-chat/"]) {
    assert.ok(promo.includes(`href="${href}"`), `no link to ${href}`);
    assert.ok(existsSync(join(pub, href, "index.html")), `${href} does not exist`);
  }
  assert.doesNotMatch(plain(promo), /Black Bible Stories/);
});

test("the alternative page says on itself that we make one of the apps it compares", () => {
  const words = plain(html("bible-chat-alternative/"));
  assert.match(words, /We make Peace Be Still, so weigh our pick accordingly\./);
  assert.match(words, /We are not affiliated with Bible Chat or Book Vitals Inc\./);
});

// The search gaps of 23 Dec 2026 (final search review): a section per rival, the answer in the title, a way to this page.
const RIVALS = [
  ["Hallow", HALLOW_H2, "id1405323394", "/questions/hallow-app-cost/"],
  ["Haven", "Haven promo code? Start with a free chat of up to 5 messages a day here.", "id6503387382", "/questions/is-the-haven-bible-app-free/"],
  ["Creed", "Creed promo code? Start with a free chat of up to 5 messages a day here.", "id6747326744", "/questions/is-creed-bible-app-free/"],
];

test("the promo page has a Hallow, Haven and Creed section: not ours, not them, a dated listing and our page", () => {
  for (const [rival, h2, id, ours] of RIVALS) {
    const s = section(promo, h2);
    const words = plain(s).trim();
    assert.ok(words.startsWith(`${h2} We don't sell ${rival} codes. Peace Be Still is not affiliated with ${rival}.`), `${rival}: first line: ${words.slice(0, 160)}`);
    assert.ok(s.includes("apps.apple.com/us/app/") && s.includes(id), `${rival}: listing link`);
    assert.match(words, /read 28 Dec 2026/, `${rival}: read date`);
    assert.ok(s.includes(`href="${ours}"`), `${rival}: no link to ${ours}`);
    assert.ok(promo.slice(promo.indexOf("<h2>Sources</h2>")).includes(id), `${rival}: listing missing from Sources`);
  }
  assert.match(plain(section(promo, HALLOW_H2)), /Hallow: \$69\.99 a year\. Peace Be Still: \$39\.99 a year\. Hallow also has a free version\./);
  assert.match(plain(section(promo, RIVALS[1][1])), /“Access to Haven requires a paid subscription”/);
  assert.match(plain(section(promo, RIVALS[2][1])), /free users get limited access to AI chat and voice/);
});

test("the searched titles answer in the title itself", () => {
  const titles = {
    "questions/hallow-app-cost/": "Hallow Cost: $69.99 a Year or $9.99 a Month",
    "questions/is-creed-bible-app-free/": "Is Creed Free? Partly. The Rest Is $9.99 to $69.99",
    "questions/is-the-haven-bible-app-free/": "Is the Haven Bible App Free? No: $4.99 to $19.99",
    "questions/how-to-cancel-haven-subscription/": "How to Cancel Haven on iPhone and Android",
    "bible-chat-alternative/": "Bible Chat Alternative: No Trial, No Weekly Plan",
  };
  for (const [rel, title] of Object.entries(titles)) assert.equal(html(rel).match(/<title>([^<]*)/)[1], title, rel);
});

test("the four rival price pages were re-read on 23 Dec and no longer state a price the listing dropped", () => {
  for (const rel of ["hallow-app-cost", "is-creed-bible-app-free", "is-the-haven-bible-app-free"]) {
    const h = html(`questions/${rel}/`);
    assert.match(plain(h), /Updated 28 Dec 2026/, `${rel}: byline`); // Hallow, Creed and Haven re-read 28 Dec
    assert.doesNotMatch(h, /[Cc]hecked 18 Nov 2026/, `${rel}: a November check date is left`);
  }
  assert.doesNotMatch(html("questions/hallow-app-cost/"), /10\.99/, "Hallow's listing no longer shows $10.99");
});

test("the rival pages link the promo page, and the home page links the pages search should find", () => {
  for (const rel of ["hallow-app-cost", "is-creed-bible-app-free", "is-the-haven-bible-app-free"]) {
    assert.ok(html(`questions/${rel}/`).includes(`href="/${PROMO}"`), `${rel}: no link to the promo page`);
  }
  assert.ok(html("bible-chat-alternative/").includes(`href="/${PROMO}"`), "alternative page: no link");
  const home = readFileSync(join(pub, "index.html"), "utf8");
  for (const href of ["/bible-chat-promo-code/", "/questions/hallow-app-cost/", "/questions/is-the-haven-bible-app-free/", "/questions/psalms-for-sleep/", "/es/chat-biblico-gratis/"]) {
    assert.ok(home.includes(`href="${href}"`), `home: no link to ${href}`);
    assert.ok(existsSync(join(pub, href, "index.html")), `${href} does not exist`);
  }
});

test("one Hallow price page: the free question is answered there and the old address redirects to it", async () => {
  const { MOVED } = await import("../src/app.js");
  assert.equal(MOVED["/questions/is-hallow-app-free/"], "/questions/hallow-app-cost/");
  assert.ok(!existsSync(join(pub, "questions/is-hallow-app-free/index.html")), "the merged page is still served");
  const h = plain(html("questions/hallow-app-cost/"));
  assert.match(h, /Is Hallow free\?/);
  assert.match(h, /9-day Intro Prayer Challenge for free/);
  assert.match(h, /Does Hallow have a free trial\?/);
  assert.doesNotMatch(readFileSync(join(pub, "sitemap.xml"), "utf8"), /is-hallow-app-free/);
});

test("competitor pages carry their own facts and link the shared answers instead of repeating them", () => {
  const pages = ["hallow-app-cost", "hallow-app-review", "is-creed-bible-app-free", "is-the-haven-bible-app-free", "haven-bible-chat", "glorify-app-reviews", "is-duomo-bible-app-free"];
  for (const rel of pages) {
    const h = html(`questions/${rel}/`);
    assert.doesNotMatch(h, /<h2>(Is there a Bible app with no free trial\?|Which Bible apps are free with no ads\?)<\/h2>/, `${rel}: a repeated question`);
    assert.doesNotMatch(h, /Subscriptions › the app › Cancel/, `${rel}: the cancel steps are copied here`);
    assert.ok(h.includes('href="/free-bible-chat/"'), `${rel}: no link to the free answer`);
    assert.ok(h.includes('href="/questions/how-to-cancel-bible-app-subscription/"'), `${rel}: no link to the cancel steps`);
    assert.match(plain(h), /\$7\.99 a month/, `${rel}: the offer is gone`);
  }
  for (const [rel, dev] of [["is-creed-bible-app-free", "Lemon Tree Labs"], ["is-the-haven-bible-app-free", "E12 Holdings"]]) {
    const h = plain(html(`questions/${rel}/`));
    assert.match(h, new RegExp(`Developer\\s*${dev}`), `${rel}: developer`);
    assert.match(h, /checked 28 Dec 2026/, `${rel}: no date on the facts`);
  }
  assert.doesNotMatch(html("questions/haven-bible-chat/"), /English only|12\+/, "stale Haven facts");
});

// The live check of 28 Dec 2026 (skill promo-code-hack): a table, a store button right under it, the
// not-affiliated line above it, and "referral code" answered on the promo page.
const TABLE_PAGES = ["bible-chat-promo-code/", "compare/peace-be-still-vs-bible-chat/", "bible-chat-alternative/", "free-bible-chat/"];
const rows = (h) => [...h.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => plain(m[0]));

test("each Bible Chat page has one comparison table with a download button right under it and 'not affiliated' above it", () => {
  for (const rel of TABLE_PAGES) {
    const h = html(rel);
    assert.equal(h.split("<table").length - 1, 1, `${rel}: it needs exactly one comparison table`);
    const at = h.indexOf("<table");
    assert.match(plain(h.slice(h.indexOf("<main"), at)), /not affiliated/i, `${rel}: no not-affiliated line above the table`);
    const under = h.slice(h.indexOf("</table>"));
    const button = under.indexOf("/api/go/app-store");
    assert.ok(button > 0, `${rel}: no store button under the table`);
    const between = under.slice(0, button);
    assert.doesNotMatch(between, /<h2(?![^>]*id="signup-)/, `${rel}: another section sits between the table and the store button`);
    assert.ok(plain(between).length < 700, `${rel}: too much text between the table and the store button`);
  }
});

test("the promo page's own table is not a copy of the compare page's, and it answers 'referral code'", () => {
  const theirs = new Set(rows(html("compare/peace-be-still-vs-bible-chat/")).slice(1));
  assert.deepEqual(rows(promo).slice(1).filter((r) => theirs.has(r)), [], "rows copied from the compare page");
  assert.match(plain(promo), /referral code/i);
});

// PR 368 review: Bible Chat's listing says "weekly plan at $4.99 or opt for extended plans".
test("no page says Bible Chat's trial leads to the weekly plan only", () => {
  let read = 0;
  for (const rel of [...TABLE_PAGES, "questions/how-to-cancel-bible-chat-subscription/"]) {
    const text = plain(html(rel));
    for (const [said] of text.matchAll(/7[- ]days?\b[^$”]{0,80}\$4\.99(?:(?!\. ).){0,80}/g)) {
      read += 1;
      assert.match(said, /extended|longer/i, `${rel}: ${said}`);
    }
    assert.doesNotMatch(text, /\$4\.99 after (its|the) trial/i, rel);
  }
  assert.ok(read >= 4, `only ${read} trial sentences were read`);
});
