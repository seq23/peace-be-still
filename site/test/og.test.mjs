// The share pictures say what store.json says (23 Nov 2026: the App Store went live and the pictures
// still said "coming soon"). og-render draws them from {{stores.line}}; this fails when store.json
// moved on and nobody ran `npm run og:render`, or a PNG was swapped by hand.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { storeConfig, storeState } from "../content/parts.mjs";
import { LOCK, OG, PUB, SRC, ogLine, sha } from "../scripts/og-render.mjs";

test("every share picture was drawn in today's store state, from the one store line", () => {
  const lock = JSON.parse(readFileSync(LOCK, "utf8"));
  const store = storeConfig();
  assert.equal(lock.state, storeState(store), "store.json changed: run npm run og:render");
  assert.equal(Object.keys(lock.pictures).length, OG.length);
  for (const o of OG) {
    const pic = lock.pictures[o.png];
    assert.ok(pic, `${o.png}: not in the lock`);
    assert.equal(pic.line, ogLine(o.lang, store), `${o.png}: drawn with an old store line`);
    assert.equal(pic.sha256, sha(join(PUB, o.png)), `${o.png}: not the picture og-render drew`);
    // The source holds the token, never a hand-typed launch line.
    const src = readFileSync(join(SRC, o.src), "utf8");
    assert.match(src, /\{\{stores\.line\}\}/, o.src);
    assert.doesNotMatch(src, /coming soon|muy pronto|即将|곧 /i, o.src);
  }
});

// Every <meta> of a built page, whichever order its attributes are written in.
const metas = (html) => [...html.matchAll(/<meta\b[^>]*>/g)].map(([t]) => ({
  key: /\b(?:name|property)="([^"]*)"/.exec(t)?.[1], content: /\bcontent="([^"]*)"/.exec(t)?.[1] || "" }));
const built = (rel) => readFileSync(join(PUB, rel), "utf8");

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
