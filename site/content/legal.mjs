// The legal pages on peacebestillapp.com, built from the one source of each text: legal/*.md
// (English, the version that controls), legal/es/*.md (the checked Spanish translation) and, for the
// privacy policy only, legal/ko and legal/zh (Simplified), asked for on 24 Dec 2026. Each translation
// opens by saying English controls, and site/test/legal.test.mjs holds it to the English clause by clause. The page
// paths here are also what the store listings link (site/scripts/store-set.mjs --es-legal).
import { readFileSync } from "node:fs";
import { BASE, headerHtml, footerHtml } from "./parts.mjs";
import { PICTURE_ALT } from "./link-pictures.mjs";

const legalDir = new URL("../../legal/", import.meta.url);

// key -> one { source file, path } per language the page exists in.
export const LEGAL = [
  { key: "privacy", en: { file: "privacy.md", path: "/privacy" }, es: { file: "es/privacidad.md", path: "/es/privacidad" },
    ko: { file: "ko/privacy.md", path: "/ko/privacy/" }, zh: { file: "zh/privacy.md", path: "/zh/privacy/" } },
  { key: "terms", en: { file: "terms.md", path: "/terms" }, es: { file: "es/terminos.md", path: "/es/terminos" } },
  { key: "disclaimer", en: { file: "disclaimer.md", path: "/disclaimer" }, es: { file: "es/aviso.md", path: "/es/aviso" } },
  // What chat does with a message about suicide, self-harm or abuse (California SB 243 asks for it on the website).
  { key: "crisis", published: "2026-12-26", en: { file: "crisis.md", path: "/crisis" }, es: { file: "es/crisis.md", path: "/es/crisis" } },
];

// Per language: the page's lang tag, home link, back link, share image, title and description.
const PAGE = {
  en: { tag: "en", home: "/", back: "← Back to Peace Be Still", og: "og-brand.png", title: (t) => `${t} for the app and website · Peace Be Still`,
    desc: (doc, more) => `The Peace Be Still ${doc.title.toLowerCase()}, for the app and peacebestillapp.com. ${doc.effective}. Also in ${more ? "Spanish, Korean and Chinese" : "Spanish"}; the English text controls.` },
  es: { tag: "es", home: "/es/", back: "← Volver a Peace Be Still", og: "og-brand-es.png", title: (t) => `${t} de la app y el sitio · Peace Be Still`,
    desc: (doc) => `${doc.title} de Peace Be Still, la app de Spry Labs. ${doc.effective}. También en inglés, que es la versión que rige.` },
  ko: { tag: "ko", home: "/ko/", back: "← Peace Be Still 첫 페이지로", og: "og-ko.png", title: (t) => `${t} · 앱과 웹사이트 · Peace Be Still`,
    desc: (doc) => `Peace Be Still 앱과 웹사이트의 ${doc.title}. 무엇을 저장하고 어디로 보내는지, 어떻게 삭제하는지 알려 드립니다. ${doc.effective}.` },
  zh: { tag: "zh-Hans", home: "/zh/", back: "← 返回 Peace Be Still", og: "og-zh.png", title: (t) => `${t} · 应用与网站 · Peace Be Still`,
    desc: (doc) => `Peace Be Still 应用和网站的${doc.title}：保存什么、发到哪里、怎么删除。${doc.effective}。` },
};

/** The languages one legal page exists in, English first. */
export const legalLangs = (entry) => Object.keys(PAGE).filter((l) => entry[l]);

export const readLegal = (file) => readFileSync(new URL(file, legalDir), "utf8");

/**
 * Parses the small Markdown the legal texts use: "# " title, "> " translation note, an
 * "Effective:" / "Vigente desde:" / "시행일:" / "生效日期：" line, "## " sections, "- " list items, paragraphs, [links](url).
 * Returns { title, note, effective, intro: Block[], sections: { h, blocks: Block[] }[] },
 * Block = { type: "p" | "li", text }. Throws on anything else, so a new shape cannot slip through.
 */
