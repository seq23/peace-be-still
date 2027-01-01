// Download pages for South Korea, Taiwan, Hong Kong and Singapore, each in English and the country's own language
// (her ask 29 Nov 2026: "ok so we need landing pages for people in taiwan hongkong singapore to go ahead and download
// now some people speak english. the pages to get them to download should be in both english and their langages and
// incl s korea too"; "all of the pages need a CTA to download our app tho in both stores").
// ONE template: this file holds the structure (path, language, storefront, which Bible, which pages each door links);
// site/content/countries/<lang>.mjs hold only the words. A missing field stops the build (NAMED STOP [COUNTRY_TEXT]).
// Rules (site/test/countries.test.mjs, site/test/mindset.test.mjs, site/scripts/check-site.mjs):
// - two-door pages, like the home pages: the lead and the Mindset card carry no faith words, the God's Word card no
//   manifesting words, and each card links only its own door's pages; no teacher names, no manifesting words at all;
// - the download sits above the fold (the hero badges, right under the title, before the 320 px fold) and again in the CTA block (#get-the-app), both stores, each
//   badge opening that country's storefront in the page's language (store-links.mjs STOREFRONTS);
// - only what is true today: since 1.0.1 (App Store and Google Play) the screens, the whole Bible and chat follow the
//   phone's language (Korean, Simplified and Traditional Chinese); the spoken audio (Bible reading, night sessions)
//   is English and Spanish only; prices are facts() (US prices; each store shows the country's own); no dates.
import { readFileSync } from "node:fs";
import { facts, BASE, fillStores, headerHtml, footerHtml, storeCtaHtml, storeHeroHtml, sourceOf, snippetFindings, STORE_STATES } from "./parts.mjs";
import { V } from "./scripture.mjs";
import { PICTURE_ALT } from "./link-pictures.mjs";
import * as EN from "./countries/en.mjs";
import * as KO from "./countries/ko.mjs";
import * as TW from "./countries/zh-Hant-TW.mjs";
import * as HK from "./countries/zh-Hant-HK.mjs";
import * as SG from "./countries/zh-Hans-SG.mjs";
import { softMin } from "../../scripts/lib/soft-limit.mjs";

const F = facts();
// The app's own strings, quoted, never retyped (app/src/i18n).
function app(lang) {
  const s = JSON.parse(readFileSync(new URL(`../../app/src/i18n/${lang}.json`, import.meta.url), "utf8"));
  return (k) => { if (!s[k]) throw new Error(`NAMED STOP [COUNTRY_APP_STRING] ${k} (${lang})`); return s[k]; };
}

// Each door card links three pages of its own door, in the page's language (or the nearest one that has them:
// Traditional Chinese has no question pages yet, so Taiwan and Hong Kong link the Simplified ones, marked as such).
const LINKS = {
  en: { faith: ["/questions/psalms-for-sleep/", "/questions/bible-affirmations/", "/questions/bedtime-prayer/"], mindset: ["/mindset/", "/questions/369-method/", "/questions/sats-method/"] },
  ko: { faith: ["/ko/", "/ko/questions/dawn-prayer-bible-verses/", "/ko/questions/bible-affirmations/"], mindset: ["/ko/questions/369-method/", "/ko/questions/sats-method/", "/ko/questions/rampage-of-appreciation/"] },
  zh: { faith: ["/zh/questions/bedtime-prayer/", "/zh/questions/bible-verses-for-sleepless-nights/", "/zh/questions/bible-affirmations/"], mindset: ["/zh/questions/369-method/", "/zh/questions/sats-method/", "/zh/questions/rampage-of-appreciation/"] },
};

