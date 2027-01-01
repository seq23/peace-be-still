// The share pictures say what store.json says (23 Nov 2026: the App Store went live and the pictures
// still said "coming soon"). og-render draws them from {{stores.line}}; this fails when store.json
// moved on and nobody ran `npm run og:render`, or a picture was swapped by hand.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STORE_STATES, storeConfig, storeState } from "../content/parts.mjs";
import { HOME_ALT, PICTURE_ALT, pictureAlt } from "../content/link-pictures.mjs";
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

test("the Korean and Chinese descriptions name the painting, not only the headline", () => {
  assert.match(PICTURE_ALT["og-ko.png"] || "", /성경.*스탠드/);
  assert.match(PICTURE_ALT["og-zh.png"] || "", /圣经.*台灯/);
});

test("each share picture is described in words where it is shared", () => {
  const without = PAGES.filter((p) => p.shown.length && !meta(p.html, "og:image:alt")[0]);
  assert.deepEqual(without.map((p) => p.f), [], "a share picture with no description");
  for (const [file, alt] of OG.map(({ file }) => [file, pictureAlt(file)])) {
    const pages = showing(file);
    assert.ok(alt, `${file}: drawn with no description in the table`);
    assert.ok(pages.length > 0, `${file}: on no page`);
    const text = (v) => v.replaceAll("&amp;", "&");
    for (const f of pages) {
      const { html } = PAGES.find((p) => p.f === f);
      const want = f === "index.html" ? pictureAlt(file, undefined, { home: true }) : alt;
      assert.deepEqual(meta(html, "og:image:alt").map(text), [want], `${f}: og:image:alt`);
      for (const other of [...meta(html, "twitter:image"), ...meta(html, "og:image")]) assert.ok(other.endsWith(`/${file}`), `${f}: ${other}`);
    }
  }
});

test("every picture description follows all four store states and types no store name", () => {
  let checked = 0;
  for (const [state, urls] of Object.entries(STORE_STATES)) {
    const store = { ...storeConfig(), ...urls };
    for (const [file, home] of [...OG.map((o) => [o.file, false]), ...Object.keys(HOME_ALT).map((f) => [f, true])]) {
      const { src, lang } = OG.find((o) => o.file === file);
      const alt = pictureAlt(file, store, { home });
      const line = ogLine(lang, store);
      assert.ok(alt, `${file}: drawn with no description in the table`);
      const drawn = readFileSync(join(SRC, src), "utf8").includes("{{stores.line}}");
      if (drawn) assert.ok(alt.includes(line), `${file} (${state}): the picture says "${line}" and its description does not`);
      assert.doesNotMatch(alt.replace(line, ""), /App Store|Google Play|Play Store|\{\{/, `${file} (${state}): a store named by hand`);
      checked += 1;
    }
  }
  assert.ok(checked > 40, `only ${checked} descriptions checked`);
});

test("the English home description says the picture's headline", () => {
  const picture = readFileSync(join(SRC, "og-en.html"), "utf8");
  const headline = /<h1>([\s\S]*?)<br/.exec(picture)?.[1].trim();
  assert.ok(headline, "og-en.html has a headline");
  assert.ok(meta(built("index.html"), "og:image:alt")[0]?.includes(headline), headline);
});

test("a new page gets the picture of neither side, and no mindset page shows a Bible picture", () => {
  const engine = JSON.parse(readFileSync(join(SRC, "..", "..", "search-loop.config.json"), "utf8")).template.og_image.url;
  assert.equal(engine, "https://peacebestillapp.com/og-brand.png", "search-loop's default picture for a new page");
  const mindset = PAGES.filter((p) => meta(p.html, "pbs:door")[0] === "mindset");
  assert.ok(mindset.length > 20, "mindset pages were read");
  assert.deepEqual(mindset.filter((p) => p.shown.some((s) => ["og-faith.jpg", "og-mi-refugio.jpg", "og-hush-harbor.jpg"].includes(s))).map((p) => p.f), []);
});

// Every <meta> of a built page, whichever order its attributes are written in.
const metas = (html) => [...html.matchAll(/<meta\b[^>]*>/g)].map(([t]) => ({
  key: /\b(?:name|property)="([^"]*)"/.exec(t)?.[1], content: /\bcontent="([^"]*)"/.exec(t)?.[1] || "" }));
const built = (rel) => readFileSync(join(PUB, rel), "utf8");

test("the Korean home page's share title and headline carry the words on its picture", () => {
  const words = /‘(.+)’/.exec(PICTURE_ALT["og-ko.png"])[1];
  const ko = built("ko/index.html");
  assert.ok(metas(ko).some((m) => m.key === "og:title" && m.content.startsWith(words)), "og:title");
  assert.ok(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(ko)[1].startsWith(words), "h1");
});

test("the O method pages share a plain picture: no verse, prayer or sales line over a sexual topic", () => {
  for (const [rel, png] of [["questions/o-method-manifestation", "og-plain.png"], ["es/preguntas/metodo-o-manifestacion", "og-plain-es.png"],
    ["ko/questions/o-method-manifestation", "og-plain-ko.png"], ["zh/questions/o-method-manifestation", "og-plain-zh.png"]]) {
    const html = built(`${rel}/index.html`);
    assert.deepEqual([...new Set([...html.matchAll(/\/(og(?:-[a-z]+)*\.png)/g)].map((m) => m[1]))], [png], rel);
    assert.ok(metas(html).some((m) => m.key === "og:image" && m.content.endsWith(`/${png}`)), rel);
  }
});

test("no Chinese share text says a sentence twice", () => {
  const pages = readdirSync(join(PUB, "zh"), { recursive: true }).filter((f) => f.endsWith(".html"));
  assert.ok(pages.length > 10, "no Chinese pages were read");
  const doubled = pages.filter((f) => metas(built(`zh/${f}`)).some((m) => {
    if (m.key !== "og:description" && m.key !== "description") return false;
    const starts = m.content.split(/(?<=[。！？])/).filter((s) => s.trim()).map((s) => s.trim().slice(0, 10));
    return new Set(starts).size !== starts.length;
  }));
  assert.deepEqual(doubled, []);
});

test("an 18+ label on a Korean or Chinese page never uses the word readers see on pornography", () => {
  for (const lang of ["ko", "zh"]) {
    const pages = readdirSync(join(PUB, lang), { recursive: true }).filter((f) => f.endsWith(".html"));
    assert.ok(pages.length > 10, `no ${lang} pages were read`);
    assert.deepEqual(pages.filter((f) => /성인용|成人向|成人内容/.test(built(`${lang}/${f}`))), []);
  }
});

// The words beside the picture on the faith link a Facebook Page's button uses (1 Jan 2027).
test("the faith link's share title and text name neither manifesting nor another app", () => {
  const html = built("best-bible-app-for-sleep/index.html");
  for (const key of ["og:title", "og:description"]) {
    const [text] = meta(html, key);
    assert.ok(text, `no ${key}`);
    assert.doesNotMatch(text, /manifest|Abide|Dwell|YouVersion|Pray\.com|Hallow/i, key);
  }
});
