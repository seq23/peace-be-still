#!/usr/bin/env node
// Writes public/llms-full.txt: every public page of the site as plain text, one section per page, so an AI
// reader gets the whole site in one file. Built from the pages themselves (the list is sitemap.xml, the
// words are each page's <main>), never written by hand, so it cannot drift from the site; build-sitemap.mjs
// runs it after every sitemap build (and so does the search-loop's post_build_command).
// Rule 0: a page in the sitemap with no file, or with almost no words, stops the build by name; it never
// ships a short or empty file. site/test/llms-full.test.mjs holds the file to the sitemap.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pub = process.env.PBS_SITE_OUT || new URL("../public/", import.meta.url).pathname; // PBS_SITE_OUT: site/test/built-pages.test.mjs builds into a copy
const BASE = "https://peacebestillapp.com";
const MIN_CHARS = 200;

const stop = (code, msg) => { const e = new Error(`NAMED STOP [${code}] ${msg}`); e.code = code; throw e; };
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");

/** The public pages, in sitemap order: [{ url, file }]. */
export function sitemapPages(dir = pub) {
  const xml = readFileSync(join(dir, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const url = m[1];
    let parsed;
    try { parsed = new URL(url); } catch { stop("LLMS_FULL_FOREIGN_URL", `${url} is not a URL`); }
    if (parsed.origin !== BASE) stop("LLMS_FULL_FOREIGN_URL", `${url} is not on ${BASE}`);
    const path = decodeURIComponent(parsed.pathname);
    const tries = path.endsWith("/") ? [`${path}index.html`] : [`${path}.html`, `${path}/index.html`];
    const file = tries.map((t) => t.replace(/^\//, "")).find((t) => existsSync(join(dir, t)));
    if (!file) stop("LLMS_FULL_NO_FILE", `${url} is in sitemap.xml but no page file was found (${tries.join(", ")})`);
    return { url, file };
  });
}

// A removal applied until nothing more matches, so a tag split around another (<scr<script></script>ipt>) cannot survive.
const removeAll = (s, re, to = "") => { let prev; do { prev = s; s = s.replace(re, to); } while (s !== prev); return s; };

/** A page's own words, as plain text with markdown-style headings, lists and table rows. */
export function pageText(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? "";
  const blocks = removeAll(removeAll(main, /<!-- (hero-cta|cta):start -->[\s\S]*?<!-- \1:end -->/g), /<(script|style|svg|nav)\b[\s\S]*?<\/\1\s*>/gi);
  return decode(removeAll(blocks
    .replace(/<h1\b[^>]*>/gi, "\n\n# ").replace(/<h2\b[^>]*>/gi, "\n\n## ").replace(/<h3\b[^>]*>/gi, "\n\n### ")
    .replace(/<li\b[^>]*>/gi, "\n- ").replace(/<tr\b[^>]*>/gi, "\n").replace(/<\/t[hd]>\s*(?=<t[hd]\b)/gi, " | ")
    .replace(/<span class="lab">([^<]*)<\/span>/g, "\n\n$1\n\n")
    .replace(/<q\b[^>]*>/gi, "“").replace(/<\/q>/gi, "”")
    .replace(/<\/(p|div|section|aside|h[1-6]|ul|ol|table|blockquote|figure)>|<br\s*\/?>/gi, "\n\n")
    , /<[^>]*>/g))
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const doorOf = (html) => html.match(/<meta name="pbs:door" content="(\w+)"/)?.[1] || "neutral";
const titleOf = (html) => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] || "").trim();
const modOf = (html) => html.match(/"dateModified":"(\d{4}-\d\d-\d\d)"/)?.[1] || "";

/** Each section's marker line; check-site and the tests split the file on it, so each page is checked by its own door. */
export const SECTION = /^<!-- page: (\S+) door=(\w+) -->$/m;
export function llmsSections(text) {
  const parts = String(text).split(/^(?=<!-- page: \S+ door=\w+ -->$)/m);
  return parts.filter((p) => SECTION.test(p)).map((p) => { const [, url, door] = p.match(SECTION); return { url, door, text: p }; });
}

export function buildLlmsFull(dir = pub) {
  const pages = sitemapPages(dir);
  if (pages.length < 5) stop("LLMS_FULL_TOO_SMALL", `only ${pages.length} pages in sitemap.xml`);
  // Home first, then the comparison pages, then the rest in sitemap order.
  const rank = (u) => (u === `${BASE}/` ? 0 : u.startsWith(`${BASE}/compare/`) ? 1 : 2);
  const ordered = pages.map((p, i) => ({ ...p, i })).sort((a, b) => rank(a.url) - rank(b.url) || a.i - b.i);
  const sections = ordered.map(({ url, file }) => {
    const html = readFileSync(join(dir, file), "utf8");
    const body = pageText(html);
    if (body.length < MIN_CHARS) stop("LLMS_FULL_EMPTY_PAGE", `${url} (${file}) gave only ${body.length} characters of text`);
    const mod = modOf(html);
    return `<!-- page: ${url} door=${doorOf(html)} -->\nTitle: ${titleOf(html)}\nURL: ${url}${mod ? `\nUpdated: ${mod}` : ""}\n\n${body}\n`;
  });
  const head = `# Peace Be Still: every page, as plain text\n\n> Every public page of ${BASE}, one section per page, built from the pages themselves each time the site is built (the page list is ${BASE}/sitemap.xml). The short guide is ${BASE}/llms.txt.\n\n${pages.length} pages.\n`;
  return `${head}\n${sections.join("\n")}`;
}

export function writeLlmsFull(dir = pub) {
  const out = buildLlmsFull(dir);
  writeFileSync(join(dir, "llms-full.txt"), out);
  return llmsSections(out).length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { console.log(`OUTPUT build-llms-full: ${writeLlmsFull()} pages`); } catch (e) { console.error(e.message); process.exit(1); }
}
