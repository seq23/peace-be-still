// The Mindset door on the website (21 Nov 2026): the hub, its question pages and the two-door home page.
// Each test is a reviewer's fail written down: faith words on a Mindset page, manifesting words where the
// faith door sees, an "unlimited ... private" line without its paid-plan qualifier, a typed count, an
// outcome or health promise, trial or urgency wording, filler copy, too few pages, a wrong store page.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { PAGES } from "../content/questions.mjs";
import { MOVED } from "../src/app.js";
import { MINDSET } from "../content/mindset.mjs";
import { BRIDGE } from "../content/bridge.mjs";
import { TEACHERS, TEACHER_BRIDGE, FAITH_WORDS, BY_LANG, KIND_OF } from "../content/teachers.mjs";
import { mindsetComparePages } from "../content/compare.mjs";
import { appStoreHref, claimHtml, facts, storeConfig } from "../content/parts.mjs";

const ROOT = new URL("../../", import.meta.url).pathname;
const pub = join(ROOT, "site/public/");
const read = (rel) => readFileSync(join(pub, rel), "utf8");
const built = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".html")) built.push(p.slice(pub.length)); } })(pub);
const doorOf = (html) => html.match(/<meta name="pbs:door" content="(\w+)"/)?.[1] || "neutral";
const pagesOf = (door) => built.filter((rel) => doorOf(read(rel)) === door);
import { decodeEntities, extractHtmlText } from "../../scripts/lib/html-text.mjs";
import { softMin } from "../../scripts/lib/soft-limit.mjs";
// What a reader sees: tags and attribute values out, entities decoded.
const words = (html) => decodeEntities(extractHtmlText(html, { skipElements: ["script"], tagJoiner: " ", skipJoiner: " ", commentJoiner: " " }), { amp: "&", "#39": "'", rsquo: "'" }).replace(/\s+/g, " ");
const seen = (html) => `${words(html)} ${html.match(/<title>([^<]*)/)?.[1] || ""} ${html.match(/<meta name="description" content="([^"]*)"/)?.[1] || ""}`;

