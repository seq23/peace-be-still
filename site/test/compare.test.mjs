// The "vs" pages (site/content/compare.mjs): every Peace Be Still price and count comes from facts(), never
// typed; every fact about the other app is one of CLAIMS, shown with its own source link and the day it was read.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparePages, pageFacts, CLAIMS, BIBLE_SHORTS_CLAIMS } from "../content/compare.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const SRC = readFileSync(new URL("../content/compare.mjs", import.meta.url), "utf8");
const real = pageFacts();
const pages = comparePages();
const built = (p) => readFileSync(`${PUB}${p.path.replace(/^\//, "")}index.html`, "utf8");
const words = (p) => JSON.stringify(p);
const money = (s) => [...String(s).matchAll(/\$\d[\d,]*(?:\.\d\d)?/g)].map((m) => m[0]);
const claimsFor = (p) => (p.path.includes("bible-shorts") ? BIBLE_SHORTS_CLAIMS : CLAIMS);
const rivalFor = (p) => (p.path.includes("bible-shorts") ? "Bible Shorts" : "Bible Chat");

test("the vs pages exist and are built", () => {
  assert.ok(pages.length >= 2);
  for (const p of pages) assert.match(built(p), /<h1>Peace Be Still vs /);
});

test("our prices and counts come from facts(): made-up facts show up, the real ones vanish", () => {
  const fake = { free: 97, paid: 431, monthly: "$1.23", yearly: "$45.67", teenDaily: real.teenDaily };
  for (const p of comparePages(fake)) {
    const w = words(p);
    for (const v of [fake.monthly, fake.yearly, `up to ${fake.free} messages`]) assert.ok(w.includes(v), `${p.path}: ${v} from facts() is missing`);
    for (const v of [real.monthly, real.yearly]) assert.ok(!w.includes(v), `${p.path}: ${v} is typed in, not read from facts()`);
    assert.doesNotMatch(w, new RegExp(`\\b${real.free} messages`), `${p.path}: the free count is typed in`);
  }
  // And the source file never types them, so a hand edit cannot slip past a rebuild.
  for (const v of [real.monthly, real.yearly]) assert.ok(!SRC.includes(v), `compare.mjs types ${v}`);
  assert.doesNotMatch(SRC, new RegExp(`\\b(?:${real.free}|${real.paid}) (?:private )?messages`), "compare.mjs types a message count");
});

test("every dollar amount on the built page is ours from facts(), or the rival's own from CLAIMS", () => {
  for (const p of pages) {
    const theirs = new Set(claimsFor(p).flatMap((c) => money(c.quote || c.summary)));
    const html = built(p);
    const w = words(p);
    // The one figure worked out from a claim (a year of its weekly plan) is checked against that claim.
    const weekly = Number([...theirs].find((m) => w.includes(`${m} a week, a year comes to`))?.slice(1));
    const allowed = new Set([real.monthly, real.yearly, ...theirs, `$${(weekly * 52).toFixed(2)}`]);
    const stray = money(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")).filter((m) => !allowed.has(m));
    assert.deepEqual([...new Set(stray)], [], `${p.path}: amounts from neither facts() nor CLAIMS`);
    assert.ok(html.includes(real.monthly) && html.includes(real.yearly), `${p.path}: our prices are missing`);
  }
});

test("every rival claim is on its page with its source link and its checked date", () => {
  const dated = /^\d{1,2} [A-Z][a-z]{2} 20\d\d$/;
  for (const p of pages) {
    const html = built(p).replace(/&amp;/g, "&");
    for (const c of claimsFor(p)) {
      assert.match(c.checked, dated, `${c.id}: no checked date`);
      assert.match(c.url, /^https:\/\//, `${c.id}: no source URL`);
      const text = c.quote || c.summary;
      const at = html.indexOf(text);
      assert.ok(at >= 0, `${p.path}: claim ${c.id} is not on the page`);
      const tail = html.slice(at + text.length, at + text.length + 400);
      assert.ok(tail.includes(`href="${c.url}"`) && tail.includes(`checked ${c.checked}`), `${p.path}: claim ${c.id} has no source link and date right after it`);
      if (c.quote) assert.ok(html.slice(at - 3, at).endsWith("<q>"), `${p.path}: quote ${c.id} is not marked as a quote`);
    }
  }
});

test("no logo or implied link: names belong to their owners, nothing but our own images", () => {
  for (const p of pages) {
    const html = built(p);
    assert.match(html, /belong to their owners/);
    assert.match(html, new RegExp(`is not affiliated with ${rivalFor(p)}`));
    for (const m of html.matchAll(/<img\b[^>]*src="([^"]+)"/g)) assert.match(m[1], /^\/(brand|icon)/, `${p.path}: an image from outside the site (${m[1]})`);
    for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/(?!peacebestillapp\.com)[^"]+)"[^>]*>/g)) assert.match(m[0], /rel="nofollow noopener"/, `${p.path}: a followed outside link (${m[1]})`);
  }
});
