// The website and the privacy policy say we never receive the journal or saved verses. This holds it to the app's
// code: the files that open those two stores send nothing, and the files that send never open them. It runs on
// every PR (App checks) as well as with the site tests, so an app change cannot break the line unseen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../../app", import.meta.url));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.(test|unit)\./.test(e.name) ? [join(dir, e.name)] : []);
const sources = ["app", "src"].flatMap((d) => walk(join(app, d))).map((f) => ({ file: relative(app, f), code: readFileSync(f, "utf8") }));

// The journal is in the 'pbs-daily' record; saved verses and highlights are in 'pbs-bible-marks'.
const STORES = /['"]pbs-daily['"]|['"]pbs-bible-marks['"]|import\s*\{[^}]*\bdaily\b[^}]*\}\s*from\s*['"][^'"]*Daily['"]/;
// Every way out: the network itself, and our own modules that call it.
const SENDS = /\bfetch\s*\(|\bfetcher\s*\(|XMLHttpRequest|new WebSocket|sendBeacon|uploadAsync|from\s*['"][^'"]*(chat\/api|madeForYou\/api|\/crash|ownNight\/(adapters|post))['"]/;

const holders = (list) => list.filter((s) => STORES.test(s.code));
const leaks = (list) => holders(list).filter((s) => SENDS.test(s.code)).map((s) => s.file);

test("the journal and saved verses are opened only by files that send nothing", () => {
  const found = holders(sources).map((s) => s.file);
  for (const file of ["src/screens/daily/Daily.tsx", "src/screens/bible/Reader.tsx", "app/pages.tsx"]) assert.ok(found.includes(file), `${file}: not seen as opening a store, so this test is reading nothing`);
  assert.ok(sources.filter((s) => SENDS.test(s.code)).length >= 3, "no sending files seen: this test is reading nothing");
  assert.deepEqual(leaks(sources), [], "a file that opens the journal or saved verses can send");
});

test("the journal check can fail", () => {
  const planted = { file: "x.tsx", code: "import { daily } from '../daily/Daily';\nawait fetch(url, { body: JSON.stringify(daily) });" };
  assert.deepEqual(leaks([planted]), ["x.tsx"]);
  assert.deepEqual(leaks([{ file: "y.ts", code: "const m = localRecord('pbs-bible-marks', {});\nimport { sendChat } from '../../chat/api';" }]), ["y.ts"]);
});
