// The country download pages (site/content/countries.mjs; her ask 29 Nov 2026): South Korea, Taiwan, Hong Kong and
// Singapore, each in English and its own language, each with both stores above the fold and in the CTA block, each
// badge opening that country's storefront, each pair linked by hreflang; and no page anywhere still says the app is
// English and Spanish only, or that only the App Store has Korean or Chinese screens (1.0.1 is on both stores).
// The doors on these pages are checked in site/test/mindset.test.mjs, their verses in site/test/scripture.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { facts, storeConfig } from "../content/parts.mjs";
import { goTarget } from "../src/app.js";
import * as COUNTRIES from "../content/countries.mjs";

const pub = new URL("../public/", import.meta.url).pathname;
const root = new URL("../../", import.meta.url).pathname;
const read = (rel) => readFileSync(join(pub, rel), "utf8");
// Written out here, not read from STOREFRONTS: [html lang, App Store country, Play hl, Play gl, twin].
const PAGES = {
  "kr/index.html": ["ko-KR", "kr", "ko", "KR", "kr/en/index.html"],
  "kr/en/index.html": ["en-KR", "kr", "en", "KR", "kr/index.html"],
  "tw/index.html": ["zh-Hant-TW", "tw", "zh-TW", "TW", "tw/en/index.html"],
  "tw/en/index.html": ["en-TW", "tw", "en", "TW", "tw/index.html"],
  "hk/index.html": ["zh-Hant-HK", "hk", "zh-HK", "HK", "hk/en/index.html"],
  "hk/en/index.html": ["en-HK", "hk", "en", "HK", "hk/index.html"],
  "sg/index.html": ["zh-Hans-SG", "sg", "zh-CN", "SG", "sg/en/index.html"],
  "sg/en/index.html": ["en-SG", "sg", "en", "SG", "sg/index.html"],
};
const urlOf = (rel) => `https://peacebestillapp.com/${rel.replace(/index\.html$/, "")}`;
const badges = (block) => [...String(block).matchAll(/class="store-badge" href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

/** What is wrong with one country page's download blocks: both stores in the hero and in #get-the-app, the hero
 *  before the doors, and every badge landing on that country's storefront in the page's language. */
export function downloadIssues(rel, html, [, cc, hl, gl], store = storeConfig()) {
  const bad = [];
  const hero = html.match(/<!-- hero-cta:start -->[\s\S]*?<!-- hero-cta:end -->/)?.[0];
  const cta = html.match(/<!-- cta:start -->[\s\S]*?<!-- cta:end -->/)?.[0];
  if (!cta || !/id="get-the-app"/.test(cta)) bad.push(`${rel}: no #get-the-app download block`);
  if (!hero) bad.push(`${rel}: no download in the hero`);
  else if (html.indexOf(hero) > html.indexOf("<!-- door:faith -->")) bad.push(`${rel}: the hero download comes after the doors`);
  for (const [name, block] of [["hero", hero], ["CTA", cta]]) {
    const hs = badges(block);
    const ios = hs.filter((h) => h.startsWith("/api/go/app-store")), play = hs.filter((h) => h.startsWith("/api/go/google-play"));
    if (ios.length !== 1 || play.length !== 1) { bad.push(`${rel}: the ${name} needs one App Store and one Google Play badge (has ${ios.length} and ${play.length})`); continue; }
    const to = (h) => goTarget(new URL(h, "https://peacebestillapp.com"), store).location;
    if (!to(ios[0]).startsWith(`https://apps.apple.com/${cc}/app/`)) bad.push(`${rel}: the ${name} App Store badge opens ${to(ios[0])}, not the ${cc} storefront`);
    const q = new URL(to(play[0])).searchParams;
    if (q.get("hl") !== hl || q.get("gl") !== gl) bad.push(`${rel}: the ${name} Google Play badge opens ${to(play[0])}, not hl=${hl}&gl=${gl}`);
  }
  return bad;
}

const untag = (h) => { let s = String(h), t; do { t = s; s = s.replace(/<[^>]*>/g, ""); } while (s !== t); return s.replace(/[<>]/g, ""); };

test("a planted wrong storefront, a missing store and a missing download block are caught", () => {
  const good = read("kr/index.html");
  assert.deepEqual(downloadIssues("kr/index.html", good, PAGES["kr/index.html"]), []);
  assert.ok(downloadIssues("kr/index.html", good.replaceAll("sf=kr-ko", "sf=tw-zh"), PAGES["kr/index.html"]).some((x) => x.includes("not the kr storefront")));
  assert.ok(downloadIssues("kr/index.html", good.replaceAll("sf=kr-ko", ""), PAGES["kr/index.html"]).some((x) => x.includes("not the kr storefront")));
  assert.ok(downloadIssues("kr/index.html", good.replace(/<li><a class="store-badge" href="\/api\/go\/google-play[^<]*<img[^>]*><\/a><\/li>/, ""), PAGES["kr/index.html"]).some((x) => x.includes("one App Store and one Google Play")));
  assert.ok(downloadIssues("kr/index.html", good.replace(/<!-- cta:start -->[\s\S]*?<!-- cta:end -->/, ""), PAGES["kr/index.html"]).some((x) => x.includes("no #get-the-app")));
});

test("all eight country pages are built, with both stores above the doors and in #get-the-app, each badge on its own storefront", () => {
  const store = storeConfig();
  assert.ok(store.app_store_url && store.play_url, "both stores are live in store.json");
  for (const [rel, want] of Object.entries(PAGES)) {
    assert.ok(existsSync(join(pub, rel)), `${rel} is not built`);
    const html = read(rel);
    assert.equal(html.match(/<html lang="([^"]+)"/)?.[1], want[0], `${rel}: html lang`);
    assert.deepEqual(downloadIssues(rel, html, want, store), []);
  }
});

// The four English country pages are hidden from search (noindex), not removed. A hidden page is not offered
// to search as anyone's other language, so neither side of a pair names alternates.
test("the four English country pages are noindex and out of the sitemap; the local ones stay, with no hreflang to a hidden page", () => {
  const sitemap = readFileSync(join(pub, "sitemap.xml"), "utf8");
  const hidden = Object.keys(PAGES).filter((rel) => PAGES[rel][0].startsWith("en-"));
  assert.equal(hidden.length, 4);
  for (const rel of Object.keys(PAGES)) {
    const html = read(rel);
    const en = hidden.includes(rel);
    assert.equal(/<meta name="robots" content="noindex">/.test(html), en, rel);
    assert.equal(sitemap.includes(`<loc>${urlOf(rel)}</loc>`), !en, `${rel} in the sitemap`);
    assert.doesNotMatch(html, /hreflang="(?:en-|x-default)[^"]*"[^>]*href="[^"]*\/(?:kr|tw|hk|sg)\//, rel);
    assert.doesNotMatch(html, /<link rel="alternate" hreflang=/, rel);
  }
});

test("prices on the country pages come from the app's settings, and each says the store shows the local price", () => {
  const F = facts();
  for (const rel of Object.keys(PAGES)) {
    const t = read(rel).replace(/<[^>]+>/g, " ");
    assert.ok(t.includes(F.monthly) && t.includes(F.yearly), `${rel}: no ${F.monthly} / ${F.yearly}`);
    const amounts = [...new Set(t.match(/\$\d+(?:\.\d+)?/g))].sort();
    assert.deepEqual(amounts, [F.monthly, F.yearly].sort(), `${rel}: a price not from facts()`);
    assert.match(t, /원화|新台幣|港幣|新元|the price in (?:South Korea|Taiwan|Hong Kong|Singapore)/, `${rel}: does not say the store shows the local price`);
  }
});

// The old claims (true before 1.0.1 reached both stores on 29 Nov 2026): the app is English and Spanish only, has
// no Korean or Chinese screens, or only the App Store version has them; or the Korean dawn journey is still to come.
export const STALE = /앱은 (?:아직 |지금 )?영어와 스페인어|앱 화면과 낭독은 영어와 스페인어|한국어 화면[^.。]{0,12}아직|앱은 아직 아니에요|App Store의 최신 버전|App Store 최신 버전|2027년 1월 (?:공개|을 목표)|应用(?:现在)?是英文和西班牙文|中文界面(?:和中文经文)?还没有|应用还没有[。，]|App Store 上的最新版本|应用里现在还没有中文|is (?:only )?in English and Spanish(?! only for)|app is English and Spanish|English and Spanish only, app|no Korean (?:screens|app)|no Chinese (?:screens|app)/;
test("no page, llms file or store listing still says the app is English and Spanish only, or Korean/Chinese only on the App Store", () => {
  assert.ok(STALE.test("지금 앱은 영어와 스페인어로 되어 있고") && STALE.test("应用现在是英文和西班牙文的") && STALE.test("App Store의 최신 버전은 휴대폰 언어가"));
  assert.ok(!STALE.test("밤 세션 음성은 지금 영어와 스페인어로만 나와요") && !STALE.test("夜间音频只有英文和西班牙文"), "the audio line is still true");
  const files = [];
  const walk = (d, ok) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, ok); else if (ok(f)) files.push(p); } };
  walk(pub, (f) => /\.(html|txt)$/.test(f));
  walk(join(root, "store"), (f) => /\.md$/.test(f));
  walk(join(root, "site/content"), (f) => /\.mjs$/.test(f));
  assert.ok(files.length > 250, `only ${files.length} files read`);
  const hits = files.map((p) => [p.slice(root.length), untag(readFileSync(p, "utf8")).match(STALE)?.[0]]).filter(([, m]) => m);
  assert.deepEqual(hits, []);
});

test("llms.txt lists every country page once, under its own title, so an AI reader can send a reader in Seoul or Taipei to the right page", () => {
  const { SPEC: spec } = COUNTRIES;
  const llms = read("llms.txt");
  const block = /<!-- countries:start -->([\s\S]*?)<!-- countries:end -->/.exec(llms)?.[1] ?? "";
  for (const s of spec) {
    const url = `https://peacebestillapp.com${s.path}`;
    const lines = block.split("\n").filter((l) => l.endsWith(`](${url})`));
    assert.equal(lines.length, 1, `${s.path} is listed ${lines.length} times`);
    const title = /<title>([^<]+)<\/title>/.exec(read(`${s.path.slice(1)}index.html`))?.[1];
    assert.ok(title && lines[0].startsWith(`- [${title}]`), `${s.path} is listed under its page's own title`);
  }
  assert.equal(block.trim().split("\n").length, spec.length, "nothing else in the block");
});
