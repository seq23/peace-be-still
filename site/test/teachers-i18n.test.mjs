// The teacher, method and God's Word affirmation pages: ONE template (site/content/teachers.mjs) and one words file
// per language (site/content/teachers/<lang>.mjs) (her ask 29 Nov 2026: "u need to do the spanish and koren and chinese
// versions of these pages now"; "u can create a script for stuff like this right?"). A language file that is missing a
// page, a field, a section, an FAQ, a verse or a slug stops the build; every page is built, once, in its own language.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SPEC, TEXTS, BY_LANG, textIssues } from "../content/teachers.mjs";
import { PAGES } from "../content/questions.mjs";
import { LANGS } from "../content/parts.mjs";

const pub = new URL("../public/", import.meta.url).pathname;
const file = (path) => join(pub, `${path.replace(/^\//, "")}index.html`);
const without = (lang, change) => ({ ...TEXTS, [lang]: { ...TEXTS[lang], pages: change(structuredClone(TEXTS[lang].pages)) } });

test("every language file has every page and every field the template asks for", () => {
  assert.equal(SPEC.length, 21);
  assert.deepEqual(textIssues(), []);
});

test("a missing page, field, section, verse or slug is caught (the check can fail)", () => {
  const drop = textIssues(without("ko", (p) => { delete p["sats-method"]; return p; }));
  assert.ok(drop.includes("ko: missing page sats-method"), drop.join("; "));
  const blank = textIssues(without("zh-Hans", (p) => { p["focus-wheel"].description = " "; return p; }));
  assert.ok(blank.includes("zh-Hans focus-wheel: missing description"), blank.join("; "));
  const short = textIssues(without("es", (p) => { p["369-method"].sections.pop(); return p; }));
  assert.ok(short.some((x) => x.startsWith("es 369-method: sections must be")), short.join("; "));
  const verse = textIssues(without("ko", (p) => { p["faith-declarations"].sections[0][1] = p["faith-declarations"].sections[0][1].replace("{{V:EPH 3:20}}", "에베소서 3:20"); return p; }));
  assert.ok(verse.some((x) => x.startsWith("ko faith-declarations: verses")), verse.join("; "));
  const slug = textIssues(without("es", (p) => { delete p["lotus-method"].slug; return p; }));
  assert.ok(slug.includes("es lotus-method: missing slug"), slug.join("; "));
  const extra = textIssues(without("zh-Hans", (p) => ({ ...p, "made-up": p["sock-method"] })));
  assert.ok(extra.includes("zh-Hans: page made-up is not in the template"), extra.join("; "));
});

test("every page is built in its own language, at its own path, and lists its three twins", () => {
  const paths = PAGES.map((p) => p.path);
  assert.equal(new Set(paths).size, paths.length, `a path is built twice: ${paths.filter((p, i) => paths.indexOf(p) !== i).join(", ")}`);
  for (const lang of LANGS) {
    assert.equal(BY_LANG[lang].length, 21, lang);
    for (const p of BY_LANG[lang]) {
      assert.ok(PAGES.includes(p), `${p.path}: not in the site's pages`);
      assert.ok(existsSync(file(p.path)), `${p.path}: not built`);
      const html = readFileSync(file(p.path), "utf8");
      assert.match(html, new RegExp(`<html lang="${lang}">`), p.path);
      for (const [l, path] of p.alts) assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="https://peacebestillapp.com${path}">`), `${p.path}: no ${l} twin`);
    }
  }
});

test("Korean and Chinese Mindset pages never link the faith landings (/ko/, /zh/); their faith pages do", () => {
  for (const lang of ["ko", "zh-Hans"]) {
    const home = lang === "ko" ? "/ko/" : "/zh/";
    for (const p of BY_LANG[lang]) {
      const html = readFileSync(file(p.path), "utf8");
      if (p.door === "mindset") assert.ok(!html.includes(`href="${home}"`), `${p.path}: a Mindset page links ${home}`);
      else assert.ok(html.includes(`href="${home}"`), `${p.path}: a God's Word page lost its landing link`);
    }
  }
});
