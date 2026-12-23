// The PR app check skips itself when nothing it tests changed. Its tests read site/ too (the paid-chat copy
// test reads the built pages), so a change there must run it: on 22 Dec 2026 a site-only PR stayed green and
// turned main red.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ci = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
const area = new RegExp(ci.match(/git diff --name-only HEAD\^1 HEAD \| grep -qE '([^']+)'/)[1]);

test("a PR that changes a built page or a site content file runs the app tests", () => {
  for (const f of ["site/public/free-bible-chat/index.html", "site/content/parts.mjs", "site/config/store.json"]) assert.match(f, area);
});

test("a docs-only PR still skips them", () => {
  assert.doesNotMatch("docs/OPERATIONS.md", area);
});
