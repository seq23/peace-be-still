// A teen (13-17) on the free version gets one AI answer a day (TEEN_AI_ANSWERS_DAILY in worker/src/index.ts),
// never the adult "up to 5 messages". Every page in site/public that states the free count says so right after
// it, in its own language (the rule is shared with the store gate: scripts/content/rules.mjs teenChatGaps).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { facts } from "../content/parts.mjs";
import { teenChatGaps, teenAnswersDaily } from "../../scripts/content/rules.mjs";
import { llmsSections } from "../scripts/build-llms-full.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const counts = { free: facts().free, teenDaily: teenAnswersDaily(readFileSync(new URL("../../worker/src/index.ts", import.meta.url), "utf8")) };

test("the check catches a bare count in either language and passes one with its teen line", () => {
  assert.equal(counts.teenDaily, 1, "TEEN_AI_ANSWERS_DAILY read from the worker");
  assert.equal(teenChatGaps("<li>one chat a day of up to 5 messages, your first sleep night</li>", counts).length, 1);
  assert.equal(teenChatGaps("<td>Un chat al día, hasta 5 mensajes</td><td>Otra cosa</td>", counts).length, 1);
  assert.equal(teenChatGaps("hasta 5 mensajes (ages 13 to 17: one AI answer a day)", counts).length, 1, "English teen line on a Spanish count");
  assert.equal(teenChatGaps("up to 5 messages (<b>ages 13 to 17: one AI answer a day</b>)", counts).length, 0, "HTML read as words");
  assert.equal(teenChatGaps("Up to 50 messages a day that the AI service does not use to improve its AI", counts).length, 0, "the paid count is not the free one");
  assert.equal(teenChatGaps("하루 한 번의 채팅(메시지 5개까지), 첫날 밤", counts).length, 1, "a Korean count");
  assert.equal(teenChatGaps("每天一次聊天（最多 5 条消息）、第一晚", counts).length, 1, "a Chinese count");
});

// The Korean and Chinese landings state the count with no teen line yet: their source is rewritten by the open
// Korean/Chinese PR (#169: site/content/diaspora-zh.mjs, site/public/ko/ and zh/), so it adds the line there. Each page
// here must still have a gap: once one is fixed, this test fails until its entry is removed, so the list only shrinks.
const OPEN_KO_ZH = ["ko/index.html", "zh/index.html"];

test("every free chat count on every page in site/public carries the teen line, in every language", () => {
  const pages = [];
  (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(html|txt|xml|json)$/.test(f)) pages.push(p); } })(PUB);
  assert.ok(pages.length > 100, `only ${pages.length} pages read`);
  const stated = pages.filter((p) => new RegExp(`(?<![\\p{N}.,])${counts.free} (?:messages|mensajes)(?![\\p{L}])`, "u").test(readFileSync(p, "utf8")));
  assert.ok(stated.length >= 30, `only ${stated.length} pages state the free count`);
  const gaps = (p) => teenChatGaps(readFileSync(p, "utf8"), counts).map((h) => `${p.slice(PUB.length)}: ${h}`);
  // llms-full.txt holds every page's words, so it is read page by page, with the same open Korean/Chinese pages set aside.
  const FULL = "llms-full.txt";
  const openUrls = OPEN_KO_ZH.map((f) => `https://peacebestillapp.com/${f.replace(/index\.html$/, "")}`);
  const sections = llmsSections(readFileSync(join(PUB, FULL), "utf8"));
  assert.ok(sections.length > 100, `llms-full.txt has only ${sections.length} page sections`);
  const fullHits = sections.filter((x) => !openUrls.includes(x.url)).flatMap((x) => teenChatGaps(x.text, counts).map((h) => `${FULL} ${x.url}: ${h}`));
  const hits = pages.filter((p) => ![...OPEN_KO_ZH, FULL].includes(p.slice(PUB.length))).flatMap(gaps);
  assert.deepEqual([...hits, ...fullHits], []);
  for (const page of OPEN_KO_ZH) assert.ok(gaps(join(PUB, page)).length, `${page} now has its teen line: remove it from OPEN_KO_ZH`);
});
