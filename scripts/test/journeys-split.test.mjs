// The journeys walk is split between jobs (.github/workflows/journeys.yml). A part that is dropped is a check that
// silently stops running, so every share is held here: all three thirds of the dead-end crawl, and both browsers at
// all four screens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const wf = readFileSync(new URL("../../.github/workflows/journeys.yml", import.meta.url), "utf8");

test("the walk runs on every pull request and keeps every part", () => {
  assert.match(wf, /^on:\n  pull_request:\n/m);
  assert.match(wf, /^ {8}part: \[pages-1, pages-2, pages-3, chromium-phone, chromium-wide, webkit-phone, webkit-wide\]$/m);
  for (const n of [1, 2, 3]) assert.match(wf, new RegExp(`part: pages-${n}, flags: '--no-scroll --dead-ends --shard ${n}/3'`));
  for (const browser of ["chromium", "webkit"]) {
    assert.match(wf, new RegExp(`part: ${browser}-phone, flags: '--browsers ${browser} --viewports phone,small'`));
    assert.match(wf, new RegExp(`part: ${browser}-wide, flags: '--browsers ${browser} --viewports tablet,desktop'`));
  }
  assert.match(wf, /journeys\.mjs --file journeys\.json [^\n]*\$\{\{ matrix\.flags \}\}$/m);
});
