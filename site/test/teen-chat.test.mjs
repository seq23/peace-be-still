// A teen (13-17) on the free version gets one AI answer a day (TEEN_AI_ANSWERS_DAILY in worker/src/index.ts),
// never the adult "up to 5 messages". Every page in site/public that states the free count says so right after
// it, in its own language (the rule is shared with the store gate: scripts/content/rules.mjs teenChatGaps).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { facts } from "../content/parts.mjs";
import { teenChatGaps, teenAnswersDaily } from "../../scripts/content/rules.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const counts = { free: facts().free, teenDaily: teenAnswersDaily(readFileSync(new URL("../../worker/src/index.ts", import.meta.url), "utf8")) };

test("the check catches a bare count in either language and passes one with its teen line", () => {
  assert.equal(counts.teenDaily, 1, "TEEN_AI_ANSWERS_DAILY read from the worker");
  assert.equal(teenChatGaps("<li>one chat a day of up to 5 messages, your first sleep night</li>", counts).length, 1);
  assert.equal(teenChatGaps("<td>Un chat al día, hasta 5 mensajes</td><td>Otra cosa</td>", counts).length, 1);
  assert.equal(teenChatGaps("hasta 5 mensajes (ages 13 to 17: one AI answer a day)", counts).length, 1, "English teen line on a Spanish count");
  assert.equal(teenChatGaps("up to 5 messages (<b>ages 13 to 17: one AI answer a day</b>)", counts).length, 0, "HTML read as words");
  assert.equal(teenChatGaps("Private for your first 50 messages each day", counts).length, 0, "the paid count is not the free one");
});

test("every free chat count on every page in site/public carries the teen line", () => {
  const pages = [];
  (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(html|txt|xml|json)$/.test(f)) pages.push(p); } })(PUB);
  assert.ok(pages.length > 100, `only ${pages.length} pages read`);
  const stated = pages.filter((p) => new RegExp(`(?<![\\p{N}.,])${counts.free} (?:messages|mensajes)(?![\\p{L}])`, "u").test(readFileSync(p, "utf8")));
  assert.ok(stated.length >= 30, `only ${stated.length} pages state the free count`);
  const hits = pages.flatMap((p) => teenChatGaps(readFileSync(p, "utf8"), counts).map((h) => `${p.slice(PUB.length)}: ${h}`));
  assert.deepEqual(hits, []);
});
