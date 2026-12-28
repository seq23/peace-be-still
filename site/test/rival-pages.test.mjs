// The pages that name other apps (site/content/blitz-apps.mjs) must each read as their own page:
// search engines drop near-copies (24 Dec 2026). Reads the built HTML, as a person gets it.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { APPS } from "../content/blitz-apps.mjs";
import { facts } from "../content/parts.mjs";
import { extractHtmlText } from "../../scripts/lib/html-text.mjs";

const html = (path) => readFileSync(new URL(`../public${path}index.html`, import.meta.url), "utf8");
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
// Sentences and table cells of the page body, in reading order. Very short cells ("No trial") are skipped.
// The parser drops script and style bodies; each block's closing tag first becomes a line break.
const sentences = (path) =>
  extractHtmlText(
    // The page frame's own "short answer" heading is on every page by design: it is not a page's copy.
    (html(path).match(/<main[\s\S]*?<\/main>/) || [""])[0].replace("<h2>What is the short answer?</h2>", "").replace(/<\/(p|li|h1|h2|h3|td|th|summary|div|a|dd|dt)>/g, "\n"),
    { tagJoiner: " " },
  )
    .split(/\n|(?<=[.?!])\s+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 12);

const paths = APPS.map((p) => p.path);

test("no two rival pages share a block of more than two sentences", () => {
  assert.ok(paths.length >= 12, `only ${paths.length} rival pages listed`);
  const all = paths.map((p) => [p, sentences(p)]);
  const shared = [];
  for (const [p, a] of all) assert.ok(a.length > 30, `${p}: only ${a.length} sentences read`);
  for (let i = 0; i < all.length; i++) {
    const runs = new Set();
    const a = all[i][1];
    for (let x = 0; x + 2 < a.length; x++) runs.add(a.slice(x, x + 3).join(" | "));
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j][1];
      for (let y = 0; y + 2 < b.length; y++) {
        const run = b.slice(y, y + 3).join(" | ");
        if (runs.has(run)) shared.push(`${all[i][0]} and ${all[j][0]}: ${run}`);
      }
    }
  }
  assert.deepEqual(shared, []);
});

test("every rival page's sales box and our table row show the price the app charges", () => {
  const { monthly, yearly } = facts();
  let rows = 0;
  for (const path of paths) {
    const h = html(path);
    const box = h.match(/<aside class="pick"[\s\S]*?<\/aside>/);
    assert.ok(box, `${path}: no sales box`);
    assert.ok(text(box[0]).includes(yearly), `${path}: sales box has no ${yearly}`);
    for (const [row] of h.matchAll(/<tr><td>Peace Be Still<\/td>[\s\S]*?<\/tr>/g)) {
      // the arithmetic table on the Hallow cost page is a year's total, not the price list
      if (!row.includes("No trial")) continue;
      rows++;
      assert.ok(text(row).includes(`${monthly} a month or ${yearly} a year`), `${path}: ${text(row)}`);
    }
  }
  assert.ok(rows >= 3, `only ${rows} of our rows read`);
});

// The review of #366 (28 Dec 2026): three check dates on one page, one rival's phone-only claim its own
// site contradicts, another app's subtitle, and a student price below ours left unsaid.
test("a rival page shows one check date, and the facts the review corrected stay", () => {
  for (const path of ["/questions/is-creed-bible-app-free/", "/questions/is-the-haven-bible-app-free/", "/questions/haven-bible-chat/"]) {
    const main = html(path).match(/<main[\s\S]*?<\/main>/)[0];
    // An app release date ("dated 10 Dec 2026") and the page publish date are not check dates.
    const dates = text(main).replace(/(dated|Published) \d{1,2} \w{3} 2026/g, "").match(/\d{1,2} (?:Nov|Dec) 2026/g) || [];
    assert.ok(dates.length >= 3, `${path}: only ${dates.length} dates read`);
    assert.deepEqual([...new Set(dates)], ["28 Dec 2026"], path);
  }
  const haven = text(html("/questions/haven-bible-chat/"));
  assert.doesNotMatch(haven, /is an iPhone app/);
  assert.match(haven, /Daily Guidance, Study &amp; Prayer/);
  assert.match(haven, /Daily verses and verse citations, per its listing/);
  assert.doesNotMatch(haven, /Not described in the listing/);
  assert.match(text(html("/questions/hallow-app-cost/")), /50% discount, about \$35 on the \$69\.99 yearly price, below our/);
});

test("every English page's footer links the rival pages of its own door", () => {
  const foot = (rel) => readFileSync(new URL(`../public/${rel}`, import.meta.url), "utf8").match(/<footer[\s\S]*?<\/footer>/)[0];
  const links = (rel) => [...foot(rel).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const faith = ["/bible-chat-promo-code/", "/bible-chat-alternative/"], mind = ["/stella-promo-code/", "/compare/manifestation-apps/"];
  for (const rel of ["index.html", "questions/index.html", "about.html"]) for (const href of [...faith, ...mind]) assert.ok(links(rel).includes(href), `${rel}: no footer link to ${href}`);
  for (const href of mind) assert.ok(links("mindset/index.html").includes(href), `the Mindset hub does not link ${href}`);
  for (const href of faith) assert.ok(!links("mindset/index.html").includes(href), `the Mindset hub links ${href}`);
  for (const href of [...faith, ...mind]) assert.ok(readFileSync(new URL(`../public${href}index.html`, import.meta.url), "utf8"), `${href} is not a page`);
});

test("the pages Google already lists link the promo pages in their own body, not only the footer", () => {
  const body = (rel) => readFileSync(new URL(`../public/${rel}`, import.meta.url), "utf8").replace(/<footer[\s\S]*?<\/footer>/, "");
  for (const [rel, href] of [["index.html", "/stella-promo-code/"], ["index.html", "/bible-chat-promo-code/"], ["questions/is-duomo-bible-app-free/index.html", "/bible-chat-promo-code/"],
    ["ai-bible/index.html", "/bible-chat-promo-code/"], ["christian-ai/index.html", "/bible-chat-promo-code/"]]) assert.ok(body(rel).includes(`href="${href}"`), `${rel}: no link to ${href}`);
});

test("every indexed English page links its door's rival pages in the footer; the crisis, legal and country pages link none", () => {
  const root = new URL("../public/", import.meta.url), none = /^(crisis|privacy|terms|disclaimer)\.html$|^(hk|kr|sg|tw)\/en\//;
  const pages = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith(".html"));
  const rivals = ["/bible-chat-promo-code/", "/bible-chat-alternative/", "/stella-promo-code/", "/compare/manifestation-apps/"];
  let linked = 0, bare = 0;
  for (const rel of pages) {
    const page = readFileSync(new URL(rel, root), "utf8"), foot = page.match(/<footer class="site-foot"[\s\S]*?<\/footer>/)?.[0];
    if (!foot || !/<html[^>]* lang="en/.test(page) || (!none.test(rel) && /<meta name="robots"[^>]*noindex/.test(page))) continue;
    const has = rivals.filter((href) => foot.includes(`href="${href}"`));
    if (none.test(rel)) { assert.deepEqual(has, [], `${rel} links a rival page`); bare++; }
    else { assert.ok(has.length >= 2, `${rel}: its footer links ${has.length} rival pages`); linked++; }
  }
  assert.ok(linked >= 100 && bare >= 8, `read ${linked} linked and ${bare} bare pages`);
});
