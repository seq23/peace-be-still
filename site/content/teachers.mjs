// Teachers and methods people search for, in English, Spanish, Korean and Simplified Chinese (her asks 29 Nov 2026:
// "u need to do all of it now fast u land it ---get it out there. tier 1 and tier 2 ... make sure u do everything right
// to make sure we dont get in trouble and also make sure we convert peole looking for this stuff let them know our app
// can help them manifest like these people do"; "u need to do the spanish and koren and chinese versions of these pages
// now"; "u can create a script for stuff like this right?").
// ONE template: this file holds the structure (each page's id, door, verse refs, related pages, which app features its
// last section sells, sources); site/content/teachers/<lang>.mjs hold only the words. A missing page or field in any
// language file stops the build (NAMED STOP [TEACHER_TEXT]; site/test/teachers-i18n.test.mjs).
// Searches from OpenSEO (US, read 29 Nov 2026): law of assumption 9,900/mo, neville goddard 27,100, abraham hicks 14,800,
// 369 method 2,900, ladder method 880, emotional guidance scale 720, morning rampage 590, SATS 210-320, and the rest;
// Korea: 끌어당김의 법칙 1,900, 네빌 고다드 1,000.
// Rules (site/test/mindset.test.mjs, site/scripts/check-site.mjs):
// - Mindset door pages; no faith words, except the two Neville pages, which are bridge pages (he lectured from the
//   Bible), carry a stored verse (KJV / RV 1909 / 개역한글 / 和合本) and sell Weave scripture in;
// - teachers are named only to explain their public teaching, with a no-link line; no logos, no "official", quotes
//   kept short; Abraham-Hicks is a trademark of its owner;
// - no outcome promise; other people's choices are their own; the app comes only in each page's last section, with
//   the two-store download (the page's CTA block also carries both stores);
// - God's Word pages (bible-affirmations, christian-affirmations, faith-declarations) carry no manifesting words;
// - Korean and Chinese pages: Imagination Nights audio is English and Spanish only, and they say so.
import { readFileSync } from "node:fs";
import { FEAT, NIGHTS } from "./mindset.mjs";
import { facts, LANGS } from "./parts.mjs";
import { V, Q } from "./scripture.mjs";
import * as EN from "./teachers/en.mjs";
import * as ES from "./teachers/es.mjs";
import * as KO from "./teachers/ko.mjs";
import * as ZH from "./teachers/zh-Hans.mjs";
import { softMin } from "../../scripts/lib/soft-limit.mjs";

export const TEXTS = { en: EN, es: ES, ko: KO, "zh-Hans": ZH };
const F = facts();
const MIND_TOPICS = ["calm", "confidence", "work", "people", "home", "begin"];
// What the text files may use: the app's settings and its own strings (quoted, never retyped).
function ctx(lang) {
  const s = JSON.parse(readFileSync(new URL(`../../app/src/i18n/${lang}.json`, import.meta.url), "utf8"));
  const app = (k) => { if (!s[k]) throw new Error(`NAMED STOP [TEACHER_APP_STRING] ${k} (${lang})`); return s[k]; };
  return { F, FEAT, NIGHTS, app, say: (k) => `<q>${app(k)}</q>`, topics: MIND_TOPICS.map((k) => app(`declaration.topic.${k}`)).join(lang === "zh-Hans" ? "、" : ", ") };
}

