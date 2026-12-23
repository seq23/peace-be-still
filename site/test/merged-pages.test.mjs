// A question page that was merged into another is redirected, so the search loop no longer sees it on
// the site. Its searches stay in data/search-loop/reserved.json or in find.exclude_words, or the loop
// writes the page again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MOVED } from "../src/app.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

// The engine's own match for find.exclude_words: accents, case and punctuation folded, then substring.
const norm = (q) => q.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const excluded = (q) => read("search-loop.config.json").find.exclude_words.some((w) => norm(q).includes(norm(w)));

test("every wording of Psalm 4:8 is excluded and no other psalm or verse is", () => {
  for (const q of ["salmo 4 8 explicacion", "Salmo 4:8 explicación", "salmo 4:8", "salmos 4 8", "que significa salmo 4, 8", "salmo 4 versículo 8", "salmos 4 versículo 8", "salmo 4 verso 8"]) {
    assert.ok(excluded(q), `"${q}" is not excluded`);
  }
  const others = ["salmo 4 explicacion", "salmo 4 versiculo 1", "salmo 4 1"];
  for (let n = 1; n <= 150; n++) {
    if (n !== 4) others.push(`salmo ${n} explicacion`, `salmo ${n} 8`, `salmo ${n} versiculo 1`, `salmo ${n} versiculo 8`);
  }
  assert.deepEqual(others.filter(excluded), []);
});

test("every search of a merged page is reserved or excluded, so the loop does not write it again", () => {
  const merged = read("data/search-loop/pages.json").pages.filter((p) => p.status === "merged");
  assert.ok(merged.length, "no merged page in the ledger: this test checks nothing");
  const reserved = read("data/search-loop/reserved.json");
  for (const page of merged) {
    const held = reserved.filter((r) => r.route === page.route).flatMap((r) => [r.title, r.question]);
    for (const query of [page.query, ...(page.extra_queries ?? [])]) assert.ok(held.includes(query) || excluded(query), `${page.route}: "${query}" is neither reserved nor excluded`);
  }
});

test("every merged page redirects to the page it was merged into", () => {
  const merged = read("data/search-loop/pages.json").pages.filter((p) => p.status === "merged");
  assert.ok(merged.length, "no merged page in the ledger: this test checks nothing");
  for (const page of merged) assert.equal(MOVED[page.route], page.merged.into, `${page.route} is merged but not redirected there`);
});
