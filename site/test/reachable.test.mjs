// Every sitemap page is within three links of home, and a page the Search Loop engine writes is linked from
// /questions/ the moment the site is rebuilt (25 engine pages had no link at all until 23 Dec 2026).
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { deadLinks, readAll, tooDeep } from "../scripts/check-site.mjs";

const pub = fileURLToPath(new URL("../public/", import.meta.url));
const scripts = fileURLToPath(new URL("../scripts/", import.meta.url));
const site = (loc) => ["sitemap.xml", `<urlset><url><loc>https://peacebestillapp.com${loc}</loc></url></urlset>`];
const chain = [
  ["index.html", '<a href="/a/">a</a>'],
  ["a/index.html", '<a href="https://peacebestillapp.com/b">b</a>'],
  ["b/index.html", '<a href="../c/">c</a><!-- <a href="/d/">gone</a> --><SCRIPT>w(\'<a href="/d/">not a link</a>\')</SCRIPT><a href="https://example.com/d/">other site</a>'],
  ["c/index.html", '<a href="/d/">d</a>'],
  ["d/index.html", "<p>end</p>"],
];

test("three links from home passes, four does not", () => {
  assert.deepEqual(tooDeep([...chain, site("/c/")]), []);
  assert.deepEqual(tooDeep([...chain, site("/d/")]), ["/d/: more than 3 links from the home page, or linked from nowhere"]);
});

test("a missing or empty sitemap is a finding, never a pass", () => {
  assert.equal(tooDeep(chain).length, 1);
  assert.equal(tooDeep([...chain, ["sitemap.xml", "<urlset></urlset>"]]).length, 1);
});

test("no page in the committed sitemap is more than three links from home", () => {
  const files = readAll();
  assert.ok(files.length > 200, `only ${files.length} files read`);
  assert.deepEqual(tooDeep(files), []);
});

test("a link to a page that is not there is a finding; a built or moved page is not", () => {
  const files = [["a/index.html", '<a href="/b/">ok</a><a href="/old/">moved</a><a href="/api/go/">route</a><a href="/gone/">x</a>'], ["b/index.html", "<p>b</p>"]];
  assert.deepEqual(deadLinks(files, { "/old/": "/b/" }), ["a/index.html: links /gone/, which is not a page"]);
});

test("no committed page links a page that is not there", () => {
  assert.deepEqual(deadLinks(readAll()), []);
});

test("a page the engine writes tomorrow is linked from /questions/ after the rebuild, with no hand edit", () => {
  const out = mkdtempSync(join(tmpdir(), "pbs-reach-"));
  try {
    cpSync(pub, out, { recursive: true });
    mkdirSync(join(out, "questions", "a-page-from-tomorrow"));
    writeFileSync(join(out, "questions", "a-page-from-tomorrow", "index.html"),
      '<!doctype html><html lang="en"><head><meta content="One plain line." name="description"/><link href="https://peacebestillapp.com/questions/a-page-from-tomorrow/" rel="canonical"/></head><body><main class="search-loop-page"><h1>A question from tomorrow?</h1></main></body></html>');
    execFileSync(process.execPath, [join(scripts, "build-seed-pages.mjs")], { env: { ...process.env, PBS_SITE_OUT: out + "/" }, stdio: "pipe" });
    const index = readFileSync(join(out, "questions", "index.html"), "utf8");
    assert.match(index, /More questions<\/h2>[\s\S]*<a href="\/questions\/a-page-from-tomorrow\/">A question from tomorrow\?<\/a><span class="muted">One plain line\.<\/span>/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("the engine rebuilds the index after it writes a page", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/search-loop.yml", import.meta.url), "utf8");
  const command = workflow.match(/^\s*post_build_command: (.*)$/m)?.[1] ?? "";
  const at = (s) => command.indexOf(s);
  assert.ok(at("npm ci") >= 0 && at("build-seed-pages.mjs") > at("npm ci"), command);
  assert.ok(at("build-sitemap.mjs") > at("build-seed-pages.mjs") && at("check-site.mjs") > at("build-sitemap.mjs"), command);
});

// Search recovery, 1 Jan 2027: pages that lost views on 25 Nov and fell out of the index are linked straight from
// pages Google still indexes. A rebuild that drops one of these links undoes the repair.
test("pages that lost search views are linked from pages Google indexes", () => {
  for (const [from, to] of [
    ["index.html", "/questions/is-creed-bible-app-free/"],
    ["index.html", "/questions/how-to-cancel-haven-subscription/"],
    ["es/index.html", "/es/preguntas/salmo-4-8/"],
    ["es/index.html", "/es/preguntas/versiculos-para-jovenes/"],
    ["questions/black-christian/index.html", "/questions/watch-night-service/"],
    ["questions/bible-verses-for-sleep/index.html", "/questions/bible-stories-for-adults/"],
  ]) {
    assert.ok(readFileSync(join(pub, from), "utf8").includes(`href="${to}"`), `${from} no longer links ${to}`);
  }
});
