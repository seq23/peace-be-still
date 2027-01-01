#!/usr/bin/env node
// Builds the hand-written seed question pages (page-shape: answer first, question headings, FAQ,
// schema, dates, ending in the store call to action) from site/content/questions.mjs, plus the two
// question indexes. The search-loop engine adds its own pages to the same folder later.
// Run: node site/scripts/build-seed-pages.mjs   (then node site/scripts/build-sitemap.mjs)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PAGES } from "../content/questions.mjs";
import { ENGINE_GROUPS, ENGINE_NOTES, GENERAL_GROUPS, LIST_CHANGED } from "../content/question-groups.mjs";
import { storeCtaHtml, labelTables, headerHtml, footerHtml, isLocal, BASE, fillStores, orgSameAs, storeConfig, storeWords, INDEX_WORDS, STORE_STATES, snippetFindings, signupHtml, sourceOf } from "../content/parts.mjs";
import { applyCta } from "./apply-cta.mjs";
import { legalPages } from "../content/legal.mjs";
import { EN_TWIN, twinAlts } from "../content/diaspora-zh.mjs";
import { homeHtml } from "../content/home.mjs";
import { countryPages } from "../content/countries.mjs";
import { linkPicture, pictureAlt } from "../content/link-pictures.mjs";

const pub = process.env.PBS_SITE_OUT || new URL("../public/", import.meta.url).pathname; // PBS_SITE_OUT: site/test/built-pages.test.mjs builds into a copy
const ENTITY = JSON.parse(readFileSync(new URL("../../entity.json", import.meta.url), "utf8"));
const SAME_AS = orgSameAs();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const brandTitle = (title) => /Peace Be Still/i.test(title) ? title : `${title} · Peace Be Still`;
// A page may give its whole title as written (plainTitle), where the panel fixed it and the brand would not fit.
const pageTitle = (p) => p.plainTitle ? p.title : brandTitle(p.title);
const LANGUAGE_NAME = { en: "English", es: "Español", ko: "한국어", "zh-Hans": "简体中文" };
const LANGUAGE_LABEL = { en: "Read in another language", es: "Leer en otro idioma", ko: "다른 언어로 읽기", "zh-Hans": "阅读其他语言版本" };
import { extractHtmlText } from "../../scripts/lib/html-text.mjs";
const text = (html) => extractHtmlText(html, { skipElements: [], quoteTags: true }).replace(/\s+/g, " ").trim();

// Words the page frame uses, per page language. `faq` heads the FAQ block on every page, so it is
// phrased as the question a reader is asking (Search Readiness b3: at least one H2 is a question;
// 24 Nov 2026, 32 pages had none). Korean and Chinese pages crumb to their landing (/ko/,
// /zh/), which lists every page in that language; there is no Korean or Chinese question index.
const L = {
  en: { home: "/", index: "/questions/", indexName: "Questions", crumbs: "Breadcrumb", quick: "What is the short answer?", best: "What this page is best for", pick: "Our pick", faq: "What else do people ask?", more: "What should you read next?", sources: "Sources", by: "By", maker: "a Spry Labs app", pub: "Published", upd: "Updated" },
  es: { home: "/es/", index: "/es/preguntas/", indexName: "Preguntas", crumbs: "Ruta", quick: "¿Cuál es la respuesta corta?", best: "Para quién es esta página", pick: "Nuestra recomendación", faq: "¿Qué más se pregunta?", more: "¿Qué puedes leer ahora?", sources: "Fuentes", by: "Por", maker: "una app de Spry Labs", pub: "Publicado", upd: "Actualizado" },
  ko: { home: "/ko/", index: "/ko/", indexName: "새벽기도", crumbs: "현재 위치", quick: "짧게 답하면 무엇인가요?", best: "이런 분께 맞는 글이에요", pick: "추천", faq: "더 궁금한 점이 있으신가요?", more: "다음에는 무엇을 읽을까요?", sources: "출처", by: "", maker: "Spry Labs가 만든 앱", pub: "처음 올린 날", upd: "수정한 날" },
  "zh-Hans": { home: "/zh/", index: "/zh/", indexName: "中文首页", crumbs: "当前位置", quick: "简单来说是什么？", best: "适合谁读", pick: "推荐", faq: "大家还常问什么？", more: "接下来可以读什么？", sources: "出处", by: "", maker: "Spry Labs 出品的应用", pub: "发布于", upd: "更新于", colon: "：" },
};

