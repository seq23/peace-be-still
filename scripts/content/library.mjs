#!/usr/bin/env node
// The launch library: build JSON from content/src, run the QUALITY.md code checks, record the
// two Claude passes (pastor + cultural reader) from content/src/reviews, and set status.
//
//   node scripts/content/library.mjs build      # content/src -> content/<kind>/<lang>/*.json (scripture filled from the stored text)
//   node scripts/content/library.mjs check      # CI gate: re-check every JSON, prove it is built from src, OUTPUT line
//   node scripts/content/library.mjs --self-test # negative proof: one good and one bad item per hard check
//
// An item is `passed` only when every code check passes (notes allowed) AND both Claude passes say pass.
// Exit 3 QUALITY_GATE_EMPTY when zero items were examined (Rule 0). Exit 1 on any inconsistency.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { CONTENT, verses, label, words, pauses, TRANSLATION, parseRef } from "./lib.mjs";
import { GATE_VERSION, checkStory, checkPsalmNight, checkImaginationNight, checkDeclaration, checkGriefLine, isFail, NIGHT_BANDS, nightBand } from "./rules.mjs";
import { loadCache, probedModels, verseReadCheck, genderReadCheck, PROBE_GENDERED, readNight, parseAnswer, writtenLines, textKey, PROBE_VERSES, PROBE_CLEAN, PROBE, CACHE } from "./verse-read.mjs";

const SRC = join(CONTENT, "src");
const KINDS = {
  // Stories come in three tellings (owner 18 Nov 2026): plain (everyone, English), hush-harbor (Black church voice, English), mi-refugio (Spanish).
  story: { dir: "stories", langs: ["plain", "hush-harbor", "mi-refugio"] },
  "psalm-night": { dir: "psalm-nights", langs: ["en", "es"] },
  "imagination-night": { dir: "imagination-nights", langs: ["en", "es"] },
  declaration: { dir: "morning-word", langs: ["en", "es"] },
  // The "For when…" moments (grief 21 Nov 2026; eight more 29 Nov 2026): a stored verse and a short, gentle line, free.
  // One source file per moment (content/src/moments/<lang>/<moment>.txt); grief's nights are Psalm Nights with `journey: grief`.
  moment: { dir: "moments", langs: ["en", "es"] },
};
// Each moment's id prefix (grief keeps gr-, so its lines keep their ids). A file with no prefix here is an error, never skipped.
export const MOMENT_PREFIX = { grief: "gr", anxious: "ax", night: "nt", sick: "sk", lonely: "ln", family: "fm", money: "mn", waiting: "wt", forgive: "fg" };
const TELLING_LANG = { plain: "en", "hush-harbor": "en", "mi-refugio": "es" };
const langOf = (kind, l) => (kind === "story" ? TELLING_LANG[l] : l);
const JOURNEY = { story: { plain: "gods-word", "hush-harbor": "hush-harbor", "mi-refugio": "mi-refugio" }, "psalm-night": { en: "psalm-nights", es: "mi-refugio" }, "imagination-night": { en: "imagination-nights", es: "imagination-nights" }, declaration: { en: "morning-word", es: "mi-refugio" }, moment: { en: "moments", es: "moments" } };
// A night's own journey (a `journey:` source line) beyond its kind's default: the grief nights and the one "3 AM, back to sleep".
const NIGHT_JOURNEYS = Object.keys(NIGHT_BANDS);
const AI_LABEL = { story: "label.ai_retold_checked", "psalm-night": "label.ai_voice_checked", "imagination-night": "label.ai_written_voice_checked", declaration: "label.ai_written_checked", moment: "label.ai_written_checked" };

const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const srcFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".txt")).sort().map((f) => join(dir, f)) : []);

// ------------------------------------------------------------------ source parsing
// === id | title      then  key: value  lines. N:/S: lines keep their order.
export function parseItems(text) {
  const items = [];
  let cur = null;
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim() || line.startsWith("#")) continue;
    const h = line.match(/^===\s*(\S+)\s*(?:\|\s*(.*))?$/);
    if (h) { cur = { id: h[1], title: (h[2] || "").trim(), fields: {}, seq: [] }; items.push(cur); continue; }
    const m = line.match(/^([a-z0-9_]+):\s?(.*)$/i);
    if (!cur || !m) throw new Error(`SRC_PARSE cannot read line: ${line.slice(0, 80)}`);
    const [, k, v] = m;
    cur.seq.push([k, v.trim()]);
    (cur.fields[k] ||= []).push(v.trim());
  }
  return items;
}
const one = (it, k, d) => (it.fields[k] ? it.fields[k][0] : d);

function passage(ref, lang) {
  const tr = TRANSLATION[lang];
  return { ref, label: label(ref, lang), translation: tr, verses: verses(ref, tr) };
}

// ------------------------------------------------------------------ reviews
// content/src/reviews/<kind>-<lang>.tsv: id(or a..b range) TAB pastor TAB pastor_note TAB cultural TAB cultural_note [TAB rewritten_note]
function loadReviews(kind, lang, ids) {
  const out = {};
  const txt = read(join(SRC, "reviews", `${KINDS[kind].dir}-${lang}.tsv`));
  for (const line of txt.split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [key, pv, pn, cv, cn, rw, date] = line.split("\t");
    const r = { pastor: { verdict: pv, note: pn }, cultural: { verdict: cv, note: cn }, rewritten: rw || null, date: date || null };
    for (const v of [pv, cv]) if (!["pass", "rewrite", "never-ship"].includes(v)) throw new Error(`REVIEW_BAD_VERDICT ${key} ${v}`);
    if (key.includes("..")) {
      const [a, z] = key.split("..");
      const ia = ids.indexOf(a), iz = ids.indexOf(z);
      if (ia < 0 || iz < ia) throw new Error(`REVIEW_BAD_RANGE ${key}`);
      for (const id of ids.slice(ia, iz + 1)) out[id] = r;
    } else out[key] = r;
  }
  return out;
}

