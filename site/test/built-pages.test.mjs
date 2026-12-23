// The built pages in site/public must be what the builders make from today's source. PBS #187 (29 Nov 2026) changed
// the homepage text in site/content/home.mjs but never rebuilt site/public, so the live homepage kept its old headline
// while every check passed on the stale pages. This builds into a copy (PBS_SITE_OUT) and compares it file by file.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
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

test("a search-engine page in Spanish is marked Spanish and gets the Spanish store badges after an engine re-render", () => {
  const out = mkdtempSync(join(tmpdir(), "pbs-lang-"));
  try {
    cpSync(pub, out, { recursive: true });
    const file = join(out, "questions/salmo-4-vers-culo-8/index.html");
    // What the engine writes: lang="en" and no store block.
    const fresh = readFileSync(file, "utf8").replace('<html lang="es">', '<html lang="en">').replace(/\n<!-- cta:start -->[\s\S]*?<!-- cta:end -->/, "");
    assert.ok(fresh.includes('<html lang="en">') && !fresh.includes("cta:start"), "the page was not reset to the engine's shape");
    writeFileSync(file, fresh);
    execFileSync(process.execPath, [join(scripts, "apply-cta.mjs")], { env: { ...process.env, PBS_SITE_OUT: out + "/" }, stdio: "pipe" });
    const built = readFileSync(file, "utf8");
    assert.match(built, /<html lang="es">/);
    assert.match(built, /google-play-es\.png/);
    assert.doesNotMatch(built, /google-play-en\.png/);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