// hreflang: p.alt (the Spanish/English twin) or p.alts ([[lang, path], ...], self included), plus x-default.
function hreflangs(p, url) {
  if (p.alts) return [...p.alts.map(([l, path]) => `<link rel="alternate" hreflang="${l}" href="${BASE}${path}">`), `<link rel="alternate" hreflang="x-default" href="${BASE}${p.xDefault || p.alts.find(([l]) => l === "en")?.[1] || p.path}">`].map((x) => `\n${x}`).join("");
  if (p.alt) return `\n<link rel="alternate" hreflang="${p.lang}" href="${url}">\n<link rel="alternate" hreflang="${p.lang === "es" ? "en" : "es"}" href="${BASE}${p.alt}">`;
  return "";
}

// The store buttons near the top of a page: the same block as the home hero, filled by apply-cta.mjs.
const STORE_TOP = "  <!-- hero-cta:start --><!-- hero-cta:end -->\n";
function render(p) {
  const es = p.lang === "es";
  const t = L[p.lang] || L.en;
  const url = `${BASE}${p.path}`;
  const home = t.home;
  const index = t.index;
  const indexName = t.indexName;
  const og = p.og || linkPicture(p);
  // A door's hub (the Mindset page) crumbs straight to home; question pages go through the index; a page
  // with a parent ([name, path], the Mindset vs pages) goes through that parent instead.
  const crumbs = [["Peace Be Still", isLocal(p.lang) ? "/" : home], ...(p.parent ? [p.parent] : (isLocal(p.lang) && p.path === index) || p.hub ? [] : [[indexName, index]])];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      // A page that offers our app by name (site/content/stella.mjs, appPage) is a WebPage, not an Article.
      { "@type": p.appPage ? "WebPage" : "Article", "@id": `${url}#${p.appPage ? "webpage" : "article"}`, headline: p.ldName || p.h1, description: p.description, inLanguage: p.lang, url,
        datePublished: p.published, dateModified: p.updated, image: `${BASE}/${og}`,
        author: { "@type": "Organization", "@id": `${BASE}/#org`, name: "Peace Be Still", url: `${BASE}/`, logo: `${BASE}/icon-512.png`, sameAs: SAME_AS, parentOrganization: ENTITY.parentOrganization },
        publisher: { "@type": "Organization", "@id": `${BASE}/#org`, name: "Peace Be Still", url: `${BASE}/`, logo: { "@type": "ImageObject", url: `${BASE}/icon-512.png` }, sameAs: SAME_AS, parentOrganization: ENTITY.parentOrganization },
        isPartOf: { "@id": `${BASE}/#site` },
        ...(p.audience ? { audience: { "@type": "Audience", audienceType: p.audience } } : {}),
        speakable: { "@type": "SpeakableSpecification", cssSelector: ["#what", "#faq"] } },
      { "@type": "BreadcrumbList", itemListElement: [...crumbs, [p.ldName || p.h1, p.path]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${BASE}${path}` })) },
      { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: p.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: text(a) } })) },
      // A promo-code page (site/content/promo-code.mjs) names its free offer: an Offer at price 0, never a Coupon.
      ...(p.freeOffer ? [{ "@type": "Offer", "@id": `${url}#offer`, name: "Peace Be Still free version", price: "0", priceCurrency: "USD", description: text(p.freeOffer), url: `${BASE}/`, seller: { "@id": `${BASE}/#org` }, itemOffered: { "@type": "MobileApplication", name: "Peace Be Still" } }] : []),
      // One SoftwareApplication, for our app only, with the single price-0 Offer: no rating, review or coupon.
      ...(p.appPage ? [{ "@type": "SoftwareApplication", "@id": `${url}#app`, name: "Peace Be Still", operatingSystem: "iOS, Android", applicationCategory: "LifestyleApplication", url: `${BASE}/`, offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: text(p.appPage) }, publisher: { "@id": `${BASE}/#org` } }] : []),
      ...(p.videos?.length ? p.videos.map((v) => ({
        "@type": "VideoObject",
        "@id": `${url}#video-${v.id}`,
        name: v.title,
        description: v.description,
        inLanguage: p.lang,
        thumbnailUrl: `${BASE}${v.poster || `/api/story-art/${v.posterId || v.id}.webp`}`,
        contentUrl: `${BASE}${v.src || `/api/story-shorts/${v.id}.mp4`}`,
        uploadDate: `${p.updated}T00:00:00Z`,
        duration: v.durationIso || "PT55S",
        publisher: { "@id": `${BASE}/#org` },
      })) : []),
    ],
  };
  // A video with inBody is shown by the page's own section (site/content/bible-chat.mjs), not here.
  const shorts = (p.videos || []).filter((v) => !v.inBody);
  const videosHtml = shorts.length ? `  <section class="qa shorts-preview" id="watch-shorts"><h2>${es ? "Mira historias bíblicas animadas en 1 minuto" : "Watch 1-minute animated Bible Story Shorts"}</h2>
    <p class="muted">${es ? "Escucha el relato en español con la Reina-Valera 1909 palabra por palabra." : "Animated Bible stories narrated with word-for-word King James scripture — watch free below, or hear the full stories in Peace Be Still."}</p>
    <div class="shorts-grid">
${shorts.map((v) => `      <figure class="short-card">
        <video controls preload="none" playsinline poster="/api/story-art/${esc(v.posterId || v.id)}.webp" aria-label="${esc(v.title)}">
          <source src="/api/story-shorts/${esc(v.id)}.mp4" type="video/mp4">
        </video>
        <figcaption><strong>${esc(v.title)}</strong><span>${esc(v.passageRef)}</span></figcaption>
      </figure>`).join("\n")}
    </div>
  </section>\n` : "";
  // A section with no heading of its own (a sign-up block) is placed as written.
  const sections = p.sections.map(([h, body]) => h === null ? body : `  <section class="qa"><h2>${h}</h2>\n${body}\n  </section>`).join("\n");
  const faq = p.faq.map(([q, a]) => `      <div><h3>${q}</h3><p>${a}</p></div>`).join("\n");
  // Another app's own store listing is linked as a sourced fact (check-site allows exactly this shape).
  // A third item "nofollow" (a competitor's own page, cited on a comparison) passes it no ranking.
  const srcLink = (n, u, rel) => /^https:\/\/(?:apps\.apple\.com\/|play\.google\.com\/store\/apps\/details\?)/.test(u) ? `<a class="src" rel="nofollow noopener" href="${u}">${n}</a>` : rel === "nofollow" ? `<a rel="nofollow noopener" href="${u}">${n}</a>` : `<a href="${u}">${n}</a>`;
  const sources = p.sources?.length ? `  <section class="qa"><h2>${p.sourcesTitle || t.sources}</h2>${p.sourcesNote ? `<p>${p.sourcesNote}</p>` : ""}<ul>${p.sources.map(([n, u, rel]) => `<li>${srcLink(n, u, rel)}</li>`).join("")}</ul></section>` : "";
  const related = (p.related || []).map((r) => BY_PATH.get(r));
  const relatedHtml = related.length ? `  <section class="qa related"><h2>${p.relatedTitle || t.more}</h2><ul>${related.map((r) => `<li><a href="${r.path}"${r.lang !== p.lang ? ` hreflang="${r.lang}"` : ""}>${r.indexLabel || r.h1}</a></li>`).join("")}</ul></section>` : "";
  const translations = (p.alts ?? []).filter(([lang, path]) => path !== p.path && LANGUAGE_NAME[lang]);
  const translationNav = translations.length ? `  <nav class="crumbs" aria-label="${LANGUAGE_LABEL[p.lang]}">${translations.map(([lang, path]) => `<a href="${path}" lang="${lang}" hreflang="${lang}">${LANGUAGE_NAME[lang]}</a>`).join(" · ")}</nav>\n` : "";
  const pick = p.pick ? `  <aside class="pick" aria-label="${t.pick}"><span class="lab">${t.pick}</span>${p.pick}</aside>\n  <p class="muted disclosure">${es ? "Nosotros hacemos Peace Be Still, así que toma nuestra recomendación con eso en mente; los datos sobre otras apps enlazan a la página donde los leímos." : "We make Peace Be Still, so weigh our pick accordingly; facts about other apps link to where we read them."}</p>\n` : "";
  const naNames = typeof p.notAffiliated === "string" ? p.notAffiliated : "Bible Chat";
  return `<!doctype html>
<html lang="${p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(pageTitle(p))}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="pbs:door" content="${p.door}">
<link rel="canonical" href="${url}">${hreflangs(p, url)}
<meta name="theme-color" content="#F4F0E6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1A22" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/styles.css">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Peace Be Still">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.ogDescription || p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">${p.ogAlt || pictureAlt(og) ? `\n<meta property="og:image:alt" content="${esc(p.ogAlt || pictureAlt(og))}">` : ""}
<meta property="og:locale" content="${{ en: "en_US", es: "es_US", ko: "ko_KR", "zh-Hans": "zh_CN" }[p.lang]}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${headerHtml(p.lang, isLocal(p.lang) ? "/" : null, p.door)}
<main id="main" class="wrap article">
  <nav class="crumbs" aria-label="${t.crumbs}">${crumbs.map(([n, h]) => `<a href="${h}">${n}</a>`).join(" › ")}</nav>
  <h1>${p.h1}${p.h1Note ? ` <small class="h1-note">${p.h1Note}</small>` : ""}</h1>
${p.claim ? "  <!-- claim:start --><!-- claim:end -->\n" : ""}  <p class="lead" id="what">${p.definition}</p>
${p.smallPrint ? `  <p class="muted fine not-affiliated first-screen">${p.smallPrint}</p>\n` : ""}${p.heroNote ? `  <!-- hero-cta:start --><!-- hero-cta:end -->\n  ${p.heroNote}\n` : isLocal(p.lang) || p.smallPrint ? STORE_TOP : ""}${p.quick ? `  <section class="qa"><h2>${t.quick}</h2><p>${p.quick}</p><p class="muted">${t.best}${t.colon || ": "}${p.bestFor}</p></section>\n` : ""}${p.storeTop === "quick" ? STORE_TOP : ""}${pick}${sections}
${videosHtml}  <section class="qa" id="faq"><h2>${t.faq}</h2>
    <div class="faq">
${faq}
    </div>
  </section>
${relatedHtml}
${translationNav}${sources}
${p.notAffiliated ? `  <p class="muted not-affiliated">${es ? `Peace Be Still no está afiliada con ${naNames} ni con ninguna app nombrada aquí.` : `Peace Be Still is not affiliated with ${naNames} or any app named here.`} ${es ? "Los nombres se usan solo para identificar las apps." : "Names are used only to identify the apps."}</p>\n` : ""}  <p class="byline">${t.by ? `${t.by} ` : ""}Peace Be Still · ${t.maker} · ${t.pub} ${p.publishedText} · ${t.upd} ${p.updatedText}</p>
</main>
${storeCtaHtml(p.lang)}
${footerHtml(p.lang, p.updated, p.door, p.noMindset)}
</body>
</html>
`;
}