export function parseLegal(md) {
  const doc = { title: "", note: "", effective: "", intro: [], sections: [] };
  let blocks = doc.intro;
  for (const raw of md.split(/\n\s*\n|\n(?=- |## )/)) {
    const chunk = raw.trim();
    if (!chunk) continue;
    if (chunk.startsWith("# ")) doc.title = chunk.slice(2).trim();
    else if (chunk.startsWith("> ")) doc.note = chunk.slice(2).trim();
    else if (/^((Effective|Vigente desde|시행일): |生效日期：)/.test(chunk)) doc.effective = chunk;
    else if (chunk.startsWith("## ")) { const s = { h: chunk.slice(3).trim(), blocks: [] }; doc.sections.push(s); blocks = s.blocks; }
    else if (chunk.startsWith("- ")) blocks.push({ type: "li", text: chunk.slice(2).replace(/\s+/g, " ").trim() });
    else if (/^[#>]/.test(chunk)) throw new Error(`legal markdown: unsupported line "${chunk.slice(0, 40)}"`);
    else {
      // "{ko} ..." marks a paragraph in another language, so a screen reader reads it in that voice.
      const [, lang, text] = /^(?:\{([a-z]{2}(?:-[A-Z][a-z]{3})?)\} )?([\s\S]*)$/.exec(chunk);
      blocks.push({ type: "p", text: text.replace(/\s+/g, " "), ...(lang && { lang }) });
    }
  }
  if (!doc.title || !doc.effective || !doc.sections.length) throw new Error("legal markdown: a title, an effective line and sections are required");
  return doc;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const curly = (s) => s.replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’");

/** Inline text to HTML: links, the contact address as a mailto link, typographic quotes. */
export function inline(text) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    parts.push(esc(curly(text.slice(last, m.index))));
    const href = m[2].startsWith(BASE) ? m[2].slice(BASE.length) || "/" : m[2];
    // Outside links use the one shape check-site allows for a sourced link (incl. Apple's pages).
    parts.push(/^(tel|sms):/.test(href) ? `<a class="call" href="${esc(href)}">${esc(curly(m[1]))}</a>` : href.startsWith("/") ? `<a href="${esc(href)}">${esc(curly(m[1]))}</a>` : `<a class="src" rel="nofollow noopener" href="${esc(href)}">${esc(curly(m[1]))}</a>`);
    last = m.index + m[0].length;
  }
  parts.push(esc(curly(text.slice(last))));
  return parts.join("").replace(/info@peacebestillapp\.com/g, '<a href="mailto:info@peacebestillapp.com">info@peacebestillapp.com</a>');
}

const ISO = {
  January: "01", February: "02", March: "03", April: "04", May: "05", June: "06",
  July: "07", August: "08", September: "09", October: "10", November: "11", December: "12",
  enero: "01", febrero: "02", marzo: "03", abril: "04", mayo: "05", junio: "06",
  julio: "07", agosto: "08", septiembre: "09", octubre: "10", noviembre: "11", diciembre: "12",
};
function isoDate(effective) {
  const en = effective.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4})/);
  const es = effective.match(/(\d{1,2}) de ([a-z]+) de (\d{4})/);
  // Korean "2026년 12월 24일" and Chinese "2026年12月24日": year, month, day in figures.
  const cjk = effective.match(/(\d{4})[년年] ?(\d{1,2})[월月] ?(\d{1,2})[일日]/);
  if (cjk) return `${cjk[1]}-${cjk[2].padStart(2, "0")}-${cjk[3].padStart(2, "0")}`;
  const [mon, day, year] = en ? [en[1], en[2], en[3]] : es ? [es[2], es[1], es[3]] : [];
  if (!ISO[mon]) throw new Error(`legal markdown: cannot read the date in "${effective}"`);
  return `${year}-${ISO[mon]}-${day.padStart(2, "0")}`;
}
const SHORT = { "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr", "05": "May", "06": "Jun", "07": "Jul", "08": "Aug", "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec" };