// cc: the country; lang: the words language; tag: the page's hreflang and <html lang>; bible: the scripture
// language; links: which LINKS set (and its hreflang when it differs from the page); sf: the storefront key.
export const SPEC = [
  { cc: "kr", lang: "ko", tag: "ko-KR", path: "/kr/", bible: "ko", links: "ko", sf: "kr-ko", T: KO, og: "og-ko.png", locale: "ko_KR" },
  { cc: "kr", lang: "en", tag: "en-KR", path: "/kr/en/", bible: "en", links: "en", sf: "kr-en", T: EN, og: "og.png", locale: "en_KR" },
  { cc: "tw", lang: "zh-Hant", tag: "zh-Hant-TW", path: "/tw/", bible: "zh-Hant", links: "zh", linksLang: "zh-Hans", sf: "tw-zh", T: TW, og: "og.png", locale: "zh_TW" },
  { cc: "tw", lang: "en", tag: "en-TW", path: "/tw/en/", bible: "en", links: "en", sf: "tw-en", T: EN, og: "og.png", locale: "en_TW" },
  { cc: "hk", lang: "zh-Hant", tag: "zh-Hant-HK", path: "/hk/", bible: "zh-Hant", links: "zh", linksLang: "zh-Hans", sf: "hk-zh", T: HK, og: "og.png", locale: "zh_HK" },
  { cc: "hk", lang: "en", tag: "en-HK", path: "/hk/en/", bible: "en", links: "en", sf: "hk-en", T: EN, og: "og.png", locale: "en_HK" },
  { cc: "sg", lang: "zh-Hans", tag: "zh-Hans-SG", path: "/sg/", bible: "zh-Hans", links: "zh", sf: "sg-zh", T: SG, og: "og-zh.png", locale: "zh_SG" },
  { cc: "sg", lang: "en", tag: "en-SG", path: "/sg/en/", bible: "en", links: "en", sf: "sg-en", T: EN, og: "og.png", locale: "en_SG" },
];
// The verse each page's God's Word section quotes: the words the app is named for.
export const VERSE = "MAR 4:39";