// The Search Loop engine writes its own pages into site/public/questions/. The index lists those too: with only
// the hand-written pages listed, nothing on the site linked to them (25 orphans, 23 Dec 2026).
function enginePages(lang) {
  const dir = join(pub, "questions");
  return readdirSync(dir).sort().flatMap((slug) => {
    const file = join(dir, slug, "index.html");
    if (!existsSync(file)) return [];
    const html = readFileSync(file, "utf8");
    const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]);
    if (!html.includes('class="search-loop-page"') || metas.some((m) => /noindex/i.test(m))) return [];
    if (html.match(/<html\b[^>]*\blang="([a-z]+)/)?.[1] !== lang) return [];
    const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].trim();
    if (!h1) throw new Error(`NAMED STOP [ENGINE_PAGE_NO_H1] questions/${slug} has no heading to link it by`);
    const group = lang === "en" ? Object.keys(ENGINE_GROUPS).find((g) => ENGINE_GROUPS[g].includes(slug)) : undefined;
    return [{
      path: `/questions/${slug}/`,
      h1,
      indexNote: ENGINE_NOTES[slug],
      description: metas.find((m) => /\bname="description"/.test(m))?.match(/\bcontent="([^"]*)"/)?.[1] ?? "",
      door: html.match(/<meta name="pbs:door" content="(\w+)"/)?.[1] ?? (group && !GENERAL_GROUPS.includes(group) ? "faith" : undefined),
      group,
      modified: html.match(/"dateModified":\s*"(\d{4}-\d\d-\d\d)/)?.[1],
    }];
  });
}

