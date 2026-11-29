// llms-full.txt (site/scripts/build-llms-full.mjs) holds every public page, is the file the builder makes
// from the pages today (never hand-written or stale), and stops by name rather than ship a short file.
// llms.txt lists the comparison pages above its long page list.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildLlmsFull, llmsSections, pageText, sitemapPages } from "../scripts/build-llms-full.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const FULL = readFileSync(join(PUB, "llms-full.txt"), "utf8");

test("llms-full.txt has one section for every page in sitemap.xml, and nothing else", () => {
  const locs = [...readFileSync(join(PUB, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length > 100, `only ${locs.length} pages in the sitemap`);
  const urls = llmsSections(FULL).map((s) => s.url);
  assert.deepEqual([...urls].sort(), [...locs].sort());
  for (const s of llmsSections(FULL)) assert.ok(s.text.length > 300, `${s.url}: an almost empty section`);
});

test("llms-full.txt is exactly what the builder makes from today's pages (run build-sitemap.mjs after a page change)", () => {
  assert.equal(FULL, buildLlmsFull(PUB));
});

test("the comparison page leads both files: right after home in llms-full.txt, above the page list in llms.txt", () => {
  const urls = llmsSections(FULL).map((s) => s.url);
  assert.equal(urls[0], "https://peacebestillapp.com/");
  assert.equal(urls[1], "https://peacebestillapp.com/compare/peace-be-still-vs-bible-chat/");
  assert.match(llmsSections(FULL)[1].text, /Bible Chat/);
  const llms = readFileSync(join(PUB, "llms.txt"), "utf8");
  const vs = llms.indexOf("https://peacebestillapp.com/compare/peace-be-still-vs-bible-chat/");
  assert.ok(vs > 0 && vs < llms.indexOf("## Pages"), "llms.txt: the vs link is not above the page list");
  assert.ok(llms.includes("https://peacebestillapp.com/llms-full.txt"), "llms.txt does not point to llms-full.txt");
});

test("a sitemap page with no file, or with no words, stops the build by name", () => {
  const dir = mkdtempSync(join(tmpdir(), "llms-full-"));
  try {
    const page = (words) => `<html><head><title>T</title></head><body><main><h1>T</h1><p>${words}</p></main></body></html>`;
    const urls = ["/", "/a/", "/b/", "/c/", "/d/"];
    for (const u of urls) { mkdirSync(join(dir, u), { recursive: true }); writeFileSync(join(dir, u, "index.html"), page("word ".repeat(80))); }
    const sitemap = (list) => writeFileSync(join(dir, "sitemap.xml"), list.map((u) => `<loc>https://peacebestillapp.com${u}</loc>`).join("\n"));
    sitemap(urls);
    assert.equal(sitemapPages(dir).length, 5);
    assert.equal(llmsSections(buildLlmsFull(dir)).length, 5);
    sitemap([...urls, "/missing/"]);
    assert.throws(() => buildLlmsFull(dir), /NAMED STOP \[LLMS_FULL_NO_FILE\]/);
    sitemap(urls);
    writeFileSync(join(dir, "c", "index.html"), page(""));
    assert.throws(() => buildLlmsFull(dir), /NAMED STOP \[LLMS_FULL_EMPTY_PAGE\]/);
    sitemap([...urls, ".evil.example/a/"]);
    assert.throws(() => buildLlmsFull(dir), /NAMED STOP \[LLMS_FULL_FOREIGN_URL\]/, "a host that only starts with ours is foreign");
    sitemap(urls.slice(0, 3));
    assert.throws(() => buildLlmsFull(dir), /NAMED STOP \[LLMS_FULL_TOO_SMALL\]/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a page's text keeps no tag, even one split around another", () => {
  const t = pageText("<main><h1>T</h1><p>Words.</p><scr<script>x</script>ipt>alert(1)</script><p>More &amp; more.</p></main>");
  assert.doesNotMatch(t, /<\/?\w/);
  assert.doesNotMatch(t, /alert/, "a script rebuilt by the first removal is removed too");
  assert.match(t, /# T/);
  assert.match(t, /More & more\./);
});
