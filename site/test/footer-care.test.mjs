// Legal safety text (disclose-sweep, 11 Dec 2026, Constance's counsel read): every page's footer says chat answers are AI,
// not a professional, and gives the US crisis line, in the page's language. The Mindset door never names a pastor.
// Pinned word for word (a safety text); the built pages are checked too, so a page built without it fails.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { footerHtml, CARE_LINE } from "../content/parts.mjs";

const EN_FAITH = "Chat answers are AI, not a pastor, therapist or doctor. In a crisis in the US, call or text 988.";
const EN_MINDSET = "Chat answers are AI, not a therapist or doctor. In a crisis in the US, call or text 988.";

test("the footer carries the pinned care line in every language and door", () => {
  assert.equal(CARE_LINE.en.faith, EN_FAITH);
  assert.equal(CARE_LINE.en.mindset, EN_MINDSET);
  assert.ok(footerHtml("en").includes(EN_FAITH));
  assert.ok(footerHtml("en", "18 Nov 2026", "mindset").includes(EN_MINDSET));
  for (const lang of ["es", "ko", "zh-Hans", "zh-Hant"]) {
    for (const door of ["neutral", "faith", "mindset"]) {
      const html = footerHtml(lang, "18 Nov 2026", door);
      assert.match(html, /<p class="care">[^<]*988[^<]*<\/p>/, `${lang}/${door}: no crisis line`);
      assert.match(html, /<p class="care">[^<]*(AI|IA)[^<]*<\/p>/, `${lang}/${door}: no AI line`);
    }
    assert.doesNotMatch(footerHtml(lang, "18 Nov 2026", "mindset"), /pastor|목사|牧师|牧師/i, `${lang} mindset names a pastor`);
  }
});

test("every built page's footer has the care line with 988", () => {
  const pages = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".html")) pages.push(p); } };
  walk(new URL("../public", import.meta.url).pathname);
  const footed = pages.filter((p) => readFileSync(p, "utf8").includes("<footer class=\"site-foot\""));
  assert.ok(footed.length >= 200, `expected the built site's pages, found ${footed.length}`);
  const missing = footed.filter((p) => !/<footer class="site-foot"[\s\S]*<p class="care">[^<]*988[^<]*<\/p>[\s\S]*<\/footer>/.test(readFileSync(p, "utf8")));
  assert.deepEqual(missing, [], "pages whose footer has no care line");
});
