// Tests for the Peace Be Still vs Bible Shorts compare page, cancel page, priority question pages,
// llms.txt / llms-full.txt entries, exact trademark disclaimer, and no-revenue-estimates rule.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PUB = new URL("../public/", import.meta.url).pathname;
const DISCLAIMER = "Bible Shorts and every other app name here belong to their owners; Peace Be Still has no link with them.";
const readPage = (path) => {
  const file = join(PUB, path.replace(/^\//, ""), "index.html");
  assert.ok(existsSync(file), `missing built page: ${path}`);
  return readFileSync(file, "utf8");
};

const NEW_PAGES = [
  "/compare/peace-be-still-vs-bible-shorts/",
  "/questions/how-to-cancel-bible-shorts-subscription/",
  "/es/preguntas/historias-de-la-biblia/",
  "/questions/short-bible-stories/",
  "/questions/bible-stories-for-sleep/",
  "/questions/christian-short-films/",
  "/questions/when-worry-wont-let-you-sleep/",
  "/questions/when-god-feels-quiet/",
  "/questions/feeling-invisible-bible-verses/",
];

test("Bible Shorts compare page opens with the 4-app disambiguation table and exact disclaimer", () => {
  const html = readPage("/compare/peace-be-still-vs-bible-shorts/").replace(/&amp;/g, "&");
  const h2s = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.equal(h2s[1], "Which Bible Shorts app is which?", `expected first content section to be app disambiguation, got: ${h2s.join(" | ")}`);
  for (const expected of [
    "Beijing Parabola Technology Co., Ltd.",
    "Peak APPSTD",
    "Joseph Citrola",
    "Social Media Apps & Games GmbH",
    "World English Bible",
    "does not claim it is the same company",
    "https://apps.apple.com/us/app/bible-shorts-watch-study/id6795921981",
    "https://play.google.com/store/apps/details?id=com.biblewatch.app&hl=en_US",
    "https://apps.apple.com/us/app/bible-shorts-animated-stories/id6811471034",
    "https://play.google.com/store/apps/details?id=bibleshorts.app&hl=en_US",
    "checked 30 Nov 2026",
    DISCLAIMER,
  ]) {
    assert.ok(html.includes(expected), `compare page missing: ${expected}`);
  }
});

test("Bible Shorts cancel page has iPhone & Android steps, refund links, and exact disclaimer", () => {
  const html = readPage("/questions/how-to-cancel-bible-shorts-subscription/");
  for (const expected of [
    "How to cancel a Bible Shorts subscription on iPhone or Android",
    "Settings",
    "Google Play",
    "Deleting the app does not cancel",
    "reportaproblem.apple.com",
    DISCLAIMER,
  ]) {
    assert.ok(html.includes(expected), `cancel page missing: ${expected}`);
  }
});

test("llms.txt summarizes the verified iPhone Story Shorts feature and free limit", () => {
  const guide = readFileSync(join(PUB, "llms.txt"), "utf8");
  assert.match(guide, /Story Shorts: the iPhone App Store listing describes one-minute Bible story videos in English and Spanish/);
  assert.match(guide, /The first three are free, as is today's short when there is one; paid members can watch every Story Short/);
  const links = [...guide.matchAll(/^[-] \[[^\]]+\]\(([^)]+)\)/gm)].map((match) => match[1]);
  assert.ok(links.some((link) => link === "https://peacebestillapp.com/questions/short-bible-stories/"));
});

test("all new priority question pages and existing bible-stories-for-adults are built, in sitemap, and quote scripture", () => {
  const sitemap = readFileSync(join(PUB, "sitemap.xml"), "utf8");
  const full = readFileSync(join(PUB, "llms-full.txt"), "utf8");
  for (const path of [...NEW_PAGES, "/questions/bible-stories-for-adults/"]) {
    readPage(path);
    const url = `https://peacebestillapp.com${path}`;
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), `sitemap.xml missing ${url}`);
    assert.ok(full.includes(`<!-- page: ${url} `), `llms-full.txt missing ${url}`);
  }
  // Spanish stories page quotes Reina-Valera 1909 word-for-word.
  const esHtml = readPage("/es/preguntas/historias-de-la-biblia/");
  assert.match(esHtml, /data-tr="RV1909"/);
  assert.ok(esHtml.includes("Mi Refugio"));
  // Feelings & English story pages quote KJV word-for-word.
  for (const path of [
    "/questions/short-bible-stories/",
    "/questions/bible-stories-for-sleep/",
    "/questions/christian-short-films/",
    "/questions/when-worry-wont-let-you-sleep/",
    "/questions/when-god-feels-quiet/",
    "/questions/feeling-invisible-bible-verses/",
  ]) {
    assert.match(readPage(path), /data-tr="KJV"/, `${path} has no KJV scripture tag`);
  }
});

test("no revenue estimates, paid-ads mentions, or cinematic-drama claims on any new page", () => {
  const forbidden = /\$10K|\$100K|\$60K|stringers|trendapps|unstar\.app|apple search ads|cinematic dramas/i;
  for (const path of NEW_PAGES) {
    const html = readPage(path);
    assert.doesNotMatch(html, forbidden, `${path} contains forbidden copy`);
  }
});

// Five Hush Harbor shorts have picture faults (Jonah, David, the prodigal son, Ruth, the hem). Their files
// stay; no page, sitemap or llms file plays one until it is repaired. Take a number out here when it is.
test("no page plays one of the five faulty Hush Harbor shorts", () => {
  const read = readdirSync(PUB, { recursive: true }).filter((f) => /\.(html|xml|txt|json)$/.test(f));
  assert.ok(read.length > 100, `only ${read.length} files read`);
  const played = read.filter((f) => /hh-core-0(04|05|07|08|10)-[a-z-]+\.mp4/.test(readFileSync(join(PUB, f), "utf8")));
  assert.deepEqual(played, []);
});