// The index says when it last changed: the day its list changed, or a newer date on a page it lists.
const indexDate = (lang, list) => [LIST_CHANGED[lang], ...list.map((p) => p.modified ?? p.updated)].filter(Boolean).sort().at(-1);
const shownDate = (iso, locale) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

function renderIndex(lang, list) {
  const es = lang === "es";
  const path = es ? "/es/preguntas/" : "/questions/";
  const { title, description: desc } = INDEX_WORDS[es ? "es" : "en"];
  const groups = [...new Set(list.map((p) => p.group || (es ? "Más preguntas" : "More questions")))];
  const li = (p) => `    <li><span class="door-lab">${p.door === "faith" ? (es ? "Palabra de Dios" : "God's Word") : p.door === "mindset" ? (es ? "Mentalidad" : "Mindset") : (es ? "Para todos" : "For everyone")}</span><a href="${p.path}">${p.indexLabel || p.h1}</a><span class="muted">${p.indexNote || p.description}</span></li>`;
  const items = groups.map((g) => `  <h2 class="qgroup">${g}</h2>\n  <ul class="qlist">\n${list.filter((p) => (p.group || (es ? "Más preguntas" : "More questions")) === g).map(li).join("\n")}\n  </ul>`).join("\n");
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="pbs:door" content="neutral">
<link rel="canonical" href="${BASE}${path}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/styles.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Peace Be Still">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${BASE}${path}">
<meta property="og:image" content="${BASE}/${linkPicture({ path, lang, door: "neutral" })}">
<meta property="og:image:alt" content="${esc(pictureAlt(linkPicture({ path, lang, door: "neutral" })))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", url: `${BASE}${path}`, name: title, inLanguage: lang, dateModified: indexDate(lang, list), isPartOf: { "@id": `${BASE}/#site` }, publisher: { "@type": "Organization", "@id": `${BASE}/#org`, name: "Peace Be Still", url: `${BASE}/`, logo: `${BASE}/icon-512.png`, sameAs: SAME_AS, parentOrganization: ENTITY.parentOrganization }, breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Peace Be Still", item: `${BASE}${es ? "/es/" : "/"}` }, { "@type": "ListItem", position: 2, name: es ? "Preguntas" : "Questions", item: `${BASE}${path}` }] } })}</script>
</head>
<body>
${headerHtml(lang, null)}
<main id="main" class="wrap article">
  <nav class="crumbs" aria-label="${es ? "Ruta" : "Breadcrumb"}"><a href="${es ? "/es/" : "/"}">Peace Be Still</a></nav>
  <h1>${es ? "Preguntas" : "Questions"}</h1>
  <p class="lead">${es ? "Respuestas claras, con versículos citados palabra por palabra." : "Plain answers, with every verse quoted word for word."}</p>
${items}
  <p class="byline">${es ? `Por Peace Be Still · una app de Spry Labs · Actualizado el ${shownDate(indexDate(lang, list), "es-ES")}` : `By Peace Be Still · a Spry Labs app · Updated ${shownDate(indexDate(lang, list), "en-GB")}`}</p>
</main>
${storeCtaHtml(lang)}
${footerHtml(lang)}
</body>
</html>
`;
}

function write(path, html) {
  const file = join(pub, path.replace(/^\//, ""), "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, labelTables(html));
}

const UPDATED = PAGES.map((p) => p.updated).sort().at(-1);
const BY_PATH = new Map(PAGES.map((p) => [p.path, p]));
// Internal links are checked here: every related path must be a built page, and a faith page never
// links a mindset page (or the reverse).
for (const p of PAGES) for (const r of p.related || []) {
  const t = BY_PATH.get(r);
  if (!t) { console.error(`NAMED STOP [RELATED_MISSING] ${p.path} links ${r}, which is not a page`); process.exit(1); }
  if (t.door !== "neutral" && p.door !== "neutral" && t.door !== p.door) { console.error(`NAMED STOP [DOOR_LINK] ${p.path} (${p.door}) links ${r} (${t.door})`); process.exit(1); }
}
if (PAGES.length === 0) { console.error("NAMED STOP [NO_SEED_PAGES] content/questions.mjs holds no pages"); process.exit(1); }
// The search snippet (b1/b2): every page's title and description fit, in every store state, before
// anything is written. site/test/snippet.test.mjs holds the built pages (home, legal, engine) to the same.
{
  const bad = [];
  for (const [state, store] of Object.entries(STORE_STATES)) {
    for (const p of PAGES) bad.push(...snippetFindings(`${p.path} [${state}]`, fillStores(pageTitle(p), p.lang, store), fillStores(p.description, p.lang, store)));
    for (const [lang, w] of Object.entries(INDEX_WORDS)) bad.push(...snippetFindings(`${lang} index [${state}]`, fillStores(w.title, lang, store), fillStores(w.description, lang, store)));
  }
  if (bad.length) { console.error(`NAMED STOP [SNIPPET_LENGTH]\n${[...new Set(bad.map((b) => b.replace(/ \[\w+\]:/, ":")))].join("\n")}`); process.exit(1); }
}
// Every {{stores.*}} token (the launch state, from store.json) is filled here, per page language.
for (const p of PAGES) write(p.path, fillStores(render(p), p.lang));
write("/questions/", fillStores(renderIndex("en", [...PAGES.filter((p) => p.lang === "en" && p.listed !== false), ...enginePages("en")]), "en"));
write("/es/preguntas/", fillStores(renderIndex("es",[...PAGES.filter((p) => p.lang === "es" && p.listed !== false), ...enginePages("es")]), "es"));
// The two home pages (two equal doors), from site/content/home.mjs.
writeFileSync(join(pub, "index.html"), homeHtml("en"));
writeFileSync(join(pub, "es/index.html"), homeHtml("es"));
// The country download pages (/kr/, /tw/, /hk/, /sg/ and their /en/ twins), from site/content/countries.mjs.
const COUNTRY = countryPages();
for (const [path, html] of COUNTRY) write(path, html);
// Shared parts inside the hand-written pages, between markers.
const STATIC = [["about.html", "en", "/about"], ["support.html", "en", "/support", "2026-12-27"], ["es/soporte.html", "es", "/es/soporte", "2026-12-27"], ["404.html", "en", "/404"]];
let filled = 0;
for (const [f, lang, path, updated] of STATIC) {
  const file = join(pub, f);
  let s = readFileSync(file, "utf8");
  const before = s;
  s = s.replace(/<!-- footer:start -->[\s\S]*?<!-- footer:end -->/, `<!-- footer:start -->${footerHtml(lang, updated)}<!-- footer:end -->`);
  s = s.replace(/<!-- waitlist:start -->[\s\S]*?<!-- waitlist:end -->/, storeCtaHtml(lang));
  if (!s.includes("<!-- footer:start -->")) { console.error(`NAMED STOP [NO_FOOTER_MARKER] ${f}`); process.exit(1); }
  if (s !== before) { writeFileSync(file, s); filled++; }
}
// The legal pages, rendered from legal/*.md, legal/es, legal/ko and legal/zh (site/content/legal.mjs).
const legal = legalPages();
for (const [f, html] of legal) { mkdirSync(dirname(join(pub, f)), { recursive: true }); writeFileSync(join(pub, f), html); }
// llms.txt: the store line (launch state and listing links, from store.json) and the question and
// landing pages list (from PAGES), each between markers.
{
  const f = join(pub, "llms.txt");
  const s = readFileSync(f, "utf8");
  const item = (p) => `- [${p.indexLabel || p.h1}](${BASE}${p.path}): ${p.indexNote || p.description}`;
  // A page marked listed: false (a Mindset vs page or a manifesting-and-the-Bible page, whose names carry manifesting
  // words) is reached from its own Mindset index, never from this neutral file or the neutral index.
  // nearTop: a page listed with the comparisons, near the top of llms.txt, wherever its path sits.
  const isCompare = (p) => (p.path.startsWith("/compare/") || p.nearTop) && p.listed !== false;
  const list = PAGES.filter((p) => !p.path.startsWith("/compare/") && !p.nearTop && p.listed !== false).map((p) => `- [${p.indexLabel || p.h1}](${BASE}${p.path})`).join("\n");
  // The "vs" pages sit near the top, above the long page list, so an AI reader meets them first.
  const compare = PAGES.filter(isCompare).map(item).join("\n");
  const st = storeConfig();
  const links = [st.app_store_url && `App Store: ${st.app_store_url}`, st.play_url && `Google Play: ${st.play_url}`].filter(Boolean).map((x) => ` ${x}.`).join("");
  // The country download pages (/kr/ … /sg/en/), one line each, in SPEC order, titled as each page is.
  const countries = COUNTRY.map(([path, html]) => `- [${/<title>([^<]+)<\/title>/.exec(html)?.[1] ?? path}](${BASE}${path})`).join("\n");
  const out = s.replace(/<!-- countries:start -->[\s\S]*?<!-- countries:end -->/, `<!-- countries:start -->\n${countries}\n<!-- countries:end -->`)
    .replace(/<!-- pages:start -->[\s\S]*?<!-- pages:end -->/, `<!-- pages:start -->\n${list}\n<!-- pages:end -->`)
    .replace(/<!-- compare:start -->[\s\S]*?<!-- compare:end -->/, `<!-- compare:start -->\n${compare}\n<!-- compare:end -->`)
    .replace(/<!-- stores:start -->[\s\S]*?<!-- stores:end -->/, `<!-- stores:start -->${storeWords("en", st).line}${links} No waitlist.<!-- stores:end -->`);
  if (!out.includes("<!-- pages:start -->")) { console.error("NAMED STOP [NO_LLMS_MARKER] llms.txt has no pages markers"); process.exit(1); }
  if (!out.includes("<!-- compare:start -->") || !compare) { console.error("NAMED STOP [NO_LLMS_MARKER] llms.txt has no compare markers, or no compare page was built"); process.exit(1); }
  if (!out.includes("<!-- countries:start -->") || COUNTRY.length < 8) { console.error("NAMED STOP [NO_LLMS_MARKER] llms.txt has no countries markers, or fewer than 8 country pages were built"); process.exit(1); }
  if (!out.includes("<!-- stores:start -->")) { console.error("NAMED STOP [NO_LLMS_MARKER] llms.txt has no stores markers"); process.exit(1); }
  writeFileSync(f, out);
}
// An English twin the search-loop engine writes (not one of ours) gets the same language links here; its
// post_build_command runs this builder, so a rewrite of the page keeps them.
for (const [zh, en] of Object.entries(EN_TWIN)) {
  if (PAGES.some((p) => p.path === en)) continue;
  const f = join(pub, `${en.slice(1)}index.html`);
  const html = readFileSync(f, "utf8").replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n/g, "");
  const links = hreflangs({ ...twinAlts(zh), path: en }, `${BASE}${en}`).trim();
  if (!/<link\b[^>]*rel="canonical"[^>]*>\n?/.test(html)) { console.error(`NAMED STOP [TWIN_NO_CANONICAL] ${en}`); process.exit(1); }
  writeFileSync(f, html.replace(/<link\b[^>]*rel="canonical"[^>]*>\n?/, (c) => `${c.trimEnd()}\n${links}\n`));
}
// The Search Loop engine writes its pages with a share picture and no words for it. This builder is its
// post_build_command, so a new page gets its picture's description here, and an old one is rewritten so it
// follows store.json like every built page.
for (const slug of readdirSync(join(pub, "questions"))) {
  const f = join(pub, "questions", slug, "index.html");
  if (!existsSync(f)) continue;
  const html = readFileSync(f, "utf8");
  if (!html.includes('class="search-loop-page"')) continue;
  const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]);
  const image = metas.find((m) => /\bproperty="og:image"/.test(m));
  const alt = pictureAlt(image?.match(/\bcontent="[^"]*\/([^"/]+)"/)?.[1]);
  if (!alt) continue;
  const old = metas.find((m) => /\bproperty="og:image:alt"/.test(m));
  const out = old
    ? html.replace(old, () => old.replace(/\bcontent="[^"]*"/, () => `content="${esc(alt)}"`))
    : html.replace(image, () => `${image}\n<meta property="og:image:alt" content="${esc(alt)}">`);
  if (out !== html) writeFileSync(f, out);
}
const cta = applyCta();
console.log(`OUTPUT build-seed-pages: ${PAGES.length} pages + ${COUNTRY.length} country pages + 2 indexes + ${legal.length} legal pages; store CTA on ${cta} pages`);