const FAITH = /\b(bibles?|biblical|god|god's|gods|jesus|christ|christian|scriptures?|verses?|kjv|king james|church|pray|prays|prayed|prayers?|praying|faith|lord|psalms?|biblia|bíblic[oa]s?|dios|jesucristo|jesús|escrituras?|versículos?|iglesia|orar|oración|oraciones|señor|salmos?)\b|성경|하나님|하느님|기도|말씀|예수|그리스도|교회|주님|찬양|신앙|圣经|上帝|神|祷告|祈祷|耶稣|基督|教会|经文|诗篇|聖經|禱告|祈禱|耶穌|教會|經文|詩篇/i;
const MANIFEST = /\bmanifest(ing|ation|ations|s|ed)?\b|\buniverse\b|law of attraction|vibrations?\b|\bmanifestar|\bmanifestaci[oó]n|\buniverso\b|ley de (la )?atracción|vibraci[oó]n|끌어당김|현실화|우주|파동|吸引力法则|显化|宇宙|振动|吸引力法則|顯化|振動/i;
const PROMISE = /\bwill (manifest|attract|bring you|change your life|come true|happen for you)|guarantee[ds]?\b|\bcures?\b|\b(treats?|cures?|heals?|fix(es)?) (your )?(anxiety|depression|insomnia|stress|panic)|\bheals?\b|\bhealing\b|relieves? (anxiety|stress|depression)|reduces? (anxiety|stress)|clinically|proven to|scientifically proven|garantiza|\bcura\b|curar|sana(r|rá)?\b|se cumplirá|보장|반드시 이루어|꼭 이루어|치유|완치|保证|一定会实现|一定会成真|一定能实现|治愈|根治|保證|一定會實現|一定會成真|一定能實現|治癒|根治/i;
const URGENCY = /free trial|trial (ends|period)|start (a|your) trial|prueba gratis|limited time|act now|hurry|last chance|today only|don't miss|before it's gone|weekly (plan|subscription)|plan semanal|por tiempo limitado|última oportunidad/i;
const FILLER = /in today's fast-paced world|it'?s important to note|\bdelve\b|unlock (your|the)|embark|game[- ]changer|in conclusion|look no further|harness the power|transformative|tapestry|elevate your|navigate the (ups|complex)|whether you're a|supercharge|level up your|en el mundo acelerado de hoy|es importante tener en cuenta/i;

const enQ = pagesOf("mindset").filter((r) => r.startsWith("questions/"));
const esQ = pagesOf("mindset").filter((r) => r.startsWith("es/preguntas/"));
const mindsetBuilt = pagesOf("mindset");

test("the word lists catch what they are for and pass plain Mindset copy", () => {
  assert.ok(FAITH.test("Read the Bible tonight") && FAITH.test("una oración corta") && FAITH.test("Psalm 23"));
  assert.ok(!FAITH.test("A calm line to say out loud, morning and night. Godspeed is not here; nor is goodness."));
  assert.ok(MANIFEST.test("how to manifest") && MANIFEST.test("the universe has a plan") && MANIFEST.test("raise your vibration"));
  // Korean and Chinese (29 Nov 2026): the door and promise rules hold in every language the teacher pages are in.
  assert.ok(FAITH.test("오늘 밤 기도해요") && FAITH.test("하나님의 말씀") && FAITH.test("睡前祷告") && FAITH.test("读圣经"));
  assert.ok(MANIFEST.test("끌어당김의 법칙") && MANIFEST.test("우주가 보내 줘요") && MANIFEST.test("怎样显化") && MANIFEST.test("吸引力法则"));
  assert.ok(FAITH.test("睡前禱告") && FAITH.test("讀聖經") && MANIFEST.test("怎樣顯化") && MANIFEST.test("吸引力法則") && PROMISE.test("保證有效"));
  assert.ok(PROMISE.test("결과를 보장해요") && PROMISE.test("반드시 이루어져요") && PROMISE.test("保证有效") && PROMISE.test("愿望一定会实现"));
  assert.ok(!FAITH.test("소원이 이루어진 장면을 그려요. 이미 믿는 문장을 적어요.") && !FAITH.test("想象愿望已经实现的场景，写下你已经相信的话。"));
  assert.ok(PROMISE.test("this will manifest your dream") && PROMISE.test("it can treat anxiety") && PROMISE.test("guaranteed results"));
  assert.ok(!PROMISE.test("It is a practice for your own mind, not a promise of any result. I treat myself like someone I am rooting for. Affirmations are not medical care."));
  assert.ok(URGENCY.test("Start your free trial") && URGENCY.test("limited time only"));
  assert.ok(FILLER.test("In today's fast-paced world, affirmations help."));
});

test("at least 24 English and 8 Spanish Mindset question pages are built (hard floor)", () => {
  assert.ok(enQ.length >= 24, `only ${enQ.length} English Mindset question pages`);
  assert.ok(esQ.length >= 8, `only ${esQ.length} Spanish Mindset question pages`);
  // Every Mindset entry in the generator is a built page marked Mindset (none skipped by the build).
  for (const p of PAGES.filter((x) => x.door === "mindset")) {
    const rel = `${p.path.replace(/^\//, "")}index.html`;
    assert.ok(existsSync(join(pub, rel)), `${p.path} is in the generator but not built`);
    assert.equal(doorOf(read(rel)), "mindset", p.path);
  }
});

// The Mindset vs pages (site/content/compare.mjs) are the one place a Mindset page brings in the Word, on
// purpose (her ask 29 Nov 2026: "when on the new age side u can still bring in the word"): exactly those
// pages, built from compare-mindset.json, and no other.
// Plus the manifesting-and-the-Bible pages (site/content/bridge.mjs, her ask 29 Nov 2026), and no other.
const VS_PAGES = new Set(mindsetComparePages().filter((p) => !MOVED[p.path]).map((p) => `${p.path.replace(/^\//, "")}index.html`));
const TEACHER_BRIDGE_ALL = [...KIND_OF].filter(([, k]) => k === "bridge").map(([path]) => path);
const BRIDGE_Q = new Set([...BRIDGE.map((p) => p.path), ...TEACHER_BRIDGE_ALL].map((p) => `${p.replace(/^\//, "")}index.html`));
const BRIDGE_PAGES = new Set([...VS_PAGES, ...BRIDGE_Q]);

test("no Mindset page carries a faith word (title, description, body, CTA and footer), the Mindset vs pages aside", () => {
  assert.ok(mindsetBuilt.length >= 34, `only ${mindsetBuilt.length} Mindset pages read`);
  assert.equal(VS_PAGES.size, 1, "one comparison page holds every compared app");
  assert.equal(BRIDGE_Q.size, 12, "the four manifesting-and-the-Bible pages and the two Neville Goddard pages in each of 4 languages");
  const hits = mindsetBuilt.filter((rel) => !BRIDGE_PAGES.has(rel)).map((rel) => [rel, seen(read(rel)).match(FAITH)?.[0]]).filter(([, w]) => w);
  assert.deepEqual(hits, []);
});

test("the Mindset vs and bridge pages bring in the Word only as stored King James verses, and sell Weave scripture in", () => {
  for (const rel of BRIDGE_PAGES) {
    assert.ok(rel.startsWith("compare/") || BRIDGE_Q.has(rel), `${rel}: a faith-word exemption outside /compare/ and the bridge pages`);
    const html = read(rel);
    assert.equal(doorOf(html), "mindset", `${rel}: not a Mindset page`);
    // Each language's own Bible and its own name for the app's Weave scripture in switch (app/src/i18n).
    const [tr, sells] = rel.startsWith("es/") ? ["RV1909", /activa Incluir las Escrituras y un versículo de la Reina-Valera 1909 se suma a tu frase de la mañana y a las respuestas del chat/]
      : rel.startsWith("ko/") ? ["KRV", /성경 말씀 함께 보기 ?를 켜면 아침 한 줄과 채팅 답변에 성경 구절이 함께 나와요/]
      : rel.startsWith("zh/") ? ["CUVS", /打开 ?加入经文 ?，早晨的一句话和聊天回答里就会加上一节圣经经文/]
      : ["KJV", /turn on Weave scripture in and a King James verse joins your morning line, your chat answers and your night sessions/];
    assert.match(html, new RegExp(`<blockquote class="verse" data-ref="[1-3A-Z]{3} \\d+:\\d+(?:-\\d+)?" data-tr="${tr}">`), `${rel}: no stored ${tr} verse`);
    assert.match(words(html), sells, `${rel}: does not sell the bridge`);
  }
});

test("no faith page, and not the home page's God's Word card, carries manifesting words", () => {
  const faith = pagesOf("faith");
  assert.ok(faith.length >= 20, `only ${faith.length} faith pages read`);
  const hits = faith.map((rel) => [rel, seen(read(rel)).match(MANIFEST)?.[0]]).filter(([, w]) => w);
  assert.deepEqual(hits, []);
  for (const rel of ["index.html", "es/index.html"]) {
    const s = read(rel);
    const card = (id) => s.match(new RegExp(`<!-- door:${id} -->([\\s\\S]*?)<!-- /door:${id} -->`))?.[1];
    const faithCard = card("faith"), mindCard = card("mindset");
    assert.ok(faithCard && mindCard, `${rel}: both door cards`);
    assert.doesNotMatch(words(faithCard), MANIFEST, `${rel}: faith card`);
    assert.doesNotMatch(words(mindCard), FAITH, `${rel}: Mindset card`);
    // Equal weight: same markup, same number of points, each linking its own door.
    const shape = (c) => [c.match(/<div class="card door-card"/g)?.length, c.match(/<li>/g)?.length, c.match(/<h3>/g)?.length];
    assert.deepEqual(shape(faithCard), shape(mindCard), `${rel}: the two cards differ in weight`);
    assert.match(mindCard, rel.startsWith("es/") ? /href="\/es\/mentalidad\/"/ : /href="\/mindset\/"/);
    assert.match(faithCard, /href="#gods-word"|href="#palabra-de-dios"/);
    // The lead above the cards names BOTH doors, the Bible and manifesting (her ruling 29 Nov 2026, spry brain:
    // "it should clearly say both on the homepage"): a lead naming only one door, or neither, fails.
    const hero = s.slice(s.indexOf("<main"), s.indexOf("<!-- door:faith -->"));
    assert.match(words(hero), FAITH, `${rel}: the lead above the doors never names the Bible`);
    assert.match(words(hero), MANIFEST, `${rel}: the lead above the doors never names manifesting`);
    const h1 = words(s.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? "");
    assert.ok(FAITH.test(h1) && MANIFEST.test(h1), `${rel}: the headline does not name both doors`);
  }
});

// The country download pages (site/content/countries.mjs) are two-door pages like the home pages: the lead above
// the doors has no faith or manifesting words, the God's Word card no manifesting words, the Mindset card no faith
// words, the cards weigh the same, and each card links only built pages of its own door (never across).
export const COUNTRY_PAGES = ["kr/", "kr/en/", "tw/", "tw/en/", "hk/", "hk/en/", "sg/", "sg/en/"].map((p) => `${p}index.html`);
const TEACHER_NAMES = /neville|abraham[- ]hicks|네빌|고다드|에이브러햄|힉스|内维尔|戈达德|亚伯拉罕|希克斯|內維爾|戈達德|亞伯拉罕/i;
export function countryDoorIssues(rel, s, doorAt = (path) => (existsSync(join(pub, path, "index.html")) ? doorOf(read(join(path, "index.html"))) : null)) {
  const bad = [];
  const card = (id) => s.match(new RegExp(`<!-- door:${id} -->([\\s\\S]*?)<!-- /door:${id} -->`))?.[1];
  const faithCard = card("faith"), mindCard = card("mindset");
  if (!faithCard || !mindCard) return [`${rel}: both door cards`];
  if (MANIFEST.test(words(faithCard))) bad.push(`${rel}: manifesting words in the God's Word card (${words(faithCard).match(MANIFEST)[0]})`);
  if (FAITH.test(words(mindCard))) bad.push(`${rel}: faith words in the Mindset card (${words(mindCard).match(FAITH)[0]})`);
  const hero = s.slice(s.indexOf("<main"), s.indexOf("<!-- door:faith -->"));
  for (const [re, why] of [[FAITH, "faith"], [MANIFEST, "manifesting"]]) if (re.test(words(hero))) bad.push(`${rel}: ${why} words in the lead above the doors (${words(hero).match(re)[0]})`);
  if (MANIFEST.test(seen(s)) || TEACHER_NAMES.test(seen(s))) bad.push(`${rel}: manifesting words or teacher names on a two-door page`);
  const shape = (c) => [c.match(/<div class="card door-card"/g)?.length, c.match(/<li>/g)?.length, c.match(/<h3>/g)?.length, c.match(/href="/g)?.length];
  if (shape(faithCard).join() !== shape(mindCard).join()) bad.push(`${rel}: the two cards differ in weight`);
  for (const [c, door] of [[faithCard, "faith"], [mindCard, "mindset"]]) {
    const links = [...c.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]);
    if (links.length < 3) bad.push(`${rel}: the ${door} card links ${links.length} pages`);
    for (const h of links) { const d = doorAt(h); if (d !== door) bad.push(`${rel}: the ${door} card links ${h} (${d ?? "not a page"})`); }
  }
  return bad;
}
test("the country pages show both doors without crossing them, and promise nothing", () => {
  const good = read("kr/index.html");
  assert.deepEqual(countryDoorIssues("kr/index.html", good), []);
  // Planted: a Mindset link in the God's Word card, a faith word in the Mindset card, a manifesting word in the lead.
  assert.ok(countryDoorIssues("kr/index.html", good.replace('href="/ko/questions/dawn-prayer-bible-verses/"', 'href="/ko/questions/369-method/"')).some((x) => x.includes("the faith card links /ko/questions/369-method/ (mindset)")));
  assert.ok(countryDoorIssues("kr/index.html", good.replace("<!-- /door:mindset -->", "<p>성경</p><!-- /door:mindset -->")).some((x) => x.includes("faith words in the Mindset card")));
  assert.ok(countryDoorIssues("kr/index.html", good.replace('<p class="lead" id="what">', '<p class="lead" id="what">끌어당김 ')).some((x) => x.includes("manifesting words in the lead")));
  for (const rel of COUNTRY_PAGES) {
    const s = read(rel);
    assert.equal(doorOf(s), "neutral", `${rel}: a two-door page`);
    assert.deepEqual(countryDoorIssues(rel, s), []);
    const t = seen(s);
    for (const [re, why] of [[PROMISE, "promise"], [URGENCY, "urgency"], [FILLER, "filler"]]) assert.doesNotMatch(t, re, `${rel}: ${why}`);
  }
});

test("every 'unlimited chat' line on Mindset pages and the home pages says it is the paid plan's (her ruling 24 Nov 2026: the headline is 'Unlimited chat')", () => {
  const check = [...mindsetBuilt.filter((rel) => !/^(ko|zh)\//.test(rel)), "index.html", "es/index.html"];
  let n = 0;
  for (const rel of check) {
    const t = words(read(rel));
    for (const m of t.matchAll(/unlimited (?:Bible )?chat|chat (?:bíblico )?ilimitado|unlimited[^.]{0,40}private|ilimitad[oa][^.]{0,40}privad[oa]/gi)) {
      n++;
      assert.match(t.slice(Math.max(0, m.index - 36), m.index), /(With a paid plan|Con un plan de pago): $/i, `${rel}: "${m[0]}" without the paid-plan qualifier`);
    }
  }
  assert.ok(n >= check.length, `only ${n} claims read on ${check.length} pages`);
});

test("message counts and prices come from the app's settings, never typed", () => {
  const f = facts();
  const gates = readFileSync(join(ROOT, "app/src/gates/index.ts"), "utf8");
  assert.equal(f.free, Number(gates.match(/FREE_CHAT_MESSAGES = (\d+);/)[1]));
  assert.equal(f.paid, Number(gates.match(/PAID_CHAT_MESSAGES = (\d+);/)[1]));
  // The generators hold no typed count or price.
  for (const src of ["site/content/mindset.mjs", "site/content/home.mjs"]) {
    const code = readFileSync(join(ROOT, src), "utf8");
    assert.doesNotMatch(code, /\b\d+ (private |privados )?(messages|mensajes)\b|\$\d+\.\d\d/, `${src}: a typed count or price`);
  }
  // Every count a built page says is one of the two settings.
  for (const rel of [...mindsetBuilt, "index.html", "es/index.html"]) {
    for (const m of words(read(rel)).matchAll(/\b(\d+) (?:private |privados )?(?:messages|mensajes)\b/g)) assert.ok([f.free, f.paid].includes(Number(m[1])), `${rel}: "${m[0]}"`);
  }
});

test("no outcome or health promise, no trial or urgency wording, no filler on Mindset pages and the home pages", () => {
  const hits = [];
  for (const rel of [...mindsetBuilt, "index.html", "es/index.html"]) {
    const t = seen(read(rel));
    for (const [re, why] of [[PROMISE, "promise"], [URGENCY, "urgency"], [FILLER, "filler"]]) if (re.test(t)) hits.push(`${rel}: ${why} (${t.match(re)[0]})`);
  }
  assert.deepEqual(hits, []);
});

test("each Mindset page answers first: the app comes only in its last section", () => {
  const app = /Peace Be Still|the app\b(?!\s+store)|our app|la app\b(?!\s+store)|nuestra app|앱|应用/i;
  const qs = [...MINDSET.filter((p) => !p.hub), ...Object.values(BY_LANG).flat().filter((p) => p.door === "mindset")];
  assert.ok(qs.length >= 32);
  for (const p of qs) {
    for (const [k, v] of [["definition", p.definition], ["quick", p.quick], ...p.sections.slice(0, -1).map(([h, b]) => [h, `${h} ${b}`])]) assert.doesNotMatch(v, app, `${p.path}: the app is pitched in "${k}" before the answer is done`);
    assert.match(p.sections.at(-1).join(" "), /Peace Be Still/, `${p.path}: the last section names the app`);
    assert.ok(p.sections.length >= 1 && p.faq.length >= 1, `${p.path}: no sections or no FAQ`);
    softMin(p.sections.length, 2, `${p.path} sections`);
    softMin(p.faq.length, 2, `${p.path} FAQ`);
  }
});

test("the Mindset hub leads with the paid-plan privacy claim and opens the Imagination Nights store page", () => {
  for (const [rel, lang] of [["mindset/index.html", "en"], ["es/mentalidad/index.html", "es"]]) {
    const s = read(rel);
    assert.equal(doorOf(s), "mindset", rel);
    const claim = claimHtml(lang, "any");
    assert.match(claim, lang === "es" ? new RegExp(String.raw`<b>Con un plan de pago: chat ilimitado\.<\/b> <small>Hasta ${facts().paid} mensajes al día que el servicio de IA no usa`) : new RegExp(String.raw`<b>With a paid plan: unlimited chat\.<\/b> <small>Up to ${facts().paid} messages a day that the AI service does not use`));
    const at = s.indexOf(claim);
    assert.ok(at > 0 && at - s.indexOf("</h1>") < 80, `${rel}: the claim is not the lead under the heading`);
    for (const name of ["Morning Word", "Imagination Nights"]) assert.ok(words(s).includes(name), `${rel}: ${name}`);
  }
  const store = { ...storeConfig(), app_store_url: "https://apps.apple.com/app/id1" };
  const ppid = store.custom_pages.find((c) => c.page === "imagination-nights").ppid;
  for (const rel of ["mindset/index.html", "es/mentalidad/index.html", enQ[0], esQ[0]]) {
    assert.equal(appStoreHref(store, rel, "mindset"), `${store.app_store_url}?ppid=${ppid}`, rel);
  }
  // A Spanish faith page keeps Mi Refugio; a neutral page keeps the default.
  const mi = store.custom_pages.find((c) => c.page === "mi-refugio").ppid;
  assert.equal(appStoreHref(store, "es/preguntas/salmos-para-dormir/index.html", "faith"), `${store.app_store_url}?ppid=${mi}`);
  assert.equal(appStoreHref(store, "questions/how-to-cancel-bible-app-subscription/index.html", "neutral"), store.app_store_url);
});

test("the footer links the Mindset hub on every page except God's Word pages", () => {
  for (const rel of ["index.html", "es/index.html", "about.html", "questions/index.html", "es/preguntas/index.html", enQ[0], esQ[0], "mindset/index.html"]) {
    const foot = read(rel).match(/<footer[\s\S]*?<\/footer>/)[0];
    assert.match(foot, rel.startsWith("es/") ? /href="\/es\/mentalidad\/"/ : /href="\/mindset\/"/, rel);
  }
  for (const rel of pagesOf("faith")) assert.doesNotMatch(read(rel), /href="\/(es\/mentalidad|mindset)\/"/, rel);
  // The Spanish free Bible chat page is neutral but about the Bible chat only (23 Dec 2026).
  assert.doesNotMatch(read("es/chat-biblico-gratis/index.html"), /href="\/es\/mentalidad\/"/);
});

test("competitor facts on Mindset pages are sourced and dated", () => {
  for (const p of MINDSET.filter((x) => x.notAffiliated)) {
    assert.ok(p.sources?.length >= 1, `${p.path}: names another app with no source`);
    assert.match(p.sections.map((s) => s[1]).join(" "), /\b(read|checked|updated|edited|leído|revisado) \d{1,2} \w{3,4} 20\d\d/i, `${p.path}: no date on the facts`);
  }
});

// The teacher and method pages (site/content/teachers.mjs, her ask 29 Nov 2026: "make sure we dont get in trouble and
// also make sure we convert"): every one ends by saying the app does this method, with the two-store download, and every
// page that names a teacher says it has no link with them.
// Each language's own words for the same promises (site/content/teachers/<lang>.mjs).
const SAYS = {
  en: { get: /Download Peace Be Still free on the App Store or Google Play/, noLink: /has no link with/, tm: /Abraham-Hicks is a trademark of its owner/ },
  es: { get: /Descarga Peace Be Still gratis en el App Store o en Google Play/, noLink: /no tiene ningún vínculo con/, tm: /Abraham-Hicks es una marca registrada de su dueño/ },
  ko: { get: /App Store나 Google Play에서 Peace Be Still을 무료로 받으세요/, noLink: /관련이 없고/, tm: /Abraham-Hicks는 해당 소유자의 상표예요/, nights: /음성은 지금 영어와 스페인어로만 나와요/ },
  "zh-Hans": { get: /在 App Store 或 Google Play 免费下载 Peace Be Still/, noLink: /都没有任何关系/, tm: /Abraham-Hicks 是其所有者的商标/, nights: /语音目前只有英文和西班牙文/ },
};
// The app's Korean and Chinese screens are live (1.0.1, App Store), its night audio is not: no page may say it is.
const NATIVE_AUDIO = /한국어\s?(음성|낭독|오디오)|한국어로\s?(들려|읽어)|中文(语音|朗读|音频)|用中文(读|朗读)/;
test("teacher and method pages sell the method in the app, link both stores, and say they have no link with the teacher, in every language", () => {
  let n = 0;
  for (const [lang, list] of Object.entries(BY_LANG)) {
    const say = SAYS[lang];
    const mind = list.filter((p) => p.door === "mindset");
    assert.equal(mind.length, 18, `${lang}: ${mind.length} teacher and method pages, not 18`);
    for (const p of mind) {
      n++;
      const last = p.sections.at(-1).join(" ");
      assert.match(last, say.get, `${p.path}: no two-store download in the last section`);
      assert.match(last, /href="#get-the-app"/, `${p.path}: the download line does not link the store block`);
      const html = read(`${p.path.replace(/^\//, "")}index.html`);
      assert.match(html, /id="get-the-app"/, `${p.path}: no store CTA block`);
      const named = /Neville|Abraham-Hicks|Esther Hicks|네빌|에이브러햄|内维尔|亚伯拉罕/.test(`${p.title} ${p.definition}`);
      if (named) assert.match(last, say.noLink, `${p.path}: names a teacher with no no-link line`);
      if (/Abraham-Hicks|에이브러햄|亚伯拉罕/.test(p.title)) assert.match(last, say.tm, `${p.path}: trademark line`);
      if (say.nights) assert.match(last, say.nights, `${p.path}: does not say the night audio is English and Spanish for now`);
    }
    const faith = list.filter((p) => p.door === "faith");
    assert.equal(faith.length, 3, `${lang}: ${faith.length} God's Word pages, not 3`);
    for (const p of faith) {
      const html = read(`${p.path.replace(/^\//, "")}index.html`);
      assert.equal(doorOf(html), "faith", p.path);
      assert.doesNotMatch(seen(html), MANIFEST, `${p.path}: manifesting words on a God's Word page`);
      assert.match(p.sections.at(-1).join(" "), say.get, `${p.path}: no two-store download in the last section`);
    }
    for (const p of list) assert.doesNotMatch(seen(read(`${p.path.replace(/^\//, "")}index.html`)), NATIVE_AUDIO, `${p.path}: claims Korean or Chinese audio`);
  }
  assert.equal(n, 72, "18 teacher and method pages in each of 4 languages");
});