// kind: mind (Mindset), bridge (Mindset, brings in a stored verse), faith (God's Word). keys: the app features the last
// section lists (FEAT). verses: the refs a page quotes, the same in every language. related: the English list; other
// languages map each teacher page to their own and keep a page only where it has a twin in that language.
export const SPEC = [
  { id: "what-is-the-law-of-assumption", kind: "mind", group: "nev", keys: ["nights","own","words","journal"], noLink: "nev", sources: ["nev"], verses: [],
    related: ["/questions/sats-method/","/questions/neville-goddard-revision/","/questions/ladder-method/","/questions/neville-goddard-techniques/","/questions/law-of-assumption-sleep-meditation/","/mindset/"] },
  { id: "sats-method", kind: "mind", group: "nev", keys: ["nights","own","journal"], noLink: "nev", sources: ["nev"], verses: [],
    related: ["/questions/what-is-the-law-of-assumption/","/questions/neville-goddard-revision/","/questions/ladder-method/","/questions/neville-goddard-techniques/","/questions/law-of-assumption-sleep-meditation/","/mindset/"] },
  { id: "neville-goddard-revision", kind: "mind", group: "nev", keys: ["nights","own","journal"], noLink: "nev", sources: ["nev"], verses: [],
    related: ["/questions/what-is-the-law-of-assumption/","/questions/sats-method/","/questions/ladder-method/","/questions/neville-goddard-techniques/","/questions/law-of-assumption-sleep-meditation/","/mindset/"] },
  { id: "ladder-method", kind: "mind", group: "nev", keys: ["nights","own","words"], noLink: "nev", sources: ["nev"], verses: [],
    related: ["/questions/what-is-the-law-of-assumption/","/questions/sats-method/","/questions/neville-goddard-revision/","/questions/neville-goddard-techniques/","/questions/law-of-assumption-sleep-meditation/","/mindset/"] },
  { id: "neville-goddard-techniques", kind: "mind", group: "nev", keys: ["nights","own","words","journal"], noLink: "nev", sources: ["nev"], verses: [],
    related: ["/questions/what-is-the-law-of-assumption/","/questions/sats-method/","/questions/neville-goddard-revision/","/questions/ladder-method/","/questions/law-of-assumption-sleep-meditation/","/mindset/"] },
  { id: "abraham-hicks", kind: "mind", group: "hicks", keys: ["words","nights","chat","journal"], noLink: "ah", sources: ["ah","esther"], verses: [],
    related: ["/questions/abraham-hicks-meditation/","/questions/emotional-guidance-scale/","/questions/rampage-of-appreciation/","/questions/focus-wheel/","/mindset/"] },
  { id: "abraham-hicks-meditation", kind: "mind", group: "hicks", keys: ["words","nights","own","journal"], noLink: "ah", sources: ["ah"], verses: [],
    related: ["/questions/abraham-hicks/","/questions/emotional-guidance-scale/","/questions/rampage-of-appreciation/","/questions/focus-wheel/","/mindset/"] },
  { id: "emotional-guidance-scale", kind: "mind", group: "hicks", keys: ["chat","words","nights","journal"], noLink: "ah", sources: ["ah"], verses: [],
    related: ["/questions/abraham-hicks/","/questions/abraham-hicks-meditation/","/questions/rampage-of-appreciation/","/questions/focus-wheel/","/mindset/"] },
  { id: "rampage-of-appreciation", kind: "mind", group: "hicks", keys: ["words","journal","nights"], noLink: "ah", sources: ["ah"], verses: [],
    related: ["/questions/abraham-hicks/","/questions/abraham-hicks-meditation/","/questions/emotional-guidance-scale/","/questions/focus-wheel/","/mindset/"] },
  { id: "focus-wheel", kind: "mind", group: "hicks", keys: ["journal","words","nights"], noLink: "ah", sources: ["ah"], verses: [],
    related: ["/questions/abraham-hicks/","/questions/abraham-hicks-meditation/","/questions/emotional-guidance-scale/","/questions/rampage-of-appreciation/","/mindset/"] },
  { id: "369-method", kind: "mind", group: "meth", keys: ["journal","words","nights","own"], sources: ["n369"], verses: [],
    related: ["/questions/whisper-method/","/questions/manifest-a-specific-person/","/questions/sock-method/","/questions/lotus-method/","/questions/how-to-manifest/","/mindset/"] },
  { id: "whisper-method", kind: "mind", group: "meth", keys: ["nights","own","chat","journal"], sources: ["whisper"], verses: [],
    related: ["/questions/369-method/","/questions/manifest-a-specific-person/","/questions/sock-method/","/questions/lotus-method/","/questions/how-to-manifest/","/mindset/"] },
  { id: "manifest-a-specific-person", kind: "mind", group: "meth", keys: ["nights","own","chat","journal"], sources: [], verses: [],
    related: ["/questions/369-method/","/questions/whisper-method/","/questions/sock-method/","/questions/lotus-method/","/questions/how-to-manifest/","/mindset/"] },
  { id: "sock-method", kind: "mind", group: "meth", keys: ["journal","words","nights","own"], sources: [], verses: [],
    related: ["/questions/369-method/","/questions/whisper-method/","/questions/manifest-a-specific-person/","/questions/lotus-method/","/questions/how-to-manifest/","/mindset/"] },
  { id: "lotus-method", kind: "mind", group: "meth", keys: ["nights","own","words","journal"], sources: [], verses: [],
    related: ["/questions/369-method/","/questions/whisper-method/","/questions/manifest-a-specific-person/","/questions/sock-method/","/questions/how-to-manifest/","/mindset/"] },
  { id: "o-method-manifestation", plainPicture: true, kind: "mind", group: "meth", keys: ["nights","own","journal"], sources: [], verses: [],
    related: ["/questions/369-method/","/questions/whisper-method/","/questions/manifest-a-specific-person/","/questions/sock-method/","/questions/lotus-method/","/questions/how-to-manifest/"] },
  { id: "neville-goddard", kind: "bridge", group: "nev", keys: ["nights","own","words","journal"], noLink: "nev", sources: ["nev","kjv"], verses: ["MAR 11:24","ROM 4:17"],
    related: ["/questions/neville-goddard-books/","/questions/what-is-the-law-of-assumption/","/questions/neville-goddard-techniques/","/questions/manifesting-and-the-bible/","/questions/is-manifesting-christian/","/questions/bible-verses-about-manifesting/","/questions/law-of-attraction-in-the-bible/","/questions/sats-method/","/mindset/"] },
  { id: "neville-goddard-books", kind: "bridge", group: "nev", keys: ["nights","own","words","journal"], noLink: "nev", sources: ["nev","kjv"], verses: ["HEB 11:1"],
    related: ["/questions/neville-goddard/","/questions/what-is-the-law-of-assumption/","/questions/neville-goddard-techniques/","/questions/manifesting-and-the-bible/","/mindset/"] },
  { id: "bible-affirmations", kind: "faith", sources: ["kjv"], verses: ["PHI 4:13","ISA 41:10","PSA 139:14","2TI 1:7","ROM 8:37","2CO 5:17","LAM 3:22-23","1PE 5:7","ISA 40:31","ROM 8:28","PHI 4:19","PSA 118:24"],
    related: ["/questions/christian-affirmations/","/questions/faith-declarations/","/questions/daily-bible-declarations/"] },
  { id: "christian-affirmations", kind: "faith", sources: ["kjv"], verses: ["EPH 2:10","1JO 4:4","JOS 1:9","DEU 31:6","MAT 6:33","PSA 46:10"],
    related: ["/questions/bible-affirmations/","/questions/faith-declarations/","/questions/daily-bible-declarations/"] },
  { id: "faith-declarations", kind: "faith", sources: ["kjv"], verses: ["PSA 23:1","EPH 3:20","PSA 91:11","ISA 54:17","PRO 18:21"],
    related: ["/questions/bible-affirmations/","/questions/christian-affirmations/","/questions/daily-bible-declarations/"] },
];

