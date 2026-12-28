// The built pages in site/public must be what the builders make from today's source. PBS #187 (29 Nov 2026) changed
// the homepage text in site/content/home.mjs but never rebuilt site/public, so the live homepage kept its old headline
// while every check passed on the stale pages. This builds into a copy (PBS_SITE_OUT) and compares it file by file.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { labelTables } from "../content/parts.mjs";
import { join, relative } from "node:path";

const pub = new URL("../public/", import.meta.url).pathname;
const scripts = new URL("../scripts/", import.meta.url).pathname;
const files = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));

export function stalePages(built, committed) {
  const rel = (d) => new Set(files(d).map((f) => relative(d, f)));
  const a = rel(committed), b = rel(built), bad = [];
  for (const f of new Set([...a, ...b])) {
    if (!a.has(f)) bad.push(`${f}: built but not committed`);
    else if (!b.has(f)) continue; // hand-made files the builders never write
    else if (!readFileSync(join(committed, f)).equals(readFileSync(join(built, f)))) bad.push(`${f}: differs from a fresh build`);
  }
  return bad;
}

test("site/public is exactly what the builders make from today's source (rebuild after a content change)", () => {
  const out = mkdtempSync(join(tmpdir(), "pbs-built-"));
  try {
    cpSync(pub, out, { recursive: true });
    for (const s of ["build-seed-pages.mjs", "build-sitemap.mjs"]) execFileSync(process.execPath, [join(scripts, s)], { env: { ...process.env, PBS_SITE_OUT: out + "/" }, stdio: "pipe" });
    assert.ok(files(out).length >= 200, `only ${files(out).length} files built`);
    assert.deepEqual(stalePages(out, pub), [], "run node site/scripts/build-seed-pages.mjs && node site/scripts/build-sitemap.mjs, then commit site/public");
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test("a column name is the header's words only: no tag or half tag reaches the attribute", () => {
  const table = (th) => labelTables(`<table class="t"><thead><tr><th></th><th>${th}</th></tr></thead><tbody><tr><th>a</th><td>b</td></tr></tbody></table>`);
  assert.match(table('<a href="/x/">Price</a> "now"'), /data-label="Price &quot;now&quot;"/);
  for (const th of ["<<b>script>Price", "Price<script", "a<<x>>b"]) {
    assert.doesNotMatch(table(th).match(/data-label="[^"]*"/)[0], /<|script>/i, th);
  }
});

test("on a phone every table cell names its column (the header row is hidden there)", () => {
  let tables = 0;
  const bare = [];
  for (const file of files(pub).filter((f) => f.endsWith(".html"))) {
    for (const [table] of readFileSync(file, "utf8").matchAll(/<table class="t[^"]*"[^>]*>[\s\S]*?<\/table>/g)) {
      if (!table.includes("<thead>")) continue;
      tables += 1;
      for (const [row] of table.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)) {
        const cells = [...row.matchAll(/<(?:td|th)\b[^>]*>/g)].map((m) => m[0]);
        if (cells.slice(1).some((c) => c.startsWith("<td") && !/data-(label|app)=/.test(c))) bare.push(relative(pub, file));
      }
    }
  }
  assert.ok(tables >= 20, `only ${tables} tables with a header row were read`);
  assert.deepEqual([...new Set(bare)], []);
});

test("a search-engine page in Spanish gets the Spanish store badges", () => {
  const out = mkdtempSync(join(tmpdir(), "pbs-lang-"));
  try {
    cpSync(pub, out, { recursive: true });
    mkdirSync(join(out, "questions/prueba"), { recursive: true });
    const file = join(out, "questions/prueba/index.html");
    // What the engine writes for a Spanish record: lang="es" and no store block.
    writeFileSync(file, '<!doctype html><html lang="es"><head></head><body><main><article class="search-loop-page"><h1>Prueba</h1></article></main></body></html>');
    const campaigns = () => readFileSync(new URL("../config/campaigns.json", import.meta.url), "utf8");
    const before = campaigns();
    execFileSync(process.execPath, [join(scripts, "apply-cta.mjs")], { env: { ...process.env, PBS_SITE_OUT: out + "/" }, stdio: "pipe" });
    const built = readFileSync(file, "utf8");
    assert.match(built, /google-play-es\.png/);
    assert.doesNotMatch(built, /google-play-en\.png/);
    assert.equal(campaigns(), before, "a test's page was written into the real campaign list");
  } finally { rmSync(out, { recursive: true, force: true }); }
});