const REVIEW_DATE = "2026-11-18";
// Free-model first drafts (scripts/content/draft.mjs): which route drafted a piece and how much of it Claude changed.
const DRAFT_LOG = Object.fromEntries(read(join(SRC, "drafts", "log.tsv")).split("\n").filter((l) => l && !l.startsWith("#")).map((l) => {
  const [id, , telling, model, at, share, note] = l.split("\t");
  const key = `${telling}/${id}`; // ids repeat across tellings (core-031 plain vs hush-harbor), so key by telling too
  // Since 18 Nov the free drafts were dropped (85% of sentences changed); route "claude" = written by Claude in the landing session.
  if (model === "claude") return [key, { route: "claude", model, drafted_at: at, changed_share: null, note: note || "Written by Claude in the landing session, then Claude's pastor and cultural read." }];
  return [key, { route: /^gemini-/.test(model) ? "gemini-free" : "free-plan", model, drafted_at: at, changed_share: share === "" ? null : +share, note: note || "First draft by the free model; Claude did the pastor and cultural read and edited it." }];
}));
function finalize(item, checks, review, telling = item.telling || item.lang) {
  const failed = Object.entries(checks).filter(([, v]) => isFail(v));
  const final = review ? { reviewer: "claude", date: review.date || REVIEW_DATE, pastor: review.pastor, cultural: review.cultural, verdict: review.pastor.verdict === "pass" && review.cultural.verdict === "pass" ? "pass" : [review.pastor.verdict, review.cultural.verdict].includes("never-ship") ? "never-ship" : "rewrite" } : null;
  item.qa = {
    gate_version: GATE_VERSION,
    checks,
    first_reader: DRAFT_LOG[`${telling}/${item.id}`] || { route: "none", note: "Drafted and read by Claude in the landing session; no free-model draft (QA_NO_FREE_MODEL not needed)." },
    final,
    rewritten: review?.rewritten || null,
    person_read: false,
  };
  item.status = failed.length ? "held" : !final ? "draft" : final.verdict === "pass" ? "passed" : final.verdict === "never-ship" ? "never-ship" : "draft";
  if (failed.length) item.qa.held_because = failed.map(([k, v]) => `${k}: ${v}`);
  return item;
}


// A verse voiced by a character carries only that character's words: the verse is cut (verbatim)
// at each speech boundary; narration goes to the narrator. Source modifiers on an S: line:
//   whole            the verse is all speech (no cut)
//   after "phrase"   speech starts after this exact phrase (instead of the first introducer)
//   until "phrase"   speech stops before this phrase; the rest of the verse is narration (another speaker)
const INTRO = {
  en: /\b(?:said|saith|say|saying|answered|spake|cried)(?: moreover)?(?: (?:the |his )?[A-Za-z-]+(?: of [A-Z][a-z]+)?)?(?: (?:unto|to|before|one to) [^,:;]{1,40})?,\s+/,
  // (?!\p{L}) not \b: JS \b is ASCII-only, so "respondió:" and "añadió:" were never cut.
  es: /\b(?:dijo|dijeron|dice|dicen|dec[íi]a|dec[íi]an|respondi[óo]|respondieron|respond[íi]a|habl[óo]|diciendo|clam[óo]|clamaron|a[ñn]adi[óo])(?!\p{L})[^:.]{0,80}:\s+/u,
};
const RESUME = {
  en: /[.?!:;,]\s+(?=(?:[Aa]nd|Then|But|So) (?:he|she|they|his|her|the|[A-Z][a-z]+)\b[^,]{0,40}?\b(?:said|saith|answered|came|could|cried|spake)\b)/,
  es: /[.?!:;,]\s+(?=(?:Y|y|Entonces|Mas) [^,:]{0,40}?\b(?:dijo|dijeron|respondi[óo]|respondieron|clamaron|vinieron|llegaron|pudieron)\b)/,
};
function cutVerse(text, speaker, lang, after) {
  const out = [];
  let pos = 0, first = true;
  while (pos < text.length) {
    let start;
    if (first && after) {
      const i = text.indexOf(after);
      if (i < 0) return null;
      start = i + after.length;
    } else {
      const m = text.slice(pos).match(INTRO[lang]);
      if (!m) { if (first) return [{ speaker, text }]; out.push({ speaker: "narrator", text: text.slice(pos) }); break; }
      start = pos + m.index + m[0].length;
      let again;
      while ((again = text.slice(start).match(INTRO[lang])) && again.index === 0) start += again[0].length;
      const lead = text.slice(start).match(/^(?:and )?(?:said|saying)\b[^,]*,\s+/i);
      if (lead) start += lead[0].length;
    }
    first = false;
    if (start > pos) out.push({ speaker: "narrator", text: text.slice(pos, start) });
    const r = text.slice(start).match(RESUME[lang]);
    const stop = r ? start + r.index + r[0].length : text.length;
    out.push({ speaker, text: text.slice(start, stop) });
    pos = stop;
  }
  return out;
}
export function speechSegments(vs, speaker, lang, mods, id = "") {
  return vs.flatMap(({ v, text }) => {
    if (speaker === "narrator" || mods.whole) return [{ v, speaker, text }];
    let head = text, tail = "";
    if (mods.until) {
      const i = text.indexOf(mods.until);
      if (i < 0) throw new Error(`SRC_SPLIT ${id}: until "${mods.until}" not in ${v}`);
      head = text.slice(0, i); tail = text.slice(i);
    }
    const parts = cutVerse(head, speaker, lang, mods.after);
    if (!parts) throw new Error(`SRC_SPLIT ${id}: after "${mods.after}" not in ${v}`);
    if (tail) parts.push({ speaker: "narrator", text: tail });
    return parts.map((x) => ({ v, speaker: x.speaker, text: x.text.trim() })).filter((x) => x.text);
  });
}

