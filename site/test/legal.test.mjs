// The Spanish legal pages say the same as the English ones (owner ruling 6 Nov 2026: no
// machine-translated legal text, because an unchecked translation could say something different).
// A fresh model reads both side by side (reviews/legal-es-check.md in the briefs folder); this test
// holds the parts code can prove, clause by clause: the same sections and paragraphs, and in each
// paragraph the same numbers, the same named companies, products and places, the same email
// addresses and the same links. Everything is parsed from the two texts; nothing is a copied list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEGAL, parseLegal, readLegal, legalPages } from "../content/legal.mjs";
import { providers } from "../../worker/src/providers.mjs";

const BASE = "https://peacebestillapp.com";
const pub = new URL("../public/", import.meta.url);
const docs = LEGAL.map((e) => ({ e, en: parseLegal(readLegal(e.en.file)), es: parseLegal(readLegal(e.es.file)) }));

// Every paragraph and list item of a document, in order, with the section it sits in.
const clauses = (d) => [
  { where: "effective", text: d.effective },
  ...d.intro.map((b, i) => ({ where: `intro ${i + 1}`, ...b })),
  ...d.sections.flatMap((s, si) => s.blocks.map((b, i) => ({ where: `section ${si + 1} (${s.h}) ${b.type} ${i + 1}`, ...b }))),
];

// Numbers as written, separators dropped: "1,000" -> 1000, "1-800-799-7233" -> 1 800 799 7233.
const numbers = (t) => (t.match(/\d+(?:,\d{3})*/g) || []).map((n) => n.replace(/,/g, "")).sort();
const emails = (t) => (t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []).sort();
// Links, with the English legal pages mapped to their Spanish twins.
const toEs = new Map(LEGAL.map((e) => [`${BASE}${e.en.path}`, `${BASE}${e.es.path}`]));
const links = (t, map) => [...t.matchAll(/\]\(([^)]+)\)/g)].map((m) => (map ? toEs.get(m[1]) || m[1] : m[1])).sort();

