// Every page meant to be found asks twice: right after its answer and at its end (her ask 25 Dec 2026).
// Reads every built page the sitemap names, so a page that loses its ask, or a rival's store link that
// gets ahead of our button, turns this red. Contact and legal pages never carry a sales ask.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LINES, askLine, topicOf } from "../content/ask.mjs";
import { langOf, sourceOf, topSource } from "../content/parts.mjs";
import { doorOf } from "../scripts/apply-cta.mjs";

const PUB = new URL("../public/", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, PUB), "utf8");
/** Listed by path, each with its reason. */
const NO_ASK = {
  "support.html": "contact page",
  "es/soporte.html": "contact page",
  "privacy.html": "privacy policy",
  "terms.html": "terms",
  "disclaimer.html": "disclaimer",
  "404.html": "error page",
  "es/aviso.html": "disclaimer",
  "es/privacidad.html": "privacy policy",
  "es/terminos.html": "terms",
  "ko/privacy/index.html": "privacy policy",
  "zh/privacy/index.html": "privacy policy",
};
const fileOf = (url) => {
  const path = new URL(url).pathname.replace(/^\//, "");
  if (!path) return "index.html";
  if (path.endsWith("/")) return `${path}index.html`;
  return `${path}.html`;
};
const sitemapPages = () => [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => fileOf(m[1]));
const block = (html, name) => html.match(new RegExp(`<!-- ${name}:start(?: \\w+)? -->[\\s\\S]*?<!-- ${name}:end -->`))?.[0] || "";
const goLinks = (html) => [...html.matchAll(/href="(\/api\/go\/[^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const ct = (href) => new URL(href, "https://peacebestillapp.com").searchParams.get("ct");
const found = () => sitemapPages().filter((rel) => !NO_ASK[rel]).map((rel) => ({ rel, html: read(rel) }));

test("every page in the sitemap asks right after its answer and again at its end, ahead of any other app's store link", () => {
  const pages = found();
  assert.ok(pages.length >= 200, `only ${pages.length} pages read from the sitemap`);
  for (const { rel, html } of pages) {
    const hero = block(html, "hero-cta");
    const top = hero || block(html, "signup");
    assert.ok(goLinks(top).length, `${rel}: no store button in a top ask`);
    assert.ok(goLinks(block(html, "cta")).length, `${rel}: no store button in the end ask`);
    const at = html.indexOf(top), end = html.indexOf("<!-- cta:start -->");
    assert.ok(at < end, `${rel}: the top ask is not above the end ask`);
    const answer = html.search(/<p class="(?:lead|direct-answer)"/);
    // A sign-up page's own top block and a home page's hero note are designed above the lead.
    if (hero && topicOf(rel, doorOf(html))) assert.ok(answer >= 0 && answer < at, `${rel}: the ask is above the page's answer`);
    const other = html.search(/href="https:\/\/(?:apps\.apple\.com|play\.google\.com)\//);
    const otherInBody = html.slice(html.indexOf("<main")).search(/<a [^>]*href="https:\/\/(?:apps\.apple\.com|play\.google\.com)\//);
    if (other >= 0 && otherInBody >= 0) assert.ok(at < html.indexOf("<main") + otherInBody, `${rel}: another app's store link comes before our button`);
  }
});

test("the top ask says what this reader gets, in the page's language, under its own campaign name", () => {
  const lines = new Set(), langs = new Set();
  for (const { rel, html } of found()) {
    const hero = block(html, "hero-cta");
    if (!hero) continue;
    const lang = langOf(html), door = doorOf(html), line = askLine(lang, rel, door);
    for (const href of goLinks(hero)) { assert.match(ct(href), /^top-/, `${rel}: the top ask is not counted apart from the end ask`); assert.equal(ct(href), topSource(sourceOf(rel)), `${rel}: top ask campaign`); }
    for (const href of goLinks(block(html, "cta"))) assert.equal(ct(href), sourceOf(rel), `${rel}: end ask campaign`);
    if (!line) continue;
    assert.ok(hero.includes(`<b>${line}</b>`), `${rel}: the top ask does not say its topic line`);
    assert.ok(block(html, "cta").includes(`<strong>${line}</strong>`), `${rel}: the end ask does not say its topic line`);
    if (lang !== "en") assert.notEqual(line, askLine("en", rel, door), `${rel}: an English line on a ${lang} page`);
    lines.add(line);
    langs.add(lang);
  }
  assert.ok(lines.size >= 12, `only ${lines.size} different lines: one generic line everywhere is not an ask`);
  assert.deepEqual([...langs].sort(), ["en", "es", "ko", "zh-Hans"]);
});

test("contact, legal and error pages carry no sales ask", () => {
  for (const [rel, why] of Object.entries(NO_ASK)) assert.deepEqual(goLinks(read(rel)), [], `${rel} (${why}) carries a store button`);
});

test("the topic comes from the page and its door, and mindset pages are never given a faith line", () => {
  assert.equal(topicOf("questions/psalms-for-sleep/index.html", "faith"), "sleep");
  assert.equal(topicOf("questions/affirmations-for-sleep/index.html", "mindset"), "mindsetNight");
  assert.equal(topicOf("questions/how-to-cancel-calm-subscription/index.html", "neutral"), "cost");
  assert.equal(topicOf("bible-app-for-teens/index.html", "faith"), "teen");
  assert.equal(topicOf("index.html", "neutral"), null);
  assert.equal(topicOf("questions/index.html", "neutral"), null);
  for (const [lang, lines] of Object.entries(LINES)) {
    for (const topic of ["mindsetNight", "journal", "mindset"]) {
      assert.doesNotMatch(lines[topic], /Bible|Biblia|Psalm|salmo|God|Dios|pray|Scripture|성경|시편|圣经|聖經|诗篇|詩篇/, `${lang} ${topic}`);
    }
  }
});

test("every top campaign name fits Apple's 40 bytes and no two pages share one", () => {
  const names = new Map();
  for (const source of JSON.parse(readFileSync(new URL("../config/campaigns.json", import.meta.url), "utf8")).filter((c) => !c.startsWith("top-"))) {
    const name = topSource(source);
    assert.ok(Buffer.byteLength(name) <= 40, `${name}: ${Buffer.byteLength(name)} bytes`);
    assert.ok(!names.has(name), `${source} and ${names.get(name)} share ${name}`);
    names.set(name, source);
  }
  assert.ok(names.size >= 200, `only ${names.size} names read`);
  assert.equal(topSource("a".repeat(36)).length, 40);
  assert.notEqual(topSource(`${"a".repeat(50)}-one`), topSource(`${"a".repeat(50)}-two`));
});

test("localized questions with an untranslated topic use the local reading ask", () => {
  for (const lang of ["ko", "zh-Hans", "zh-Hant"]) {
    for (const slug of ["bible-app-for-teens", "black-bible-app", "was-samson-black"]) {
      assert.equal(askLine(lang, `questions/${slug}`), LINES[lang].reading);
    }
  }
});
