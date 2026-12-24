// Owner ruling 24 Dec 2026 (replaces 11 Oct 2026): a link from this site to another of our own sites carries
// rel="nofollow". Links inside this site and to the app stores stay normal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PUBLIC = new URL("../public/", import.meta.url).pathname;

// The Spry Labs sites a page here could link to. Add a new sister site the day it launches.
const OURS = [
  "aplayermode.com", "aplayermode.app", "approvalprep.com", "approvalprep.app", "keepmyproof.com", "keepmyproof.app",
  "whisperalmanac.com", "time-2-read.com", "howweknowdeep.com", "heygetonmylevel.com", "uscisexam.com",
  "theindustryguides.com", "theaccidentguides.com", "neuroevalguides.com", "dentistryguides.com", "hormonesivhair.com",
  "memphisseniorcarehomes.com", "memphisvendorlibrary.com", "professionalresourcelibrary.com", "founderoperatorlibrary.com",
  "porchandparty901.com",
];
const isOurs = (host) => OURS.some((d) => host === d || host.endsWith(`.${d}`));

const links = (html) => [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => m[0]);
const hostOf = (tag) => {
  const href = tag.match(/\bhref\s*=\s*["']((?:https?:)?\/\/[^"']+)/i)?.[1];
  return href ? new URL(href, "https://peacebestillapp.com").hostname.toLowerCase() : null;
};
const nofollow = (tag) => /\brel\s*=\s*["'][^"']*\bnofollow\b/i.test(tag);
const unmarked = (html) => links(html).filter((tag) => { const h = hostOf(tag); return h && isOurs(h) && !nofollow(tag); });

test("a link to one of our other sites without nofollow is caught", () => {
  assert.equal(unmarked('<a href="https://www.keepmyproof.com/x">x</a>').length, 1);
  assert.equal(unmarked("<a class='b' href='//app.aplayermode.com'>x</a>").length, 1);
  assert.equal(unmarked('<a href="https://keepmyproof.com" rel="nofollow noopener">x</a>').length, 0);
  assert.equal(unmarked('<a href="https://apps.apple.com/app/id1">x</a><a href="https://peacebestillapp.com/">y</a>').length, 0);
});

test("no page links to one of our other sites without nofollow", () => {
  const pages = readdirSync(PUBLIC, { recursive: true }).filter((f) => f.endsWith(".html"));
  let seen = 0;
  const bad = [];
  for (const f of pages) {
    const html = readFileSync(join(PUBLIC, f), "utf8");
    seen += links(html).filter((t) => hostOf(t)).length;
    for (const tag of unmarked(html)) bad.push(`${f}: ${tag}`);
  }
  assert.ok(seen > 100, `only ${seen} absolute links read: the pages were not scanned`);
  assert.deepEqual(bad, []);
});