const FIELDS = ["indexLabel", "indexNote", "title", "description", "h1", "definition", "quick", "bestFor"];
const WORDS = ["dates", "groups", "price", "get", "feat", "honest", "noLink", "bridge", "faithApp", "src"];
const IDS = new Set(SPEC.map((s) => s.id));
const PATH = { en: (id) => `/questions/${id}/`, es: (id, t) => `/es/preguntas/${t.slug}/`, ko: (id) => `/ko/questions/${id}/`, "zh-Hans": (id) => `/zh/questions/${id}/` };
// English pages outside this file that have a twin in another language.
const TWIN = { "/mindset/": { es: "/es/mentalidad/" }, "/questions/how-to-manifest/": { es: "/es/preguntas/como-manifestar/" } };
const refsIn = (s) => [...String(s).matchAll(/\{\{[VQ]:([^}]+)\}\}/g)].map((m) => m[1]);

/** Every way a language file can fall short of the template: a missing page, field, section, FAQ, word, verse or slug. */
export function textIssues(texts = TEXTS) {
  const out = [];
  for (const lang of LANGS) {
    const T = texts[lang];
    if (!T?.pages || typeof T.words !== "function") { out.push(`${lang}: no language file`); continue; }
    const w = T.words(ctx(lang));
    for (const k of WORDS) if (w[k] == null) out.push(`${lang}: missing ${k}`);
    for (const k of ["nev", "hicks", "meth", "faith"]) if (!w.groups?.[k]) out.push(`${lang}: missing group ${k}`);
    for (const s of SPEC) {
      const t = T.pages[s.id];
      if (!t) { out.push(`${lang}: missing page ${s.id}`); continue; }
      for (const k of FIELDS) if (typeof t[k] !== "string" || !t[k].trim()) out.push(`${lang} ${s.id}: missing ${k}`);
      if (lang === "es" && !/^[a-z0-9-]+$/.test(t.slug || "")) out.push(`es ${s.id}: missing slug`);
      const en = TEXTS.en.pages[s.id];
      if (!Array.isArray(t.sections) || t.sections.length !== en.sections.length || t.sections.some((x) => !x?.[0] || !x?.[1])) out.push(`${lang} ${s.id}: sections must be ${en.sections.length} [heading, body] pairs`);
      if (!Array.isArray(t.faq) || !t.faq.length || t.faq.some((x) => !x?.[0] || !x?.[1])) out.push(`${lang} ${s.id}: FAQ pairs missing or incomplete`);
      else softMin(t.faq.length, 2, `${lang} ${s.id} FAQ pairs`);
      if (s.kind === "faith" ? typeof t.app !== "string" || !t.app : !Array.isArray(t.app) || !t.app[0] || !t.app[1]) out.push(`${lang} ${s.id}: missing app`);
      for (const k of s.keys || []) if (!w.feat?.[k]) out.push(`${lang}: missing feature ${k}`);
      for (const k of s.sources) if (!w.src?.[k]?.length) out.push(`${lang}: missing source ${k}`);
      const refs = [...new Set(refsIn(JSON.stringify([t.sections, t.faq])))].sort();
      if (refs.join() !== [...s.verses].sort().join()) out.push(`${lang} ${s.id}: verses ${refs.join(" ")} are not the template's ${s.verses.join(" ")}`);
    }
    for (const id of Object.keys(T.pages)) if (!IDS.has(id)) out.push(`${lang}: page ${id} is not in the template`);
  }
  return out;
}
{
  const bad = textIssues();
  if (bad.length) throw new Error(`NAMED STOP [TEACHER_TEXT]\n${bad.join("\n")}`);
}

