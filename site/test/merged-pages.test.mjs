// A question page that was merged into another is redirected, so the search loop no longer sees it on
// the site. Its searches stay in data/search-loop/reserved.json, or the loop writes the page again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MOVED } from "../src/app.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("every search of a merged page is reserved, so the loop does not write it again", () => {
  const merged = read("data/search-loop/pages.json").pages.filter((p) => p.status === "merged");
  assert.ok(merged.length, "no merged page in the ledger: this test checks nothing");
  const reserved = read("data/search-loop/reserved.json");
  for (const page of merged) {
    const held = reserved.filter((r) => r.route === page.route).flatMap((r) => [r.title, r.question]);
    for (const query of [page.query, ...(page.extra_queries ?? [])]) assert.ok(held.includes(query), `${page.route}: "${query}" is not reserved`);
  }
});

test("every merged page redirects to the page it was merged into", () => {
  const merged = read("data/search-loop/pages.json").pages.filter((p) => p.status === "merged");
  assert.ok(merged.length, "no merged page in the ledger: this test checks nothing");
  for (const page of merged) assert.equal(MOVED[page.route], page.merged.into, `${page.route} is merged but not redirected there`);
});
