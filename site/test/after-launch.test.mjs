// Once the app is on both stores, no page may still promise a thing "at launch" (24 Dec 2026: a rival page
// offered the Spanish journey "at launch" two weeks after it shipped).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const pub = fileURLToPath(new URL("../public/", import.meta.url));
const store = JSON.parse(readFileSync(new URL("../config/store.json", import.meta.url), "utf8"));

test("with both stores live, no built page still says at launch or al lanzar", () => {
  assert.ok(store.app_store_url && store.play_url, "both store links are expected to be set");
  const files = readdirSync(pub, { recursive: true }).filter((f) => /\.(html|txt)$/.test(f));
  assert.ok(files.length > 250, `only ${files.length} pages read`);
  const stale = files.filter((f) => /\b(at launch|al lanzar)\b/i.test(readFileSync(pub + f, "utf8")));
  assert.deepEqual(stale, []);
});
