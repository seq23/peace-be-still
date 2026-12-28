// Release gate for everything Apple and the public read before install: the store listings,
// the 7 custom product pages, In-App Events, the privacy label, the legal pages and the
// App Store Connect dry run. Word lists come from the shared sources only:
// app/src/quality/banned.json (UI words) and scripts/content/rules.mjs (door and brand rules).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import banned from '../src/quality/banned.json';
import products from '../src/config/products.json';
import pkg from '../package.json';
import { NEVER, MINDSET, FAITH_LINK, teenChatGaps, teenAnswersDaily } from '../../scripts/content/rules.mjs';
import { verses } from '../../scripts/content/lib.mjs';
import { providers } from '../../worker/src/providers.mjs';
import { esListingLegal } from '../../site/content/legal.mjs';
import { FREE_CHAT_MESSAGES, PAID_CHAT_MESSAGES } from '../src/gates';
import { CRISIS_LINES } from '../src/chat/crisisLines';

const ROOT = join(process.cwd(), '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const field = (text: string, name: string) => text.match(new RegExp(`^${name}: ?(.*)$`, 'm'))?.[1]?.trim();
const words = (list: string[]) => new RegExp(`\\b(?:${list.join('|')})\\b`, 'iu');

// The 7 custom product pages that launch together (her call 18 Nov 2026: one launch, all 7).
const LAUNCH_PAGES = ['hush-harbor', 'psalm-nights', 'whispered-bible', 'mi-refugio', 'imagination-nights', 'morning-word', 'young-faith'];
// The Korean and Chinese community pages (her "go. second batch", 28 Nov 2026), made with 1.0.1, the build with those screens.
const COMMUNITY_PAGES = { saebyeok: { tongue: 'ko', apple: ['ko'], play: ['ko-KR'] }, 'chinese-bible': { tongue: 'zh-Hans', apple: ['zh-Hans', 'zh-Hant'], play: ['zh-CN', 'zh-TW'] } } as const;

// Rules ------------------------------------------------------------------------------------
const UI = new RegExp(`${words(banned.ui).source}|[—!]|\\p{Extended_Pictographic}`, 'iu');
const CJK = /[\p{Script=Hangul}\p{Script=Han}]/u;
const FAITH_WORDS = words(banned.faith.filter(term => !CJK.test(term)));
// Korean and Chinese faith-door words (banned.json): \b is ASCII-only, so they match anywhere, NFKD like app/src/model.ts.
const CJK_FAITH = new RegExp(banned.faith.filter(term => CJK.test(term)).map(term => term.normalize('NFKD')).join('|'), 'u');
const cjkFaith = (text: string) => CJK_FAITH.test(text.normalize('NFKD'));
// Locked 18 Nov 2026 in the App Store strings (default description, line 3); "space" in the
// UI list targets filler like "a safe space", not this sentence.
const LOCKED_UI_EXCEPTIONS = ['Each one is its own space'];
// Words that only appear when scripture is being quoted; a caption with them must declare its verse.
const COUNT = /\b\d[\d,.]*\+?\s*k?\s+(?:of (?:your|our|the)\b|people|listeners|users|members|others|readers|believers|women|families|churches|downloads|reviews|ratings)/iu;
const ARCHAIC = /\b(?:thy|thee|thou|hath|unto|maketh|leadeth|shalt|saith|ye|strengtheneth)\b|á Jehová/iu;

type Kind = 'faith' | 'mindset' | 'neutral' | 'legal' | 'body' | 'shows';
type Item = { where: string; text: string; kind: Kind };

// Truth rules for store copy and screenshot notes (legal pages may say "not real people").
function truthIssues(text: string): string[] {
  const out: string[] = [];
  // Every spoken voice in the app is made by an AI voice engine (legal/disclaimer.md), so store
  // copy never calls a voice, reading or whisper "real" or "human". Legal pages may say "not real people".
  if (/\b(?:real|human)\s+(?:\p{L}+\s+)?(?:voices?|readings?|readers?|narrat\p{L}*|whisper\p{L}*|speakers?)\b/iu.test(text)) out.push('claims a real or human voice; the voices are AI');
  // No invented social proof: a count of people in a caption or screenshot needs a real feature behind it.
  if (COUNT.test(text)) out.push('invented count of people');
  return out;
}

function issues({ text, kind }: Item): string[] {
  const out: string[] = [];
  if (kind === 'shows') return truthIssues(text);
  const uiText = LOCKED_UI_EXCEPTIONS.reduce((t, locked) => t.replace(locked, ''), text);
  if (NEVER.test(text)) out.push('never-word');
  if (kind !== 'legal') out.push(...truthIssues(text));
  if (UI.test(uiText)) out.push('UI word, em dash, exclamation or emoji');
  if ((kind === 'faith' || kind === 'body' || kind === 'legal') && (MINDSET.test(text) || FAITH_WORDS.test(text) || cjkFaith(text))) out.push('mindset word where the God\'s Word door can see it');
  if (kind === 'mindset' && FAITH_LINK.test(text)) out.push('God\'s Word word on the Mindset page');
  if (/\bdraft\b|must be (?:confirmed|reconciled)|to be confirmed|\bTBD\b|\bTODO\b|placeholder|\bverify\b|undetermined/i.test(text)) out.push('unfinished wording');
  return out;
}

function keywordIssues(keywords: string, name: string, subtitle: string): string[] {
  const out: string[] = [];
  const list = keywords.split(',');
  const title = new Set(`${name} ${subtitle}`.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  if (Buffer.byteLength(keywords) > 100) out.push('over 100 bytes');
  if (/\s/.test(keywords)) out.push('space in the keyword field');
  if (new Set(list).size !== list.length) out.push('repeated keyword');
  for (const w of list) {
    if ([...w].length <= (CJK.test(w) ? 1 : 2)) out.push(`too short: ${w}`);
    if (title.has(w.toLocaleLowerCase())) out.push(`already in name or subtitle: ${w}`);
  }
  return out;
}

function assignmentIssues(field: string, unassigned: string[], pages: string[][]): string[] {
  const used = [...unassigned, ...pages.flat()];
  const out = field.split(',').filter(w => used.filter(u => u === w).length !== 1).map(w => `keyword not on exactly one page: ${w}`);
  return out.concat(used.filter(w => !field.split(',').includes(w)).map(w => `assigned but not in the keyword field: ${w}`));
}

const stored = (ref: string, tr: string) => verses(ref, tr).map((v: { text: string }) => v.text).join(' ');
function scriptureIssues(ref: string, tr: string, shown: string, whole: boolean): string[] {
  let text: string;
  try { text = stored(ref, tr); } catch { return [`unknown reference ${ref} ${tr}`]; }
  return (whole ? text === shown : text.includes(shown)) ? [] : [`${ref} ${tr} differs from the stored text`];
}

const SDKS = /sentry|bugsnag|crashlytics|firebase|amplitude|mixpanel|segment|posthog|appsflyer|adjust|branch|datadog|facebook|google-mobile-ads|admob|newrelic|instabug/i;
const diagnosticsIssues = (label: string, deps: string[]) =>
  /^\| Diagnostics[^\n]*\| Not collected/m.test(label) ? deps.filter(d => SDKS.test(d)).map(d => `label says Diagnostics not collected but ${d} is a dependency`) : [];

const disclosureIssues = (policy: string, names: string[]) => names.filter(n => !policy.includes(n)).map(n => `AI provider not named: ${n}`);

// Reading the store files ------------------------------------------------------------------
type Page = { slug: string; text: string; door: string; captions: [number, string][]; keywords: string[]; locale: string; hant: { promo: string; captions: [number, string][]; keywords: string[] } | null };
const pageFiles = readdirSync(join(ROOT, 'store/custom')).filter(f => f.endsWith('.md'));
// Screenshots 1-3 are required; a page may show up to 10 (Apple's limit).
const captionsOf = (text: string, suffix = '') => Array.from({ length: 10 }, (_, i) => i + 1)
  .filter(n => n <= 3 || field(text, `Screenshot ${n}${suffix}`)).map(n => [n, field(text, `Screenshot ${n}${suffix}`) ?? ''] as [number, string]);
const pageOf = (file: string, text: string): Page => ({
  slug: file.replace(/\.md$/, ''), text, door: field(text, 'Door') ?? '',
  captions: captionsOf(text),
  keywords: (field(text, 'Keywords assigned') ?? '').split(',').filter(Boolean),
  // The locale is the field's first word ("es-MX (…)", "zh-Hans"): never cut to 5 characters, which made zh-Hans "zh-Ha".
  locale: (field(text, 'Keywords locale') ?? '').split(' ')[0],
  // A Chinese page's Traditional version (zh-Hant): its own promotional text, captions and keywords.
  hant: field(text, 'Promotional text zh-Hant') ? { promo: field(text, 'Promotional text zh-Hant')!, captions: captionsOf(text, ' zh-Hant'), keywords: (field(text, 'Keywords assigned zh-Hant') ?? '').split(',').filter(Boolean) } : null,
});
const pages: Page[] = pageFiles.map(file => pageOf(file, read(`store/custom/${file}`)));
/** The keywords each page takes from one listing's keyword field: its own locale's, or its Traditional version's. */
const keywordsFor = (locale: string, list: Page[] = pages) => list.flatMap(p => p.locale === locale ? [p.keywords] : locale === 'zh-Hant' && p.hant ? [p.hant.keywords] : []);
const storeConfig = JSON.parse(read('site/config/store.json'));
const esLegal = esListingLegal(storeConfig.es_listing_spanish_legal);
const listings = { 'en-US': read('store/listing-en.md'), 'es-MX': read('store/listing-es.md'), ko: read('store/listing-ko.md'), 'zh-Hans': read('store/listing-zh-Hans.md'), 'zh-Hant': read('store/listing-zh-Hant.md') };
// What the app's own screens say about the free and paid chat counts and the AI providers, per store language
// (the price screen's paid.fairUse and the free chat's count, app/src/i18n), so a listing says what the app says.
const LISTING_WORDS: Record<string, { free: RegExp; paid: RegExp; ai: RegExp }> = {
  en: { free: new RegExp(`up to ${FREE_CHAT_MESSAGES} messages\\b`), paid: new RegExp(`Up to ${PAID_CHAT_MESSAGES} messages a day that the AI service does not use to improve its AI`), ai: /\bAI\b[^\n]*\bproviders\b/ },
  es: { free: new RegExp(`de hasta ${FREE_CHAT_MESSAGES} mensajes\\b`), paid: new RegExp(`Hasta ${PAID_CHAT_MESSAGES} mensajes al día que el servicio de IA no usa para mejorar su IA`), ai: /\bIA\b[^\n]*\bproveedores\b/ },
  ko: { free: new RegExp(`메시지 ${FREE_CHAT_MESSAGES}개까지`), paid: new RegExp(`하루 최대 ${PAID_CHAT_MESSAGES}개의 메시지는 AI 서비스가 AI 개선에 쓰지 않아요`), ai: /AI[^\n]*무료 AI 서비스/ },
  'zh-Hans': { free: new RegExp(`最多 ${FREE_CHAT_MESSAGES} 条消息`), paid: new RegExp(`每天最多 ${PAID_CHAT_MESSAGES} 条消息，AI 服务不会用来改进它的 AI`), ai: /AI[^\n]*免费 AI 服务/ },
  'zh-Hant': { free: new RegExp(`最多 ${FREE_CHAT_MESSAGES} 條訊息`), paid: new RegExp(`每天最多 ${PAID_CHAT_MESSAGES} 條訊息，AI 服務不會用來改進它的 AI`), ai: /AI[^\n]*免費 AI 服務/ },
};
const wordsFor = (locale: string) => LISTING_WORDS[locale.startsWith('es') ? 'es' : locale.startsWith('en') ? 'en' : locale.startsWith('ko') ? 'ko' : /^zh-(?:Hant|TW)/.test(locale) ? 'zh-Hant' : 'zh-Hans'];
// Google Play's default listing is checked like the App Store's neutral lines; its custom listings (store/google-play/custom) below.
// Play shows the same listing in English (default) and Spanish (es-US translation); both are checked.
const playFieldsOf = (text: string) => ({ title: field(text, 'Title') ?? '', short: field(text, 'Short description') ?? '', full: text.split('Full description:\n')[1]?.trim() ?? '' });
const playListings = { 'en-US': playFieldsOf(read('store/google-play/listing-en.md')), 'es-US': playFieldsOf(read('store/google-play/listing-es.md')), 'ko-KR': playFieldsOf(read('store/google-play/listing-ko.md')), 'zh-CN': playFieldsOf(read('store/google-play/listing-zh-CN.md')), 'zh-TW': playFieldsOf(read('store/google-play/listing-zh-TW.md')) };
// What's new in this version (App Store and Google Play release notes), per locale.
const whatsNew = Object.fromEntries([...read('store/whats-new.md').matchAll(/^## (\S+)\n([\s\S]+?)(?=\n## |$)/gm)].map(m => [m[1], m[2].trim()]));
// Google Play's release notes per Play locale: its own words (Android cannot record; its ko/zh words are loaded separately).
const playNotes: Record<keyof typeof playListings, string> = { 'en-US': whatsNew['play-en-US'], 'es-US': whatsNew['play-es-MX'], 'ko-KR': whatsNew['play-ko-KR'], 'zh-CN': whatsNew['play-zh-CN'], 'zh-TW': whatsNew['play-zh-TW'] };
// Google Play custom store listings (store/google-play/custom/<page>.md, one per App Store custom product page): each
// listing's text per Play language, its door, and its unique-URL parameter (Play: lowercase letters, digits, . - _ ~).
type PlayCustom = { slug: string; door: string; param: string; url: string; lang: string; pictures: string[]; sections: { locale: string; title: string; short: string; full: string }[] };
const PLAY_CUSTOM_DIR = 'store/google-play/custom';
const playCustomOf = (slug: string, text: string): PlayCustom => ({
  slug, door: field(text, 'Door') ?? '', param: field(text, 'URL parameter') ?? '', url: field(text, 'Listing URL') ?? '',
  // A listing written in one language for every slot (Mi Refugio: Spanish) names it; its pictures come from that slot.
  lang: (field(text, 'Text language') ?? '').split(' ')[0], pictures: (field(text, 'Pictures') ?? '').split(' ').filter(Boolean),
  sections: text.split(/^## /m).slice(1).map(sec => ({ locale: sec.split('\n')[0].trim(), ...playFieldsOf(sec) })),
});
const playCustom: PlayCustom[] = readdirSync(join(ROOT, PLAY_CUSTOM_DIR)).filter(f => f.endsWith('.md') && f !== 'README.md')
  .map(f => playCustomOf(f.replace(/\.md$/, ''), read(`${PLAY_CUSTOM_DIR}/${f}`)));
// Words only Apple's store has: Android buys through Google Play, has no Ask to Buy and no first chat on the paid AI service.
const APPLE_ONLY = /\bApple\b|App Store|iPhone|\biOS\b|Ask to Buy|Restore Purchases|Restaurar compras|first chat is not used to improve|primer chat no se usa para mejorar|tap your name|toca tu nombre/i;
// Play's title rules (doc 9898842): no emoji, no price or promotion, no ranking words, no repeated special characters.
const PLAY_TITLE_BAD = /\p{Extended_Pictographic}|\bfree\b|\bgratis\b|\bsale\b|\boferta\b|\bbest\b|\bmejor\b|\btop\b|#1|\bno\.? ?1\b|[!?.*·:|-]{2,}/iu;
const PLAY_LOCALES = ['en-US', 'es-US', 'ko-KR', 'zh-CN', 'zh-TW'];
/** The language a Play slot is written in: its own locale, or the listing's one language in the en-US default slot. */
const tongueOf = (l: PlayCustom, locale: string) => locale === 'en-US' && l.lang ? l.lang : locale;
type PlayShot = { id: string; play: string; locale: string; url: string; caption: string; sub?: string; onScreen: string; answer?: { kind: string; ai: boolean } };
const playShots = JSON.parse(read(`${PLAY_CUSTOM_DIR}/shots.json`)) as { log: PlayShot[]; art: { id: string }[]; bad: unknown[] };
// The Play main listing's pictures (store/google-play/main/<locale>/), from the same capture script.
const PLAY_MAIN_DIR = 'store/google-play/main';
const playMainShots = JSON.parse(read(`${PLAY_MAIN_DIR}/shots.json`)) as { log: PlayShot[]; art: { id: string }[]; bad: unknown[] };
const appleShots = JSON.parse(read('store/app-store/shots.json')) as { log: { id: string; caption: string; sub?: string; text: string; answer?: { kind: string; ai: boolean } }[] };
function playCustomIssues(l: PlayCustom): string[] {
  const out: string[] = [];
  if (!/^(?:God's Word|Mindset)$/.test(l.door)) out.push('door');
  if (!/^[a-z0-9._~-]+$/.test(l.param) || l.param !== l.slug) out.push(`URL parameter ${l.param}`);
  if (l.url !== `https://play.google.com/store/apps/details?id=com.peacebestillapp.mobile&listing=${l.param}`) out.push('listing URL');
  if (!l.sections.length) out.push('no language section');
  for (const s of l.sections) {
    const at = `${l.slug} ${s.locale}`, tongue = tongueOf(l, s.locale), es = tongue.startsWith('es'), all = `${s.title}\n${s.short}\n${s.full}`;
    if (!PLAY_LOCALES.includes(s.locale)) out.push(`${at}: not a Play language here`);
    if (!s.title || [...s.title].length > 30) out.push(`${at}: title ${[...s.title].length}/30`);
    if (PLAY_TITLE_BAD.test(s.title)) out.push(`${at}: title breaks Play's title rules`);
    if ([...s.short].length < 20 || [...s.short].length > 80) out.push(`${at}: short description ${[...s.short].length}/80`);
    if ([...s.full].length < 400 || [...s.full].length > 4000) out.push(`${at}: full description ${[...s.full].length}/4000`);
    if (APPLE_ONLY.test(all)) out.push(`${at}: Apple-only words on Android: ${all.match(APPLE_ONLY)?.[0]}`);
    if (RECORDING.test(all)) out.push(`${at}: promises a recording Android cannot make`);
    if (/\$\s?\d/.test(all)) out.push(`${at}: a price (Google Play shows it per country)`);
    if (!/Google Play/.test(s.full)) out.push(`${at}: no Google Play billing line`);
    if (!(es ? /https:\/\/peacebestillapp\.com\/es\/privacidad/ : /https:\/\/peacebestillapp\.com\/privacy/).test(s.full)) out.push(`${at}: privacy link`);
    // Paid chat is sold as unlimited with its daily count as the small print; a teen page never sells it
    // (teen chat gets no paid capacity, her ruling 23 Nov 2026).
    if (/unlimited|ilimitado|무제한|无限|無限/i.test(all) && !wordsFor(tongue).paid.test(s.full)) out.push(`${at}: unlimited chat without its private count`);
    out.push(...communityIssues(l.slug, at, tongue, [s.title, s.short], s.full));
    if (l.slug === 'young-faith' && /unlimited|ilimitado|chat that remembers/i.test(all)) out.push(`${at}: sells teens chat they do not get`);
    // A teen gets one AI answer a day (TEEN_AI_ANSWERS_DAILY in worker/src/index.ts), never the adult 5 messages.
    if (l.slug === 'young-faith' && /\b5 (messages|mensajes)\b/i.test(all)) out.push(`${at}: promises teens 5 chat messages; they get one AI answer a day`);
  }
  return out;
}

// Korean and Chinese community pages ---------------------------------------------------------
// A teen's chat is one AI answer a day (worker/src/index.ts TEEN_AI_ANSWERS_DAILY), never the adult free count; the
// constant is read from the worker so a change there fails here until every line is rewritten.
const TEEN_AI_ANSWERS_DAILY = Number(read('worker/src/index.ts').match(/^const TEEN_AI_ANSWERS_DAILY = (\d+);$/m)?.[1]);
const TEEN_WORDS: Record<number, { ko: RegExp; 'zh-Hans': RegExp; 'zh-Hant': RegExp }> = {
  1: { ko: /13~17세는 하루 한 번 답을 받아요/, 'zh-Hans': /13 至 17 岁每天可以得到一次回答/, 'zh-Hant': /13 至 17 歲每天可以得到一次回答/ },
};
// Every chat count a page states, by language: a number of messages.
const MESSAGE_COUNT = /메시지 (\d+)개|(\d+)개의 메시지|(\d+) [条條](?:消息|訊息)/g;
// Another app's name never sells: KakaoTalk only as the card's share destination in the full description.
const KAKAO = /카카오|kakao/i;
// "Free for N days" reads as a trial (the brand bans trial wording; review N1): 새벽기도 is free for good and repeats.
const FREE_FOR_DAYS = /\d+\s*일\s*동안\s*무료|\d+\s*天(?:内)?免[费費]|免[费費]\s*\d+\s*天/;
// What stays English in 1.0.1 (Bible listening, the sleep sessions, today's story) is said on every community page.
const ENGLISH_LINE: Record<string, RegExp> = { ko: /영어예요/, 'zh-Hans': /是英语的|都是英语/, 'zh-Hant': /是英語的|都是英語/ };
// Simplified and Traditional never share a page: each script's own characters, from the app's two Chinese string files.
const hanOf = (file: string) => new Set([...read(file)].filter(c => /\p{Script=Han}/u.test(c)));
const [HANS, HANT] = [hanOf('app/src/i18n/zh-Hans.json'), hanOf('app/src/i18n/zh-Hant.json')];
const ONLY_HANT = new Set([...HANT].filter(c => !HANS.has(c))), ONLY_HANS = new Set([...HANS].filter(c => !HANT.has(c)));
const scriptIssues = (text: string, tongue: string) => {
  const other = tongue === 'zh-Hant' ? ONLY_HANS : tongue === 'zh-Hans' ? ONLY_HANT : null;
  const found = other ? [...new Set([...text].filter(c => other.has(c)))] : [];
  return found.length ? [`${tongue} text has the other script's characters: ${found.join('')}`] : [];
};
const ownNightTitles = () => ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(l => (JSON.parse(read(`app/src/i18n/${l}.json`)) as Record<string, string>)['ownNight.title']);
/** One community page's text: `short` is what a passer-by reads (title, short description, captions, promo), `full` the rest. */
function communityIssues(slug: string, at: string, tongue: string, short: string[], full: string): string[] {
  if (!(slug in COMMUNITY_PAGES)) return [];
  const t = /^zh-(?:Hant|TW)/.test(tongue) ? 'zh-Hant' : tongue.startsWith('zh') ? 'zh-Hans' : 'ko';
  const out: string[] = [], all = `${short.join('\n')}\n${full}`;
  for (const s of short) if (KAKAO.test(s)) out.push(`${at}: names KakaoTalk outside the description: ${s}`);
  for (const m of all.matchAll(MESSAGE_COUNT)) { const n = Number(m[1] ?? m[2] ?? m[3]); if (n !== FREE_CHAT_MESSAGES && n !== PAID_CHAT_MESSAGES) out.push(`${at}: ${n} messages is not a count the app enforces`); }
  if (all.includes(`메시지 ${FREE_CHAT_MESSAGES}개`) || new RegExp(`${FREE_CHAT_MESSAGES} [条條](?:消息|訊息)`).test(all)) {
    const teen = TEEN_WORDS[TEEN_AI_ANSWERS_DAILY]?.[t];
    if (!teen || !teen.test(all)) out.push(`${at}: states the free ${FREE_CHAT_MESSAGES} messages without a teen's ${TEEN_AI_ANSWERS_DAILY} answer a day`);
  }
  if (!ENGLISH_LINE[t].test(all)) out.push(`${at}: does not say what stays English`);
  if (FREE_FOR_DAYS.test(all)) out.push(`${at}: "${all.match(FREE_FOR_DAYS)![0]}" reads as a free trial`);
  for (const title of ownNightTitles()) if (all.includes(title)) out.push(`${at}: names ${title}, which Korean and Chinese phones never show`);
  out.push(...scriptIssues(all, t).map(x => `${at}: ${x}`));
  return out;
}

// Recording your own voice is iPhone only (app.config.ts blocks RECORD_AUDIO; ownNight canRecord is iOS only).
const RECORDING = /\brecord(?!atorio)|grabaci[oó]n|grabar|녹음|录音|錄音/i;
const events = read('store/events.md').split(/^## /m).slice(1).map(block => ({ name: block.split('\n')[0].trim(), block }));
const legal = ['privacy', 'terms', 'disclaimer'].map(name => ({ name, text: read(`legal/${name}.md`) }));

function visibleItems(): Item[] {
  const items: Item[] = [];
  for (const [locale, text] of Object.entries(listings)) {
    for (const key of ['Name', 'Subtitle', 'Promotional text']) items.push({ where: `${locale} ${key}`, text: field(text, key) ?? '', kind: 'neutral' });
    const first3 = text.split('Description first 3 lines:\n')[1]?.split('\n\n')[0] ?? '';
    items.push({ where: `${locale} description first 3 lines`, text: first3, kind: 'neutral' });
    items.push({ where: `${locale} description body`, text: text.split('Description body:\n')[1] ?? '', kind: 'body' });
  }
  for (const p of pages) {
    const kind: Kind = p.door === 'Mindset' ? 'mindset' : 'faith';
    items.push({ where: `${p.slug} title`, text: p.text.split('\n')[0].replace(/^# /, ''), kind });
    items.push({ where: `${p.slug} promotional text`, text: field(p.text, 'Promotional text') ?? '', kind });
    for (const [n, caption] of p.captions) items.push({ where: `${p.slug} screenshot ${n}`, text: caption, kind });
    if (p.hant) { items.push({ where: `${p.slug} zh-Hant promotional text`, text: p.hant.promo, kind }); for (const [n, caption] of p.hant.captions) items.push({ where: `${p.slug} zh-Hant screenshot ${n}`, text: caption, kind }); }
    for (const [n] of p.captions) { const shows = field(p.text, `Screenshot ${n} shows`); if (shows) items.push({ where: `${p.slug} screenshot ${n} shows`, text: shows, kind: 'shows' }); }
  }
  for (const e of events) {
    items.push({ where: `event ${e.name}`, text: e.name, kind: 'faith' });
    for (const key of ['Short description', 'Long description', 'Name es-MX']) {
      const text = field(e.block, key);
      if (text) items.push({ where: `event ${e.name} ${key}`, text, kind: 'faith' });
    }
  }
  for (const [locale, f] of Object.entries(playListings)) items.push({ where: `Play ${locale} title`, text: f.title, kind: 'neutral' }, { where: `Play ${locale} short description`, text: f.short, kind: 'neutral' }, { where: `Play ${locale} full description`, text: f.full, kind: 'neutral' });
  for (const l of playCustom) for (const sec of l.sections) {
    const kind: Kind = l.door === 'Mindset' ? 'mindset' : 'faith';
    items.push({ where: `Play custom ${l.slug} ${sec.locale} title`, text: sec.title, kind }, { where: `Play custom ${l.slug} ${sec.locale} short description`, text: sec.short, kind }, { where: `Play custom ${l.slug} ${sec.locale} full description`, text: sec.full, kind });
  }
  for (const shot of playShots.log) for (const [part, text] of [['caption', shot.caption], ['sub line', shot.sub]]) if (text) items.push({ where: `Play shot ${shot.id} ${part}`, text, kind: playCustom.find(l => l.slug === shot.play)?.door === 'Mindset' ? 'mindset' : 'faith' });
  // Every App Store and Play main-listing headline and sub line: the default pages are the God's Word door's too.
  for (const shot of [...appleShots.log, ...playMainShots.log]) for (const [part, text] of [['caption', shot.caption], ['sub line', shot.sub]]) if (text) items.push({ where: `store shot ${shot.id} ${part}`, text, kind: shot.id.startsWith('imagination-nights-') ? 'mindset' : 'faith' });
  for (const [locale, text] of Object.entries(whatsNew)) items.push({ where: `what's new ${locale}`, text, kind: 'body' });
  for (const l of legal) items.push({ where: `legal/${l.name}.md`, text: l.text, kind: 'legal' });
  items.push({ where: 'store/privacy-label.md', text: read('store/privacy-label.md'), kind: 'legal' });
  return items;
}

// Tests ------------------------------------------------------------------------------------
test('each rule catches its bad line and passes a clean one', () => {
  assert.ok(issues({ where: 'f', text: 'Fall asleep to the law of assumption', kind: 'faith' }).length);
  assert.ok(issues({ where: 'f', text: 'A whispered universe for sleep', kind: 'faith' }).length);
  assert.ok(issues({ where: 'm', text: 'Fall asleep with God', kind: 'mindset' }).length);
  assert.ok(issues({ where: 'm', text: 'A psalm before bed', kind: 'mindset' }).length);
  assert.ok(issues({ where: 'n', text: 'Black Bible Stories every day', kind: 'neutral' }).length);
  assert.ok(issues({ where: 'n', text: 'Sleep better — tonight', kind: 'neutral' }).length);
  assert.ok(issues({ where: 'n', text: 'Sleep tonight!', kind: 'neutral' }).length);
  assert.ok(issues({ where: 'l', text: 'Draft: must be confirmed before publication', kind: 'legal' }).length);
  assert.ok(issues({ where: 'm', text: 'A real voice, and no quiz before you start.', kind: 'mindset' }).length);
  assert.ok(issues({ where: 'n', text: 'Read by a human voice', kind: 'neutral' }).length);
  assert.deepEqual(issues({ where: 'm', text: 'A calm voice, and no quiz before you start.', kind: 'mindset' }), []);
  assert.ok(issues({ where: 'f', text: 'Real whispered readings of the Psalms', kind: 'faith' }).length);
  assert.ok(issues({ where: 'f', text: 'Psalms read by a real human narrator', kind: 'faith' }).length);
  assert.deepEqual(issues({ where: 'f', text: 'Real questions, plain answers', kind: 'faith' }), []);
  assert.ok(issues({ where: 'f', text: 'Today with "12 of your group did today\'s story"', kind: 'faith' }).length);
  assert.ok(issues({ where: 'n', text: 'Loved by 10,000 listeners', kind: 'neutral' }).length);
  assert.deepEqual(issues({ where: 'f', text: 'A 3-minute story, every day', kind: 'faith' }), []);
  assert.deepEqual(issues({ where: 'f', text: 'Fall asleep to whispered Psalms', kind: 'faith' }), []);
  assert.deepEqual(issues({ where: 'm', text: 'Fall asleep inside the scene you hope for', kind: 'mindset' }), []);
  assert.ok(keywordIssues('x'.repeat(101), 'Peace Be Still', 'Whispered sleep').length);
  assert.ok(keywordIssues('bible, prayer', 'Peace Be Still', 'Whispered sleep').length);
  assert.ok(keywordIssues('bible,bible', 'Peace Be Still', 'Whispered sleep').length);
  assert.ok(keywordIssues('sleep,bible', 'Peace Be Still', 'Whispered sleep').length);
  assert.ok(keywordIssues('ab,bible', 'Peace Be Still', 'Whispered sleep').length);
  assert.deepEqual(keywordIssues('bible,prayer', 'Peace Be Still', 'Whispered sleep'), []);
  assert.ok(assignmentIssues('black,kids', [], [['black'], ['black', 'kids']]).length);
  assert.ok(assignmentIssues('black,kids', [], [['black']]).length);
  assert.deepEqual(assignmentIssues('black,kids', ['kids'], [['black']]), []);
  const mark = stored('MAR 4:39', 'KJV');
  assert.deepEqual(scriptureIssues('MAR 4:39', 'KJV', mark, true), []);
  assert.ok(scriptureIssues('MAR 4:39', 'KJV', mark.replace('Peace, be still', 'Be still, peace'), true).length);
  assert.ok(diagnosticsIssues('| Diagnostics (crash) | Not collected |', ['@sentry/react-native']).length);
  assert.deepEqual(diagnosticsIssues('| Diagnostics (crash) | Not collected |', ['expo']), []);
  assert.ok(disclosureIssues('Cloudflare Workers AI only', ['Cloudflare Workers AI', 'Google Gemini (free tier)']).length);
});

test('every visible store string and legal page passes the door, brand and UI rules', () => {
  const items = visibleItems();
  assert.ok(items.length >= 60, `read only ${items.length} strings`);
  assert.ok(items.every(i => i.text.trim()), items.filter(i => !i.text.trim()).map(i => i.where).join(', '));
  const found = items.flatMap(i => issues(i).map(x => `${i.where}: ${x}`));
  assert.deepEqual(found, []);
});

test('all 7 launch pages exist with every field, and no mindset page or event reaches the faith side', () => {
  for (const slug of LAUNCH_PAGES) {
    const page = pages.find(p => p.slug === slug);
    assert.ok(page, `missing store/custom/${slug}.md`);
    for (const key of ['Door', 'Deep link', 'Keywords locale', 'Keywords assigned', 'Promotional text', 'Screenshot 1', 'Screenshot 2', 'Screenshot 3']) assert.ok(field(page.text, key), `${slug}: ${key}`);
    assert.match(field(page.text, 'Deep link')!, /^https:\/\/peacebestillapp\.com\/open\/[a-z-]+$/);
    assert.ok([...(field(page.text, 'Promotional text') ?? '')].length <= 170, `${slug}: promotional text over 170`);
  }
  const mindset = pages.filter(p => p.door === 'Mindset');
  assert.deepEqual(mindset.map(p => p.slug), ['imagination-nights']);
  assert.ok(pages.filter(p => p.door !== 'Mindset').every(p => !/imagination-nights/.test(field(p.text, 'Deep link')!)));
  assert.ok(events.length > 0 && events.every(e => field(e.block, 'Door') === "God's Word"), 'every event is on the God\'s Word side');
  for (const e of events) {
    assert.ok([...e.name].length <= 30, `${e.name}: name over 30`);
    assert.ok([...(field(e.block, 'Short description') ?? '')].length <= 50, `${e.name}: short over 50`);
    assert.ok([...(field(e.block, 'Long description') ?? '')].length <= 120, `${e.name}: long over 120`);
  }
});

test('listings have every App Store field, the subscription disclosures and the links Apple requires', () => {
  for (const [locale, text] of Object.entries(listings)) {
    for (const key of ['Name', 'Subtitle', 'Keywords', 'Promotional text', 'Category', 'Age rating', 'Privacy policy URL', 'Terms of use \\(EULA\\) URL']) assert.ok(field(text, key), `${locale}: ${key}`);
    assert.ok([...field(text, 'Name')!].length <= 30 && [...field(text, 'Subtitle')!].length <= 30, `${locale}: name or subtitle over 30`);
    assert.ok([...field(text, 'Promotional text')!].length <= 170, `${locale}: promotional text over 170`);
    const body = text.split('Description body:\n')[1] ?? '';
    assert.ok([...text.split('Description first 3 lines:\n')[1]].length <= 4000, `${locale}: description over 4000`);
    const legalLinks = locale === 'es-MX' ? [esLegal['Privacy policy URL'], esLegal.body.split(' · ')[0].split(': ')[1]] : ['https://peacebestillapp.com/privacy', 'https://peacebestillapp.com/terms'];
    for (const link of legalLinks) assert.ok(body.includes(link), `${locale}: legal link ${link}`);
    assert.match(body, wordsFor(locale).ai, `${locale}: AI disclosure`);
    assert.doesNotMatch(body, /\$\s?\d/, `${locale}: prices are Apple's to show per storefront`);
  }
});

test('each Google Play listing fits Play\'s limits and promises nothing the Android build lacks', () => {
  for (const [locale, f] of Object.entries(playListings)) {
    const es = locale.startsWith('es');
    assert.ok(f.title.startsWith('Peace Be Still') && [...f.title].length <= 30, `${locale}: title "${f.title}" (${[...f.title].length}/30)`);
    assert.ok([...f.short].length > 20 && [...f.short].length <= 80, `${locale}: short description ${[...f.short].length}/80`);
    assert.ok([...f.full].length > 500 && [...f.full].length <= 4000, `${locale}: full description ${[...f.full].length}/4000`);
    // Android buys through Google Play and has no first chat on the paid AI service (that needs Apple's DeviceCheck).
    assert.doesNotMatch(Object.values(f).join('\n'), /\bApple\b|App Store|iPhone|first chat is not used to improve|primer chat no se usa para mejorar|tap your name|toca tu nombre/, locale);
    assert.match(f.full, /Google Play/, locale);
    assert.match(f.full, es ? /https:\/\/peacebestillapp\.com\/es\/privacidad/ : /https:\/\/peacebestillapp\.com\/privacy/, locale);
    assert.doesNotMatch(f.full, /\$\s?\d/, `${locale}: prices are Google Play's to show per country`);
    assert.doesNotMatch(Object.values(f).join('\n'), RECORDING, `${locale}: Android cannot record a voice`);
    assert.ok([...(playNotes[locale as keyof typeof playNotes] ?? '')].length >= 40, `${locale}: Play release notes read`);
    assert.doesNotMatch(playNotes[locale as keyof typeof playNotes], RECORDING, `${locale}: Play release notes promise a recording Android cannot make`);
  }
});

test('every listing, App Store and Google Play, in every language, states the free and paid counts the app enforces', () => {
  const all: [string, string][] = [...Object.entries(listings).map(([l, t]) => [`apple ${l}`, t] as [string, string]), ...Object.entries(playListings).map(([l, f]) => [`play ${l}`, f.full] as [string, string])];
  assert.equal(all.length, 10, 'five App Store and five Google Play listings');
  for (const [where, text] of all) {
    const want = wordsFor(where.split(' ')[1]);
    assert.ok(text.length > 400, `${where}: listing text read`);
    assert.match(text, want.free, where);
    assert.match(text, want.paid, where);
  }
});

test('every free chat count in a store, review or legal file, in every language, carries the teen line (one AI answer a day)', () => {
  const counts = { free: FREE_CHAT_MESSAGES, teenDaily: teenAnswersDaily(read('worker/src/index.ts')) };
  assert.equal(counts.teenDaily, 1, 'TEEN_AI_ANSWERS_DAILY read from the worker');
  // The rule catches the old copy in both languages, and a teen line in the wrong language.
  assert.equal(teenChatGaps('Today\'s story. One chat a day, up to 5 messages. Your first sleep night.', counts).length, 1, 'old English copy');
  assert.equal(teenChatGaps('La historia de hoy. Un chat al día, de hasta 5 mensajes. Tu primera noche.', counts).length, 1, 'old Spanish copy');
  assert.equal(teenChatGaps('Un chat al día, de hasta 5 mensajes (ages 13 to 17: one AI answer a day).', counts).length, 1, 'English teen line on a Spanish count');
  assert.deepEqual(teenChatGaps('One chat a day, up to 5 messages (ages 13 to 17: one AI answer a day).', counts), []);
  // Korean and Chinese: the old listing lines fail, the #169 words pass, and Simplified words never pass a Traditional count.
  assert.equal(teenChatGaps('하루 한 번, 메시지 5개까지 성경 대화. 새벽기도 40일', counts).length, 1, 'old Korean copy');
  assert.equal(teenChatGaps('每天一次聊天，最多 5 条消息。可以保存经文', counts).length, 1, 'old Simplified copy');
  assert.equal(teenChatGaps('每天一次聊天，最多 5 條訊息。可以儲存經文', counts).length, 1, 'old Traditional copy');
  assert.equal(teenChatGaps('最多 5 條訊息（13 至 17 岁每天可以得到一次回答）。', counts).length, 1, 'Simplified teen line on a Traditional count');
  assert.deepEqual(teenChatGaps('메시지 5개까지 성경 대화(13~17세는 하루 한 번 답을 받아요). 最多 5 条消息（13 至 17 岁每天可以得到一次回答）。最多 5 條訊息（13 至 17 歲每天可以得到一次回答）。', counts), []);
  assert.equal(teenChatGaps('每天最多 50 条消息，AI 服务不会用来改进它的 AI。하루 최대 50개의 메시지는 AI 서비스가 AI 개선에 쓰지 않아요.', counts).length, 0, 'the paid count is not the free one');
  // Every Markdown file under store/ and legal/, so a new listing or page is read without being named here.
  const walk = (dir: string): string[] => readdirSync(join(ROOT, dir)).flatMap(f => statSync(join(ROOT, dir, f)).isDirectory() ? walk(`${dir}/${f}`) : f.endsWith('.md') ? [`${dir}/${f}`] : []);
  const files = [...walk('store'), ...walk('legal')];
  // With no teen words (an unknown daily number) every stated count is a gap: that is how many counts each language has.
  const stated = (text: string, langs: string[]) => teenChatGaps(text, { ...counts, teenDaily: NaN, langs }).length;
  let seen = 0, seenKoZh = 0;
  for (const f of files) {
    const text = read(f);
    seen += stated(text, ['en', 'es']);
    seenKoZh += stated(text, ['ko', 'zh-Hans', 'zh-Hant']);
    assert.deepEqual(teenChatGaps(text, counts), [], `${f}: a free chat count with no teen line`);
  }
  // 2 App Store + 2 Play listings, 9 counts on the 7 Play custom listings, 2 privacy + 2 terms: never a pass on nothing read.
  assert.ok(seen >= 17, `only ${seen} English and Spanish free counts read in ${files.length} files`);
  // The ko, zh-Hans and zh-Hant listings on the App Store and on Google Play: one count each.
  assert.ok(seenKoZh >= 6, `only ${seenKoZh} Korean and Chinese free counts read`);
});

test('what\'s new: every store language, within Play\'s 500 characters, names In your own voice on the App Store only, and never Write your own night where phones do not show it', () => {
  assert.deepEqual(Object.keys(whatsNew).sort(), ['en-US', 'es-MX', 'ko', 'play-en-US', 'play-es-MX', 'play-ko-KR', 'play-zh-CN', 'play-zh-TW', 'zh-Hans', 'zh-Hant']);
  const ownNight = ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(l => (JSON.parse(read(`app/src/i18n/${l}.json`)) as Record<string, string>)['ownNight.title']);
  // 1.1.0: every App Store note names In your own voice as the app shows it. Android cannot record, so no Play note does.
  const langOf: Record<string, string> = { 'en-US': 'en', 'es-MX': 'es', ko: 'ko', 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant', 'play-en-US': 'en', 'play-es-MX': 'es', 'play-ko-KR': 'ko', 'play-zh-CN': 'zh-Hans', 'play-zh-TW': 'zh-Hant' };
  for (const [locale, text] of Object.entries(whatsNew)) {
    const title = (JSON.parse(read(`app/src/i18n/${langOf[locale]}.json`)) as Record<string, string>)['ownVoice.title'];
    assert.ok(title, `${langOf[locale]}: the app has no ownVoice.title`);
    assert.equal(text.toLowerCase().includes(title.toLowerCase()), !locale.startsWith('play-'), `${locale}: "${title}" is named on the App Store and never on Google Play`);
  }
  for (const [locale, text] of Object.entries(whatsNew)) {
    assert.ok([...text].length >= 40 && [...text].length <= 500, `${locale}: ${[...text].length} characters`);
    if (/^(?:play-)?(?:ko|zh)/.test(locale)) for (const title of ownNight) assert.ok(!text.includes(title), `${locale} names ${title}, which Korean and Chinese phones never show`);
  }
});

test('review notes: within the 4,000 characters, no review code in the repo, and every button they name is a button in the app', () => {
  const notes = read('store/review-notes.md');
  const asc = notes.split('## App Store notes\n')[1]?.split('\n## ')[0]?.trim() ?? '';
  assert.ok(asc.length > 1500 && asc.length <= 4000, `App Store notes: ${asc.length} characters`);
  assert.doesNotMatch(notes, /\b\d{10}\b/, 'a 10-digit review code is written in a public file');
  assert.match(notes, /PBS_PLAY_REVIEW_CODE/);
  const strings = (v: unknown): string[] => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
  const en = strings(JSON.parse(read('app/src/i18n/en.json')));
  const named = [...asc.matchAll(/"([^"]+)"/g)].filter(m => !/for example "$/.test(asc.slice(0, m.index! + 1))).map(m => m[1]);
  assert.ok(named.length >= 10, `read only ${named.length} quoted words`);
  assert.deepEqual(named.filter(w => !en.some(v => v.replace(/[’]/g, "'").replace(/\s*›$/, '') === w)), [], 'quoted words in the notes that no English screen shows');
});

test('review notes name the crisis line of every region the app has a line for, and no more', () => {
  const notes = read('store/review-notes.md');
  const crisis = notes.split('CRISIS SAFETY\n')[1]?.split('\n\n')[0] ?? '';
  assert.ok(crisis.length > 100, 'CRISIS SAFETY read');
  const NAMES: Record<string, string> = { US: 'US 988', MX: 'Mexico', ES: 'Spain', KR: 'Korea', TW: 'Taiwan', HK: 'Hong Kong', CN: 'mainland China' };
  assert.deepEqual(Object.keys(NAMES).filter(r => r !== 'US').sort(), Object.keys(CRISIS_LINES).sort(), 'a region was added to or taken from crisisLines.ts: name it here');
  for (const [region, name] of Object.entries(NAMES)) assert.ok(crisis.includes(name), `the notes leave out ${region} (${name})`);
});

test('the es-MX listing links the legal pages its one switch names (site/config/store.json)', () => {
  assert.equal(typeof storeConfig.es_listing_spanish_legal, 'boolean');
  const text = listings['es-MX'];
  for (const key of ['Privacy policy URL', 'Terms of use (EULA) URL'] as const) assert.equal(field(text, key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), esLegal[key], key);
  assert.ok(text.split('\n').includes(esLegal.body), `es-MX: the legal line must read "${esLegal.body}"`);
  assert.equal(/\(en inglés\)/.test(text), !storeConfig.es_listing_spanish_legal, 'es-MX: "(en inglés)" only while the switch is off');
});

test('keyword fields are valid and each keyword belongs to exactly one page', () => {
  let checked = 0;
  for (const [locale, text] of Object.entries(listings)) {
    const kw = field(text, 'Keywords')!;
    assert.deepEqual(keywordIssues(kw, field(text, 'Name')!, field(text, 'Subtitle')!), [], locale);
    const unassigned = (field(text, 'Unassigned keywords') ?? '').split(',').filter(Boolean);
    assert.deepEqual(assignmentIssues(kw, unassigned, keywordsFor(locale)), [], locale);
    checked += kw.split(',').length;
  }
  assert.ok(checked > 0);
});

test('every scripture shown on a store asset equals the stored KJV, RV1909, 개역한글 or 和合本 text', () => {
  const lines = read('store/scripture.md').split('\n').filter(l => /^[1-4A-Z]{3} \d+:\d+(?:-\d+)? \| /.test(l));
  assert.ok(lines.length > 0);
  const found = lines.flatMap(l => { const [ref, tr, shown] = l.split(' | '); return scriptureIssues(ref, tr, shown, true); });
  for (const p of pages) for (const [n, caption] of p.captions) {
    const quote = field(p.text, `Screenshot ${n} quotes`);
    if (quote) { const [ref, tr] = [quote.slice(0, quote.lastIndexOf(' ')), quote.slice(quote.lastIndexOf(' ') + 1)]; found.push(...scriptureIssues(ref, tr, caption, false)); }
    else if (ARCHAIC.test(caption)) found.push(`${p.slug} screenshot ${n}: quotes scripture without a "quotes" reference`);
  }
  assert.deepEqual(found, []);
});

test('the privacy policy names every AI provider on the chat ladder', () => {
  assert.ok(providers.length > 0);
  assert.deepEqual(disclosureIssues(read('legal/privacy.md'), providers.map((p: { disclosedAs: string }) => p.disclosedAs)), []);
});

// A reminder or notification promise (EN or ES). Figurative use ("as a reminder of what God said") is not a promise.
const REMINDER = /\b(?:reminders?\s+(?:a|each|every|per)\s+(?:day|morning)|daily\s+reminders?|gentle\s+reminders?|push\s+notifications?|notifications?\b|recordatorios?\s+(?:suaves?\s+)?(?:al|cada|por)\s+(?:día|mañana)|recordatorios?\s+diarios?|recordatorios?\s+suaves?|notificaci\p{L}*)/iu;
function reminderPromises(files: { where: string; text: string }[], deps: string[]): string[] {
  if (deps.includes('expo-notifications')) return [];
  return files.filter(f => REMINDER.test(f.text)).map(f => `${f.where} promises a reminder, but the app sends no notifications`);
}
const walk = (dir: string, ext: RegExp): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(join(dir, e.name), ext) : ext.test(e.name) ? [join(dir, e.name)] : []);

test('no store, site or legal text promises a reminder the app does not send', () => {
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  // The rule itself: a promise fails without a notification library, figurative use passes, the library clears it.
  assert.equal(reminderPromises([{ where: 'x', text: 'One gentle reminder a day at most.' }], []).length, 1);
  assert.equal(reminderPromises([{ where: 'x', text: 'con un solo recordatorio suave al día' }], []).length, 1);
  assert.equal(reminderPromises([{ where: 'x', text: 'A declaration speaks God\'s Word, as a reminder of what is true.' }], []).length, 0);
  assert.equal(reminderPromises([{ where: 'x', text: 'One gentle reminder a day at most.' }], ['expo-notifications']).length, 0);
  const files = [...walk('store', /\.md$/), ...walk('legal', /\.md$/), ...walk('site/content', /\.mjs$/)].map(where => ({ where, text: read(where) }));
  assert.ok(files.length > 20, 'the scan reads the store, legal and site files');
  assert.deepEqual(reminderPromises(files, deps), []);
});

test('the privacy label matches the dependencies: no crash, analytics or ad SDK', () => {
  assert.deepEqual(diagnosticsIssues(read('store/privacy-label.md'), Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })), []);
});

test('legal pages are finished: effective date, operator, contact and Apple terms', () => {
  for (const { name, text } of legal) {
    assert.match(text, /^Effective: [A-Z][a-z]+ \d{1,2}, 20\d\d$/m, `${name}: effective date`);
    assert.match(text, /info@peacebestillapp\.com/, `${name}: contact`);
    assert.match(text, /Spry Labs/, `${name}: operator`);
  }
  const terms = legal.find(l => l.name === 'terms')!.text;
  assert.match(terms, /apple\.com\/legal\/internet-services\/itunes\/dev\/stdeula/);
  assert.match(terms, /third-party beneficiar/);
  assert.match(terms, /^## Governing law/m);
});

test('the App Store Connect dry run prints the plan from the shared constants and cannot reach a network', () => {
  const source = read('scripts/asc-dry-run.mjs');
  const imports = [...source.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map(m => m[1]);
  assert.deepEqual(imports.sort(), ['../app/src/config/products.json', '../worker/src/providers.mjs']);
  assert.doesNotMatch(source, /\bfetch\s*\(|require\s*\(|import\s*\(|node:(?:http|https|net|tls|fs|child_process)/);
  const run = spawnSync(process.execPath, [join(ROOT, 'scripts/asc-dry-run.mjs')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const plan = JSON.parse(run.stdout);
  assert.deepEqual(plan.products.map((p: { productId: string }) => p.productId), [products.products.monthly.id, products.products.yearly.id]);
  assert.ok(plan.products.every((p: { productId: string }) => p.productId.startsWith('com.peacebestillapp.mobile.')));
  assert.equal(plan.introductoryOffer, 'none');
  assert.equal(plan.revenueCat.entitlement, 'paid');
  assert.ok(plan.availability.excludedTerritories.includes('GBR') && plan.availability.excludedTerritories.includes('CHE'));
  assert.ok(plan.availability.excludedTerritories.includes('CHN'), 'China mainland is excluded (religious content permit, AIGC rules)');
});

// The iOS build image is pinned (review 21 Nov 2026): the simulator build was proven on Xcode 26.6
// (GitHub run 44945173301) and failed on Xcode 16.4; EAS's `latest`/`sdk-58` is Xcode 27.1, which
// needs the UIKit scene life cycle. Image names from docs.expo.dev/build-reference/infrastructure (read 21 Nov 2026).
test('every EAS build profile pins the iOS image to the proven Xcode 26.6 image', () => {
  const eas = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8')) as { build: Record<string, { ios?: { image?: string } }> };
  const profiles = Object.entries(eas.build);
  assert.ok(profiles.length >= 3 && 'production' in eas.build, 'no build profiles read');
  for (const [name, profile] of profiles) assert.equal(profile.ios?.image, 'macos-tahoe-26.5-xcode-26.6', `${name}: iOS image not pinned`);
});

// Store screenshots (scripts/store-shots/shots.mjs, from a web preview of the run's commit): Apple's two iPhone sizes for every store
// language, no alpha channel (App Store Connect refuses it), and Write your own night (adults, Mindset door) only on
// the Imagination Nights custom page, never on a default page a teen sees.
const APPLE_SIZES = { APP_IPHONE_67: [1320, 2868], APP_IPHONE_65: [1284, 2778] } as const;
function png(path: string) {
  const b = readFileSync(join(ROOT, path));
  assert.equal(b.subarray(1, 4).toString(), 'PNG', `${path} is not a PNG`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: b[25] === 4 || b[25] === 6 };
}
test('screenshots: both iPhone sizes in every store language, exact pixels, no alpha; own night only on its custom page', () => {
  const shotsDir = 'store/app-store';
  const sets: string[][] = [];
  for (const locale of Object.keys(listings)) {
    const names = Object.keys(APPLE_SIZES).map(type => readdirSync(join(ROOT, shotsDir, locale, type)).filter(f => f.endsWith('.png')).sort());
    assert.deepEqual(names[0], names[1], `${locale}: the two sizes hold different shots`);
    // Every slot filled (her rule 29 Nov 2026: "fill it up to max"): Apple takes 10 per size.
    assert.equal(names[0].length, 10, `${locale}: ${names[0].length} shots, not the 10 Apple takes`);
    for (const [type, [w, h]] of Object.entries(APPLE_SIZES)) for (const f of names[0]) {
      const p = png(`${shotsDir}/${locale}/${type}/${f}`);
      assert.deepEqual([p.w, p.h, p.alpha], [w, h, false], `${locale}/${type}/${f}`);
    }
    sets.push(names[0]);
  }
  assert.equal(sets.length, 5);
  const record = JSON.parse(read(`${shotsDir}/shots.json`)) as { bad: unknown[]; added?: { pages: string[] }[]; log: { id: string; text: string; caption: string; url?: string; answer?: { kind: string; ai: boolean } }[] };
  assert.deepEqual(record.bad, [], 'the capture run named a bad screen');
  // Pages merged in by an earlier run (`added`, the Korean and Chinese pages of 28 Nov 2026) were recorded before the
  // capture kept the answer itself: their chat shot must still show an answer under the on-screen AI mark.
  const merged = (record.added ?? []).flatMap(a => a.pages);
  const isAnswer = (l: (typeof record.log)[number]) => l.answer ? l.answer.kind === 'answer' && l.answer.ai
    : merged.some(p => l.id.startsWith(`${p}-`)) && /^AI · .+\n(?!\s*$).{40,}/mu.test(l.text);
  // The paywall is never a default-page shot, and every chat shot is a real AI answer, marked AI.
  assert.ok(record.log.every(l => !/\/paid/.test(l.url ?? '')), 'a price screen is in the default set');
  for (const l of record.log.filter(x => /-(?:chat|ask)$/.test(x.id))) assert.ok(isAnswer(l), `${l.id}: the chat shot is not a real AI answer`);
  const titles = ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(l => (JSON.parse(read(`app/src/i18n/${l}.json`)) as Record<string, string>)['ownNight.title']);
  // A custom page's entries start with its slug; every other entry is a default-page shot.
  const defaults = record.log.filter(l => !pages.some(p => l.id.startsWith(`${p.slug}-`)));
  assert.equal(defaults.length, sets.flat().length, 'shots.json covers every default-page shot');
  for (const l of defaults) for (const title of titles) assert.ok(!l.text.includes(title) && !l.caption.includes(title), `${l.id} shows ${title} on a default page`);
  const own = record.log.filter(l => l.id.startsWith('imagination-nights-'));
  assert.ok(own.length === 1 && own[0].text.includes(titles[0]), 'the Imagination Nights page has the own-night shot');
  // Own night is adults only (the worker refuses anyone else) and the custom page is reachable from a 13+ listing.
  assert.match(own[0].caption, /\(paid, 18\+\)/, 'the own-night caption says it is paid and 18+');
  for (const [type, [w, h]] of Object.entries(APPLE_SIZES)) assert.deepEqual(Object.values(png(`${shotsDir}/custom/imagination-nights/en-US/${type}/02-own-night.png`)), [w, h, false]);
});

test('a sleep session is 睡前音频 in every Chinese store file, never 助眠 (a sleep aid), and never 时段 ("time slot") in a file or shot', () => {
  const files = ['store/listing-zh-Hans.md', 'store/listing-zh-Hant.md', 'store/google-play/listing-zh-CN.md', 'store/google-play/listing-zh-TW.md', 'store/whats-new.md'];
  for (const f of files) assert.doesNotMatch(read(f), /[时時]段/, f);
  const record = JSON.parse(read('store/app-store/shots.json')) as { log: { id: string; text: string; caption: string }[] };
  const zh = record.log.filter(l => /zh-Han[st]/.test(l.id));
  const custom = zh.filter(l => l.id.startsWith('chinese-bible-'));
  assert.equal(zh.length - custom.length, 20, 'shots.json has the 20 Chinese default-page screens (10 Simplified, 10 Traditional)');
  assert.equal(custom.length, 10, 'shots.json has the 10 Chinese community-page screens (5 Simplified, 5 Traditional)');
  for (const l of zh) assert.doesNotMatch(`${l.caption}\n${l.text}`, /[时時]段/, l.id);
  const play = playShots.log.filter(l => /-zh-(?:CN|TW)-/.test(l.id));
  assert.equal(play.length, 16, 'the Play record has the 16 Chinese community-listing screens');
  for (const l of play) assert.doesNotMatch(`${l.caption}\n${l.onScreen}`, /[时時]段/, l.id);
  // PR 295 (24 Dec 2026): a selling line says 睡前音频 ("bedtime audio"), never 助眠 ("sleep aid"); a store page sells.
  const pages = ['store/custom/chinese-bible.md', 'store/google-play/custom/chinese-bible.md'];
  for (const f of [...files, ...pages]) assert.doesNotMatch(read(f), /助眠/, f);
  for (const f of [...files.slice(0, 4), ...pages]) assert.match(read(f), /睡前音[频訊頻]/, `${f} names the sleep audio`);
});

test('Google Play custom listings: one per App Store custom page, true on Android, inside Play\'s limits', () => {
  // The rules catch what they name (a 31-character title, Apple's words, a promotion in the title, a teen sold chat).
  const good = playCustom.find(l => l.slug === 'grief')!;
  assert.deepEqual(playCustomIssues(good), []);
  const bent = (patch: Partial<PlayCustom['sections'][number]>, l: PlayCustom = good) => playCustomIssues({ ...l, sections: [{ ...l.sections[0], ...patch }] });
  assert.ok(bent({ title: 'x'.repeat(31) }).length, '31-character title');
  assert.ok(bent({ short: 'x'.repeat(81) }).length, '81-character short description');
  assert.ok(bent({ full: `${good.sections[0].full}\nUpgrades can go through Ask to Buy.` }).length, 'Ask to Buy');
  assert.ok(bent({ short: 'Restore Purchases from your Apple Account any time.' }).length, 'Apple words');
  assert.ok(bent({ title: 'Grief Verses Free' }).length, 'Free in the title');
  assert.ok(bent({ full: good.sections[0].full.replace(/Up to \d+ messages a day that the AI service does not use to improve its AI/, 'Private') }).length, 'unlimited without its count');
  assert.ok(bent({ full: `${good.sections[0].full}\nRecord it in your own voice.` }).length, 'a recording');
  assert.ok(playCustomIssues({ ...good, param: 'Grief Page' }).length, 'bad URL parameter');
  assert.ok(bent({ full: `${good.sections[0].full}\nUnlimited Bible chat.` }, { ...good, slug: 'young-faith', param: 'young-faith', url: good.url.replace('grief', 'young-faith') }).length, 'teen sold chat');
  assert.ok(bent({ full: `${good.sections[0].full}\nOne chat a day, up to 5 messages.` }, { ...good, slug: 'young-faith', param: 'young-faith', url: good.url.replace('grief', 'young-faith') }).length, 'teen promised 5 messages');
  // Every App Store custom page has its Play listing, and each listing passes.
  assert.deepEqual(playCustom.map(l => l.slug).sort(), pages.map(p => p.slug).sort());
  assert.deepEqual(playCustom.flatMap(playCustomIssues), []);
  for (const l of playCustom) assert.equal(l.door, pages.find(p => p.slug === l.slug)!.door, `${l.slug}: door differs from the App Store page`);
  // Listings are not machine-translated (Play doc 9867158) and the default slot is always the app's en-US: Mi Refugio
  // carries the same Spanish text in both slots, and every other listing's en-US slot is English.
  const mi = playCustom.find(l => l.slug === 'mi-refugio')!;
  assert.equal(mi.lang, 'es');
  assert.deepEqual(mi.sections.map(s => s.locale), ['en-US', 'es-US']);
  assert.deepEqual(mi.sections[0], { ...mi.sections[1], locale: 'en-US' }, 'Mi Refugio: both slots carry the same Spanish text');
  for (const l of playCustom.filter(x => !x.lang)) assert.match(l.sections.find(s => s.locale === 'en-US')!.full, /Terms: https:\/\/peacebestillapp\.com\/terms/, `${l.slug}: the en-US slot is English`);
  assert.equal(new Set(playCustom.map(l => l.param)).size, playCustom.length, 'URL parameters are unique');
});

test('Google Play custom listing pictures: 2-8 phone shots at 1080x1920, a feature graphic, the icon; no price screen, no iPhone-only word', () => {
  const MB = 1024 * 1024;
  let shots = 0;
  for (const l of playCustom) for (const sec of l.sections.filter(s => !l.pictures.length || l.pictures.includes(s.locale))) {
    const dir = `${PLAY_CUSTOM_DIR}/${l.slug}/${sec.locale}`;
    const names = readdirSync(join(ROOT, dir, 'phone')).filter(f => f.endsWith('.png')).sort();
    assert.equal(names.length, 8, `${dir}: ${names.length} phone shots, not the 8 Play takes`);
    for (const f of names) {
      assert.deepEqual(Object.values(png(`${dir}/phone/${f}`)), [1080, 1920, false], `${dir}/phone/${f}`);
      assert.ok(statSync(join(ROOT, dir, 'phone', f)).size <= 8 * MB, `${dir}/phone/${f} over 8 MB`);
      assert.ok(playShots.log.some(s => s.id === `${l.slug}-${sec.locale}-${f.replace(/\.png$/, '')}`), `${dir}/phone/${f} has no capture record`);
    }
    assert.deepEqual(Object.values(png(`${dir}/feature-graphic.png`)), [1024, 500, false], `${dir}/feature-graphic.png`);
    shots += names.length;
  }
  assert.deepEqual(Object.values(png(`${PLAY_CUSTOM_DIR}/icon-512.png`)), [512, 512, true], 'icon: 512x512 with alpha');
  assert.ok(statSync(join(ROOT, PLAY_CUSTOM_DIR, 'icon-512.png')).size <= 1024 * 1024, 'icon over 1,024 KB');
  // The capture record: nothing bad, one entry per picture, and no screen Android does not show.
  assert.deepEqual(playShots.bad, [], 'the capture run named a bad screen');
  assert.equal(playShots.log.length, shots, 'shots.json covers every Play shot');
  assert.ok(shots >= 2 * playCustom.length);
  for (const s of playShots.log) {
    assert.ok(s.onScreen?.trim(), `${s.id}: no screen text recorded`);
    assert.doesNotMatch(new URL(s.url).pathname, /^\/paid/, `${s.id}: the price screen prints Apple's billing words in the web preview`);
    assert.doesNotMatch(`${s.caption}\n${s.onScreen}`, APPLE_ONLY, `${s.id}: Apple-only words`);
    assert.doesNotMatch(`${s.caption}\n${s.onScreen}`, /My voice|Mi voz/, `${s.id}: recording is iPhone only`);
  }
});

test('Google Play main listing pictures: 8 phone shots at 1080x1920 and a feature graphic in every Play language; no price screen, no iPhone-only word', () => {
  const MB = 1024 * 1024;
  let shots = 0;
  for (const locale of Object.keys(playListings)) {
    const dir = `${PLAY_MAIN_DIR}/${locale}`;
    const names = readdirSync(join(ROOT, dir, 'phone')).filter(f => f.endsWith('.png')).sort();
    assert.equal(names.length, 8, `${dir}: ${names.length} phone shots, not the 8 Play takes`);
    for (const f of names) {
      assert.deepEqual(Object.values(png(`${dir}/phone/${f}`)), [1080, 1920, false], `${dir}/phone/${f}`);
      assert.ok(statSync(join(ROOT, dir, 'phone', f)).size <= 8 * MB, `${dir}/phone/${f} over 8 MB`);
      assert.ok(playMainShots.log.some(s => s.id === `main-${locale}-${f.replace(/\.png$/, '')}`), `${dir}/phone/${f} has no capture record`);
    }
    assert.deepEqual(Object.values(png(`${dir}/feature-graphic.png`)), [1024, 500, false], `${dir}/feature-graphic.png`);
    shots += names.length;
  }
  assert.deepEqual(playMainShots.bad, [], 'the capture run named a bad screen');
  assert.equal(playMainShots.log.length, shots, 'shots.json covers every Play main shot');
  for (const s of playMainShots.log) {
    assert.ok(s.onScreen?.trim(), `${s.id}: no screen text recorded`);
    assert.doesNotMatch(new URL(s.url).pathname, /^\/(paid|own-night)/, `${s.id}: a price screen or an 18+ screen on the main listing`);
    assert.doesNotMatch(`${s.caption}\n${s.sub ?? ''}\n${s.onScreen}`, APPLE_ONLY, `${s.id}: Apple-only words`);
    if (/-(?:chat|ask)$/.test(s.id)) assert.ok(s.answer?.kind === 'answer' && s.answer.ai, `${s.id}: the chat shot is not a real AI answer`);
  }
});

// Korean and Chinese community pages (store/custom/saebyeok.md, store/custom/chinese-bible.md and their Play listings).
type ShotLog = { id: string; caption: string; text: string; onScreen?: string; verse?: string; url: string };
const appleRecord = () => JSON.parse(read('store/app-store/shots.json')) as { bad: unknown[]; log: ShotLog[] };
const captionsIn = (p: Page, locale: string) => locale === 'zh-Hant' ? p.hant!.captions : p.captions;

test('community rules catch what they name: KakaoTalk outside the description, a count the app does not enforce, the free count without the teen line, no English line, Write your own night, mixed scripts, free-for-N-days', () => {
  assert.ok(Number.isInteger(TEEN_AI_ANSWERS_DAILY) && TEEN_AI_ANSWERS_DAILY > 0, 'TEEN_AI_ANSWERS_DAILY read from worker/src/index.ts');
  assert.equal(Number(read('app/src/gates/index.ts').match(/^export const TEEN_AI_ANSWERS_DAILY = (\d+);$/m)?.[1]), TEEN_AI_ANSWERS_DAILY, "the app's limit card says the count the worker counts with");
  const ko = playCustom.find(l => l.slug === 'saebyeok')!.sections.find(s => s.locale === 'ko-KR')!;
  const zh = playCustom.find(l => l.slug === 'chinese-bible')!.sections.find(s => s.locale === 'zh-TW')!;
  assert.deepEqual(communityIssues('saebyeok', 'ko', 'ko-KR', [ko.title, ko.short], ko.full), []);
  assert.deepEqual(communityIssues('chinese-bible', 'zh', 'zh-TW', [zh.title, zh.short], zh.full), []);
  const one = (slug: string, tongue: string, short: string[], full: string) => communityIssues(slug, 'x', tongue, short, full);
  assert.ok(one('saebyeok', 'ko-KR', [ko.title, '카카오톡으로 말씀 카드를 보내요'], ko.full).length, 'KakaoTalk in the short description');
  assert.ok(one('saebyeok', 'ko-KR', [ko.title, ko.short], ko.full.replace(`메시지 ${FREE_CHAT_MESSAGES}개`, '메시지 10개')).length, 'a count the app does not enforce');
  assert.ok(one('saebyeok', 'ko-KR', [ko.title, ko.short], ko.full.replace('(13~17세는 하루 한 번 답을 받아요)', '')).length, 'the free count without the teen line');
  assert.ok(one('chinese-bible', 'zh-TW', [zh.title, zh.short], zh.full.replace(/（13 至 17 歲每天可以得到一次回答）/, '')).length, 'zh: the free count without the teen line');
  assert.ok(one('saebyeok', 'ko-KR', [ko.title, ko.short], ko.full.replace('영어로 된 것도 있어요. 성경 듣기, 속삭이는 수면 세션, 오늘의 이야기는 영어예요.', '')).length, 'no line on what stays English');
  assert.ok(one('chinese-bible', 'zh-TW', [zh.title, zh.short], `${zh.full}\n${ownNightTitles()[4]}`).length, 'Write your own night on a Chinese page');
  assert.ok(one('chinese-bible', 'zh-TW', [zh.title, '整本和合本圣经免费读'], zh.full).length, 'Simplified characters on the Traditional slot');
  assert.ok(one('chinese-bible', 'zh-CN', ['和合本聖經'], '').length, 'Traditional characters on a Simplified slot');
  assert.ok(one('saebyeok', 'ko-KR', [ko.title, '새벽마다 말씀 한 구절, 40일 동안 무료예요'], ko.full).length, 'free for 40 days (reads as a trial)');
  assert.ok(one('chinese-bible', 'zh-CN', ['和合本圣经，30 天免费'], '').length, 'zh: free for 30 days');
});

test('the Korean and Chinese community pages: every field, tied to 1.0.1, their own link, Apple\'s limits and the community rules', () => {
  const store = storeConfig.custom_pages as { page: string; ppid?: string; play_listing: string; prefixes?: string[] }[];
  for (const [slug, { tongue, apple, play }] of Object.entries(COMMUNITY_PAGES)) {
    const page = pages.find(p => p.slug === slug);
    assert.ok(page, `missing store/custom/${slug}.md`);
    assert.equal(page.door, "God's Word", slug);
    assert.equal(field(page.text, 'Post link'), `https://peacebestillapp.com/open/${slug}`, `${slug}: its own link`);
    // The App Store Deep link opens an installed app; with no universal links it would bounce back to the store (review N2).
    assert.match(field(page.text, 'Deep link') ?? '', /^none \(/, `${slug}: the App Store Connect Deep link stays empty until universal links ship`);
    assert.match(field(page.text, 'Live with') ?? '', /^1\.0\.1 /, `${slug}: tied to 1.0.1, the build with these screens`);
    assert.equal(page.locale, tongue, `${slug}: keywords from the ${tongue} field`);
    const entry = store.find(c => c.page === slug);
    assert.ok(entry && entry.play_listing === slug && !('ppid' in entry), `${slug}: in store.json with its Play listing and no App Store id until App Store Connect makes one`);
    assert.deepEqual(entry.prefixes, [slug === 'saebyeok' ? 'ko/' : 'zh/'], `${slug}: its language's site pages link it`);
    // Apple custom pages have no name or subtitle: what shows is the promotional text (170) and the captions.
    const versions: [string, string, [number, string][]][] = [[tongue, field(page.text, 'Promotional text') ?? '', page.captions], ...(page.hant ? [['zh-Hant', page.hant.promo, page.hant.captions] as [string, string, [number, string][]]] : [])];
    assert.deepEqual(versions.map(v => v[0]), [...apple], `${slug}: one text per App Store language`);
    for (const [locale, promo, captions] of versions) {
      assert.ok([...promo].length >= 40 && [...promo].length <= 170, `${slug} ${locale}: promotional text ${[...promo].length}/170`);
      assert.ok(captions.length >= 3 && captions.every(([, c]) => c), `${slug} ${locale}: captions`);
      assert.deepEqual(communityIssues(slug, `${slug} ${locale}`, locale, [promo, ...captions.map(([, c]) => c)], ''), []);
    }
    if (page.hant) assert.equal(page.hant.captions.length, page.captions.length, `${slug}: the same shots in both scripts`);
    // The Play listing: the same language in the en-US default slot as in its own slot(s), never English.
    const l = playCustom.find(x => x.slug === slug)!;
    assert.deepEqual(l.sections.map(s => s.locale), ['en-US', ...play], `${slug}: Play slots`);
    assert.deepEqual(l.pictures, [...play], `${slug}: pictures per Play language`);
    assert.deepEqual(l.sections[0], { ...l.sections[1], locale: 'en-US' }, `${slug}: the en-US slot carries the ${tongue} text`);
  }
});

test('community page pictures: real screens at both iPhone sizes per App Store language, one record entry each, captions as written', () => {
  const record = appleRecord();
  assert.deepEqual(record.bad, []);
  for (const [slug, { apple }] of Object.entries(COMMUNITY_PAGES)) {
    const page = pages.find(p => p.slug === slug)!;
    for (const locale of apple) {
      const dir = `store/app-store/custom/${slug}/${locale}`;
      const names = Object.keys(APPLE_SIZES).map(type => readdirSync(join(ROOT, dir, type)).filter(f => f.endsWith('.png')).sort());
      assert.deepEqual(names[0], names[1], `${dir}: the two sizes hold different shots`);
      const captions = captionsIn(page, locale);
      assert.equal(names[0].length, captions.length, `${dir}: one picture per caption`);
      for (const [type, [w, h]] of Object.entries(APPLE_SIZES)) for (const f of names[0]) assert.deepEqual(Object.values(png(`${dir}/${type}/${f}`)), [w, h, false], `${dir}/${type}/${f}`);
      names[0].forEach((f, i) => {
        const entry = record.log.find(e => e.id === `${slug}-${locale}-${f.replace(/\.png$/, '')}`);
        assert.ok(entry, `${dir}/${f} has no capture record`);
        assert.equal(entry.caption, captions[i][1], `${dir}/${f}: the caption on the picture is the page's caption ${i + 1}`);
        assert.ok(entry.onScreen?.trim(), `${dir}/${f}: no screen text recorded`);
      });
    }
  }
});

test('every verse on a community page screen is the stored 개역한글 or 和合本 text, word for word, at least one per page and language', () => {
  const stored = new Map(read('store/scripture.md').split('\n').filter(l => /^[1-4A-Z]{3} \d+:\d+(?:-\d+)? \| /.test(l)).map(l => { const [ref, tr, shown] = l.split(' | '); return [`${ref} ${tr}`, shown]; }));
  const all = [...appleRecord().log, ...playShots.log as unknown as ShotLog[]].filter(e => Object.keys(COMMUNITY_PAGES).some(s => e.id.startsWith(`${s}-`)));
  assert.ok(all.length >= 20, `read only ${all.length} community screens`);
  for (const [slug, { apple, play }] of Object.entries(COMMUNITY_PAGES)) for (const locale of [...apple, ...play]) {
    const withVerse = all.filter(e => e.id.startsWith(`${slug}-${locale}-`) && e.verse);
    assert.ok(withVerse.length >= 1, `${slug} ${locale}: no verse checked`);
    for (const e of withVerse) {
      const [ref, tr] = [e.verse!.slice(0, e.verse!.lastIndexOf(' ')), e.verse!.slice(e.verse!.lastIndexOf(' ') + 1)];
      assert.ok(['KRV', 'CUVS', 'CUV'].includes(tr), `${e.id}: ${tr}`);
      const shown = stored.get(e.verse!);
      assert.ok(shown, `${e.id}: ${e.verse} is not listed in store/scripture.md`);
      assert.deepEqual(scriptureIssues(ref, tr, shown, true), [], `${e.id}: store/scripture.md`);
      assert.ok((e.onScreen ?? '').replace(/\s+/g, '').includes(shown.replace(/\s+/g, '')), `${e.id}: the screen does not show ${e.verse} word for word`);
    }
  }
});

test('the community chat screens show one real answer per language, as the live worker gave it, and no English anywhere', () => {
  const records = [...appleRecord().log, ...(playShots.log as unknown as ShotLog[])].filter(e => Object.keys(COMMUNITY_PAGES).some(p => e.id.startsWith(`${p}-`)));
  // No English on any community screen: only the app's name and "AI" (the chat header once said "AI · KJV 구절", #171).
  for (const e of records) assert.doesNotMatch((e.onScreen ?? '').replace(/Peace Be Still|\bAI\b/g, ''), /[A-Za-z]{2,}/, `${e.id}: English on a ${e.id} screen`);
  for (const [slug, { apple, play }] of Object.entries(COMMUNITY_PAGES)) for (const locale of [...apple, ...play]) {
    const lang = /^ko/.test(locale) ? 'ko' : /^zh-(?:Hant|TW)/.test(locale) ? 'zh-Hant' : 'zh-Hans';
    const saved = JSON.parse(read(`scripts/store-shots/chat/${lang}.json`)) as { note: string; request: { language: string; messages: { text: string }[] }; response: { kind: string; ai: boolean; text: string } };
    assert.match(saved.note, /TEST/, `${lang}: the store-shot question is marked TEST`);
    assert.equal(saved.request.language, lang);
    assert.ok(saved.response.kind === 'answer' && saved.response.ai && saved.response.text.length > 40, `${lang}: a real AI answer, not a busy or fixed reply`);
    const chat = records.find(e => e.id.startsWith(`${slug}-${locale}-`) && /-chat$/.test(e.id));
    assert.ok(chat, `${slug} ${locale}: no chat screen`);
    const flat = (t: string) => t.replace(/\s+/g, '');
    assert.ok(flat(chat.onScreen ?? '').includes(flat(saved.request.messages[0].text)), `${chat.id}: the question asked is on screen`);
    assert.ok(flat(chat.onScreen ?? '').includes(flat(saved.response.text).slice(0, 60)), `${chat.id}: the saved answer, word for word, is on screen`);
  }
});

// The free picture names what she gets every day by the app's own name for it on the God's Word door (25 Dec 2026:
// the Chinese pictures said 今日宣告, the meditation door's heading, while that door shows 今日祷告 / 今日禱告).
test('the Korean and Chinese free pictures use the God\'s Word door\'s own word, never the meditation door\'s', () => {
  const words = (lang: string) => JSON.parse(read(`app/src/i18n/${lang}.json`)) as Record<string, string>;
  // Korean names the dawn word (its free 새벽기도 morning); a Korean or Chinese card is otherwise a prayer.
  const word: Record<string, { say: string; never: string }> = {
    ko: { say: words('ko')['dawn.day'].split(' · ')[0], never: words('ko')['today.declaration.label'] },
    'zh-Hans': { say: words('zh-Hans')['daily.title.prayer'], never: words('zh-Hans')['today.declaration.label'] },
    'zh-Hant': { say: words('zh-Hant')['daily.title.prayer'], never: words('zh-Hant')['today.declaration.label'] },
  };
  const langOf = (s: string) => /(?:^|-)(ko(?:-KR)?|zh-(?:Hans|CN)|zh-(?:Hant|TW))-\d+-free$/.exec(s)?.[1].replace('ko-KR', 'ko').replace('zh-CN', 'zh-Hans').replace('zh-TW', 'zh-Hant');
  // What the stores get: the record of every committed picture.
  const pictures = [...appleShots.log, ...playMainShots.log, ...playShots.log].flatMap(s => langOf(s.id) ? [{ where: s.id, lang: langOf(s.id)!, line: s.sub ?? '' }] : []);
  // What the next picture run will write: every Korean or Chinese free caption in the capture script.
  const script = read('scripts/store-shots/shots.mjs').split('\n').filter(l => /^\s*\['\d+', 'free', /.test(l) && /[\p{Script=Hangul}\p{Script=Han}]/u.test(l));
  assert.equal(pictures.length, 9, 'free pictures in Korean and both Chinese scripts');
  assert.equal(script.length, 6, 'free captions in the capture script');
  for (const p of pictures) {
    assert.ok(p.line.includes(word[p.lang].say), `${p.where}: "${p.line}" should say ${word[p.lang].say}`);
    assert.ok(!p.line.includes(word[p.lang].never), `${p.where}: "${p.line}" says the meditation door's ${word[p.lang].never}`);
  }
  for (const line of script) {
    const lang = /\p{Script=Hangul}/u.test(line) ? 'ko' : line.includes('圣经') ? 'zh-Hans' : 'zh-Hant';
    assert.ok(line.includes(word[lang].say), `shots.mjs: ${line.trim()} should say ${word[lang].say}`);
    assert.ok(!line.includes(word[lang].never), `shots.mjs: ${line.trim()} says the meditation door's ${word[lang].never}`);
  }
});