export function renderLegal(entry, lang) {
  const page = PAGE[lang], self = entry[lang], langs = legalLangs(entry);
  const doc = parseLegal(readLegal(self.file));
  const url = `${BASE}${self.path}`;
  const iso = isoDate(doc.effective);
  const updated = `${Number(iso.slice(8))} ${SHORT[iso.slice(5, 7)]} ${iso.slice(0, 4)}`;
  const desc = page.desc(doc, langs.length > 2);
  const title = page.title(doc.title);
  const ld = { "@context": "https://schema.org", "@type": "WebPage", url, name: title, inLanguage: page.tag, isPartOf: { "@id": `${BASE}/#site` }, datePublished: entry.published ?? iso, dateModified: iso,
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Peace Be Still", item: `${BASE}${page.home}` }, { "@type": "ListItem", position: 2, name: doc.title, item: url }] } };
  const alternates = [...langs.map((l) => [PAGE[l].tag, entry[l].path]), ["x-default", entry.en.path]]
    .map(([tag, path]) => `<link rel="alternate" hreflang="${tag}" href="${BASE}${path}">`).join("\n");
  const blocks = (list) => {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].type === "p") { out.push(`  <p${list[i].lang ? ` lang="${list[i].lang}"` : ""}>${inline(list[i].text)}</p>`); continue; }
      const items = [];
      while (i < list.length && list[i].type === "li") items.push(`    <li>${inline(list[i++].text)}</li>`);
      i--;
      out.push(`  <ul>\n${items.join("\n")}\n  </ul>`);
    }
    return out.join("\n");
  };
  const body = [
    doc.note ? `  <p class="muted" lang="${page.tag}">${inline(doc.note)}</p>` : "",
    `  <p class="lead">${esc(doc.effective)}</p>`,
    blocks(doc.intro),
    ...doc.sections.map((s) => `  <h2>${esc(s.h)}</h2>\n${blocks(s.blocks)}`),
  ].filter(Boolean).join("\n");
  return `<!doctype html>
<html lang="${page.tag}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="pbs:door" content="neutral">
<link rel="canonical" href="${url}">
${alternates}
<meta name="robots" content="noindex, follow">
<meta name="theme-color" content="#F4F0E6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1A22" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/site.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/styles.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Peace Be Still">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/${page.og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">${PICTURE_ALT[page.og] ? `\n<meta property="og:image:alt" content="${esc(PICTURE_ALT[page.og])}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${headerHtml(page.tag, lang === "en" ? entry.es.path : entry.en.path)}
<main id="main" class="wrap doc">
  <a href="${page.home}">${page.back}</a>
  <h1 style="font-size:clamp(30px,5vw,40px)">${esc(doc.title)}</h1>
${body}
</main>
<!-- footer:start -->${footerHtml(page.tag, updated, "neutral", false, false)}<!-- footer:end -->
</body>
</html>
`;
}

/** Every legal page as [public file, html]. */
export function legalPages() {
  const file = (path) => (path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.slice(1)}.html`);
  return LEGAL.flatMap((e) => legalLangs(e).map((lang) => [file(e[lang].path), renderLegal(e, lang)]));
}

/**
 * The legal lines of the es-MX store listing (store/listing-es.md), from the one switch
 * site/config/store.json "es_listing_spanish_legal" (OFF until the owner says yes; flip it with
 * npm run store:set -- --es-legal on). Off: the English pages, marked "(en inglés)". On: the
 * Spanish pages. The EULA URL is app-wide in App Store Connect, so it stays the English terms.
 */
export function esListingLegal(on) {
  const [privacy, terms] = ["privacy", "terms"].map((k) => LEGAL.find((e) => e.key === k));
  const p = `${BASE}${on ? privacy.es.path : privacy.en.path}`, t = `${BASE}${on ? terms.es.path : terms.en.path}`;
  return {
    "Privacy policy URL": p,
    "Terms of use (EULA) URL": `${BASE}${terms.en.path}`,
    body: on ? `Términos: ${t} · Privacidad: ${p}` : `Términos (en inglés): ${t} · Privacidad (en inglés): ${p}`,
  };
}
