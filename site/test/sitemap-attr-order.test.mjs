// The sitemap reads a page's canonical, robots and hreflang tags whatever order their attributes
// are written in. The Search Loop writes `<link href=… rel="canonical"/>`; a rel-first match left
// all 10 of its question pages out of sitemap.xml (5 Dec 2026) while they answered 200, index,follow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = new URL("../scripts/build-sitemap.mjs", import.meta.url).pathname;
const B = "https://peacebestillapp.com";
const page = (head) => `<!doctype html><html><head>${head}<title>t</title></head><body><main><h1>A short test page</h1><p>Published 2026-12-05. ${"This page holds enough plain words to count as a real page for the full text file. ".repeat(6)}</p></main></body></html>`;

function build(files) {
  const out = mkdtempSync(join(tmpdir(), "pbs-sitemap-"));
  for (const [rel, html] of Object.entries(files)) {
    mkdirSync(join(out, rel), { recursive: true });
    writeFileSync(join(out, rel, "index.html"), html);
  }
  execFileSync(process.execPath, [script], { env: { ...process.env, PBS_SITE_OUT: out + "/" }, stdio: "pipe" });
  return readFileSync(join(out, "sitemap.xml"), "utf8");
}

const base = Object.fromEntries(["a", "b", "c", "d", "e"].map((s) => [s, page(`<link rel="canonical" href="${B}/${s}/">`)]));

test("a Search Loop page (href before rel, self-closing) is in the sitemap", () => {
  const xml = build({ ...base, "questions/bedtime-prayer-for-adults": page(`<meta content="index,follow" name="robots"/><link href="${B}/questions/bedtime-prayer-for-adults/" rel="canonical"/>`) });
  assert.match(xml, /<loc>https:\/\/peacebestillapp\.com\/questions\/bedtime-prayer-for-adults\/<\/loc>/);
  assert.equal((xml.match(/<loc>/g) || []).length, 6);
});

test("noindex is honoured whatever the attribute order", () => {
  const xml = build({ ...base, hidden: page(`<meta content="noindex,follow" name="robots"/><link href="${B}/hidden/" rel="canonical"/>`) });
  assert.doesNotMatch(xml, /\/hidden\//);
  assert.equal((xml.match(/<loc>/g) || []).length, 5);
});

test("hreflang alternates are kept whatever the attribute order", () => {
  const xml = build({ ...base, f: page(`<link rel="canonical" href="${B}/f/"><link href="${B}/es/f/" hreflang="es" rel="alternate">`) });
  assert.match(xml, /<url><loc>https:\/\/peacebestillapp\.com\/f\/<\/loc>.*hreflang="es" href="https:\/\/peacebestillapp\.com\/es\/f\/"/);
});