// ------------------------------------------------------------------ builders
function buildStory(it, telling) {
  const lang = TELLING_LANG[telling] || telling;
  const cast = (it.fields.cast?.[0] || "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => { const [id, name, age, gender] = s.split("|").map((x) => x.trim()); return { id, name, age, gender }; });
  const blocks = it.seq.filter(([k]) => k === "N" || k === "S" || k === "C").map(([k, v]) => {
    if (k === "N") return { type: "retelling", speaker: "narrator", text: v };
    if (k === "C") return { type: "call_response", speaker: "narrator", text: v, pauses: [...v.matchAll(/\[PAUSE (\d+)s \| screen: "([^"]+)"\]/g)].map((m) => ({ seconds: +m[1], screen: m[2] })) };
    const m = v.match(/^(\S+ \d+:\d+(?:-\d+)?)\s*(?:@(\S+))?\s*(.*)$/);
    if (!m) throw new Error(`SRC_SCRIPTURE ${it.id}: ${v}`);
    const mods = { whole: /\bwhole\b/.test(m[3]), after: (m[3].match(/after "([^"]+)"/) || [])[1], until: (m[3].match(/until "([^"]+)"/) || [])[1] };
    const p = passage(m[1], lang), speaker = m[2] || "narrator";
    return { type: "scripture", speaker, ...p, segments: speechSegments(p.verses, speaker, lang, mods, it.id) };
  });
  const refs = one(it, "passage", "").split(";").map((s) => s.trim()).filter(Boolean);
  const spoken = blocks.map((b) => (b.type === "scripture" ? b.verses.map((v) => v.text).join(" ") : b.text.replace(/\[PAUSE[^\]]*\]/g, " "))).join(" ");
  const n = words(spoken).length;
  const quiet = blocks.filter((b) => b.pauses).reduce((a, b) => a + b.pauses.reduce((x, p) => x + p.seconds, 0), 0);
  return {
    id: it.id, kind: "story", telling, journey: JOURNEY.story[telling], door: "gods-word", lang, title: it.title,
    // What the recorded narrator says, when the shown title has since changed: the audio file keeps its name.
    ...(one(it, "spoken_title") ? { spoken_title: one(it, "spoken_title") } : {}),
    passage: { refs, label: refs.map((r) => label(r, lang)).join("; ") },
    shelf: one(it, "shelf", "adult"), content: { violence: one(it, "violence", "none"), sexual: one(it, "sexual", "none") },
    ai_label: AI_LABEL.story, cast, framing_names: [], blocks,
    illustration: { status: "none", file: null, qa: null },
    words: n, est_seconds: Math.round((n / 110) * 60 + quiet),
  };
}

function shared(items) {
  return Object.fromEntries(items.filter((i) => i.id.startsWith("_")).map((i) => [i.id.slice(1), (i.fields.text || []).join("\n\n")]));
}

// A Psalm Night's voiced length, piece by piece as fill.session_item renders it (calibrated 21 Nov 2026 on the
// 14 voiced nights: the quiet model matches exactly and Kokoro speaks 109-117 wpm; the fastest is used, so a
// night the gate passes is not under its floor when voiced). Each passage is its spoken reference (1.2 s after),
// then its verses with PSALM_VERSE_QUIET between them and the paragraph quiet after the last; a written line's
// [pause N] is its quiet, a line without one gets the paragraph quiet; plus 0.6 s lead, 2 s tail, 1.2 s after the title.
export const VOICED_WPM_PSALM = 117;
// 21 Nov 2026: 1.5 s voiced the nights at 12 min against the 13-17 min target; a whispered psalm read twice,
// verse by verse, has room to breathe.
export const PSALM_VERSE_QUIET = 2.5;
export function voicedPsalmSeconds(segments, lang) {
  let spoken = 0, quiet = 3.8;
  for (const s of segments) {
    if (s.part === "passage") {
      const { a, z } = parseRef(s.ref);
      spoken += (lang === "es" ? 3 : 3) + (a === z ? 1 : 3);   // "Psalm 23, verses 1 to 6." / "Salmo 23, versículos 1 al 6."
      quiet += 1.2 + PSALM_VERSE_QUIET * (s.verses.length - 1) + 4;
      spoken += s.verses.reduce((x, v) => x + words(v.text).length, 0);
    } else {
      for (const line of s.text.split("\n\n")) {
        spoken += words(line).length;
        quiet += /\[pause \d+\]\s*$/.test(line) ? 0 : 4;
      }
      quiet += pauses(s.text);
    }
  }
  return Math.round((spoken / VOICED_WPM_PSALM) * 60 + quiet);
}

function buildPsalmNight(it, lang, parts) {
  const main = one(it, "main", "").split(";").map((s) => s.trim()).filter(Boolean);
  const comp = one(it, "companions", "").split(";").map((s) => s.trim()).filter(Boolean);
  const para = (k) => (it.fields[k] || []).join("\n\n");
  const journey = one(it, "journey", JOURNEY["psalm-night"][lang]);
  if (journey !== JOURNEY["psalm-night"][lang] && !NIGHT_JOURNEYS.includes(journey)) throw new Error(`SRC_JOURNEY ${it.id}: ${journey}`);
  const rest = one(it, "rest", "");
  const restText = parts[rest] ?? rest;
  if (!restText) throw new Error(`SRC_REST ${it.id}`);
  const seg = (part, text) => ({ part, speaker: "narrator", text });
  const pas = (r) => ({ part: "passage", speaker: "narrator", ...passage(r, lang) });
  const segments = [seg("welcome", para("welcome")), ...main.map(pas), seg("reflect", para("reflect1")), ...comp.map(pas), seg("reflect", para("reflect2")), ...main.map(pas), seg("rest", restText)];
  const all = segments.map((s) => (s.part === "passage" ? s.verses.map((v) => v.text).join(" ") : s.text)).join(" ");
  const n = words(all).length;
  return {
    id: it.id, kind: "psalm-night", journey, door: "gods-word", lang, title: it.title, main, companions: comp,
    ai_label: AI_LABEL["psalm-night"], segments, words: n, rest_part: parts[rest] ? rest : null,
    pacing: { words_per_minute: VOICED_WPM_PSALM, quiet_between_verses_s: PSALM_VERSE_QUIET, quiet_between_paragraphs_s: 4 },
    est_seconds: voicedPsalmSeconds(segments, lang),
    // The fill's floor follows the journey's own target; "3 AM, back to sleep" is mastered quieter than a Psalm Night.
    ...(NIGHT_BANDS[journey] ? { target_seconds: nightBand(journey)[0] * 60 } : {}),
    ...(journey === "back-to-sleep" ? { level: "hush" } : {}),
  };
}

// The voiced length, as the fill really renders it (calibrated 21 Nov 2026 on the 7 voiced English nights and the
// Spanish sample: Kokoro speaks 110-115 wpm, not 100; a paragraph's [pause N] IS its quiet, the 2 s paragraph quiet
// comes only where no pause is written; plus 0.6 s lead, 2 s tail and the 1.2 s after the title). The faster end
// of the measured speed is used, so a night the gate passes is not under its floor when voiced.
export const VOICED_WPM = 115;
export function voicedSeconds(all, n) {
  const paras = all.split("\n\n");
  const bare = paras.filter((p) => !/\[pause \d+\]\s*$/.test(p)).length;
  return Math.round((n / VOICED_WPM) * 60 + pauses(all) + 2 * bare + 3.8);
}

function buildImaginationNight(it, lang, parts) {
  const ref = (k) => { const v = one(it, k, ""); return parts[v] ?? v; };
  const seg = (part, text) => ({ part, speaker: "narrator", text });
  const segments = [seg("settle", ref("settle")), seg("teaching", (it.fields.teaching || []).join("\n\n")), seg("scene", (it.fields.scene || []).join("\n\n")), seg("close", ref("close"))];
  const all = segments.map((s) => s.text).join("\n\n");
  const n = words(all).length;
  return {
    id: it.id, kind: "imagination-night", journey: "imagination-nights", door: "mindset", lang, title: it.title, theme: one(it, "theme", ""),
    scripture_woven: false, ai_label: AI_LABEL["imagination-night"], segments, words: n,
    shared_parts: { settle: one(it, "settle", ""), close: one(it, "close", "") },
    pacing: { words_per_minute: VOICED_WPM, pause_marker: "[pause N] = N seconds of quiet", quiet_between_paragraphs_s: 2 },
    est_seconds: voicedSeconds(all, n),
  };
}

function buildDeclarations(text, lang, prefix = "mw") {
  const items = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [day, ref, decl] = line.split("|").map((s) => s.trim());
    if (!decl) throw new Error(`SRC_DECLARATION ${line.slice(0, 60)}`);
    const p = passage(ref, lang);
    const n = words(p.verses.map((v) => v.text).join(" ") + " " + decl).length;
    items.push({ id: `${prefix}-${String(day).padStart(3, "0")}`, day: +day, speaker: "narrator", ...p, declaration: decl, words: n, est_seconds: Math.round((n / 130) * 60 + 1) });
  }
  return items;
}

// ------------------------------------------------------------------ build all
const VERSE_READ = loadCache(), TRUSTED = probedModels();

/** Every Imagination Night as built (both languages), for the verse read. */
export function nights() {
  return buildAll().out.map((o) => o.json).filter((j) => j.kind === "imagination-night");
}

export function buildAll() {
  const out = []; // {path, json}
  const summary = {};
  const add = (kind, lang, item, checks, review) => {
    finalize(item, checks, review, lang);
    const s = (summary[`${kind}/${lang}`] ||= { passed: 0, held: 0, draft: 0, "never-ship": 0, rewritten: 0, held_ids: [] });
    s[item.status]++;
    if (item.qa.rewritten) s.rewritten++;
    if (item.status !== "passed") s.held_ids.push(`${item.id}(${item.status}${item.qa.held_because ? ": " + item.qa.held_because[0] : ""})`);
  };
  for (const [kind, { dir, langs }] of Object.entries(KINDS)) {
    for (const lang of langs) {
      const sdir = join(SRC, dir, lang);
      if (kind === "moment") {
        const items = srcFiles(sdir).flatMap((f) => {
          const moment = f.split("/").at(-1).replace(/\.txt$/, "");
          if (!MOMENT_PREFIX[moment]) throw new Error(`MOMENT_UNKNOWN ${f}: add its prefix to MOMENT_PREFIX`);
          return buildDeclarations(read(f), lang, MOMENT_PREFIX[moment]).map((d) => ({ moment, ...d }));
        });
        if (!items.length) continue;
        const rv = loadReviews(kind, lang, items.map((i) => i.id));
        // Grief keeps its own wording check (no hurrying, explaining or promising a loss); every moment gets the declaration checks.
        for (const d of items) add(kind, lang, d, d.moment === "grief" ? checkGriefLine(d, lang) : checkDeclaration(d, lang), rv[d.id]);
        out.push({ path: join(CONTENT, dir, `${lang}.json`), json: { kind, journey: JOURNEY[kind][lang], door: "gods-word", lang, ai_label: AI_LABEL[kind], items } });
        continue;
      }
      if (kind === "declaration") {
        const txt = srcFiles(sdir).map(read).join("\n");
        if (!txt.trim()) continue;
        const items = buildDeclarations(txt, lang, "mw");
        const rv = loadReviews(kind, lang, items.map((i) => i.id));
        for (const d of items) add(kind, lang, d, checkDeclaration(d, lang), rv[d.id]);
        out.push({ path: join(CONTENT, dir, `${lang}.json`), json: { kind, journey: JOURNEY[kind][lang], door: "gods-word", lang, ai_label: AI_LABEL[kind], items } });
        continue;
      }
      const all = srcFiles(sdir).flatMap((f) => parseItems(read(f)));
      const parts = shared(all);
      const items = all.filter((i) => !i.id.startsWith("_"));
      const rv = loadReviews(kind, lang, items.map((i) => i.id));
      for (const it of items) {
        const item = kind === "story" ? buildStory(it, lang) : kind === "psalm-night" ? buildPsalmNight(it, langOf(kind, lang), parts) : buildImaginationNight(it, lang, parts);
        const checks = kind === "story" ? checkStory(item) : kind === "psalm-night" ? checkPsalmNight(item) : checkImaginationNight(item);
        // The Mindset door's meaning check: the recorded model read of this exact text (verse-read.mjs); none = held.
        if (kind === "imagination-night") checks.verse_read = verseReadCheck(item, VERSE_READ, TRUSTED);
        if (kind === "imagination-night" && item.lang === "es") checks.listener_gender = genderReadCheck(item, VERSE_READ, TRUSTED);
        add(kind, lang, item, checks, rv[it.id]);
        out.push({ path: join(CONTENT, dir, lang, `${it.id}.json`), json: item });
      }
    }
  }
  return { out, summary };
}

const ser = (j) => JSON.stringify(j, null, 1) + "\n";

function outputLine(summary) {
  const parts = Object.entries(summary).map(([k, s]) => `${k} ${s.passed} passed/${s.held} held/${s.draft} draft/${s["never-ship"]} never-ship/${s.rewritten} rewritten`);
  const total = Object.values(summary).reduce((a, s) => a + s.passed + s.held + s.draft + s["never-ship"], 0);
  const held = Object.values(summary).flatMap((s) => s.held_ids);
  return { total, line: `OUTPUT library: ${total} checked; ${parts.join("; ")}${held.length ? `; not passed: ${held.join(", ")}` : ""}` };
}

function listJson() {
  const files = [];
  for (const { dir, langs } of Object.values(KINDS)) {
    for (const lang of langs) {
      const d = join(CONTENT, dir, lang);
      if (existsSync(d)) for (const f of readdirSync(d)) if (f.endsWith(".json")) files.push(join(d, f));
      const one = join(CONTENT, dir, `${lang}.json`);
      if (existsSync(one)) files.push(one);
    }
  }
  return files.sort();
}

function cmdBuild() {
  const { out, summary } = buildAll();
  for (const { dir, langs } of Object.values(KINDS)) for (const lang of langs) rmSync(join(CONTENT, dir, lang), { recursive: true, force: true });
  for (const { path, json } of out) { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, ser(json)); }
  const { total, line } = outputLine(summary);
  writeFileSync(join(CONTENT, "MANIFEST.json"), ser({ gate_version: GATE_VERSION, summary }));
  console.log(line);
  if (!total) { console.error("QUALITY_GATE_EMPTY no items in content/src"); process.exit(3); }
}

