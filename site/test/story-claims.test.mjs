// Nothing public may say the stories show faces or are illustrated (review of #91, 21 Nov 2026).
// Covers built pages, their generators, the search-loop voice, drafts and config, social drafts and
// the store files. One exception since 22 Dec 2026 (owner: "Black bible photos and videos with Black
// features thats important"): app 1.0.3 shows painted Hush Harbor art and Story Shorts, so the three
// Bible Chat pages may say the four panel-approved sentences below, word for word, and nothing else.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname;
const CLAIM = /black faces|drawn with (?:black )?faces|faces in the pictures|story pictures|illustrated (?:bible )?stor|rostros negros|imágenes de esta app|app's pictures|caras negras|dibujad|rostros y nombres negros/i;
const files = (dir) => {
  const out = [];
  (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(html|mjs|json|md|txt|ts)$/.test(f)) out.push(p); } })(join(ROOT, dir));
  return out;
};

export function claimsIn(text) { return CLAIM.test(text); }

const APPROVED = ["Watch a Bible story with Black faces", "Watch Bible stories with Black faces. Your first three Hush Harbor videos are free", "with Black faces in the paintings.", "Black church voice, Black faces"];
const BIBLE_CHAT_URLS = ["bible-chat-promo-code/", "free-bible-chat/", "questions/how-to-cancel-bible-chat-subscription/"];
const PAINTED = ["site/content/bible-chat.mjs", ...BIBLE_CHAT_URLS.map((u) => `site/public/${u}index.html`)];
const strip = (t) => APPROVED.reduce((x, a) => x.replaceAll(a, ""), t);
// llms-full.txt holds every page: only the three pages' own sections get the exception.
export function readable(path, text) {
  if (PAINTED.includes(path)) return strip(text);
  if (path !== "site/public/llms-full.txt") return text;
  const parts = text.split(/^(?=<!-- page: \S+ door=\w+ -->$)/m);
  return parts.map((x) => (BIBLE_CHAT_URLS.some((u) => x.startsWith(`<!-- page: https://peacebestillapp.com/${u} `)) ? strip(x) : x)).join("");
}

test("the phrase check catches the claim and lets plain story wording through", () => {
  assert.ok(claimsIn("Bible stories with Black faces"));
  assert.ok(claimsIn("each drawn with Black faces"));
  assert.ok(claimsIn("A new illustrated story every day"));
  assert.ok(claimsIn("una historia bíblica dibujada con rostros y nombres negros"));
  assert.ok(!claimsIn("Bible stories told in a Black church voice"));
});

test("no public page, generator, draft or store file says the stories show faces or pictures", () => {
  const scanned = [...files("site/public"), ...files("site/content"), ...files("data/search-loop"), ...files("data/drafts"), ...files("data/instagram"), ...files("store"), join(ROOT, "search-loop.config.json"), ...files("worker/src").filter((p) => !/\.d\.ts$/.test(p))].filter(existsSync);
  assert.ok(scanned.length > 100, `only ${scanned.length} files scanned`);
  const hits = scanned.filter((p) => claimsIn(readable(p.slice(ROOT.length), readFileSync(p, "utf8")))).map((p) => p.slice(ROOT.length));
  assert.deepEqual(hits, []);
});

test("the painting sentences are allowed on the three Bible Chat pages only, while the app really serves story art", () => {
  assert.ok(existsSync(join(ROOT, "worker/src/storyart.ts")), "no story art route: the pages may not say the stories have paintings");
  assert.ok(!claimsIn(readable(PAINTED[1], "with Black faces in the paintings.")));
  assert.ok(claimsIn(readable(PAINTED[1], "every story is drawn with Black faces")), "another wording slipped through");
  assert.ok(claimsIn(readable("site/public/index.html", "with Black faces in the paintings.")), "another page may not say it");
  const other = "<!-- page: https://peacebestillapp.com/black-bible-app/ door=faith -->\nwith Black faces in the paintings.\n";
  assert.ok(claimsIn(readable("site/public/llms-full.txt", other)), "llms-full.txt: another page's section may not say it");
});
