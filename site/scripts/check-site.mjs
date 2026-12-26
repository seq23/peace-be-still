#!/usr/bin/env node
// Safety check for the public website (risk brain: trademarks, claims, privacy promise, two doors).
// Protects:
// (1) never the registered phrase "Black Bible Stories" (USPTO 98839129) or "Speak Life";
// (2) no outcome/health promises on any page; teacher names (Neville, Abraham-Hicks) only on
//     Mindset pages (her ruling 29 Nov 2026: the site may name them to explain; the app and store never do); manifesting
//     and law-of-attraction words only on Mindset pages and the home pages (the brand: never where the faith door sees;
//     the home pages name both doors, her ruling 29 Nov 2026), URLs
//     aside (the sitemap and llms.txt list Mindset page addresses);
// (3) mindset-practice words only on pages marked <meta name="pbs:door" content="mindset">,
//     and a faith page never links a mindset page (or the reverse);
// (4) the /privacy promise: no forms or inputs at all (sign-ups closed 18 Nov 2026), no email
//     addresses except the published contact info@peacebestillapp.com (the legal pages must name
//     one), no third-party scripts; a negated "does not guarantee" (the disclaimer) is not a promise;
// (5) store badges and store links only inside the store blocks filled from site/config/store.json (the CTA
//     <!-- cta:start -->…<!-- cta:end -->, the home hero, llms.txt's store line) or, for exactly store.json's
//     listings, the JSON-LD; or as a sourced fact link <a class="src" rel="nofollow noopener">;
//     every store badge links our own /api/go/app-store or /api/go/google-play (which counts the tap and redirects
//     to the listing; scorecard row pbs-social), never the listing itself, and /api/go/ links sit only in
//     the store blocks; never "available now" while store.json has no URL.
// (6) the launch state is true per store (site/config/store.json, passed in so --self-test can hold both
//     states with fixtures): a live store is never "coming soon"/"muy pronto"/"곧"/"即将上架", and once any
//     store is live no page says the app is not out yet; a store with no URL is never "now on" it.
// (7) llms-full.txt (every page as plain text) is checked page by page: each section by its own page's door,
//     so a Mindset page's words are fine in its own section and caught in any other.
// Exits 1 on any finding, and 1 if it read zero pages (rule 0). --self-test proves it can fail.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Parser } from "htmlparser2";
import { storeConfig } from "../content/parts.mjs";
import { llmsSections } from "./build-llms-full.mjs";
import { MOVED } from "../src/app.js";

const root = new URL("../public/", import.meta.url).pathname;