// Names: capitalised words that are not the first word of a sentence (Cloudflare, RevenueCat,
// Wyoming, Family Sharing...). Each must appear in the Spanish clause, as written, or as its
// standard Spanish name (Apple's own es-MX feature names, country and common nouns).
const SPANISH = {
  AI: /\bIA\b/, SDKs: /\bSDK\b/, "Apple-branded": /marca Apple/, Bible: /Biblia|bíblic[oa]/, God: /Dios/, Settings: /Configuración/, Payments: /Pagos/, Terms: /Condiciones/, Service: /Servicio/,
  United: /Estados Unidos|Reino Unido/, States: /Estados/, Kingdom: /Reino/, European: /Europeo/, Economic: /Económico/,
  Area: /Espacio/, Switzerland: /Suiza/, State: /Estado/, November: /noviembre/, December: /diciembre/, Spanish: /español/, Korean: /coreano/, Chinese: /chino/, Nights: /\bNoches\b/, January: /enero/,
  Scripture: /Escrituras/, Government: /Gobierno/, Today: /\bHoy\b/, Pictures: /[Ff]otos/,
  Page: /página/, Pages: /páginas/, Mexico: /México/, Spain: /España/, South: /del Sur/, Korea: /Corea/, Taiwan: /Taiwán/, Hong: /Hong Kong/, Kong: /Hong Kong/, China: /China/,
};
// A capitalised word counts as a name when it sits mid-sentence, or when the English texts never
// use it in lower case (RevenueCat, Apple and Cloudflare often open a sentence). The few ordinary
// words that open a sentence and never recur in lower case are listed here.
const SENTENCE_OPENERS = new Set(["Everything", "Manage", "Nothing", "Using", "Questions", "Listening", "Effective", "Very", "Fasting"]);
const lowerWords = new Set(LEGAL.map((e) => readLegal(e.en.file)).join("\n").match(/\b\p{Ll}[\p{L}'-]*/gu));
const names = (raw) => {
  const t = raw.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const mid = [...t.matchAll(/(?<=[\p{Ll},;(]\s|\(|\s&\s)\p{Lu}[\p{L}\d-]*/gu)].map((m) => m[0]);
  const rare = (t.match(/\p{Lu}[\p{L}\d-]*/gu) || []).filter((w) => !lowerWords.has(w.toLowerCase()) && !SENTENCE_OPENERS.has(w));
  return [...new Set([...mid, ...rare])];
};

test("every legal page on the site is built from the current legal/*.md text", () => {
  const pages = legalPages();
  assert.equal(pages.length, 10); // English and Spanish of four documents, Korean and Chinese of privacy
  for (const [file, html] of pages) assert.equal(readFileSync(new URL(file, pub), "utf8"), html, `${file} is stale: run node site/scripts/build-seed-pages.mjs`);
});

test("each Spanish page opens by saying the English version controls, and links it", () => {
  for (const { e, es } of docs) {
    assert.match(es.note, /prevalece la versión en inglés/, `${e.es.file}: no "English controls" line`);
    assert.deepEqual(links(es.note), [`${BASE}${e.en.path}`], `${e.es.file}: the note must link the English page`);
  }
});

test("the Spanish pages have the same sections and the same clauses as the English", () => {
  for (const { e, en, es } of docs) {
    assert.equal(es.sections.length, en.sections.length, `${e.es.file}: section count`);
    assert.deepEqual(clauses(es).map((c) => c.where.replace(/\(.*\)/, "")), clauses(en).map((c) => c.where.replace(/\(.*\)/, "")), `${e.es.file}: clause layout`);
  }
});

test("clause by clause: same numbers, same email addresses, same links", () => {
  let checked = 0;
  for (const { e, en, es } of docs) {
    const a = clauses(en), b = clauses(es);
    a.forEach((c, i) => {
      assert.deepEqual(numbers(b[i].text), numbers(c.text), `${e.es.file} ${c.where}: numbers differ`);
      assert.deepEqual(emails(b[i].text), emails(c.text), `${e.es.file} ${c.where}: email addresses differ`);
      assert.deepEqual(links(b[i].text), links(c.text, true), `${e.es.file} ${c.where}: links differ`);
      checked += numbers(c.text).length;
    });
  }
  assert.ok(checked > 40, `only ${checked} numbers were compared`);
});

test("clause by clause: every named company, product, place and law in the English is in the Spanish", () => {
  let checked = 0;
  for (const { e, en, es } of docs) {
    const a = clauses(en), b = clauses(es);
    a.forEach((c, i) => {
      for (const n of names(c.text)) {
        checked++;
        const ok = b[i].text.includes(n) || SPANISH[n]?.test(b[i].text);
        assert.ok(ok, `${e.es.file} ${c.where}: "${n}" is missing from the Spanish`);
      }
    });
  }
  assert.ok(checked > 60, `only ${checked} names were compared`);
});

test("the Spanish privacy policy names every AI provider on the chat ladder", () => {
  const es = readLegal(LEGAL.find((e) => e.key === "privacy").es.file);
  assert.ok(providers.length > 0);
  for (const p of providers) for (const n of p.disclosedAs.match(/\p{Lu}[\p{L}]*(?:\s\p{Lu}[\p{L}]*)*/gu)) assert.ok(es.includes(n), `"${n}" (${p.disclosedAs}) is not in legal/es/privacidad.md`);
});

// What the AI chat laws in force on 1 January 2027 ask of the crisis page (safety text, in both
// languages): eating disorders, that detection can miss, that chat may not suit some minors, the
// yearly count of the times the crisis card was shown, with the day counting began and what it leaves
// out. The app's own link to the page is not built yet.
const CRISIS_2027 = {
  "en": [/^## Eating disorders$/m, /No check catches everything\./, /AI chat may not be suitable for some minors\./, /In \d{4}, chat showed its crisis card, with crisis lines, \d+ times\. We began counting on [A-Z][a-z]+ \d{1,2}, \d{4}\./, /This total may include our own test messages, because we did not count them separately until [A-Z][a-z]+ \d{1,2}, \d{4}\./, /It does not include times when chat added crisis lines to another reply\./],
  "es": [/^## Trastornos de la alimentación$/m, /Ningún control lo detecta todo\./, /El chat con IA puede no ser adecuado para algunos menores\./, /En \d{4}, el chat mostró su tarjeta de crisis, con líneas de crisis, \d+ veces\. Empezamos a contar el \d{1,2} de [a-z]+ de \d{4}\./, /Este total puede incluir nuestros propios mensajes de prueba, porque no los contamos por separado hasta el \d{1,2} de [a-z]+ de \d{4}\./, /No incluye las veces que el chat añadió líneas de crisis a otra respuesta\./],
};

test("the crisis page says what the 2027 chat laws ask, in English and Spanish", () => {
  const crisis = LEGAL.find((e) => e.key === "crisis");
  for (const lang of ["en", "es"]) {
    const text = readLegal(crisis[lang].file);
    for (const line of CRISIS_2027[lang]) assert.match(text, line, `${crisis[lang].file} lacks ${line}`);
  }
});

// A person in distress taps the number: every help number in the page's own words is a call or text
// link that cannot split across two lines, and help is the first thing on the page.
test("the crisis pages put help first, with every help number a link that stays on one line", () => {
  const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.match(css, /^\.call\{[^}]*white-space:nowrap/m, "the call link can split across lines");
  assert.doesNotMatch(css, /^\.call\{[^}]*inline-block/m, "an inline-block call link lets the full stop fall onto its own line");
  const crisis = LEGAL.find((e) => e.key === "crisis");
  const first = { en: "If you need help now", es: "Si necesita ayuda ahora" };
  for (const lang of ["en", "es"]) {
    const file = new URL(`../public${crisis[lang].path}.html`, import.meta.url);
    const html = readFileSync(file, "utf8");
    const body = html.slice(html.indexOf("<h1"), html.indexOf("<footer"));
    assert.equal(body.match(/<h2[^>]*>([^<]*)<\/h2>/)?.[1], first[lang], `${crisis[lang].path}: help is not the first section`);
    const calls = [...body.matchAll(/<a class="call" href="(tel|sms):(\d+)">([^<]*)<\/a>/g)];
    for (const [, , to, shown] of calls) if (/\d/.test(shown)) assert.equal(to, shown.replace(/-/g, ""), `${crisis[lang].path}: "${shown}" dials ${to}`);
    for (const need of ["tel:911", "tel:988", "sms:988", "tel:18007997233", "tel:18004224453", "tel:18002221222"]) {
      assert.ok(calls.some(([, scheme, to]) => `${scheme}:${to}` === need), `${crisis[lang].path}: no ${need} link`);
    }
    const unlinked = body.replace(/<a class="call"[^>]*>[^<]*<\/a>/g, "").match(/(?<![\d,])(911|988|1-800-\d{3}-\d{4})(?![\d,])/g);
    assert.equal(unlinked, null, `${crisis[lang].path}: a number with no link`);
    assert.match(html, /"datePublished":"2026-12-26"/, `${crisis[lang].path}: the day it was first published moved`);
  }
});

// Korean and Chinese carry the privacy policy only (owner 24 Dec 2026). The same clause by clause
// holds: English stays the version that rules and each page says so.
const privacy = LEGAL.find((e) => e.key === "privacy");
const CONTROLS = { ko: /영어 원문.*우선/, zh: /英文原文.*为准/ };
// English writes months as words, Korean and Chinese as numbers ("December 24" / "12월 24일").
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthNumbers = (t) => MONTHS.reduce((s, m, i) => s.replace(new RegExp(`\\b${m}\\b`, "g"), ` ${i + 1} `), t);
// Numbers as a set: a language may repeat one where English uses "it", but none may appear or vanish.
const uniq = (list) => [...new Set(list)].sort();

const appWords = (file) => JSON.parse(readFileSync(new URL(`../../app/src/i18n/${file}.json`, import.meta.url), "utf8"));
// Screen names, as the app shows them in each language, keyed by the English name.
// "Ask to Buy" is Apple's, written with Apple's own name for it (support.apple.com/ko-kr/105055, zh-cn/105055).
const screenNames = (app, askToBuy) => ({ "My wish": appWords(app)["wish.today.label"], "My board": appWords(app)["board.title"], "Rewrite today": appWords(app)["quiet.rewrite.name"], "Ask to Buy": askToBuy });
const SCREENS = { ko: screenNames("ko", "구입 요청"), zh: screenNames("zh-Hans", "购买前询问") };
// The English and Spanish pages also carry one paragraph in Korean and one in Chinese ("{ko} ...");
// those pages say the same in their own body, so the tagged copies are left out of the comparison.
const own = (d) => clauses(d).filter((c) => !c.lang);

test("Korean and Chinese privacy: English controls, same clauses, numbers, emails, links and brands", () => {
  const en = parseLegal(readLegal(privacy.en.file)), es = parseLegal(readLegal(privacy.es.file));
  for (const lang of ["ko", "zh"]) {
    const file = privacy[lang].file, d = parseLegal(readLegal(file)), a = own(en), b = clauses(d), s = own(es);
    assert.match(d.note, CONTROLS[lang], `${file}: no "English controls" line`);
    assert.deepEqual(links(d.note), [`${BASE}${privacy.en.path}`], `${file}: the note must link the English page`);
    assert.deepEqual(b.map((c) => c.where.replace(/\(.*\)/, "")), a.map((c) => c.where.replace(/\(.*\)/, "")), `${file}: clause layout`);
    let brands = 0;
    a.forEach((c, i) => {
      assert.deepEqual(uniq(numbers(b[i].text)), uniq(numbers(monthNumbers(c.text))), `${file} ${c.where}: numbers differ`);
      assert.deepEqual(emails(b[i].text), emails(c.text), `${file} ${c.where}: email addresses differ`);
      assert.deepEqual(links(b[i].text), links(c.text), `${file} ${c.where}: links differ`);
      // A brand is a name Spanish keeps as written too (Cloudflare, RevenueCat, Apple...).
      for (const n of names(c.text).filter((w) => !SPANISH[w] && s[i].text.includes(w))) {
        // A screen or feature name ("My wish", "Rewrite today", "Ask to Buy") is written as the app shows it in that language, not left in English.
        const screens = Object.entries(SCREENS[lang]).filter(([name]) => name.split(" ").includes(n) && c.text.includes(name));
        if (screens.length) {
          for (const [name, local] of screens) assert.ok(local && b[i].text.includes(local), `${file} ${c.where}: the app's own name for the "${name}" screen is missing`);
          continue;
        }
        brands++;
        assert.ok(b[i].text.includes(n), `${file} ${c.where}: "${n}" is missing`);
      }
    });
    assert.ok(brands > 30, `${file}: only ${brands} brand names were compared`);
    for (const p of providers) for (const n of p.disclosedAs.match(/\p{Lu}[\p{L}]*(?:\s\p{Lu}[\p{L}]*)*/gu)) assert.ok(readLegal(file).includes(n), `"${n}" is not in legal/${file}`);
  }
});

// One promise, two places: what a Korean or Chinese reader is told about crash reports on the
// English and Spanish pages is, word for word, what their own page says.
test("the crash report paragraph in Korean and Chinese reads the same on every page that carries it", () => {
  const flat = (s) => s.replace(/\s+/g, "");
  for (const [lang, tag] of [["ko", "ko"], ["zh", "zh-Hans"]]) {
    const body = flat(clauses(parseLegal(readLegal(privacy[lang].file))).map((c) => c.text).join(""));
    for (const side of ["en", "es"]) {
      const copies = clauses(parseLegal(readLegal(privacy[side].file))).filter((c) => c.lang === tag);
      assert.equal(copies.length, 1, `${privacy[side].file}: expected one {${tag}} paragraph`);
      assert.ok(body.includes(flat(copies[0].text)), `${privacy[lang].file} and ${privacy[side].file} say different things about crash reports`);
    }
  }
});

test("the Korean and Chinese privacy pages are linked both ways and from those languages' pages", () => {
  const page = (f) => readFileSync(new URL(f, pub), "utf8");
  const want = { en: `${BASE}/privacy`, es: `${BASE}/es/privacidad`, ko: `${BASE}/ko/privacy/`, "zh-Hans": `${BASE}/zh/privacy/`, "x-default": `${BASE}/privacy` };
  for (const f of ["privacy.html", "es/privacidad.html", "ko/privacy/index.html", "zh/privacy/index.html"]) {
    const got = Object.fromEntries([...page(f).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
    assert.deepEqual(got, want, `${f}: hreflang set`);
  }
  for (const [home, path] of [["ko/index.html", "/ko/privacy/"], ["zh/index.html", "/zh/privacy/"]]) {
    assert.match(page(home), new RegExp(`href="${path}"`), `${home}: footer does not link ${path}`);
    assert.doesNotMatch(page(home), /href="\/privacy"/, `${home}: still links the English privacy page`);
  }
});

test("the checks can fail: a changed number, a dropped name and a dropped clause are caught", () => {
  const { en, es } = docs.find((d) => d.e.key === "privacy");
  const i = clauses(en).findIndex((c) => /48 hours/.test(c.text));
  const bad = clauses(es)[i].text.replace("48 horas", "72 horas");
  assert.notDeepEqual(numbers(bad), numbers(clauses(en)[i].text));
  const j = clauses(en).findIndex((c) => /RevenueCat/.test(c.text));
  assert.ok(names(clauses(en)[j].text).includes("RevenueCat"));
  assert.ok(!clauses(es)[j].text.replace(/RevenueCat/g, "el proveedor").includes("RevenueCat"));
  assert.notDeepEqual(clauses({ ...es, sections: es.sections.slice(1) }).length, clauses(en).length);
});