// A sexual topic: its shared link must not show a verse, a prayer or a sales line (1 Jan 2027).
const PLAIN = { en: "og-plain.png", es: "og-plain-es.png", ko: "og-plain-ko.png", "zh-Hans": "og-plain-zh.png" };
const pathOf = (lang, id) => PATH[lang](id, TEXTS[lang].pages[id]);
const relOf = (lang, list) => (lang === "en" ? list : list.map((r) => (r.startsWith("/questions/") && IDS.has(r.split("/")[2]) ? pathOf(lang, r.split("/")[2]) : TWIN[r]?.[lang])).filter(Boolean));

function build(lang) {
  const w = TEXTS[lang].words(ctx(lang));
  const fill = (s) => s.replace(/\{\{V:([^}]+)\}\}/g, (m, r) => V(r, lang)).replace(/\{\{Q:([^}]+)\}\}/g, (m, r) => Q(r, lang)).split("{{HONEST}}").join(w.honest);
  return SPEC.map((s) => {
    const t = TEXTS[lang].pages[s.id];
    const last = s.kind === "faith" ? w.faithApp(t.app)
      : [t.app[0], `<p>${t.app[1]}</p>\n${s.kind === "bridge" ? `<p>${w.bridge}</p>\n` : ""}${s.noLink ? w.noLink[s.noLink] : ""}<ul>\n${s.keys.map((k) => w.feat[k]).join("\n")}\n</ul>\n${w.price}\n${w.get}`];
    const door = s.kind === "faith" ? "faith" : "mindset";
    return {
      ...w.dates, lang, door, ...(s.plainPicture ? { og: PLAIN[lang] } : {}), ...(door === "mindset" ? { listed: false } : {}), group: w.groups[s.group || "faith"],
      ...Object.fromEntries(FIELDS.map((k) => [k, t[k]])),
      sections: [...t.sections.map(([h, b]) => [h, fill(b)]), last],
      faq: t.faq.map(([q, a]) => [q, fill(a)]),
      sources: s.sources.flatMap((k) => w.src[k]),
      related: relOf(lang, s.related),
      // Korean and Chinese pages crumb to their faith landing (/ko/, /zh/); a Mindset page crumbs to the Mindset hub.
      ...(w.parent && door === "mindset" ? { parent: w.parent } : {}),
      alts: LANGS.map((l) => [l, pathOf(l, s.id)]),
      path: pathOf(lang, s.id),
    };
  });
}

export const BY_LANG = Object.fromEntries(LANGS.map((l) => [l, build(l)]));
const EN_PAGES = BY_LANG.en;
export const TEACHERS = EN_PAGES.filter((p, i) => SPEC[i].kind === "mind");
export const TEACHER_BRIDGE = EN_PAGES.filter((p, i) => SPEC[i].kind === "bridge");
export const FAITH_WORDS = EN_PAGES.filter((p, i) => SPEC[i].kind === "faith");
export const TEACHER_PAGES = [...TEACHERS, ...TEACHER_BRIDGE];
export const TEACHER_PATHS = TEACHER_PAGES.map((p) => p.path);
// The Spanish, Korean and Chinese pages, every kind; the Spanish Mindset ones go on the Spanish Mindset hub.
export const TEACHER_I18N = LANGS.filter((l) => l !== "en").flatMap((l) => BY_LANG[l]);
export const TEACHER_PATHS_ES = BY_LANG.es.filter((p) => p.door === "mindset").map((p) => p.path);
/** Which kind (mind, bridge, faith) a built teacher page is, by its path. */
export const KIND_OF = new Map(LANGS.flatMap((l) => BY_LANG[l].map((p, i) => [p.path, SPEC[i].kind])));