// Korean and Chinese names too (29 Nov 2026: the teacher pages are in four languages).
const teachers = /neville|abraham[- ]hicks|네빌|고다드|에이브러햄|힉스|内维尔|戈达德|亚伯拉罕|希克斯|內維爾|戈達德|亞伯拉罕/i;
// support@thebiblechat.com is Bible Chat's own public support address, given by the cancel page (22 Dec 2026).
const banned = [
  [/black\s+bible\s+stories/i, 'registered trademark "Black Bible Stories"'],
  [/speak\s+life/i, '"Speak Life" (live trademarks)'],
  [/\bcures?\b|insomnia|\bheals?\b|(?<!\bnot )guarantee/i, "outcome or health promise"],
  [/(?<![A-Z0-9._%+-])(?!(?:info@peacebestillapp\.com|support@thebiblechat\.com)\b)[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, "an email address"],
  [/<script(?![^>]*application\/ld\+json)[^>]*>/i, "a script other than JSON-LD"],

];
const mindsetOnly = /law of assumption|living in the end|imagination nights/i;
const HOMES = new Set(["index.html", "en/index.html", "es/index.html"].flatMap((f) => [f, `llms-full.txt https://peacebestillapp.com/${f.replace("index.html", "")}`]));
const manifesting = /\bmanifest(ing|ation|ations|s|ed)?\b|law of attraction|ley de (la )?atracción|\bmanifestaci[oó]n|끌어당김|현실화|가정의 법칙|显化|吸引力法则|假设法则|顯化|吸引力法則|假設法則/i;
// (6) The launch claims, per store. Each live store's "not yet" words; then, once any store is live, the
// words that say the whole app is not out (a bare "coming soon" that names no store left to come).
const STORE_NAMES = { ios: "App Store", play: "Google Play" };
const notYetFor = (n) => new RegExp(`coming soon to (?:the )?${n}|${n}: coming soon|muy pronto (?:a|al|en)(?: el)? ${n}|${n}: muy pronto|곧 ${n}|${n}에 나오기 전|即将上架 ${n}|还没有在 ${n}|即將在 ${n}|還沒有在 ${n}`, "i");
const nowOnFor = (n) => new RegExp(`now on (?:the )?${n}|ya está en (?:el )?${n}|지금 (?:iPhone용 |Android용 )?${n}에(?:서)? (?:있어요|받으)|已在 (?:iPhone 的 |Android 的 )?${n}|\\bon the ${n} for`, "i");
const NOT_OUT = /(?<!(?:App Store|Google Play): )\bcoming[- ]soon\b(?! to (?:the App Store|Google Play))|(?<!(?:App Store|Google Play): )muy pronto(?! (?:a|al|en)(?: el)? (?:App Store|Google Play))|not yet in any app store|\bnot out yet\b|no launch date|when the app is live|once the app is available|cuando la app esté disponible|todavía no está en ninguna tienda|앱 출시와 함께|앱이 나오면|앱이 올라가면|上架后|上架时|上架以后|working (?:hard )?to bring this/i;
export function launchFindings(name, text, store) {
  const out = [];
  const live = { ios: Boolean(store.app_store_url), play: Boolean(store.play_url) };
  if (!live.ios && !live.play) { const m = text.match(/available now|disponible ya/i); if (m) out.push(`${name}: "available now" while no store URL is set (${m[0]})`); }
  // A store that is not live keeps its own true "coming soon" line; it is cut before the not-out check.
  let rest = text;
  for (const [k, n] of Object.entries(STORE_NAMES)) {
    if (live[k]) {
      const m = text.match(notYetFor(n));
      if (m) out.push(`${name}: says ${n} is not out yet, but store.json has its URL (${m[0]})`);
    } else {
      const m = text.match(nowOnFor(n));
      if (m) out.push(`${name}: says the app is on ${n}, but store.json has no ${n} URL (${m[0]})`);
      rest = rest.replace(new RegExp(notYetFor(n).source, "gi"), "");
    }
  }
  if (live.ios || live.play) { const m = rest.match(NOT_OUT); if (m) out.push(`${name}: says the app is not out yet, but a store is live (${m[0]})`); }
  return out;
}
const withoutUrls = (t) => t.replace(/<link rel="manifest"[^>]*>/g, "").replace(/(?:href|src)="[^"]*"/g, "").replace(/https?:\/\/[^\s"<]+/g, "");