const FIELDS = ["title", "description", "h1", "lead", "doorsH", "doorsP", "faqH", "langName"];
const CARD = ["h", "p", "li", "links"];
/** Every way a words file can fall short of the template. */
export function textIssues(spec = SPEC) {
  const out = [];
  for (const s of spec) {
    const w = s.T.words({ F, app: app(s.lang), cc: s.cc });
    const id = `${s.path} (${s.tag})`;
    for (const k of FIELDS) if (typeof w[k] !== "string" || !w[k].trim()) out.push(`${id}: missing ${k}`);
    for (const d of ["faith", "mind"]) {
      for (const k of CARD) if (!w[d]?.[k] || (Array.isArray(w[d][k]) && !w[d][k].length)) out.push(`${id}: missing ${d}.${k}`);
      if (w[d]?.li?.length !== 3) out.push(`${id}: ${d}.li must be 3 points`);
      if (w[d]?.links?.length !== 3) out.push(`${id}: ${d}.links must be 3 labels`);
    }
    for (const k of ["h", "p"]) if (!w.gw?.[k]) out.push(`${id}: missing gw.${k}`);
    for (const k of ["h", "free", "paid", "price"]) if (!w.what?.[k] || (Array.isArray(w.what[k]) && !w.what[k].length)) out.push(`${id}: missing what.${k}`);
    if (!w.speaks?.h || !w.speaks?.p) out.push(`${id}: missing speaks`);
    if (!Array.isArray(w.faq) || !w.faq.length || w.faq.some((x) => !x?.[0] || !x?.[1])) out.push(`${id}: FAQ pairs missing or incomplete`);
    else softMin(w.faq.length, 2, `${id} FAQ pairs`);
  }
  return out;
}
{
  const bad = textIssues();
  if (bad.length) throw new Error(`NAMED STOP [COUNTRY_TEXT]\n${bad.join("\n")}`);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Strip tags until none are left (one pass can leave a tag rebuilt from pieces: CodeQL js/incomplete-multi-character-sanitization).
const untag = (h) => { let s = String(h), t; do { t = s; s = s.replace(/<[^>]*>/g, ""); } while (s !== t); return s.replace(/[<>]/g, ""); };
const plain = (h) => untag(h).replace(/\s+/g, " ").trim();
const twinOf = (s) => SPEC.find((x) => x.cc === s.cc && x !== s);

function card(id, d, paths, linksLang, pageLang) {
  return `<!-- door:${id} --><div class="card door-card">
        <div class="head"><h3>${d.h}</h3></div>
        <p>${d.p}</p>
        <ul>
${d.li.map((x) => `          <li>${x}</li>`).join("\n")}
        </ul>
        <ul class="door-links">
${paths.map((p, i) => `          <li><a href="${p}"${linksLang && linksLang !== pageLang ? ` hreflang="${linksLang}"` : ""}>${d.links[i]}</a></li>`).join("\n")}
        </ul>
      </div><!-- /door:${id} -->`;
}

/** One country page, before the store words and CTA are filled (applyCta fills the CTA and hero blocks). */
export function countryHtml(s) {
  const w = s.T.words({ F, app: app(s.lang), cc: s.cc });
  const twin = twinOf(s);
  const url = `${BASE}${s.path}`;
  const L = LINKS[s.links];
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": `${url}#page`, url, name: w.title, description: w.description, inLanguage: s.tag, isPartOf: { "@id": `${BASE}/#site` }, about: { "@id": `${BASE}/#app` }, datePublished: "2026-11-29", dateModified: "2026-11-29" },
    { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: w.faq.map(([q, a]) => ({ "@type": "Question", name: plain(q), acceptedAnswer: { "@type": "Answer", text: plain(a) } })) },
  ] };
  return `<!doctype html>
<html lang="${s.tag}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(w.title)}</title>
<meta name="description" content="${esc(w.description)}">
<meta name="pbs:door" content="neutral">
<meta name="pbs:storefront" content="${s.sf}">
<link rel="canonical" href="${url}">${s.lang === "en" ? `\n<meta name="robots" content="noindex">` : ""}
<meta name="theme-color" content="#F4F0E6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1A22" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/styles.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Peace Be Still">
<meta property="og:title" content="${esc(w.title)}">
<meta property="og:description" content="${esc(w.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/${s.og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">${PICTURE_ALT[s.og] ? `\n<meta property="og:image:alt" content="${esc(PICTURE_ALT[s.og])}">` : ""}
<meta property="og:locale" content="${s.locale}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${headerHtml(s.lang, null, "neutral", [twin.path, twin.tag, twin.T.words({ F, app: app(twin.lang), cc: twin.cc }).langName])}
<main id="main">
  <div class="wrap hero solo">
    <div class="hero-text">
      <h1>${w.h1}</h1>
      <!-- claim:start --><!-- claim:end -->
      <p class="lead" id="what">${w.lead}</p>
      <!-- hero-cta:start --><!-- hero-cta:end -->
    </div>
  </div>
  <section class="wrap" aria-labelledby="doors-h">
    <div class="section-head">
      <h2 id="doors-h">${w.doorsH}</h2>
      <p class="lead">${w.doorsP}</p>
    </div>
    <div class="doors">
      ${card("faith", w.faith, L.faith, s.linksLang, s.lang)}
      ${card("mindset", w.mind, L.mindset, s.linksLang, s.lang)}
    </div>
  </section>
  <section id="gods-word" aria-labelledby="gods-word-h">
    <div class="wrap section-head door-section">
      <h2 id="gods-word-h">${w.gw.h}</h2>
      <p class="lead">${w.gw.p}</p>
    </div>
    <div class="band">
      <div class="wrap">${V(VERSE, s.bible)}</div>
    </div>
  </section>
  <section class="wrap article" aria-labelledby="what-h">
    <h2 id="what-h">${w.what.h}</h2>
    <ul>
${w.what.free.map((x) => `      <li>${x}</li>`).join("\n")}
    </ul>
    <p>${w.what.paid}</p>
    <p>${w.what.price}</p>
    <h2>${w.speaks.h}</h2>
    <p>${w.speaks.p}</p>
    <section class="qa" id="faq"><h2>${w.faqH}</h2>
      <div class="faq">
${w.faq.map(([q, a]) => `        <div><h3>${q}</h3><p>${a}</p></div>`).join("\n")}
      </div>
    </section>${w.credit ? `\n    <p class="muted">${w.credit}</p>` : ""}
  </section>
</main>
${storeCtaHtml(s.lang === "en" ? "en" : s.lang)}
${footerHtml(s.lang, "2026-11-29", "neutral", false, false)}
</body>
</html>
`;
}

/** [path, html] for every country page, store words filled; the build writes them, then applyCta fills the badges. */
export function countryPages() {
  const bad = [];
  for (const [state, store] of Object.entries(STORE_STATES)) for (const s of SPEC) {
    const w = s.T.words({ F, app: app(s.lang), cc: s.cc });
    bad.push(...snippetFindings(`${s.path} [${state}]`, fillStores(w.title, s.lang, store), fillStores(w.description, s.lang, store)));
  }
  if (bad.length) throw new Error(`NAMED STOP [SNIPPET_LENGTH]\n${[...new Set(bad.map((b) => b.replace(/ \[\w+\]:/, ":")))].join("\n")}`);
  return SPEC.map((s) => [s.path, fillStores(countryHtml(s), s.lang)]);
}
export { sourceOf, storeHeroHtml };