function cmdCheck() {
  const { out, summary } = buildAll();
  const { total, line } = outputLine(summary);
  const problems = [];
  const want = new Map(out.map((o) => [o.path, ser(o.json)]));
  const have = listJson();
  for (const p of have) if (!want.has(p)) problems.push(`STALE ${p} is not built from content/src`);
  for (const [p, s] of want) if (read(p) !== s) problems.push(`STALE ${p} differs from a fresh build (run: node scripts/content/library.mjs build)`);
  // An item marked passed must hold a complete qa record (S15) and both Claude passes.
  for (const { json } of out) {
    for (const it of json.items || [json]) {
      if (it.status !== "passed") continue;
      const q = it.qa;
      if (!q?.gate_version || !q.checks || !q.final || q.final.pastor?.verdict !== "pass" || q.final.cultural?.verdict !== "pass" || Object.values(q.checks).some(isFail)) problems.push(`S15 ${it.id} passed without a complete qa record`);
    }
  }
  console.log(line);
  if (!total) { console.error("QUALITY_GATE_EMPTY 0 items examined"); process.exit(3); }
  if (problems.length) { console.error(problems.slice(0, 20).join("\n")); process.exit(1); }
}

// ------------------------------------------------------------------ self-test (negative proof)
async function selfTest() {
  const good = parseItems(`=== t-good | Peace, Be Still
passage: MAR 4:35-41
shelf: adult
cast: disciples|the disciples|adult|group
N: The day was done, and the lake lay wide and dark. Jesus said they should cross over to the other side.
N: A great storm of wind came up. The waves beat into the boat, and it was now full.
S: MAR 4:38 @disciples
S: MAR 4:39
C: When I say God is good, you say, all the time. God is good. [PAUSE 3s | screen: "All the time"] And all the time. [PAUSE 3s | screen: "God is good"] He was good in that boat.
N: The same voice that spoke to the sea still calls to the frightened heart.
`)[0];
  const mk = (patch) => { const s = buildStory(good, "hush-harbor"); patch(s); return checkStory(s); };
  const base = mk(() => {});
  const failing = Object.entries(base).filter(([, v]) => isFail(v)).filter(([k]) => k !== "S11_length");
  if (failing.length) throw new Error(`SELFTEST good story fails: ${JSON.stringify(failing)}`);
  const cases = [
    ["S01_word_for_word", (s) => { s.blocks[3].verses[0].text = s.blocks[3].verses[0].text.replace("Peace, be still", "Be calm"); }],
    ["S01_quoted_runs", (s) => { s.blocks[0].text += ' He said, "Let us go over unto the other side now."'; }],
    ["S01_typed_scripture", (s) => { s.blocks[0].text += " And the wind ceased, and there was a great calm."; }],
    ["S02_no_refs_in_retelling", (s) => { s.blocks[0].text += " As Mark 4:39 says."; }],
    ["S06_mindset", (s) => { s.blocks[0].text += " Align your energy."; }],
    ["S07_promises", (s) => { s.blocks[0].text += " God will heal your body tonight."; }],
    ["S05_redlines", (s) => { s.blocks[0].text += " God is telling you tonight to rest."; }],
    ["S08_voice_code", (s) => { s.blocks[0].text += " Dey was finna sink."; }],
    ["S14_never_words", (s) => { s.title = "Black  Bible\nStories"; }],
    ["S09_names", (s) => { s.cast.push({ id: "peter", name: "Pete", age: "adult", gender: "m" }); }],
    ["speakers", (s) => { s.cast.push({ id: "god", name: "God", age: "adult", gender: "m" }); }],
    ["speakers", (s) => { s.blocks[2].speaker = "nobody"; }],
    ["S10_shelf", (s) => { s.passage.refs = ["JDG 19:1-3"]; }],
    ["S10_shelf", (s) => { delete s.content.violence; }],
    ["S13_ai_label", (s) => { delete s.ai_label; }],
    ["no_invented_memories", (s) => { s.blocks[0].text += " My grandmother used to hum it."; }],
    ["call_response", (s) => { s.blocks[s.blocks.length - 1].text += " Can I get an amen?"; }],
    ["call_response", (s) => { s.blocks.pop(); }],
    ["call_response", (s) => { s.blocks[s.blocks.length - 2].pauses = []; }],
    ["call_response", (s) => { const b = s.blocks.find((x) => x.type === "call_response"); b.pauses = [{ seconds: 3, screen: "Yes he will" }, { seconds: 3, screen: "Won’t he do it?" }]; }],
    ["call_response", (s) => { s.blocks.splice(0, 0, s.blocks[s.blocks.length - 2]); }],
    ["voice_segments", (s) => { s.blocks[2].segments = [{ v: 38, speaker: "disciples", text: s.blocks[2].verses[0].text }]; }],
    ["voice_segments", (s) => { s.blocks[2].segments[1].text += " extra"; }],
  ];
  for (const [key, patch] of cases) { const c = mk(patch); if (!isFail(c[key])) throw new Error(`SELFTEST ${key} did not fail`); }
  // Spanish rules
  const es = parseItems(`=== t-es | Calla, enmudece
passage: MAR 4:35-41
cast: discipulos|los discípulos|adult|group
N: El día terminó. Jesús dijo que cruzaran al otro lado del lago. Hacía años que los demás pescaban allí. Uno tenía dieciséis años.
N: Vino un viento muy fuerte. Las olas llenaban la barca.
S: MAR 4:39
N: Alguien diga amén. La misma voz que habló al mar todavía nos llama esta noche.
`)[0];
  const ses = buildStory(es, "mi-refugio");
  const okes = checkStory(ses);
  if (isFail(okes.S12_latin_american) || isFail(okes.S12_no_english) || isFail(okes.S01_word_for_word) || isFail(okes.S08_voice_code)) throw new Error(`SELFTEST good Spanish fails ${JSON.stringify(okes)}`);
  const cut = speechSegments([{ v: 9, text: "Y él les respondió: Hebreo soy." }], "jonas", "es", {});
  if (cut.length !== 2 || cut[1].text !== "Hebreo soy.") throw new Error(`SELFTEST Spanish respondió not cut ${JSON.stringify(cut)}`);
  ses.blocks[0].text += " Os lo digo.";
  if (!isFail(checkStory(ses).S12_latin_american)) throw new Error("SELFTEST bare os not caught");
  ses.blocks[0].text += " Vosotros sabéis que vale, cogedlo.";
  if (!isFail(checkStory(ses).S12_latin_american)) throw new Error("SELFTEST vosotros not caught");
  ses.blocks[0].text += " The night was long.";
  if (!isFail(checkStory(ses).S12_no_english)) throw new Error("SELFTEST English in Spanish not caught");
  // Psalm Night plan + framing
  const pn = parseItems(`=== _c1
text: Rest now.
=== t-pn | Psalm 23
main: PSA 23:1-6
companions: PSA 4:8
welcome: Welcome. Settle in.
reflect1: A shepherd knows each one by name.
reflect2: Lie down in green places.
rest: c1
`);
  const pnight = buildPsalmNight(pn[1], "en", shared(pn));
  const pc = checkPsalmNight(pnight);
  if (isFail(pc.word_for_word) || isFail(pc.plan)) throw new Error(`SELFTEST good psalm night fails ${JSON.stringify(pc)}`);
  pnight.segments[2].text += " This psalm cures insomnia.";
  if (!isFail(checkPsalmNight(pnight).no_promises)) throw new Error("SELFTEST sleep claim not caught");
  pnight.segments.reverse();
  if (!isFail(checkPsalmNight(pnight).plan)) throw new Error("SELFTEST psalm plan not caught");
  // Her ruling 21 Nov 2026: the length target guides the writing; a 12-min night ships with a note, only one under
  // 75% of the target (a broken script) is held. The estimate is never longer than the voice: en pn-01 (739 words,
  // 340 s of quiet) voiced at 723 s.
  const pnLen = (min) => checkPsalmNight({ ...pnight, est_seconds: min * 60 }).length;
  if (isFail(pnLen(12)) || pnLen(12) === "pass") throw new Error("SELFTEST a 12-minute psalm night is not shipped with a note");
  if (!isFail(pnLen(6))) throw new Error("SELFTEST a 6-minute psalm night was not held");
  const pn01 = voicedPsalmSeconds([{ part: "reflect", text: `${"word ".repeat(739).trim()} [pause 336]` }], "en");
  if (pn01 > 723.3 || pn01 < 700) throw new Error(`SELFTEST psalm night estimate ${pn01}s is not calibrated to en pn-01 voiced at 723 s`);
  // Grief and "3 AM, back to sleep" nights (21 Nov 2026): their own length bands, the grief wording check, a known journey only.
  const gn = parseItems(`=== _r
text: Rest now. [pause 30]
=== t-gn | Psalm 13
journey: grief
main: PSA 13:1-6
companions: JOH 11:35
welcome: This is a night for when you have lost someone.
reflect1: How long, David asks. You can ask it too.
reflect2: Jesus wept with his friends.
rest: r
=== t-bs | Back to Sleep
journey: back-to-sleep
main: PSA 4:8
welcome: You are awake in the night.
reflect1: Lie down.
reflect2: Rest.
rest: r
=== t-bad | Psalm 1
journey: lost
main: PSA 1:1
welcome: x
reflect1: x
reflect2: x
rest: r
`);
  const grief = buildPsalmNight(gn[1], "en", shared(gn)), back = buildPsalmNight(gn[2], "en", shared(gn));
  if (grief.journey !== "grief" || grief.target_seconds !== 480 || grief.level || back.level !== "hush" || back.target_seconds !== 300 || "target_seconds" in pnight) throw new Error("SELFTEST night journey fields");
  if (isFail(checkPsalmNight(grief).grief_words) || isFail(checkPsalmNight(back).plan)) throw new Error("SELFTEST good grief night fails");
  for (const line of ["She is in a better place now.", "Everything happens for a reason.", "Time heals.", "In a few months you will feel better.", "After six months it gets easier.", "Be strong for them."]) {
    const g = buildPsalmNight(gn[1], "en", shared(gn)); g.segments[2].text += " " + line;
    if (!isFail(checkPsalmNight(g).grief_words)) throw new Error(`SELFTEST grief wording not caught: ${line}`);
  }
  for (const line of ["Ella está en un lugar mejor.", "Todo pasa por algo.", "El tiempo lo cura todo.", "En unos meses te sentirás mejor.", "Sé fuerte."]) {
    if (!isFail(checkGriefLine({ ...buildDeclarations("1 | PSA 34:18 | Hoy me duele el corazón.", "es", "gr")[0], declaration: line }, "es").grief_words)) throw new Error(`SELFTEST Spanish grief wording not caught: ${line}`);
  }
  const bsLen = (min) => checkPsalmNight({ ...back, est_seconds: min * 60 }).length;
  if (bsLen(6) !== "pass" || !isFail(bsLen(11)) || !isFail(bsLen(3))) throw new Error("SELFTEST the 3 AM night is not held to 5-8 minutes");
  try { buildPsalmNight(gn[3], "en", shared(gn)); throw new Error("SELFTEST unknown journey built"); } catch (e) { if (!String(e.message).startsWith("SRC_JOURNEY")) throw e; }
  // Imagination Night: no faith words, no Neville without the line
  const inn = parseItems(`=== _s
text: Breathe. [pause 5]
=== t-in | The Porch
settle: s
teaching: Picture the end you hope for, as if it is already done.
scene: You are on a porch at dusk.
close: s
`);
  const night = buildImaginationNight(inn[1], "en", shared(inn));
  if (isFail(checkImaginationNight(night).no_faith_links) || isFail(checkImaginationNight(night).plan)) throw new Error("SELFTEST good imagination night fails");
  night.segments[1].text += " As Neville taught, and as the Bible says.";
  const ic = checkImaginationNight(night);
  if (!isFail(ic.neville) || !isFail(ic.no_faith_links)) throw new Error("SELFTEST Neville/faith link not caught");
  night.segments[2].text += " You will be rich by spring, guaranteed.";
  if (!isFail(checkImaginationNight(night).no_promises)) throw new Error("SELFTEST promise not caught");
  // Imagination Night in Spanish (Mindset door): no verse in ANY wording. RVR1960 (copyrighted, never stored) is caught
  // because it keeps the stored RV1909's words; a typed RV1909 verse, a reference and a faith word are caught too.
  const ines = parseItems(`=== _s
text: Respira. [pause 5]
=== t-in-es | El porche
settle: s
teaching: Imagina el final que esperas, como si ya hubiera pasado.
scene: Estás en un porche al caer la tarde.
close: s
`);
  const mkEs = (patch) => { const n = buildImaginationNight(ines[1], "es", shared(ines)); patch(n); return checkImaginationNight(n); };
  const okEs = mkEs(() => {});
  if (Object.entries(okEs).some(([k, v]) => isFail(v) && k !== "length" && k !== "teaching_length")) throw new Error(`SELFTEST good Spanish imagination night fails ${JSON.stringify(okEs)}`);
  const esCases = [
    ["no_verse_wording", "Cuando te acuestes, no tendrás temor, sino que te acostarás, y tu sueño será grato."], // RVR1960 Prov 3:24, no faith word, no reference
    ["no_verse_wording", "Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar."], // RVR1960 Mat 11:28
    ["no_typed_scripture", "Cuando te acostares, no tendrás temor; antes te acostarás, y tu sueño será suave."], // the stored RV1909 typed in
    ["no_refs_in_text", "Como dice Proverbios 3:24, descansa."],
    ["no_faith_links", "Dios te cuida esta noche."],
    ["no_faith_links", "Lee este versículo de la Biblia."],
    ["no_quoted_runs", "Repite: «la calma siempre llega a quien la espera con paciencia»."], // a made-up 'verse' in quotes
    ["latin_american", "Vosotros sabéis descansar."],
    ["no_english", "Rest now, and let the night come."],
    ["no_promises", "Con esto vas a dormir toda la noche."],
  ];
  for (const [key, line] of esCases) if (!isFail(mkEs((n) => { n.segments[2].text += " " + line; })[key])) throw new Error(`SELFTEST Spanish ${key} not caught: ${line}`);
  // The verse read (meaning, any translation): a found verse holds the night; no read (model out, text edited
  // since, unparsable answer) holds it; a read by a model that has not passed the probe holds it; NONE passes.
  {
    const n = buildImaginationNight(ines[1], "es", shared(ines));
    const key = textKey(writtenLines(n)), trusted = new Set(["m-ok"]);
    const rec = (verdict, model = "m-ok") => new Map([[key, { id: n.id, lang: "es", verdict, model, gendered: "NONE" }]]);
    if (verseReadCheck(n, rec("NONE"), trusted) !== "pass") throw new Error("SELFTEST clean verse read not passed");
    const g = new Map([[key, { id: n.id, lang: "es", verdict: "NONE", model: "m-ok", gendered: "4:despierto" }]]);
    if (!isFail(genderReadCheck(n, g, trusted)) || genderReadCheck(n, rec("NONE"), trusted) !== "pass") throw new Error("SELFTEST listener-gender read not judged");
    for (const [why, c] of [["found", rec("3:PSA 23:1")], ["unread", new Map()], ["unprobed model", rec("NONE", "m-new")]]) {
      const item = buildImaginationNight(ines[1], "es", shared(ines));
      const checks = { ...checkImaginationNight(item), verse_read: verseReadCheck(item, c, trusted) };
      for (const k of ["length", "teaching_length"]) checks[k] = "pass";
      if (finalize(item, checks, { pastor: { verdict: "pass" }, cultural: { verdict: "pass" } }).status !== "held") throw new Error(`SELFTEST verse read ${why} not held`);
    }
    n.segments[2].text += " Y aquí otra frase.";
    if (verseReadCheck(n, rec("NONE"), trusted) === "pass") throw new Error("SELFTEST a night edited after its read still passed");
    if (parseAnswer("I think none", 4) !== null || parseAnswer('{"verses": [{"n": 9, "ref": "x"}], "gendered": []}', 4)?.verses.length !== 0
      || parseAnswer('{"verses": [{"n": 2, "ref": "MAT 6:34"}], "gendered": []}', 4)?.verses[0]?.n !== 2 || parseAnswer('{"verses": []}', 4) !== null) throw new Error("SELFTEST verse read answer parsing");
    const outage = await readNight(n, async () => { throw new Error("503"); });
    const garbled = await readNight(n, async () => ({ model: "m-ok", text: "Sure! Here is my analysis" }));
    if (outage !== null || garbled !== null) throw new Error("SELFTEST a model outage or garbled answer produced a verdict");
    // The probe on record: exactly the review's 8 Spanish NVI/plain verses plus English verses and clean lines,
    // and every verdict on record comes from a model that passed it.
    const pr = JSON.parse(readFileSync(PROBE, "utf8"));
    if (JSON.stringify(pr.cases) !== JSON.stringify({ verses: PROBE_VERSES, gendered: PROBE_GENDERED, clean: PROBE_CLEAN }) || PROBE_VERSES.length < 12) throw new Error("SELFTEST verse-read probe record is not the current probe");
    for (const [m, r] of Object.entries(pr.models)) if (r.pass && (r.missed.length || r.false_positives.length)) throw new Error(`SELFTEST probe record for ${m} passes with misses`);
    const ok = probedModels();
    for (const [, r] of loadCache(CACHE)) if (!ok.has(r.model)) throw new Error(`SELFTEST verse read on record by unprobed model ${r.model}`);
  }
  // A script missing a segment, or far over length, fails the gate (held, so the fill never voices it).
  if (!isFail(mkEs((n) => { n.segments.splice(1, 1); }).plan)) throw new Error("SELFTEST missing teaching not caught");
  if (!isFail(mkEs((n) => { n.est_seconds = 40 * 60; }).length)) throw new Error("SELFTEST 40-minute night not caught");
  if (isFail(mkEs((n) => { n.est_seconds = 17.6 * 60; }).length)) throw new Error("SELFTEST a 17.6-minute night (the first Spanish sample) was held: only a note");
  if (!isFail(mkEs((n) => { n.est_seconds = 13 * 60; }).length)) throw new Error("SELFTEST a 13-minute night (under 75% of 18) was not held");
  // The pace matches the voiced files: the Spanish sample (in-01 before lengthening: 793 words, 1055 s voiced).
  if (Math.abs(voicedSeconds("x [pause 1000]", 793) - (793 / VOICED_WPM) * 60 - 1003.8) > 0.6) throw new Error("SELFTEST voiced length counts a written pause twice");
  const heldEs = buildImaginationNight(ines[1], "es", shared(ines));
  heldEs.segments[2].text += " Dios te cuida.";
  if (finalize(heldEs, checkImaginationNight(heldEs), { pastor: { verdict: "pass" }, cultural: { verdict: "pass" } }).status !== "held") throw new Error("SELFTEST Spanish night with a faith word not held");
  // Declarations
  const [d] = buildDeclarations("1 | PSA 118:24 | This is the day. I will rejoice and be glad in it.", "en");
  if (isFail(checkDeclaration(d, "en").word_for_word)) throw new Error("SELFTEST good declaration fails");
  d.verses[0].text = "This is the day the Lord has made; let us rejoice.";
  if (!isFail(checkDeclaration(d, "en").word_for_word)) throw new Error("SELFTEST NIV wording not caught");
  const [de] = buildDeclarations("2 | PSA 118:24 | Hoy busco algo bueno para mí.", "es");
  if (checkDeclaration(de, "es").first_person !== "pass") throw new Error("SELFTEST Spanish mí not read as first person");
  de.declaration = "Hoy hay algo bueno.";
  if (checkDeclaration(de, "es").first_person === "pass") throw new Error("SELFTEST Spanish no first person passed");
  // Reviews gate the status
  const st = finalize(buildStory(good, "hush-harbor"), { a: "pass" }, { pastor: { verdict: "pass" }, cultural: { verdict: "rewrite", note: "x" } });
  if (st.status === "passed") throw new Error("SELFTEST one rewrite verdict still passed");
  const st2 = finalize(buildStory(good, "hush-harbor"), { a: "fail: x" }, { pastor: { verdict: "pass" }, cultural: { verdict: "pass" } });
  if (st2.status !== "held") throw new Error("SELFTEST failing check not held");
  // Draft log: an id shared by two tellings keeps each telling's own record (no last-row-wins override).
  for (const l of read(join(SRC, "drafts", "log.tsv")).split("\n").filter((x) => x && !x.startsWith("#"))) {
    const [id, , telling, model] = l.split("\t");
    if (DRAFT_LOG[`${telling}/${id}`]?.model !== model) throw new Error(`SELFTEST draft log ${telling}/${id} lost its own row`);
  }
  if (finalize(buildStory(good, "plain"), {}, null, "nope").qa.first_reader.route !== "none") throw new Error("SELFTEST draft log keyed without telling");
  void parseRef; void readdirSync;
  console.log(`OUTPUT library self-test: ${cases.length + 44} negative cases caught`);
}

const cmd = import.meta.url === `file://${process.argv[1]}` ? process.argv[2] : "imported";
if (cmd === "imported") { /* used as a module (verse-read.mjs) */ }
else if (cmd === "build") cmdBuild();
else if (cmd === "check") cmdCheck();
else if (cmd === "--self-test") selfTest().catch((e) => { console.error(e.message); process.exit(1); });
else { console.error("usage: library.mjs build|check|--self-test"); process.exit(2); }
