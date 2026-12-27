#!/usr/bin/env node
// Opens public pages in a real browser at 390 and 320 px and fails a page whose words touch a side of
// the screen, or that shows no way to get the app. Needs playwright (PW_DIR, the folder it was installed
// into); PW_EXEC points at another Chromium. Arguments: page files under site/public (none = every page).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, relative } from "node:path";

const pub = process.env.PBS_SITE_OUT || new URL("../public/", import.meta.url).pathname;
const require = createRequire(process.env.PW_DIR ? join(process.env.PW_DIR, "x.js") : import.meta.url);
const { chromium } = require("playwright");

export const MIN_MARGIN = 12; // the shared .wrap padding is 20 px
// Pages that are not there to win a download: the error page, about, the legal pages and support.
const NO_APP_NEEDED = /^(404|about|crisis|disclaimer|privacy|terms|support|es\/(aviso|crisis|privacidad|terminos|soporte)|(ko|zh)\/privacy\/index)\.html$/; // legal pages sell nothing
const ORIGIN = "http://pbs.test";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json" };

const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") ? [relative(pub, p)] : [];
});

/** Runs in the page: the words nearest each side of the screen, and whether a store link is showing.
 *  A button that only points at another page's store box does not count. */
function measure(ours) {
  const width = document.documentElement.clientWidth;
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let left = { gap: width, words: "" }, right = { gap: width, words: "" }, count = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const words = node.textContent.trim();
    if (!words || !shown(node.parentElement) || node.parentElement.closest("script,style,noscript,.hp,.skip")) continue;
    // A row that scrolls sideways inside its own box is meant to run past the screen.
    let scroller = false;
    for (let el = node.parentElement; el && el !== document.body; el = el.parentElement)
      if (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth) scroller = true;
    if (scroller) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      count++;
      if (r.left < left.gap) left = { gap: Math.round(r.left), words: words.slice(0, 50) };
      if (width - r.right < right.gap) right = { gap: Math.round(width - r.right), words: words.slice(0, 50) };
    }
  }
  // Only our app counts: our own redirect links, or our listing in either store. Another app's link does not.
  const getApp = [...document.querySelectorAll("a[href]")].some((a) => {
    const url = new URL(a.href);
    const own = [location.hostname, "peacebestillapp.com"].includes(url.hostname) && /^\/(api\/go|open)\//.test(url.pathname);
    const apple = url.hostname === "apps.apple.com" && url.pathname.endsWith(`/${ours.apple}`);
    const play = url.hostname === "play.google.com" && url.searchParams.get("id") === ours.play;
    return shown(a) && (own || apple || play);
  });
  const lang = document.querySelector(".site-head .lang");
  let wrapped = false;
  if (lang && shown(lang)) {
    const range = document.createRange();
    range.selectNodeContents(lang);
    wrapped = range.getClientRects().length > 1;
  }
  return { left, right, count, getApp, wrapped };
}

const store = JSON.parse(readFileSync(new URL("../config/store.json", import.meta.url), "utf8"));
const ours = { apple: new URL(store.app_store_url).pathname.split("/").pop(), play: new URL(store.play_url).searchParams.get("id") };
const pages = process.argv.length > 2 ? process.argv.slice(2) : walk(pub);
if (!pages.length) { console.error("NAMED STOP [NO_PAGES] no page to open"); process.exit(1); }
const browser = await chromium.launch(process.env.PW_EXEC ? { executablePath: process.env.PW_EXEC } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: true });
await context.route("**/*", (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== ORIGIN) return route.abort();
  const path = decodeURIComponent(url.pathname).replace(/^\//, "");
  const file = [path, `${path}.html`, join(path, "index.html")].map((p) => join(pub, p))
    .find((p) => existsSync(p) && statSync(p).isFile());
  return file ? route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || "application/octet-stream" })
    : route.fulfill({ status: 404, body: "" });
});
const faults = [];
const page = await context.newPage();
for (const rel of pages) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${ORIGIN}/${rel}`, { waitUntil: "load" });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const m = await page.evaluate(measure, ours);
    if (!m.count) faults.push(`${rel} at ${width}: no words on the screen`);
    if (m.wrapped) faults.push(`${rel} at ${width}: the header's language link wraps onto two lines`);
    for (const [side, edge] of [["left", m.left], ["right", m.right]])
      if (m.count && edge.gap < MIN_MARGIN) faults.push(`${rel} at ${width}: ${edge.gap}px from the ${side} edge: "${edge.words}"`);
    if (!m.getApp && !NO_APP_NEEDED.test(rel)) faults.push(`${rel} at ${width}: no way to get the app`);
  }
}
await browser.close();
if (faults.length) {
  console.error(faults.join("\n"));
  console.error(`NAMED STOP [PHONE_PAGE] ${faults.length} faults on ${new Set(faults.map((f) => f.split(" ")[0])).size} of ${pages.length} pages`);
  process.exit(1);
}
console.log(`OUTPUT check-phone: ${pages.length} pages clean at 390 and 320 px`);
