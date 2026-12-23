#!/usr/bin/env node
// Puts THE store call to action (site/content/parts.mjs storeCtaHtml, read from site/config/store.json)
// on every page: replaces each <!-- cta:start -->…<!-- cta:end --> block (and the home hero's
// <!-- hero-cta:start -->…<!-- hero-cta:end --> note, storeHeroHtml). Run after store.json changes
// (store-watch.yml and `npm run store:set` do) and after every page build. Rule 0: exits 1 when it
// finds no page with a CTA block. It also writes site/config/campaigns.json, every page's campaign name
// (sourceOf): the only ct values the Worker's /api/go/ redirect passes on to a store listing.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { claimHtml, claimKind, signupHtml, storeCtaHtml, storeHeroHtml, langOf, sourceOf, storeConfig } from "../content/parts.mjs";

export const storefrontOf = (html) => String(html).match(/<meta name="pbs:storefront" content="([a-z-]+)"/)?.[1] || "";
// The search engine writes lang="en" on every page it renders (search-loop src/render.mjs). Its pages written in
// another language are named here, so they get that language's store block again after each engine build.
export const ENGINE_PAGE_LANG = { "questions/salmo-4-vers-culo-8/index.html": "es" };

export const doorOf = (html) => String(html).match(/<meta name="pbs:door" content="(\w+)"/)?.[1] || "neutral";

const pub = process.env.PBS_SITE_OUT || new URL("../public/", import.meta.url).pathname; // PBS_SITE_OUT: site/test/built-pages.test.mjs builds into a copy
const CAMPAIGNS = new URL("../config/campaigns.json", import.meta.url).pathname;
export function applyCta() {
  let n = 0;
  const campaigns = new Set();
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!f.endsWith(".html")) continue;
      const was = readFileSync(p, "utf8");
      // The search engine's pages carry no markers and it re-renders them: give each one the block here.
      const rel = p.slice(pub.length), lang = ENGINE_PAGE_LANG[rel];
      const marked = lang ? was.replace('<html lang="en">', `<html lang="${lang}">`) : was;
      const s = marked.includes('class="search-loop-page"') && !marked.includes("<!-- cta:start -->")
        ? marked.replace("</article></main>", "</article></main>\n<!-- cta:start --><!-- cta:end -->") : marked;
      if (!s.includes("<!-- cta:start -->")) continue;
      // The privacy lead (home hero, the Bible chat pages, the Mindset hub) comes from the same strings as
      // the app; Mindset pages and the two-door home pages carry it with no faith words.
      // A country page (site/content/countries.mjs) names its storefront, so its badges open that country's store.
      const door = doorOf(s), sf = storefrontOf(s);
      const out = s.replace(/<!-- claim:start -->[\s\S]*?<!-- claim:end -->/g, `<!-- claim:start -->${claimHtml(langOf(s), claimKind(rel, door))}<!-- claim:end -->`).replace(/<!-- cta:start -->[\s\S]*?<!-- cta:end -->/g, storeCtaHtml(langOf(s), storeConfig(), sourceOf(rel), rel, door, sf))
        .replace(/<!-- hero-cta:start -->[\s\S]*?<!-- hero-cta:end -->/g, storeHeroHtml(langOf(s), storeConfig(), sourceOf(rel), rel, door, sf))
        .replace(/<!-- signup:start (\w+) -->[\s\S]*?<!-- signup:end -->/g, (_, kind) => signupHtml(kind, langOf(s), storeConfig(), sourceOf(rel), rel, door));
      if (out !== was) writeFileSync(p, out);
      campaigns.add(sourceOf(rel));
      n++;
    }
  })(pub);
  if (n === 0) { console.error("NAMED STOP [NO_CTA_PAGES] no page carries a store CTA block"); process.exit(1); }
  const list = `${JSON.stringify([...campaigns].sort(), null, 1)}\n`;
  let was = "";
  try { was = readFileSync(CAMPAIGNS, "utf8"); } catch {}
  if (list !== was) writeFileSync(CAMPAIGNS, list);
  return n;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(`OUTPUT apply-cta: store CTA on ${applyCta()} pages`);
