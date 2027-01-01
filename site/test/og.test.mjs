// The share pictures say what store.json says (23 Nov 2026: the App Store went live and the pictures
// still said "coming soon"). og-render draws them from {{stores.line}}; this fails when store.json
// moved on and nobody ran `npm run og:render`, or a picture was swapped by hand.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { storeConfig, storeState } from "../content/parts.mjs";
import { PICTURE_ALT } from "../content/link-pictures.mjs";
import { LOCK, OG, PUB, SRC, ogLine, sha } from "../scripts/og-render.mjs";

test("every share picture was drawn in today's store state, from the one store line", () => {
  const lock = JSON.parse(readFileSync(LOCK, "utf8"));
  const store = storeConfig();
  assert.equal(lock.state, storeState(store), "store.json changed: run npm run og:render");
  assert.equal(Object.keys(lock.pictures).length, OG.length);
  for (const o of OG) {
    const pic = lock.pictures[o.file];
    assert.ok(pic, `${o.file}: not in the lock`);
    assert.equal(pic.line, ogLine(o.lang, store), `${o.file}: drawn with an old store line`);
    assert.equal(pic.sha256, sha(join(PUB, o.file)), `${o.file}: not the picture og-render drew`);
    // The source holds the token, never a hand-typed launch line.
    const src = readFileSync(join(SRC, o.src), "utf8");
    assert.match(src, /\{\{stores\.line\}\}/, o.src);
    assert.doesNotMatch(src, /coming soon|muy pronto|即将|곧 /i, o.src);
  }
});

// Every built page with the picture names it carries anywhere: og:image, twitter:image and the page data,
// whatever order a tag's attributes are written in (the Search Loop engine writes content first).
const PAGES = readdirSync(PUB, { recursive: true }).filter((f) => f.endsWith(".html")).map((f) => {
  const html = readFileSync(join(PUB, f), "utf8");
  return { f, html, shown: [...new Set([...html.matchAll(/peacebestillapp\.com\/(og(?:-[a-z]+)*\.(?:png|jpg))/g)].map((m) => m[1]))] };
});
const showing = (name) => PAGES.filter((p) => p.shown.includes(name)).map((p) => p.f).sort();
const meta = (html, key) => (html.match(/<meta\b[^>]*>/g) || []).filter((tag) => tag.includes(`"${key}"`)).map((tag) => /\bcontent="([^"]*)"/.exec(tag)?.[1]);

test("a shared link shows only the side the page is for: the two-sided picture is on the home pages and nowhere else", () => {
  assert.deepEqual([...showing("og.png"), ...showing("og-es.png")].sort(),
    ["es/index.html", "hk/en/index.html", "hk/index.html", "index.html", "kr/en/index.html", "sg/en/index.html", "tw/en/index.html", "tw/index.html"]);
  assert.deepEqual(PAGES.filter((p) => p.shown.length > 1).map((p) => `${p.f}: ${p.shown}`), [], "one page, one picture");
  const want = {
    "black-bible-chat/index.html": "og-hush-harbor.jpg", "best-bible-app-for-sleep/index.html": "og-faith.jpg", "free-bible-chat/index.html": "og-faith.jpg",
    "questions/psalm-91-prayer-for-sleep/index.html": "og-faith.jpg", "questions/is-this-conversation-private/index.html": "og-brand.png",
    "es/chat-biblico-gratis/index.html": "og-mi-refugio.jpg", "mindset/index.html": "og-mindset.png", "es/mentalidad/index.html": "og-mindset-es.png",
    "about.html": "og-brand.png", "es/soporte.html": "og-brand-es.png",
  };
  assert.deepEqual(Object.fromEntries(Object.keys(want).map((f) => [f, PAGES.find((p) => p.f === f)?.shown[0]])), want);
});

// Her ruling, 1 Jan 2027: English pages about Hush Harbor or for Black readers show the Hush Harbor picture.
const HUSH = ["black-bible-app", "black-bible-chat", ...["african-american-bible", "african-american-vernacular-bible", "black-bible-verses",
  "black-christian", "black-history-in-the-bible", "daily-devotional-for-black-woman", "free-daily-devotional-for-black-women",
  "hush-harbor", "was-bathsheba-black-in-the-bible", "was-jesus-black-in-the-bible", "was-samson-black-in-the-bible",
  "watch-night-service", "what-tribe-are-black-people-in-the-bible-verse", "who-are-black-americans-in-the-bible",
  "who-are-black-people-in-the-bible"].map((slug) => `questions/${slug}`)].map((p) => `${p}/index.html`).sort();

test("the Hush Harbor picture is on her Black-reader pages and no others; Spanish Bible pages share the one Mi Refugio picture", () => {
  assert.deepEqual(showing("og-hush-harbor.jpg"), HUSH);
  const spanish = showing("og-mi-refugio.jpg");
  assert.ok(spanish.length >= 20, `only ${spanish.length} Spanish Bible pages`);
  assert.deepEqual(spanish.filter((f) => !f.startsWith("es/")), []);
  assert.deepEqual(showing("og-faith-es.jpg"), [], "retired: one Spanish Bible picture, not two");
  assert.deepEqual(showing("og-faith.jpg").filter((f) => f.startsWith("es/")), [], "English words on a Spanish page");
});

test("each Bible picture is described in words where it is shared", () => {
  for (const [file, alt] of Object.entries(PICTURE_ALT)) {
    const pages = showing(file);
    assert.ok(pages.length > 0, `${file}: on no page`);
    const text = (v) => v.replaceAll("&amp;", "&");
    for (const f of pages) {
      const { html } = PAGES.find((p) => p.f === f);
      assert.deepEqual(meta(html, "og:image:alt").map(text), [alt], `${f}: og:image:alt`);
      for (const other of [...meta(html, "twitter:image"), ...meta(html, "og:image")]) assert.ok(other.endsWith(`/${file}`), `${f}: ${other}`);
    }
  }
});