// (8) Claims the privacy policy and the app contradict (PR 256 review, 23 Dec 2026): free chat goes to
// providers that may keep and learn from it, chat is never promised as private or confidential (the one
// fact we can say is that the paid AI service does not use it to improve its AI), and
// not every chapter has audio. Legal pages are the source these are held to, so they are not checked.
// This is the word-level backstop; search-loop's product check reads meaning against product.facts.
const LEGAL_PAGE = /(?:^|\/)(?:privacy|privacidad|terms|terminos)(?:\.html)?\/?$/;
const either = (...parts) => new RegExp(parts.map((p) => p.source).join("|"), "i");
const CHAT = "(?:chats?(?: history)?|conversations?|reflections?|messages|what you (?:type|write|share|say))";
const SURE = "(?:completely |totally |entirely |fully |strictly |always |100% )?";
const CLAIMS = [
  [/(?<!identificador (?:de instalación )?)(?:\banonym(?:ous|ously|ity)\b(?! install id| app user id)|\banónim[oa]s?\b|익명(?!의? (?:설치|앱 사용자) ID)|匿名(?!安装编号|应用用户编号))/i, null, "says something is anonymous"],
  [either(
    /\b(?:chats?(?: history)?|conversations?(?: with [^.!?]{0,30})?|messages|reflections) (?:is |are |will )?(?:not|never) (?:be )?(?:used (?:to train|for training)|train)/,
    /\b(?:we|it|they) (?:never|do not|does not|don't|doesn't|will not|won't) (?:use (?:your |the )?(?:chats?|conversations?|messages?|reflections?|words|what you (?:type|write|share|say))[^.!?]{0,20}\b(?:to train|for training)|train[^.!?]{0,30}\b(?:on|with) (?:your |the )?(?:chats?|conversations?|messages?|reflections?|words|what you))/,
    /\btus? (?:chats?|conversaci[oó]n(?:es)?) (?:no|nunca) se usan? para entrenar|\b(?:nunca|no) (?:usamos|utilizamos) (?:tus? )?(?:chats?|conversaci[oó]n(?:es)?|mensajes) para entrenar/,
  ), /\bpaid\b|de pago|Cloudflare|\b13 (?:to|a) 17\b/i, "says your chats are not used for training without saying paid"],
  [either(
    new RegExp(`\\b${CHAT}(?: [\\w']+){0,5}? (?:is|are|stays?|remains?|(?:is |are )?kept) ${SURE}(?:private|confidential|secure)\\b`),
    new RegExp(`\\bkeeps? (?:[\\w']+ ){0,8}?${CHAT}(?: [\\w']+){0,5}? ${SURE}(?:private|confidential|secure)\\b`),
    /\b(?:completely|totally|entirely|fully|always|100%) (?:private|confidential)\b/,
    /\bbetween you and (?:the app|Peace Be Still)\b/,
    /\bpaid (?:plan|chat) is private\b|\bwith a paid plan,? (?:it|the chat) is private\b|\bprivate with a paid plan\b/,
    /\b(?:chats?|conversaci[oó]n(?:es)?|mensajes|reflexiones)(?: [\wáéíóúñü]+){0,5}? (?:son|es|est[aá]n?|se mantienen?|se quedan?|siguen?) (?:completamente |totalmente |siempre |estrictamente )?(?:privad[oa]s?|confidencial(?:es)?)\b/,
    /\b(?:completamente|totalmente|siempre) (?:privad[oa]s?|confidencial(?:es)?)\b|\bprivado con un plan de pago\b|\bcon un plan de pago es privado\b/,
    /\b(?:private|confidential) (?:[\w-]+ )?(?:chats?|messages?|conversations?|(?:short )?answers?)\b|\b(?:chats?|messages?) (?:(?:is|are) )?private\b/,
    /\b(?:chats?|mensajes|conversaci[oó]n(?:es)?|respuestas)(?: [\wáéíóúñü]+)? privad[oa]s?\b|\bprivado (?:en )?hasta\b/,
    /\b(?:first chat|paid chat)\b[^.!?]{0,60}\b(?:is|stays) private\b|\b(?:primer chat|chat de pago)\b[^.!?]{0,60}\b(?:es|sigue) privado\b/,
    /비공개|私密|保密|(?:대화|채팅|메시지)[^.!?]{0,20}비밀/,
  ), /\bwhether\b|\bonly (?:if|when)\b|\?["”]?(?:\]\([^()\s]*\)?)?\s*$|(?:\bnot|n't) (?:completely |entirely |fully |always )?(?:private|confidential|secure)\b|\bno (?:es|son|est[aá]n?) (?:\S+ )?(?:privad|confidencial)|비공개(?:가)? 아|不是私密|不再私密|？/i, "promises private or confidential chat"],
  [either(
    /\b(?:hear|listen(?:ing)? to|read (?:and|or) (?:hear|listen to)) (?:the )?(?:whole|entire) (?:King James |KJV )?Bible\b/,
    /\b(?:whole|entire) (?:King James |KJV )?Bible[^.!?;,]{0,20}\b(?:to|and|or) (?:hear|listen)\b(?! (?:to )?(?:most|many|nearly|some)\b)/,
    /(?<!\bnearly |\balmost |\bnot )\b(?:hear|listen to) (?:every|each|all(?: the)?) chapters?\b/,
    /(?<!\bnearly |\balmost |\bnot )\bevery chapter (?:is )?(?:read aloud|with audio|narrated)\b/,
    /(?:\bescuch\w*|\bo[ií]r) (?:toda la Biblia|la Biblia (?:completa|entera))|(?:toda la Biblia|la Biblia (?:completa|entera))[^.!?;,]{0,20}\b(?:y|o|para) (?:escuchar|o[ií]r)\b/,
  ), null, "says the whole Bible can be heard"],
];
// A page's words (JSON-LD included), one line per block element.
const BLOCKS = new Set("p li h1 h2 h3 h4 h5 h6 div td th tr br title script ul ol table section header footer main nav".split(" "));
function plainText(html) {
  let out = "";
  const edge = (name) => { if (BLOCKS.has(name)) out += "\n"; };
  new Parser({ onopentagname: edge, ontext: (t) => { out += t; }, onclosetag: edge }, { decodeEntities: false }).end(html);
  return out;
}
// Sentences, with what a search result shows (meta and JSON-LD text) read like the page's own words.
const sentences = (text) => plainText([text, ...[...text.matchAll(/<meta[^>]*?content="([^"]*)"/g)].map((m) => m[1])].join("\n"))
  .split(/(?<=[.!?。])\s+|\n+|"[,}\]:]/);
export function claimFindings(name, text) {
  if (LEGAL_PAGE.test(name)) return [];
  const all = sentences(text);
  return CLAIMS.flatMap(([re, unless, why]) => {
    const hit = all.find((t) => re.test(t) && !unless?.test(t));
    return hit ? [`${name}: ${why} (${hit.trim().slice(0, 140)})`] : [];
  });
}

export function check(files, storeState = storeConfig()) {
  // (7) llms-full.txt is split into its pages, each carrying its own page's door.
  files = files.flatMap(([name, text]) => {
    const secs = name === "llms-full.txt" ? llmsSections(text) : [];
    return secs.length ? secs.map((sec) => [`llms-full.txt ${sec.url}`, `<meta name="pbs:door" content="${sec.door}">\n${sec.text}`]) : [[name, text]];
  });
  const findings = [];
  const doorOf = new Map();
  for (const [name, text] of files) doorOf.set(name, text.match(/<meta name="pbs:door" content="(\w+)"/)?.[1] || "neutral");
  const urlToDoor = new Map();
  for (const [name] of files) {
    if (!name.endsWith(".html")) continue;
    const url = "/" + name.replace(/index\.html$/, "").replace(/\.html$/, "");
    urlToDoor.set(url, doorOf.get(name));
  }
  for (const [name, text] of files) {
    // The store blocks (the CTA, the home hero, llms.txt's store line) are filled from store.json; the
    // JSON-LD may name exactly the listings store.json holds (downloadUrl, installUrl, sameAs).
    const listings = [storeState.app_store_url, storeState.play_url].filter(Boolean);
    const outside = text.replace(/<!-- (cta|hero-cta|stores|signup):start(?: [\w-]+)? -->[\s\S]*?<!-- \1:end -->/g, "")
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, (ld) => listings.reduce((t, u) => t.split(JSON.stringify(u).slice(1, -1)).join(""), ld)).replace(/<a class="src" rel="nofollow noopener" href="https:\/\/apps\.apple\.com\/[^"]+">/g, "")
      // Sourced fact links to another app's Google Play listing (never our own app id) are allowed, like App Store sourced links.
      .replace(/<a class="src" rel="nofollow noopener" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=(?!com\.peacebestillapp\.mobile\b)[^"]+">/g, "")
      // The legal pages' cancel link to Google Play's own subscription settings is not a store listing.
      .replace(/<a class="src" rel="nofollow noopener" href="https:\/\/play\.google\.com\/store\/account\/subscriptions">/g, "");
    const store = outside.match(/apps\.apple\.com|play\.google\.com\/store|download on the app store|get it on google play|\/brand\/stores\/|\/api\/go\/(?:app-store|google-play)\b/i);
    if (store) findings.push(`${name}: a store link or badge outside the store CTA (${store[0]})`);
    for (const b of text.matchAll(/class="store-badge" href="([^"]*)"/g)) if (!/^\/api\/go\/(?:app-store|google-play)(?:\?|$)/.test(b[1])) findings.push(`${name}: a store badge that skips the /api/go/ tap count (${b[1]})`);
    findings.push(...launchFindings(name, withoutUrls(text), storeState));
    findings.push(...claimFindings(name, withoutUrls(text)));
    for (const [re, why] of banned) if (re.test(text)) findings.push(`${name}: ${why} (${text.match(re)[0]})`);
    if (/<form\b/i.test(text)) findings.push(`${name}: a form (sign-ups are closed; the site collects nothing)`);
    if (/<input\b/i.test(text)) findings.push(`${name}: an input (the site collects nothing)`);
    const door = doorOf.get(name);
    if (door !== "mindset" && teachers.test(withoutUrls(text))) findings.push(`${name}: law-of-attraction teacher names on a ${door} page (${withoutUrls(text).match(teachers)[0]})`);
    // The home pages say both doors plainly, "the Bible or manifesting" (her ruling 29 Nov 2026: "it should clearly say both on
    // the homepage"); every other non-mindset page, and every faith page, still never names manifesting.
    if (door !== "mindset" && !HOMES.has(name) && manifesting.test(withoutUrls(text))) findings.push(`${name}: manifesting words on a ${door} page (${withoutUrls(text).match(manifesting)[0]})`);
    if (name.endsWith(".html") && door !== "mindset" && mindsetOnly.test(text)) {
      // Home pages describe both doors by name; only the practice words are kept to mindset pages.
      const hit = text.match(/law of assumption|living in the end/i);
      if (hit) findings.push(`${name}: mindset-practice words on a ${door} page (${hit[0]})`);
    }
    // A link that starts with the folder name on disk is a 404 on the live site.
    if (text.includes('href="/site/public/')) findings.push(`${name}: links /site/public/, which is a folder on disk, not a page address`);
    if (door === "faith" || door === "mindset") {
      for (const h of text.matchAll(/href="(\/[^"#?]*)/g)) {
        const target = urlToDoor.get(h[1]);
        if (target && target !== "neutral" && target !== door) findings.push(`${name}: a ${door} page links a ${target} page (${h[1]})`);
      }
    }
  }
  return findings;
}

// The links a reader can follow: one inside a comment or a script is not a link.
function linksIn(html) {
  const hrefs = [];
  new Parser({ onopentag: (name, attribs) => { if (name === "a" && attribs.href) hrefs.push(attribs.href); } }).end(html);
  return hrefs;
}

// Every page in the sitemap is within three links of the home page: a page deeper than that, or linked from
// nowhere, is one a reader never finds and Google reads as unimportant.
export function tooDeep(files, max = 3) {
  const key = (p) => p.replace(/index\.html$/, "").replace(/\.html$/, "");
  const pages = new Map(files.filter(([n]) => n.endsWith(".html")).map(([n, t]) => [key(`/${n}`), t]));
  const locs = [...(files.find(([n]) => n === "sitemap.xml")?.[1] ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!locs.length) return ["sitemap.xml: no pages listed, so how deep they are is unknown"];
  const seen = new Set(["/"]);
  let frontier = ["/"];
  for (let depth = 0; depth < max; depth++) {
    const next = [];
    for (const from of frontier) {
      for (const href of linksIn(pages.get(from) ?? "")) {
        const url = URL.parse(href, `https://peacebestillapp.com${from}`);
        if (url?.hostname !== "peacebestillapp.com") continue;
        const to = [key(url.pathname), `${url.pathname}/`].find((p) => pages.has(p));
        if (to && !seen.has(to)) { seen.add(to); next.push(to); }
      }
    }
    frontier = next;
  }
  return locs.filter((loc) => !seen.has(new URL(loc).pathname)).map((loc) => `${new URL(loc).pathname}: more than ${max} links from the home page, or linked from nowhere`);
}

// A link to a folder address on this site lands on a built page or on a moved page's redirect (26 Dec 2026:
// the Hallow review linked /bible-verses-for-sleep/, which lives under /questions/ and answered 404).
export function deadLinks(files, moved = MOVED) {
  const pages = new Set(files.map(([n]) => `/${n}`));
  return files.filter(([n]) => n.endsWith(".html")).flatMap(([name, html]) => linksIn(html).flatMap((href) => {
    const url = URL.parse(href, `https://peacebestillapp.com/${name}`);
    const path = url?.hostname === "peacebestillapp.com" ? url.pathname : "";
    if (!path.endsWith("/") || path.startsWith("/api/") || path.startsWith("/open/")) return [];
    return pages.has(`${path}index.html`) || moved[path] ? [] : [`${name}: links ${path}, which is not a page`];
  }));
}

export function readAll() {
  const files = [];
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(html|txt|xml)$/.test(f)) files.push([relative(root, p), readFileSync(p, "utf8")]);
    }
  })(root);
  return files;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain && process.argv.includes("--self-test")) {
  // Fixtures for every store state, never the live store.json (CI must hold the rules before AND after a flip).
  const SOON = { app_store_url: null, play_url: null }, IOS = { app_store_url: "https://apps.apple.com/us/app/x/id1", play_url: null };
  const PLAY = { app_store_url: null, play_url: "https://play.google.com/store/apps/details?id=x" };
  const bad = check([
    ["sp.html", '<a href="/site/public/questions/prayer-for-sleep/">x</a>'],
    ["a.html", '<meta name="pbs:door" content="faith"><p>Black Bible Stories</p><a href="/b">x</a><form action="https://x.example">'],
    ["d.html", '<p>Available now!</p><a href="https://apps.apple.com/us/app/x/id1">get</a>'],
    ["b.html", '<meta name="pbs:door" content="mindset"><p>law of assumption: how to manifest, and the law of attraction</p><link rel="manifest" href="/site.webmanifest">'],
    ["g.html", '<meta name="pbs:door" content="faith"><p>Manifest your blessing.</p>'],
    ["t.html", '<meta name="pbs:door" content="faith"><p>Neville Goddard taught this.</p>'],
    ["gk.html", '<meta name="pbs:door" content="faith"><p>끌어당김의 법칙으로 기도해요.</p>'],
    ["gz.html", '<meta name="pbs:door" content="faith"><p>用祷告来显化。</p>'],
    ["tk.html", '<meta name="pbs:door" content="faith"><p>네빌 고다드가 가르쳤어요.</p>'],
    ["tz.html", '<meta name="pbs:door" content="faith"><p>内维尔·戈达德教过。</p>'],
    ["gt.html", '<meta name="pbs:door" content="neutral"><p>用禱告來顯化。</p>'],
    ["tt.html", '<meta name="pbs:door" content="neutral"><p>內維爾·戈達德教過。</p>'],
    ["h.txt", "- [Gratitude](https://peacebestillapp.com/questions/how-to-manifest/)\n- the law of attraction"],
    ["c.html", "<p>the law of assumption</p><script src=\"https://t.example/x.js\"></script>"],
    ["e.html", "<p>We guarantee sleep. Write to someone@peacebestillapp.com.</p>"],
    ["p.html", '<a class="src" rel="nofollow noopener" href="https://play.google.com/store/apps/details?id=com.peacebestillapp.mobile">get</a>'],
    ["q.html", "<p>Peace Be Still is now on the App Store for iPhone.</p>"],
    ["ak.html", "<p>익명으로 채팅해요.</p>"],
    ["az.html", "<p>匿名聊天。</p>"],
  ], SOON);
  // The App Store is live, Google Play is not: every "not out yet" line that still names the App Store, or
  // the whole app, is caught; a "now on Google Play" is caught.
  const iosBad = check([
    ["l1.html", "<p>Peace Be Still, coming soon to the App Store and Google Play, has Psalm Nights.</p>"],
    ["l2.html", "<p>Peace Be Still, coming soon, has Hush Harbor.</p>"],
    ["l3.html", "<p>Peace Be Still es una app que llega muy pronto al App Store y a Google Play.</p>"],
    ["l4.html", "<p>아직 App Store에 나오기 전이에요.</p>"],
    ["l5.html", "<p>应用上架后是英文的。</p>"],
    ["l6.html", "<p>There is no launch date yet.</p>"],
    ["l7.html", "<p>Now on Google Play for Android.</p>"],
    ["l8.html", '<script type="application/ld+json">{"downloadUrl":"https://apps.apple.com/us/app/other/id9"}</script>'],
    ["l9.html", "<table><tr><td>Rating shown</td><td>Not out yet</td></tr></table>"],
    ["l10.html", '<p>Get it: <a href="/api/go/app-store?ct=home">App Store</a></p>'],
    ["l12.html", "<p>即將在 App Store 上架</p>"],
    ["l11.html", '<!-- cta:start --><a class="store-badge" href="https://apps.apple.com/us/app/x/id1?ct=home&mt=8"><img src="/brand/stores/app-store-en.svg"></a><!-- cta:end -->'],
  ], IOS);
  const iosWant = ["l12.html: says App Store is not out yet", "l1.html: says App Store is not out yet", "l2.html: says the app is not out yet", "l3.html: says App Store is not out yet", "l4.html: says App Store is not out yet", "l5.html: says the app is not out yet", "l6.html: says the app is not out yet", "l7.html: says the app is on Google Play", "l8.html: a store link or badge outside the store CTA", "l9.html: says the app is not out yet", "l10.html: a store link or badge outside the store CTA (/api/go/app-store)", "l11.html: a store badge that skips the /api/go/ tap count"];
  const playBad = check([["m1.html", "<p>Muy pronto en Google Play.</p>"], ["m2.html", "<p>已在 App Store 上架</p>"]], PLAY);
  const playWant = ["m1.html: says Google Play is not out yet", "m2.html: says the app is on App Store"];
  const missingStates = [...iosWant.filter((w) => !iosBad.some((f) => f.includes(w))), ...playWant.filter((w) => !playBad.some((f) => f.includes(w)))];
  if (missingStates.length) { console.error(`check-site --self-test: did not catch: ${missingStates.join("; ")}`); process.exit(1); }
  // The true lines of each state pass: the soon state's own words, and with the App Store live, Google
  // Play's own "coming soon" line, the CTA's "Google Play: coming soon" and the listing in JSON-LD.
  const statesClean = [
    ...check([["s1.html", "<p>Coming soon to the App Store and Google Play. No launch date.</p><span>App Store: coming soon</span>"]], SOON),
    ...check([["s2.html", '<p>Now on the App Store for iPhone. Coming soon to Google Play.</p><span class="store-soon">Google Play: coming soon</span><p>Ya está en el App Store para iPhone. Llega muy pronto a Google Play.</p><p>지금 App Store에 있어요. Google Play에는 곧 나와요.</p><script type="application/ld+json">{"downloadUrl":"https://apps.apple.com/us/app/x/id1"}</script><!-- cta:start --><a class="store-badge" href="/api/go/app-store?ct=home&amp;ppid=p-1"><img src="/brand/stores/app-store-en.svg"></a><!-- cta:end -->']], IOS),
  ];
  if (statesClean.length) { console.error(`check-site --self-test: flagged a true launch line: ${statesClean.join("; ")}`); process.exit(1); }
  const want = ["ak.html: says something is anonymous", "az.html: says something is anonymous", "sp.html: links /site/public/", "gk.html: manifesting words on a faith page", "gz.html: manifesting words on a faith page", "gt.html: manifesting words on a neutral page", "tt.html: law-of-attraction teacher names on a neutral page", "tk.html: law-of-attraction teacher names on a faith page", "tz.html: law-of-attraction teacher names on a faith page", "registered trademark", "a faith page links a mindset page", "a form (sign-ups are closed", "a store link or badge outside the store CTA", "available now", "mindset-practice words on a neutral page", "a script other than JSON-LD", "e.html: outcome or health promise", "e.html: an email address", "g.html: manifesting words on a faith page", "t.html: law-of-attraction teacher names on a faith page", "h.txt: manifesting words on a neutral page (law of attraction)", "p.html: a store link or badge outside the store CTA", "q.html: says the app is on App Store"];
  const missing = want.filter((w) => !bad.some((f) => f.includes(w)));
  if (missing.length) { console.error(`check-site --self-test: did not catch: ${missing.join("; ")}`); process.exit(1); }
  if (bad.some((f) => f.startsWith("b.html"))) { console.error("check-site --self-test: flagged a clean mindset page"); process.exit(1); }
  const cleanFiles = [["ids.html", "<p>익명 설치 ID, 익명의 앱 사용자 ID, 匿名安装编号, 匿名应用用户编号.</p>"], ["es/index.html", "<p>La Biblia o la manifestación: una gran calma, cada noche.</p>"], ["f.html", "<p>Listening does not guarantee sleep. Write to info@peacebestillapp.com.</p>"], ["sg.html", '<p>Write to support@thebiblechat.com.</p><!-- signup:start top --><a class="store-badge" href="/api/go/app-store?ct=x"><img src="/brand/stores/app-store-en.svg"></a><!-- signup:end -->'], ["i.xml", "<loc>https://peacebestillapp.com/questions/how-to-manifest/</loc>"], ["j.html", '<link rel="manifest" href="/site.webmanifest">'], ["k.html", '<a class="src" rel="nofollow noopener" href="https://play.google.com/store/account/subscriptions">cancel</a>'], ["r.html", '<a class="src" rel="nofollow noopener" href="https://play.google.com/store/apps/details?id=com.biblewatch.app&amp;hl=en_US">listing</a>']];
  const clean = [SOON, IOS, PLAY].flatMap((st) => check(cleanFiles, st));
  if (clean.length) { console.error(`check-site --self-test: flagged the legal contact or a negated guarantee: ${clean.join("; ")}`); process.exit(1); }
  const full = check([["llms-full.txt", "# All\n\n<!-- page: https://peacebestillapp.com/a/ door=faith -->\nManifest your blessing.\n<!-- page: https://peacebestillapp.com/b/ door=mindset -->\nHow to manifest, gently.\n"]], SOON);
  if (!full.some((f) => f.startsWith("llms-full.txt https://peacebestillapp.com/a/: manifesting words on a faith page")) || full.some((f) => f.includes("/b/"))) { console.error(`check-site --self-test: llms-full.txt not checked page by page: ${full.join("; ") || "nothing caught"}`); process.exit(1); }
  console.log(`OUTPUT check-site --self-test: caught all ${want.length + iosWant.length + playWant.length} planted faults across 3 store states`);
  process.exit(0);
}

if (isMain) {
const files = readAll();
if (files.length === 0) { console.error("NAMED STOP [NO_PAGES] check-site read zero pages"); process.exit(1); }
const findings = [...check(files), ...tooDeep(files), ...deadLinks(files)];
if (findings.length) { console.error(findings.join("\n")); console.error(`check-site: ${findings.length} finding(s) in ${files.length} files`); process.exit(1); }
console.log(`OUTPUT check-site: ${files.length} files clean`);
}
