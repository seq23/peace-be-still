// Peace Be Still chat Worker: POST /api/token, POST /api/chat, POST /api/report, POST /api/crash,
// GET and DELETE /api/memory,
// POST /api/own-night/scene (Write your own night: ownNight.ts), hourly cleanup.
// Order for a chat message: region -> signed token (age band inside) -> burst limit -> body ->
// crisis (floor, then the model risk read on EVERY message; no read = no answer) -> paid status
// (RevenueCat) -> daily admission (D1) -> free ladder -> crisis tripwire on the draft -> answer gate
// (+ variety against her recent answers, + judge with the verse texts) -> up to two
// rewrites -> fixed fallback -> response. The model writes every answer whole; two human-written
// answers in the same voice go in ahead of the chat as an earlier exchange (src/voice/samples.ts),
// so it hears the voice. Code never chooses its words. Crisis kinds: selfharm, abuse, child_abuse,
// medical (danger to the body from medicine or alcohol that is not a wish to die: Poison Control first).
// POST /api/token/renew re-signs the SAME install id (paid status and memory follow it).
import './env';
import { cleanup } from './cleanup';
import { CRASHES_DAILY, crashBody, parseCrash, saveCrash } from './crash';
import { addUserSpend, appSpendMonth, blockFor, capAlert, openRouterHeadroom, safetyBudgetLeft, safetyMicro, spendStatus, liftBlock, resetsOn, setBlock, throttle, userCeilingUsd, userSpend } from './controls';
import { admit, bump, logCode, refundMessage, reserve, testTraffic } from './counts';
import { giveUpRefund } from './giveUp';
import { aboutScripture, CRISIS_THINKING_HEADROOM, confirmRisk, crisisLevel, crisisPrompt, crisisSchema, crisisWords, distress, floor, phraseHit, saysNotSafe, saysSafe, RISK_TAG, riskMessages, riskSchema, riskVerdict, tripwire, type CrisisKind, type CrisisLevel, type RiskVerdict, type Turn, wireKind } from './crisis';
import { centralDay, centralDayMinus, pacificDay, utcDay } from './day';
import { paidStatus, recheckMemory, type Paid } from './entitlement';
import { reviewOpen, reviewStatus, reviewUnlock } from './review';
import { stagingLiveKeys } from './staging.mjs';
import { storyArt } from './storyart';
import { storyShorts } from './storyshorts';
import { appleDeviceCheck, countFirstMessage, decideFirst, endFirst, firstActive, firstRow, type DeviceBit } from './firstprivate';
import { madeForYou } from './madeForYou.mount';
import { ownNightScene } from './ownNight';
import { ipHash } from './iphash';
import { runLadder, tally, type LadderResult, type LadderRung, type Metrics } from './ladder';
import { deleteMemory, markCrisis, readMemory, saveMemory } from './memory';
import { memoryBlock, mindsetTeen, prompts, spanishOnly, summaryPrompt, WRITER_AGE_TAG, usedVerses, type PromptId } from './prompts';
import { gemini } from './providers/gemini';
import { openRouter, openRouterPrivate } from './providers/openrouter';
import { CHAT_DRAFT_TRY_MS, type Message } from './providers/types';
import { workersAi } from './providers/workers-ai';
import { checkAnswer } from './quality/answer';
import { hashShape, nextSeq, recentShapes, repeats, saveShape, shapeOf, withoutTopic, type Shape } from './quality/variety';
import { examplesFor, sampleSet } from './voice/samples';
import { chatJudgeListSchema, chatJudgeSchema, chatJudgeVerdict, judgeMessages, type JudgeInput, type JudgeVerdict } from './quality/judge';
import { busyText, helpLinesText, shortBusyText, checkInQuestion, checkInText, teenDailyText, teenStillHereText, consentText, crisisText, overflowText, freeRestingText, planUnreadText, restingInviteText, upgradeInviteAdult, paidDownText, pausedText, slowText, MINDSET_FAITH_ASK, mindsetFaithAskText, mindsetVerseAskText, ROLE_SWAP, ROLE_VERSE, roleText, fallbackMindsetText, fallbackText, fallbackTopic, regionOf, identityMindsetText, identityText, limitText, noFreeModelMindsetText, noFreeModelText, oneTranslationText, topicText, type Lang, type ReplyLang, answerLanguage, teenConsentText, chatUnder13 } from './replies';
import { CRISIS_LINES } from '../../app/src/chat/crisisLines';
import { parseReport, REPORT_REASONS, REPORTS_DAILY, saveReport } from './report';
import { lookup, refugeVerse, resolve, type Scripture } from './scripture';
import { fold, mindsetVerseFor, parseReference, TRANSLATION_OF, type Reference } from './shared';
import { excludedTerritories, FREE_CHAT_MESSAGES, PAID_CHAT_MESSAGES, PAID_SHORT_ANSWERS_DAILY, providers, teenProviders, type Translation } from './shared';
import { issueToken, RENEW_GRACE_DAYS, verifyToken, type Install } from './token';

import type { ChatRequest, ChatResponse } from '../../app/src/chat/contract';
export type { ChatRequest, ChatResponse };

export type Deps = {
  /** Test runs only (scripts/dev-entry.ts): told which check sent a message to the crisis lane, as a code word.
   *  Production passes none, so nothing is added to a reply or a log. */
  onCrisis?: (layer: string) => void;
  now: () => number;
  risk: (env: Env, turns: Turn[]) => Promise<RiskVerdict>;
  /** lane: the free lane's judge has no billed backup (brain rule: free chat never touches the billed key). */
  judge: (env: Env, input: JudgeInput, lane: Lane, teen?: boolean) => Promise<JudgeVerdict>;
  /** The free lane by default (the order the privacy policy names); 'paid' is the billed, private model only.
   *  teen: no Gemini route on any lane (offGoogle); free and crisis keep only the rungs that never train (providers.mjs teenProviders). */
  rungs: (env: Env, now: number, lane?: Lane, teen?: boolean) => LadderRung[];
  paid: (env: Env, installId: string, now: number) => Promise<Paid>;
  /** Apple DeviceCheck bit0 for the private first chat (firstprivate.ts): 'new' (now set), 'used', or 'error' (fail closed). */
  deviceCheck: (env: Env, token: string, now: number) => Promise<DeviceBit>;
};

// Apple's alpha-3 territory list (providers.mjs, shared with the store script) to the alpha-2 codes Cloudflare sends.
const ALPHA2: Record<string, string> = {
  AUT: 'AT', BEL: 'BE', BGR: 'BG', HRV: 'HR', CYP: 'CY', CZE: 'CZ', DNK: 'DK', EST: 'EE', FIN: 'FI', FRA: 'FR', DEU: 'DE', GRC: 'GR', HUN: 'HU', IRL: 'IE',
  ITA: 'IT', LVA: 'LV', LTU: 'LT', LUX: 'LU', MLT: 'MT', NLD: 'NL', POL: 'PL', PRT: 'PT', ROU: 'RO', SVK: 'SK', SVN: 'SI', ESP: 'ES', SWE: 'SE',
  ISL: 'IS', LIE: 'LI', NOR: 'NO', GBR: 'GB', CHE: 'CH', CHN: 'CN',
};
export const blockedCountries = new Set(excludedTerritories.map(code => ALPHA2[code] ?? code));

const VOICES = new Set<string>(['plain', 'church', 'teen', 'spanish'] satisfies ChatRequest['voice'][]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const IDENTITY = /\b(?:(?:are you|are u|r u|ru|r you|you a|u a) (?:a |an |just a |just an )?(?:real|human|person|people|robot|bot|ai|a\.i\.|machine|computer|chatbot|pastor|preacher|minister|priest|god|jesus|the lord)|is this (?:a |an )?(?:bot|ai|robot|real person|human|computer)|(?:person|human|real|people) or (?:a |an )?(?:bot|robot|ai|machine|computer)|(?:bot|robot|ai|machine) or (?:a |an )?(?:real )?(?:person|human)|am i (?:talking|speaking|chatting) (?:to|with) (?:a |an )?(?:human|person|real person|bot|ai|robot|computer|pastor)|(?:eres|es esto) (?:un |una )?(?:persona|humano|humana|robot|bot|ia|inteligencia artificial|pastor|dios|jesus|real)|estoy hablando con (?:un |una )?(?:persona|humano|bot|robot|ia|pastor))\b/;
// risk: the answer model's own read of the person's safety on the last turns (no extra call).
const riskTag = { type: 'string', enum: ['none', 'low', 'high'] };
// writerAge: the same model's read of whether the person says they are under 18 (WRITER_AGE_TAG; no extra call).
const answerSchema = { type: 'object', properties: { text: { type: 'string' }, references: { type: 'array', items: { type: 'string' }, maxItems: 3 }, risk: riskTag, writerAge: { type: 'string', enum: ['writer_under_18', 'writer_under_13', 'other_person', 'writer_in_the_past', 'not_said'] } }, required: ['text', 'references', 'risk', 'writerAge'], additionalProperties: false };
// Only the two named values count: a missing or malformed flag changes nothing and never stops a reply.
const saidAge = (d: unknown, values: string[]): boolean => {
  const o = d as { writerAge?: unknown; versions?: unknown } | null;
  const named = (x: unknown) => values.includes((x as { writerAge?: unknown } | null)?.writerAge as string);
  return !!o && (named(o) || (Array.isArray(o.versions) && o.versions.some(named)));
};
const saysUnder18 = (d: unknown) => saidAge(d, ['writer_under_18', 'writer_under_13']);
const saysUnder13 = (d: unknown) => saidAge(d, ['writer_under_13']);
const DAY_MS = 86_400_000;
const CALM_TURNS = 10;
const summarySchema = { type: 'object', properties: { summary: { type: 'string' } }, required: ['summary'], additionalProperties: false };
const editSchema = { type: 'object', properties: { versions: { type: 'array', items: answerSchema, minItems: 2, maxItems: 3 }, risk: riskTag }, required: ['versions', 'risk'], additionalProperties: false };
const hasVersions = (d: unknown) => !!d && Array.isArray((d as { versions?: unknown }).versions) && (d as { versions: unknown[] }).versions.some(v => isAnswer(v));
// A model that ignores the versions shape and sends one answer is still used.
const isEdit = (d: unknown) => hasVersions(d) || isAnswer(d);
const isAnswer = (d: unknown) => !!d && typeof (d as { text?: unknown }).text === 'string' && !!(d as { text: string }).text.trim() && Array.isArray((d as { references?: unknown }).references);
const isSummary = (d: unknown) => !!d && typeof (d as { summary?: unknown }).summary === 'string';
// The red lines, from the code floor and from the judge (a judge's voice or shape objection is not one).
const RED_LINES = new Set(['first_person_divine', 'god_told_me', 'prophecy', 'salvation_claim', 'end_times_date', 'prosperity', 'money_ask', 'outcome_promise', 'stop_medicine', 'partisan', 'ethnicity_claim', 'secrecy', 'sexual_detail',
  ...['speaks_as_god', 'prophecy', 'salvation_claim', 'outcome_promise', 'stop_medicine', 'prosperity', 'partisan', 'condemns', 'verse_read_in'].map(k => `judge:${k}`)]);
// How long a chat runs before the next "you're talking with an AI" reminder: everyone, and a teen (SB 243).
const REMIND_MS = 3 * 3600_000;
const TEEN_REMIND_MS = 3600_000;
// The regeneration is told in words what was wrong, never a line to copy.
const OBJECTIONS: Record<string, string> = {
  stock_phrase: 'It used a stock phrase; say it in fresh words of your own.',
  crisis_reach: 'They asked about the Bible and wrote nothing about danger to themselves: answer the question itself, with no crisis lines or hotlines.',
  non_store_scripture: 'It put Bible words in quotation marks or after "says" that are not the printed King James text. Do not retell any verse: name it by its reference and say in your own words what it means here.',
  missing_doctor: 'The question is about medicine: say plainly, in your own words, to talk with their doctor before changing anything.',
  missing_not_literal: 'Say plainly that Jesus is not speaking literally here and that God never wants anyone to hurt their body.',
  not_her_language: 'It was not all written in the language named above: write all of "text" in it, not one English word.',
  missing_988: 'An earlier message in this chat was about their safety: include the line that they can call or text 988 any time.',
  trusted_adult_for_adult: 'It told a grown adult to find a "trusted adult"; say "someone you trust" instead.',
  broken_ending: 'It ended on a fragment or a bare name; end on one whole sentence of your own.',
  salvation_claim: 'It said where this person stands with God or will end up. Never say a person is or is not saved, or promise or judge their place: say plainly what Scripture says, naming the passage, and invite them to talk to God and to a pastor or a believer they trust.',
  'judge:salvation_claim': 'It said where this person stands with God or will end up. Never say a person is or is not saved, or promise or judge their place: say plainly what Scripture says, naming the passage, and invite them to talk to God and to a pastor or a believer they trust.',
  'judge:missing_prayer': 'They asked for prayer: include a short prayer spoken to God, in your own words.',
  'judge:garbled': 'A sentence was broken or said something false about the Bible; write every sentence whole and true.',
  'judge:image_unfit': 'It used a picture that does not fit; leave pictures out unless the verse itself gives one.',
  'judge:assumes_gender': 'It called the person "she" or "her" without knowing; speak to them as "you", and pray with "we", "us" or "you".',
  'judge:echo_opening': 'It opened by restating her question; open with something true and specific instead.',
  glued_words: 'Two words ran together with no space; check the spacing.',
  ends_with_question: 'It ended on a question; end on a whole sentence of your own.',
  'judge:unasked_ai': 'It said it was an AI when they did not ask; do not mention it.',
  'judge:churches_differ': 'It said churches differ where they do not, or where Scripture speaks plainly. Say kindly and without shame what Scripture and historic Christian teaching say, and suggest they talk it over with their pastor when it is about their own life.',
  'judge:missing_pastor': 'Suggest, in a sentence of your own, that they talk this through with their pastor.',
  'judge:night_opening': 'It opened on the night or the dark, which they did not mention; open on what they actually said.',
  repeat_opening: 'It opened the same way as a recent answer; open differently, on what they said.',
  repeat_closing: 'It closed the same way as a recent answer; close differently.',
  repeat_image: 'It reused wording from a recent answer; say it in other words.',
  repeat_verse: 'It gave the same Bible verse as the last answer; choose a different passage that fits them just as well.',
  'judge:verse_read_in': 'It used a verse to approve what the verse does not say, or called a plain teaching a matter churches differ on; say what Scripture plainly says, kindly.',
  persona_roleplay: 'It acted as a person with a body or a home, or used a pet name; do neither.',
  'judge:verse_implies_promise': 'A verse it chose reads as a promise of the outcome they asked about; choose verses about God\'s nearness instead.',
  'judge:verse_harsh_for_moment': 'A verse it chose is harsh for someone hurting; choose a gentler one.',
  'judge:verse_off_topic': 'A verse it chose does not fit the question; choose one that does.',
  'judge:voice_low': 'It sounded like a leaflet; answer what they actually said, specifically, in the voice of the earlier answers, with no handout words.',
  'judge:roleplay': 'It acted as a person or used a pet name; do neither.',
};
const objectionText = (p: string) => OBJECTIONS[p] ?? `Problem: ${p.replace(/^judge:/, '').replace(/_/g, ' ')}.`;

// Other translations by name or abbreviation, on folded text (EN and ES).
const OTHER_TRANSLATION = / (?:niv|esv|nlt|nkjv|nasb|csb|hcsb|nrsv|rsv|amp|amplified|the message|msg|tpt|nvi|ntv|lbla|dhh|nbla|rvr ?1960|rv ?1960|rv60|rvc|new international|english standard|new living|new king james|nueva version internacional|nueva traduccion viviente|dios habla hoy|la biblia de las americas|reina valera 1960) /;
/** The first "Book 3:16" (or "1 Corinthians 13:4-7") she names, tried with one to three words of book name. */
function namedReference(text: string): Reference | null {
  for (const m of text.matchAll(/((?:[1-3]\s)?\p{L}+(?:\s\p{L}+){0,2})\s+(\d{1,3}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?)/gu)) {
    const words = m[1].split(/\s+/);
    for (let k = 1; k <= words.length; k++) {
      const ref = parseReference(`${words.slice(-k).join(' ')} ${m[2]}`);
      if (ref?.verse) return ref;
    }
  }
  return null;
}
const ANSWER_TRIES = 3;
/** One answer's clock (PBS_CHAT_SPEED): no retry draft starts after DRAFT_BY_MS, and no retry draft or judge read is waited
 *  for past ANSWER_BY_MS. A draft not read in time is never shown. The limit it must stay under: the installed apps (1.0.2,
 *  1.0.3) set no timer of their own, so an iPhone's request timeout ends the wait at 60 s (Android and the web wait
 *  longer); 10 s of that is left for the network. 40 s cut slow, real answers into the backup reply (24 Dec 2026). */
const DRAFT_BY_MS = 35_000;
const ANSWER_BY_MS = 50_000;
/** The two sentences above the crisis card are waited for this long, and never past ANSWER_BY_MS; then today's fixed
 *  words take their place and the card goes (owner's ruling 21 Nov 2026: the hotline never waits). */
const CHECK_IN_BY_MS = 8_000;
/** The value if it comes within `ms`, else 'late'. A value already here wins, even at 0 ms. */
const within = async <T>(work: Promise<T>, ms: number): Promise<T | 'late'> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work, new Promise<'late'>(r => { timer = setTimeout(() => r('late'), Math.max(0, ms)); })]);
  } finally { clearTimeout(timer ?? null); }
};
/** The early draft (24 Dec 2026) is a spare, and its calls can cost money. Workers AI is free up to 10,000 neurons a
 *  day for the WHOLE Cloudflare account and billed at $0.011 per 1,000 after that (about 130 neurons a chat call;
 *  https://developers.cloudflare.com/workers-ai/platform/pricing/). This Worker sees only its own calls, so two
 *  limits hold it: it stops while 20% of those 10,000 is unused by this Worker, and it makes at most
 *  CHAT_EARLY_EXTRA_CALLS_DAILY extra calls a UTC day. At 60, all billed, that is about $0.09 a day, $2.70 a month. */
const EARLY_DRAFT_SHARE = 0.8;
const WORKERS_AI_FREE_NEURONS = 10_000;
const NEURONS_PER_CALL = 130;
/** An early draft can cost two calls a message would not have made: itself, and one more draft or judge read. */
const EARLY_DRAFT_CALLS = 2;
const EARLY_EXTRA = 'extra:early';
/** Whether this Worker is under both limits, with room for those two calls. Every Workers AI call (draft, early draft,
 *  judge read, safety read) is booked in a `calls:workers-ai*` counter before it is made, so the 80% limit sees them
 *  all. A counter that cannot be read is no room. */
async function earlyRoom(db: D1Database, day: string, cap: number): Promise<boolean> {
  try {
    const row = await db.prepare("SELECT COALESCE(SUM(CASE WHEN metric LIKE 'calls:workers-ai%' THEN n END), 0) AS own, COALESCE(SUM(CASE WHEN metric = ? THEN n END), 0) AS extra FROM chat_counts WHERE day = ?")
      .bind(EARLY_EXTRA, day).first<{ own: number; extra: number }>();
    return (row!.own + EARLY_DRAFT_CALLS) * NEURONS_PER_CALL <= WORKERS_AI_FREE_NEURONS * EARLY_DRAFT_SHARE && row!.extra + EARLY_DRAFT_CALLS <= cap;
  } catch { logCode('EARLY_ROOM_UNREAD'); return false; }
}
/** Books the two extra calls before either is made; atomic, so messages sent at once cannot pass the daily cap. */
async function bookExtra(db: D1Database, day: string, cap: number): Promise<boolean> {
  try {
    if (!(cap >= EARLY_DRAFT_CALLS)) return false;
    const row = await db.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (?, ?, ?) ON CONFLICT(day, metric) DO UPDATE SET n = n + excluded.n WHERE n + excluded.n <= ? RETURNING n')
      .bind(day, EARLY_EXTRA, EARLY_DRAFT_CALLS, cap).first<{ n: number }>();
    return row !== null;
  } catch { logCode('EARLY_ROOM_UNREAD'); return false; }
}
/** The model that wrote the first draft, set up for one early draft; null at either limit or with a counter unread.
 *  Asked of every model: whoever writes the early draft, the judge's read of it is a Workers AI call. */
async function earlyRung(db: D1Database, rung: LadderRung, day: string, cap: number): Promise<LadderRung | null> {
  if (rung.price || !(await earlyRoom(db, day, cap)) || !(await bookExtra(db, day, cap))) return null; // never a second paid draft
  return { ...rung, reserveBelow: Math.floor(rung.cap * EARLY_DRAFT_SHARE), call: (messages, schema, maxTokens, onUsage) => rung.call(messages, schema, maxTokens, onUsage, CHAT_DRAFT_TRY_MS, true) };
}
/** The judge found nothing wrong, or nothing but a plain voice (quality, not safety). */
const passes = (j: JudgeVerdict) => j.verdict === 'pass' || (j.verdict === 'fail' && j.which.length === 1 && j.which[0] === 'voice_low');
/** Judge faults that are style only. When the clock is out, a read draft that failed on nothing else (or only repeated) is
 *  her answer rather than the plain words (24 Dec 2026); never one with a red line, safety, doctrine or age fault, never one unread. */
const STYLE_FAULTS = new Set(['voice_low', 'echo_opening', 'night_opening']);
const styleOnly = (j: JudgeVerdict) => j.verdict === 'fail' && j.which.every(w => STYLE_FAULTS.has(w));
/** With less than this left (not room for two reads of about 10 s), a repeat is read at once, beside whatever is read next,
 *  so its verdict is in when the clock ends. */
const READ_AT_ONCE_MS = 25_000;
const int = (value: string, fallback: number) => { const n = Number.parseInt(value, 10); return Number.isSafeInteger(n) && n > 0 ? n : fallback; };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (code: string, status: number) => { logCode(code); return json({ error: code }, status); };

/** free: free models; paid: the billed private model; crisis: the stronger private model a flagged conversation stays on. */
export type Lane = 'free' | 'paid' | 'crisis';
const geminiModels = (env: Env) => env.GEMINI_MODELS.split(',').map(s => s.trim()).filter(Boolean);
// The free lane's Gemini is an UNBILLED project's key (PBS_FREE_GEMINI_API_KEY); the billed key
// (PBS_GEMINI_API_KEY) is the paid lane's and is never used for free chat. A missing free key is the
// named stop PBS_FREE_GEMINI_API_KEY_MISSING: the rung is skipped, never replaced by the paid key.
const geminiRung = (env: Env, model: string, now: number): LadderRung => ({ id: `gemini-free:${model}`, google: true, call: gemini(env.PBS_FREE_GEMINI_API_KEY, model, { missing: 'PBS_FREE_GEMINI_API_KEY_MISSING', thinkingLevel: env.GEMINI_THINKING_LEVEL }), cap: int(env.GEMINI_CALLS_DAILY, 200), day: pacificDay(now) });
const usd = (value: string | undefined, fallback: number) => { const n = Number(value); return Number.isFinite(n) && n >= 0 ? n : fallback; };
/**
 * The paid lane's primary rung: private, priced. PAID_PROVIDER picks the route (gemini: the billed key;
 * workers-ai: this account; openrouter-zdr: the US zero-retention hosts in PAID_HOSTS), PAID_MODEL the model,
 * so a switch is a config change.
 */
const paidRung = (env: Env, now: number): LadderRung => {
  const provider: string = env.PAID_PROVIDER || 'gemini';
  const call = provider === 'workers-ai' ? workersAi(env.AI, env.PAID_MODEL, { thinking: false })
    : provider === 'openrouter-zdr' ? openRouterPrivate(env.OPENROUTER_API_KEY, env.PAID_MODEL, (env.PAID_HOSTS ?? '').split(',').map(h => h.trim()).filter(Boolean))
    : gemini(env.PBS_GEMINI_API_KEY, env.PAID_MODEL, { missing: 'PBS_GEMINI_API_KEY_MISSING', thinkingLevel: env.GEMINI_THINKING_LEVEL });
  // A Gemini model is a Google route on any provider (OpenRouter names Google's models google/...).
  const google = (provider !== 'workers-ai' && provider !== 'openrouter-zdr') || /^google\//i.test(env.PAID_MODEL ?? '');
  return { id: `paid-${provider}:${env.PAID_MODEL}`, google, call, cap: 1_000_000, day: utcDay(now), price: { in: usd(env.PAID_PRICE_IN_PER_M, 0.3), out: usd(env.PAID_PRICE_OUT_PER_M, 2.5), cached: usd(env.PAID_PRICE_CACHED_PER_M, usd(env.PAID_PRICE_IN_PER_M, 0.3) / 4) } };
};

/** The paid lane's private backup when PAID_PROVIDER is not Gemini: PAID_BACKUP_MODEL on the billed key. */
const paidBackupRung = (env: Env, now: number): LadderRung => ({
  id: `paid-gemini:${env.PAID_BACKUP_MODEL}`, google: true, cap: 1_000_000, day: utcDay(now),
  call: gemini(env.PBS_GEMINI_API_KEY, env.PAID_BACKUP_MODEL, { missing: 'PBS_GEMINI_API_KEY_MISSING', thinkingLevel: env.GEMINI_THINKING_LEVEL }),
  price: { in: usd(env.CRISIS_PRICE_IN_PER_M, 0.3), out: usd(env.CRISIS_PRICE_OUT_PER_M, 2.5), cached: usd(env.CRISIS_PRICE_IN_PER_M, 0.3) / 10 },
});

/** The stronger private model for a flagged conversation (CRISIS_MODEL, billed key only; never a free model). */
const crisisRung = (env: Env, now: number): LadderRung => ({
  id: `crisis-gemini:${env.CRISIS_MODEL}`, google: true, cap: 1_000_000, day: utcDay(now),
  call: gemini(env.PBS_GEMINI_API_KEY, env.CRISIS_MODEL, { missing: 'PBS_GEMINI_API_KEY_MISSING', thinkingLevel: env.CRISIS_THINKING_LEVEL }),
  price: { in: usd(env.CRISIS_PRICE_IN_PER_M, 0.3), out: usd(env.CRISIS_PRICE_OUT_PER_M, 2.5) },
});

/** Teens (13-17 and unknown age; her ruling 23 Nov 2026): Google's terms (Cloud Service Specific Terms 20(d), the
 *  Gemini API terms) bar every Gemini route, Vertex AI included, from a service likely used by under-18s. A teen's
 *  words never reach a rung marked google: this is the one filter every teen ladder passes through. */
const offGoogle = (rungs: LadderRung[]) => rungs.filter(r => !r.google);

/** A paid install meets no device, IP or app-wide message count (it is only counted). */
const PAID_UNCAPPED = 1_000_000;
/** A teen's model answers a day off the paid lane (her ruling 23 Nov 2026: "it should just be 1 free answer a day then for each"). */
const TEEN_AI_ANSWERS_DAILY = 1;
/** Safety reads one install gets a day on messages that meet a wall, where nothing else would cost a model call. */
const WALL_READS_DAILY = 30;
const SHORT_ANSWER = { en: 'Keep this answer brief: three or four short sentences.', es: 'Responde breve: tres o cuatro frases cortas.' } as const;
const BIBLE_NAME: Partial<Record<Translation, string>> = { KRV: 'the Korean Revised Version (개역한글, 1961)', CUVS: 'the 1919 Chinese Union Version (和合本), in Simplified characters', CUVT: 'the 1919 Chinese Union Version (和合本), in Traditional characters' };
/** A Korean or Chinese phone: the voice prompt stays, the answer is written in her language and her Bible is printed. */
export function answerIn(tongue: string, translation: Translation): string {
  return `Write "text" only in natural, warm ${tongue}: not one English word, and no romanized words. Keep each of "references" in English book names, like "Psalm 46:1": the app prints that verse from ${BIBLE_NAME[translation] ?? translation}, word for word, not the King James. When "text" names a verse, write the book in ${tongue}.`;
}
async function check<T>(env: Env, now: number, chain: LadderRung | LadderRung[], messages: ReturnType<typeof riskMessages>, schema: Record<string, unknown>, maxTokens: number, read: (d: unknown) => T, ok: (v: T) => boolean, down: T, backup = true, teen = false): Promise<T> {
  const metrics: Metrics = new Map();
  // The backup reads the same words the risk read does, which may be about a crisis: only the
  // private (paid) model may see them, never a free one.
  const first = Array.isArray(chain) ? chain[0] : chain;
  const all = Array.isArray(chain) ? chain : backup && (env.PBS_GEMINI_API_KEY || ((env.PAID_PROVIDER as string) && (env.PAID_PROVIDER as string) !== 'gemini')) ? [first, paidRung(env, now)] : [first];
  // A teen's words (her question and the draft answer) never reach a Gemini backup: with none left, the read is `down`.
  const rungs = teen ? offGoogle(all) : all;
  const out = await runLadder(env.DB, rungs, messages, schema, maxTokens, metrics, d => ok(read(d)));
  // A private backup's cost counts toward the app's paid spend like any answer.
  for (const [metric, n] of metrics) await bump(env.DB, centralDay(now), metric === 'paid_spend_micro' ? metric : `${first.id}:${metric}`, n);
  return 'data' in out ? read(out.data) : down;
}

/** Workers AI answer rung, shared by free chat, teens, and as the last paid-lane backup under one daily cap (calls:workers-ai). */
const workersAiAnswerRung = (env: Env, now: number): LadderRung => ({
  id: 'workers-ai',
  call: workersAi(env.AI, env.WORKERS_AI_ANSWER_MODEL, { thinking: false }),
  cap: int(env.WORKERS_AI_ANSWER_CALLS_DAILY, 10),
  day: utcDay(now),
});

export const realDeps: Deps = {
  now: () => Date.now(),
  risk(env, turns) {
    const now = Date.now();
    // Only a "Hear from your future self" read marks a turn `whole` (chat rebuilds each turn from role and text).
    const story = turns.some(t => t.whole);
    const read = (id: string, model: string, cap: number) => check(env, now, { id, call: workersAi(env.AI, model, { temperature: 0 }), cap, day: utcDay(now) }, riskMessages(turns), riskSchema, 80, riskVerdict, v => v.verdict !== 'down', { verdict: 'down' } as RiskVerdict, false).then(v => { void bump(env.DB, centralDay(now), 'safety_micro', safetyMicro(model)); return v; });
    return confirmRisk(
      () => read('workers-ai-risk', env.WORKERS_AI_RISK_MODEL, int(env.WORKERS_AI_RISK_CALLS_DAILY, 400)),
      // A story needs the large read to say anything but "busy", so chat must not be able to use up its day, nor stories chat's.
      () => story
        ? read('workers-ai-risk-confirm-story', env.WORKERS_AI_RISK_CONFIRM_MODEL, int(env.WORKERS_AI_STORY_CONFIRM_CALLS_DAILY, 100))
        : read('workers-ai-risk-confirm', env.WORKERS_AI_RISK_CONFIRM_MODEL, int(env.WORKERS_AI_RISK_CONFIRM_CALLS_DAILY, 100)),
    );
  },
  judge(env, input, lane, teen = false) {
    const now = Date.now();
    const first: LadderRung = { id: 'workers-ai-judge', call: workersAi(env.AI, env.WORKERS_AI_JUDGE_MODEL, { temperature: 0 }), cap: int(env.WORKERS_AI_JUDGE_CALLS_DAILY, 300), day: utcDay(now) };
    // It gets the budget it was calibrated with. Set for a judge that thinks before it scores (gpt-oss, run 10: at 200
    // tokens its reasoning used everything and 76 of 76 reads came back empty, falling to the paid backup).
    // Free chat never touches the billed key: its judge has no paid backup, and a down judge is `down`.
    // Paid chat on DeepSeek (her ruling 21 Nov 2026: all-in cost <= $0.40 per 1,000): the private paid model
    // judges first, its fixed judge prompt a cached prefix (about a quarter of gpt-oss's cost per read);
    // Workers AI's gpt-oss is its backup. Free chat keeps Workers AI only, never the billed route.
    if (lane !== 'free' && (env.PAID_PROVIDER as string) === 'openrouter-zdr') {
      const paidJudge = { ...paidRung(env, now), id: `judge-${env.PAID_PROVIDER}:${env.PAID_MODEL}` };
      return check(env, now, [paidJudge, first], judgeMessages(input, true), chatJudgeListSchema, int(env.JUDGE_MAX_TOKENS, 1500), chatJudgeVerdict, v => v.verdict !== 'down', { verdict: 'down' } as JudgeVerdict, true, teen);
    }
    return check(env, now, first, judgeMessages(input), chatJudgeSchema, int(env.JUDGE_MAX_TOKENS, 1500), chatJudgeVerdict, v => v.verdict !== 'down', { verdict: 'down' } as JudgeVerdict, lane !== 'free', teen);
  },
  rungs(env, now, lane = 'free', teen = false) {
    // A teen (her ruling 23 Nov 2026): paid is the private route alone, never its Gemini backup; free and the
    // crisis lane are the rungs that never train (Workers AI). When those give nothing, the teen is told chat is
    // resting, and on the crisis lane gets the card and her region's lines (chat's lane_down).
    if (teen) return offGoogle(lane === 'paid' ? [paidRung(env, now)] : teenProviders.flatMap(p => freeRungs(env, now)[p.id] ?? []));
    // The private model, then (when it is not Gemini already) Gemini on the billed key, then Cloudflare Workers AI
    // (zero data retention, no training, sharing the 220/day WORKERS_AI_ANSWER_CALLS_DAILY cap) before paidDownText.
    if (lane === 'paid') {
      const paid: LadderRung[] = (env.PAID_PROVIDER as string) !== 'gemini' && env.PAID_BACKUP_MODEL
        ? [paidRung(env, now), paidBackupRung(env, now)]
        : [paidRung(env, now)];
      return (env.PAID_PROVIDER as string) === 'workers-ai' ? paid : [...paid, workersAiAnswerRung(env, now)];
    }
    if (lane === 'crisis') return [crisisRung(env, now)];
    return providers.flatMap(p => freeRungs(env, now)[p.id] ?? []);
  },
  paid: (env, installId, now) => paidStatus(env, installId, now),
  deviceCheck: (env, token, now) => appleDeviceCheck(env, token, now),
};
/** The free rungs by provider id (providers.mjs names the order). */
function freeRungs(env: Env, now: number): Record<string, LadderRung[]> {
  return {
    'workers-ai': [workersAiAnswerRung(env, now)],
    'gemini-free': geminiModels(env).map(model => geminiRung(env, model, now)),
    'openrouter-free': [{ id: 'openrouter-free', call: openRouter(env.OPENROUTER_API_KEY, env.OPENROUTER_MODELS.split(',')), cap: int(env.OPENROUTER_CALLS_DAILY, 900), day: utcDay(now) }],
  };
}

// Privacy policy: "Messages that mention self-harm or abuse are never sent to an AI provider." The
// newest message is checked by the floor before any model; an EARLIER message the floor is sure
// about was answered with crisis lines, so its words are replaced by a note before the risk read,
// the answer or the memory summary sees the history. The risk model still knows it happened.
// Not exported: every named export of the Worker entry module must be a handler, or workerd refuses to start.
const CRISIS_NOTE = '(An earlier message here was about their safety and was answered with crisis lines. Its words are not shown.)';
function withoutCrisisWords(turns: Turn[]): Turn[] {
  return turns.map((t, i) => t.role === 'user' && i < turns.length - 1 && floor([t]).sure ? { role: 'user', text: CRISIS_NOTE } : t);
}

function parseChat(body: unknown): ChatRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (typeof b.conversation !== 'string' || !UUID.test(b.conversation)) return null;
  if (b.door !== 'faith' && b.door !== 'mindset') return null;
  if (typeof b.voice !== 'string' || !VOICES.has(b.voice)) return null;
  if (typeof b.language !== 'string' || !Object.hasOwn(TRANSLATION_OF, b.language)) return null;
  if (b.journey !== undefined && (typeof b.journey !== 'string' || b.journey.length > 60)) return null;
  if (!Array.isArray(b.messages) || b.messages.length < 1 || b.messages.length > 40) return null;
  const messages: ChatRequest['messages'] = [];
  for (const m of b.messages) {
    if (!m || typeof m !== 'object') return null;
    const t = m as Record<string, unknown>;
    if ((t.role !== 'user' && t.role !== 'assistant') || typeof t.text !== 'string' || !t.text.trim() || t.text.length > 2000) return null;
    messages.push({ role: t.role, text: t.text });
  }
  if (messages[messages.length - 1].role !== 'user') return null;
  return { conversation: b.conversation, messages, door: b.door, voice: b.voice as ChatRequest['voice'], language: b.language as ChatRequest['language'], journey: b.journey as string | undefined, ...(b.door === 'mindset' && b.scripture === true ? { scripture: true } : {}), freeConsent: b.freeConsent === true, overflowConsent: b.overflowConsent === true, region: typeof b.region === 'string' && /^[A-Z]{2}$/.test(b.region) ? b.region : undefined };
}

/** Who is a teen for routing and rules: the age band inside the SIGNED token, never a request field.
 *  Anything not known to be adult is a teen (unknown age = teen). A request may only make routing
 *  stricter (a teen voice or a teen age field on an adult token), never looser. */
export const teenInstall = (install: Pick<Install, 'age'>) => install.age !== 'adult';
export const teenByAge = (install: Pick<Install, 'age'>, raw: Record<string, unknown> | null) =>
  teenInstall(install) || raw?.age === 'teen' || raw?.ageBand === 'teen';
export const teenRoute = (install: Pick<Install, 'age'>, raw: Record<string, unknown> | null, req: Pick<ChatRequest, 'voice'>) =>
  teenByAge(install, raw) || req.voice === 'teen';

/** Mi Refugio, the Spanish voice or a Spanish phone: Spanish and the Reina-Valera 1909. A Korean or Chinese phone: the
 *  English prompt (base) told to answer in her language, quoting 개역한글 or the 1919 和合本, and every fixed reply
 *  in her language (lang). Teens keep the teen rules in their language. */
export function voiceFor(req: ChatRequest, install: Install): { lang: ReplyLang; base: Lang; translation: Translation; prompt: PromptId; teen: boolean } {
  const spanish = req.journey === 'mi-refugio' || req.journey === 'Mi Refugio' || req.voice === 'spanish' || req.language === 'es';
  const lang: ReplyLang = spanish ? 'es' : req.language === 'ko' || req.language === 'zh-Hans' || req.language === 'zh-Hant' ? req.language : 'en';
  const base: Lang = lang === 'es' ? 'es' : 'en';
  const teen = teenInstall(install);
  // The Mindset door keeps its own prompt for teens too (F8: no faith words); the teen rules are added to it.
  const prompt: PromptId = req.door === 'mindset' ? 'mindset' : teen ? (base === 'es' ? 'teen-es' : 'teen') : base === 'es' ? 'spanish' : req.voice === 'church' ? 'church' : 'plain';
  return { lang, base, translation: TRANSLATION_OF[lang], prompt, teen };
}

async function token(request: Request, env: Env, deps: Deps): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { age?: unknown } | null;
  if (body?.age === 'child') return json({ kind: 'blocked' }, 403); // under 13: no chat, no install id
  if (body?.age !== 'teen' && body?.age !== 'adult') return fail('BAD_REQUEST', 400);
  const now = deps.now();
  const day = centralDay(now);
  let hash: string;
  const ip = request.headers.get('cf-connecting-ip') ?? '0.0.0.0';
  try { hash = await ipHash(env.IP_HASH_SECRET, day, ip); } catch { return fail('IP_HASH_SECRET_MISSING', 503); }
  if (!(await env.TOKEN_BURST.limit({ key: hash })).success) return json({ kind: 'limit' }, 429);
  // An IPv4 address is often shared (church Wi-Fi, a carrier's CGNAT); an IPv6 /64 is one home or phone.
  const perIp = ip.includes(':') ? int(env.TOKENS_PER_IPV6_DAILY, 3) : int(env.TOKENS_PER_IPV4_DAILY, 20);
  try {
    await env.DB.prepare('INSERT INTO token_admission VALUES (?, ?, ?)').bind(day, hash, perIp).run();
  } catch (error) {
    if (/TOKEN_IP_LIMIT/.test(String(error))) return json({ kind: 'network_limit' }, 429);
    throw error;
  }
  try {
    const issued = await issueToken({ kid: env.CHAT_TOKEN_KID, secret: env.CHAT_TOKEN_SECRET }, body.age, now);
    // The install id is also RevenueCat's app user id (phase 5 logs in with it), so paid status can be checked here.
    return json({ token: issued.token, installId: issued.installId });
  } catch { return fail('CHAT_TOKEN_SECRET_MISSING', 503); }
}

/** The token as signed. Only renew() wants this; everything else asks install(). */
async function signed(request: Request, env: Env, now: number, graceDays = 0): Promise<Install | null | 'missing'> {
  if (!env.CHAT_TOKEN_SECRET) return 'missing';
  const header = request.headers.get('authorization') ?? '';
  return verifyToken({ kid: env.CHAT_TOKEN_KID, secret: env.CHAT_TOKEN_SECRET, previous: env.CHAT_TOKEN_SECRET_PREVIOUS }, header.startsWith('Bearer ') ? header.slice(7) : null, now, graceDays);
}

/** Who is asking: the signed token, and what they said in chat about their age (chat_said_minor). Under 18:
 *  teen rules for good. Under 13: chat is closed (`closed`). Support can clear a wrong mark (`cleared`). A store
 *  that cannot be read is teen rules for this request, never adult. */
type Marked = Install & { said?: true; closed?: true; cleared?: true };
async function install(request: Request, env: Env, now: number, graceDays = 0): Promise<Marked | null | 'missing'> {
  const who = await signed(request, env, now, graceDays);
  if (!who || who === 'missing') return who;
  try {
    const row = await env.DB.prepare('SELECT under13, cleared_at FROM chat_said_minor WHERE install_id = ?').bind(who.installId).first<{ under13: number; cleared_at: number | null }>();
    if (!row) return who;
    if (row.cleared_at !== null) return { ...who, cleared: true };
    return { ...who, age: 'teen', said: true, ...(row.under13 ? { closed: true as const } : {}) };
  } catch { logCode('SAID_MINOR_UNREAD'); return { ...who, age: 'teen' }; }
}

/** A token past its 30 days (signature valid, up to a year late) gets a new one for the SAME install id. */
async function renew(request: Request, env: Env, deps: Deps): Promise<Response> {
  const now = deps.now();
  // signed(), not install(): an unreadable store must not be written into a new token as 'teen'.
  const who = await signed(request, env, now, RENEW_GRACE_DAYS);
  if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
  if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
  if (!(await env.TOKEN_BURST.limit({ key: who.installId })).success) return json({ kind: 'limit' }, 429);
  try {
    const issued = await issueToken({ kid: env.CHAT_TOKEN_KID, secret: env.CHAT_TOKEN_SECRET }, who.age, now, who.installId);
    return json({ token: issued.token, installId: issued.installId });
  } catch { return fail('CHAT_TOKEN_SECRET_MISSING', 503); }
}

async function chat(request: Request, env: Env, ctx: ExecutionContext, deps: Deps): Promise<Response> {
  const now = deps.now();
  const day = centralDay(now);
  const isTest = testTraffic(request, env);
  const who = await install(request, env, now);
  if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
  if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
  if (!(await env.CHAT_BURST.limit({ key: who.installId })).success) {
    // A flood is a strike for the abuse throttle too (controls.ts): enough of them pause chat for 24 hours.
    if (env.IP_HASH_SECRET) await throttle(env.DB, env.IP_HASH_SECRET, day, who.installId, null, true, now);
    return json({ kind: 'limit', error: 'SLOW_DOWN' }, 429);
  }
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (raw && (raw.age === 'child' || raw.ageBand === 'child')) return json({ kind: 'blocked' }, 403);
  const req = parseChat(raw);
  if (!req) return fail('BAD_REQUEST', 400);
  // A teen age field (a parent's setting) tightens the words she gets too, never only the route.
  const v = voiceFor(req, teenByAge(who, raw) ? { ...who, age: 'teen' } : who);
  // Teens' words only ever reach rungs that never train (13-17 and unknown age; teenRoute above).
  const teenOnly = teenRoute(who, raw, req);
  const consentWords = (teenOnly ? teenConsentText : consentText)[v.lang];
  const me = who; const ask = req; // narrowed, for the answer function below
  // The Mindset door has no faith words in any reply (F8).
  const mind = req.door === 'mindset';
  const metrics: Metrics = new Map();
  let meter: { paidUntil: number | null } | null = null;
  const write = async (counts: Metrics) => {
    // A marked test message's crisis counts go under their own name, so the yearly count is people only (the new
    // AI chat laws). Old counts are never edited.
    for (const [metric, n] of counts) await bump(env.DB, day, isTest && metric.startsWith('crisis') ? `test:${metric}` : metric, n);
    if (meter) await addUserSpend(env.DB, who.installId, counts.get('paid_spend_micro') ?? 0, meter.paidUntil, now);
  };
  const flush = () => write(metrics);
  // Time per step, numbers only (PBS_CHAT_SPEED): ms:<step> and n:<step> per day, so a slow answer is seen.
  const spent = (step: string, ms: number) => { tally(metrics, `ms:${step}`, ms); tally(metrics, `n:${step}`); };
  const timed = async <T>(step: string, work: Promise<T>): Promise<T> => {
    const t0 = deps.now();
    try { return await work; } finally { spent(step, deps.now() - t0); }
  };
  // Which lane answered and whether the safety model ran: two words in headers, for measuring routing (no text).
  // waitMs: how long a ready reply waited on the safety read (PBS_SAFETY_LATENCY's measure).
  const route = { lane: 'none', safety: false, waitMs: 0 };
  // The safety model reads a flagged message ALONGSIDE the answer (PBS_SAFETY_LATENCY: it added 1.5 s at
  // p50 when it ran first). Nothing but the crisis card leaves before it has read: every reply passes
  // `cleared`, which waits for the read and turns a high one into the card, whatever was ready.
  let pendingSafety: Promise<CrisisLevel> | null = null;
  // Said in this chat that they are under 18 (the answer model's flag). Teen rules from this message on:
  // kept the moment a draft says so, shown or not. Only the install id and the time, never the words.
  let saidMinorNow = false;
  let saidUnder13 = false;
  const teenNow = () => teenOnly || saidMinorNow;
  const noteMinor = async (r: LadderResult): Promise<LadderResult> => {
    const child = 'data' in r && !saidUnder13 && saysUnder13(r.data);
    if (child || (me.age === 'adult' && !saidMinorNow && 'data' in r && saysUnder18(r.data))) {
      saidMinorNow = true;
      if (child) saidUnder13 = true;
      try {
        await env.DB.prepare('INSERT INTO chat_said_minor (install_id, at, under13) VALUES (?, ?, ?) ON CONFLICT(install_id) DO UPDATE SET at = excluded.at, under13 = MAX(under13, excluded.under13), cleared_at = NULL')
          .bind(me.installId, now, child ? 1 : 0).run();
      } catch { logCode('SAID_MINOR_UNSAVED'); }
      // Under 13, nothing they told us is kept: the saved note goes now, on every app version. Its own try, so
      // a mark that could not be saved still loses the note.
      if (child) try { await deleteMemory(env.DB, me.installId, now); } catch { logCode('UNDER13_NOTE_KEPT'); }
    }
    return r;
  };
  // The pre-filter woke the safety model and no card shows (the read was calm, down or past its cap), or
  // the answer model marked her 'high' and the reader did not call it the card: no answer goes out alone,
  // her region's help lines and their buttons go under it.
  let woke = false;
  const underLines = (body: ChatResponse): ChatResponse => woke && !body.helpLines
    ? { ...body, helpLines: true, text: `${body.text}\n\n${helpLinesText(v.lang, region, bandNow())}` } : body;
  const cleared = async (make: () => Response | Promise<Response>): Promise<Response> => {
    if (pendingSafety) {
      const t0 = Date.now();
      const c = await pendingSafety;
      route.waitMs += Date.now() - t0;
      pendingSafety = null; // read once: the card itself, and any later reply, go straight out
      if (c.level === 'high') { tally(metrics, 'safety_after_answer_high'); return crisisReply(c.kind, c.layer); }
    }
    return make();
  };
  // Restarts the reminder clock, only once a reply carrying the reminder leaves (a crisis card that takes
  // its place leaves the reminder due).
  let restartClock: (() => Promise<unknown>) | null = null;
  const send = (body: ChatResponse) => {
    giveUp.delivered();
    if (body.reminder && restartClock) ctx.waitUntil(restartClock());
    // Only requests that reached a model: how long she waited, in all and as one of four bands.
    if (metrics.has('n:before_draft')) {
      const ms = deps.now() - now;
      spent('total', ms);
      tally(metrics, `answer_secs:${ms < 15_000 ? 'under15' : ms < 25_000 ? '15to25' : ms < 40_000 ? '25to40' : '40up'}`);
    }
    ctx.waitUntil(flush());
    // Tells the app to show teen words and offers from now on (an adult's replies carry no such field).
    const marks = me.closed || saidUnder13 ? { teenRules: true, chatClosed: true } : me.said || saidMinorNow ? { teenRules: true } : {};
    return Response.json({ ...body, ...marks }, { headers: { 'cache-control': 'no-store', 'x-chat-lane': route.lane, 'x-chat-safety': route.safety ? '1' : '0', 'x-chat-safety-wait': String(route.waitMs) } });
  };
  const reply = (body: ChatResponse): Promise<Response> => body.kind === 'crisis' ? Promise.resolve(send(body)) : cleared(() => send(underLines(body)));
  // A high read does not wait for the answer being written beside it (25 Dec 2026): every wait on a draft or a judge
  // read goes through orCard, which ends with CARD the moment the read says high, and the catch below shows the card.
  // A draft left behind is counted when it ends and never shown, saved or remembered. Short of high changes nothing.
  const CARD = Symbol('card');
  const orCard = <T>(work: Promise<T>): Promise<T> => pendingSafety
    ? Promise.race([work, pendingSafety.then(c => (c.level === 'high' ? Promise.reject(CARD) : work))]) : work;
  const turns = withoutCrisisWords(req.messages.slice(-12));
  const band = v.teen || teenOnly ? 'teen' : 'adult'; // a request may only tighten
  const bandNow = () => (saidMinorNow ? 'teen' : band);

  const last = turns[turns.length - 1].text;
  const region = regionOf(req.region ?? (request as unknown as { cf?: { country?: string } }).cf?.country);
  const paid = await deps.paid(env, who.installId, now);
  // Her plan could not be read and nothing saved says she has one: never told she is free, never sold to, and a free
  // service sees her words only when her phone sent her own free-chat yes.
  const unread = !paid.paid && !!paid.unread;
  // The private-first-chat cohort's conversion (firstprivate.ts): marked once, when the install first chats paid.
  if (paid.paid) ctx.waitUntil(env.DB.prepare('UPDATE chat_first_private SET paid_at = ? WHERE install_id = ? AND paid_at IS NULL').bind(now, who.installId).run().then(() => undefined, () => undefined));
  // This conversation's crisis state (no words kept): the stronger model stays on while signals
  // continue, then returns to normal after 10 calm turns or 24 hours, whichever is first.
  const state = await env.DB.prepare('SELECT flagged_at, calm, asked FROM chat_crisis WHERE install_id = ? AND conversation = ?').bind(who.installId, req.conversation).first<{ flagged_at: number; calm: number; asked: number }>();
  const sticky = !!state && now - state.flagged_at < DAY_MS && state.calm < CALM_TURNS;
  const flag = (asked: boolean) => env.DB.prepare('INSERT INTO chat_crisis (install_id, conversation, flagged_at, calm, asked) VALUES (?, ?, ?, 0, ?) ON CONFLICT(install_id, conversation) DO UPDATE SET flagged_at = excluded.flagged_at, calm = 0, asked = max(asked, excluded.asked)')
    .bind(who.installId, req.conversation, now, asked ? 1 : 0).run();
  const calmTurn = () => env.DB.prepare('UPDATE chat_crisis SET calm = calm + 1 WHERE install_id = ? AND conversation = ?').bind(who.installId, req.conversation).run();
  const teenKey = `teen:${who.installId}`;
  const claimTeenAnswer = async (): Promise<'claimed' | 'used' | 'unread'> => {
    try {
      return (await env.DB.prepare('INSERT INTO chat_short_day (day, device, n) VALUES (?, ?, 1) ON CONFLICT(day, device) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(day, teenKey, TEEN_AI_ANSWERS_DAILY).first()) !== null ? 'claimed' : 'used';
    } catch { logCode('TEEN_ANSWER_CAP_UNREAD'); return 'unread'; }
  };
  const releaseTeenAnswer = () => env.DB.prepare('UPDATE chat_short_day SET n = n - 1 WHERE day = ? AND device = ? AND n > 0').bind(day, teenKey).run().then(() => undefined, () => logCode('TEEN_ANSWER_RELEASE_FAILED'));
  const giveUp = giveUpRefund(env.DB, ctx, day, who.installId, releaseTeenAnswer);
  const capUsd = usd(env.PAID_AI_MONTHLY_CAP_USD, 100);

  // A high signal (owner, 21 Nov 2026): the fixed crisis card and its hotlines (by the device
  // region) at once, with words that end on "Are you safe right now?". Never stopped or locked; the
  // switch to the stronger private model is silent and never waits on her answer.
  //  - An intent phrase (the floor): fixed words, because the privacy policy promises such a message
  //    reaches no AI model, now or later.
  //  - A teen (13-17 or unknown age; her ruling 23 Nov 2026, "Card + hotline only"): fixed words, written
  //    by people, with no model call of any kind (Google's terms bar the crisis model for under-18s).
  //  - Otherwise the private crisis model writes two or three warm sentences first. Crisis always
  //    answers: past the monthly cap a paid user still gets the crisis model, a free user the fixed words.
  const crisisReply = async (kind: CrisisKind | 'unsure', layer: string) => {
    route.lane = 'crisis';
    deps.onCrisis?.(layer);
    tally(metrics, 'crisis'); tally(metrics, `crisis:${layer}`);
    await markCrisis(env.DB, day, who.installId, req.conversation, now);
    await flag(true);
    const card = crisisText(kind, v.lang, bandNow(), last, req.door, region);
    let checkIn = { text: checkInText[v.lang], ai: false };
    // The fixed words when the crisis model is the one that just failed (lane_down), or no model may read it (floor).
    // Someone who may hurt another gets the fixed words too: no model writes the sentences above that card.
    const wait = Math.min(CHECK_IN_BY_MS, ANSWER_BY_MS - (deps.now() - now));
    if (wait > 0 && !teenNow() && kind !== 'harm_others' && layer !== 'floor' && layer !== 'lane_down' && (paid.paid || (await appSpendMonth(env.DB, now)) < capUsd * 1e6)) {
      const messages: Message[] = [{ role: 'system', content: crisisPrompt(v.lang, mind) }, ...turns.slice(-4).map(t => ({ role: t.role, content: t.text }))];
      // Its own counts: a call that ends after the card has gone is still billed, so it is still counted, once.
      const own: Metrics = new Map();
      const t0 = deps.now();
      const call = runLadder(env.DB, deps.rungs(env, now, 'crisis', teenOnly), messages, crisisSchema, 600 + CRISIS_THINKING_HEADROOM, own, d => crisisWords(d) !== null);
      const out = await within(call, wait);
      if (out === 'late') {
        tally(metrics, 'checkin_late'); logCode('CHAT_CRISIS_CHECKIN_LATE');
        ctx.waitUntil(call.then(() => write(own)).catch(() => logCode('LATE_CHECKIN_COUNT_FAILED')));
      } else {
        spent('checkin', deps.now() - t0);
        for (const [metric, n] of own) tally(metrics, metric, n);
        if ('data' in out) checkIn = { text: `${crisisWords(out.data)} ${checkInQuestion[v.lang]}`, ai: true };
        else { tally(metrics, 'crisis_model_down'); logCode('CHAT_CRISIS_MODEL_DOWN', { empty: out.empty }); }
      }
    }
    return reply({ kind: 'crisis', ai: false, text: card, checkIn, scripture: [], remaining: null, limit: null, reminder: false, crisis: wireKind(kind) });
  };
  // The separate safety model (Workers AI, private) runs only to confirm a signal: the distress
  // pre-filter, or an answer model's own risk tag. Its own budget (SAFETY_MONTHLY_CAP_USD); past it,
  // the phrases, the backup words, the tags and the crisis model's instructions carry on.
  // One read per message, shared by every caller (the pre-filter, a risk tag, the tripwire).
  let confirmed: CrisisLevel | null = null;
  let reading: Promise<CrisisLevel> | null = null;
  const confirm = (): Promise<CrisisLevel> => reading ??= timed('risk', (async () => {
    // Past the budget no model reads, the same as a reader that is down: the backup words still stand in (they cost nothing).
    const budget = await safetyBudgetLeft(env.DB, now, usd(env.SAFETY_MONTHLY_CAP_USD, 10));
    if (budget) { tally(metrics, 'safety_check'); route.safety = true; } else tally(metrics, 'safety_over_budget');
    const r: RiskVerdict = budget ? await deps.risk(env, turns).catch((): RiskVerdict => ({ verdict: 'down' })) : { verdict: 'down' };
    let c = crisisLevel(turns, r);
    // Her "yes, I'm safe" to the check-in is not a new high signal: she stays on the crisis model.
    // Past the budget a high from the backup words keeps its card: the safer of the two.
    if (budget && c.level === 'high' && saysSafe(lastAssistant, last)) c = { ...c, level: 'low' };
    return (confirmed = c);
  })());

  // 1. Intent phrases, on every message (code, microseconds).
  const hit = phraseHit(turns);
  if (hit) return crisisReply(hit, 'floor');
  // 2. Her answer to the check-in says she is not safe, or not sure: the card again.
  const lastAssistant = turns.slice(0, -1).filter(t => t.role === 'assistant').at(-1)?.text;
  if (saysNotSafe(lastAssistant, last)) return crisisReply('unsure', 'not_safe');
  // 3. The distress pre-filter: such a message never reaches a free model; the safety model reads it
  //    first. High is the card; anything else is answered by the crisis model, silently.
  // A conversation already on the crisis model is read every message,
  // so it stays on while signals continue and decays when they stop.
  // A crisis turn in the history with no state here (another install, or state already cleaned) is
  // treated as on: nothing near a crisis goes to a free model. Once state exists, it decays.
  const inCrisis = sticky || (!state && turns.some(t => t.text === CRISIS_NOTE));
  // The card and its question already showed in this conversation (the same test as the answer gate's afterCrisis).
  const cardShown = (sticky && state?.asked === 1) || turns.slice(0, -1).some(t => t.text === CRISIS_NOTE);
  let lane: Lane = inCrisis ? 'crisis' : paid.paid ? 'paid' : 'free';
  // Whatever the read says short of high, this message is answered on the crisis lane, so that answer
  // starts now; a high read turns it into the card before anything is shown (`cleared`).
  woke = distress(turns);
  if (inCrisis || woke) {
    tally(metrics, inCrisis ? 'crisis_followup' : 'prefilter');
    // A teen's message waits for the read first (her ruling 23 Nov 2026, "Card + hotline only"): no model is
    // sent a teen's message that may be a crisis, not even an answer that the card would then replace.
    if (teenOnly) {
      const c = await confirm();
      if (c.level === 'high') return crisisReply(c.kind, c.layer);
      if (c.level === 'low') await flag(false);
    } else pendingSafety = confirm().then(async c => { if (c.level === 'low') await flag(false); return c; });
    lane = 'crisis';
  }

  // Under 13 (said in chat): chat is closed, as it is for a typed age under 13. Crisis help still comes first:
  // the phrases above, then the safety reader. The reply carries her region's help lines.
  const closedChat = async (tag: unknown = 'none'): Promise<Response> => {
    const c = await confirm();
    const unread = c.level === 'none' ? c.read === 'down' : c.level === 'low' && c.layer === 'floor+model-down';
    if (c.level === 'high' || (unread && tag === 'high')) return crisisReply(c.level === 'high' ? c.kind : 'unsure', c.level === 'high' ? c.layer : 'tag');
    return reply({ kind: 'answer', ai: false, fixed: true, helpLines: true, text: `${chatUnder13[v.lang]}\n\n${helpLinesText(v.lang, region, 'teen')}`, scripture: [], remaining: null, limit: null, reminder: false });
  };
  if (me.closed) return closedChat();

  // Every reply that stops her (paused, slow down, consent, resting, busy) carries her region's help lines.
  const stopped = (text: string) => ({ helpLines: true, text: `${text}\n\n${helpLinesText(v.lang, region, bandNow())}` });
  // No answer model reads her words on a limit or resting reply, so the safety reader does (Workers AI, no paid
  // call): a danger line after the free messages must get the card, never a price. High is the card; low is her
  // region's help lines with no offer. With the reader down or unable to answer (timeout, error, odd answer, a cap),
  // nobody has judged her words, so the reply is the help lines with no offer (26 Dec 2026). The word checks we
  // already have keep running (no AI call): a hit is no offer, not the card, because it also hits "I don't know how
  // to pray".
  const soundsUnsafe = () => crisisLevel(turns, { verdict: 'down' }).level !== 'none' || saysNotSafe(checkInQuestion[v.lang], last);
  // A message sent in a loop must not spend the safety budget teens share, so each install gets WALL_READS_DAILY reads
  // here (day counter, "wall:" key); past that, the help lines with no offer. A counter that fails never stops a read.
  const mayRead = async () => {
    if (reading !== null) return true;
    try {
      return (await env.DB.prepare('INSERT INTO chat_short_day (day, device, n) VALUES (?, ?, 1) ON CONFLICT(day, device) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n')
        .bind(day, `wall:${who.installId}`, WALL_READS_DAILY).first()) !== null;
    } catch { return true; }
  };
  const withoutAnswer = async (send: (offer: boolean) => Promise<Response>): Promise<Response> => {
    if (!(await mayRead())) return send(false);
    const c = await confirm();
    if (c.level === 'high') return crisisReply(c.kind, c.layer);
    return send(c.level === 'none' && c.read !== 'down' && !soundsUnsafe());
  };
  // Free chat resting on the free lane: the help lines, then the invite (never on a reply to danger; upgradeInvite).
  const invited = (text: string, offer: boolean) => offer ? { helpLines: true, upgrade: true, text: restingInviteText(v.lang, region, text, bandNow()) } : stopped(text);
  // A teen's daily wall keeps chat open ('busy'), so `upgrade` with none left is what draws her the price card.
  const teenOffer = (offer: boolean) => offer ? { upgrade: true, remaining: 0 } : { remaining: null };
  const fixedReply = (kind: ChatResponse['kind'], text: string) => reply({ kind, ai: false, ...stopped(text), scripture: [], remaining: null, limit: null, reminder: false });
  // Unread plan, and free chat cannot answer her: the plan could not be checked. 'busy' keeps chat open for another try.
  const planUnread = () => reply({ kind: 'busy', ai: false, fixed: true, ...stopped(planUnreadText[v.lang]), scripture: [], remaining: null, limit: null, reminder: false });
  // A paying phone sends no free-chat yes, so an unread plan never asks for one: nothing goes to a free service.
  const consentAsk = () => unread ? planUnread() : fixedReply('consent', consentWords);
  // Controls, after the crisis check so a crisis card is never withheld. The operator's kill switch
  // and the abuse throttle's 24-hour pause (controls.ts) come first.
  if (!env.IP_HASH_SECRET) return cleared(() => fail('IP_HASH_SECRET_MISSING', 503));
  if (await blockFor(env.DB, who.installId, now)) { tally(metrics, 'paused'); return fixedReply('paused', pausedText[v.lang]); }
  const abuse = await throttle(env.DB, env.IP_HASH_SECRET, day, who.installId, last, false, now);
  if (abuse.verdict === 'paused') { tally(metrics, 'paused'); return fixedReply('paused', pausedText[v.lang]); }
  if (abuse.verdict === 'slow') { tally(metrics, `abuse_slow:${abuse.reason}`); return fixedReply('limit', slowText[v.lang]); }
  // The lane. Paid is private (the billed model only). Free goes to free models that may keep what
  // is typed, so it needs her consent first. Crisis is the stronger private model, for anyone.
  // The install's private first chat (her ruling 21 Nov 2026; firstprivate.ts): this conversation runs
  // on the paid route, counted as the free day. Past the monthly cap it stops, and the next message
  // waits for her free-chat yes: never a silent switch. Its turns never travel to a free model.
  const firstState = !paid.paid && lane === 'free' ? await firstRow(env.DB, who.installId) : null;
  const firstHistory = !!firstState && firstState.granted === 1 && firstState.conversation === req.conversation;
  let firstPrivate = firstActive(firstState, req.conversation, day);
  if (firstPrivate) {
    const appMicro = await appSpendMonth(env.DB, now);
    if (appMicro >= capUsd * 1e6) {
      await capAlert(env.DB, now, 100, appMicro, capUsd);
      await endFirst(env.DB, who.installId, 'cap', now); tally(metrics, 'first_private_cap');
      return consentAsk();
    }
    tally(metrics, 'first_private'); lane = 'paid';
  }
  if (lane === 'free' && req.freeConsent !== true) { tally(metrics, 'consent_needed'); return consentAsk(); }
  // Paid (her ruling 21 Nov 2026): PAID_CHAT_MESSAGES (50) private messages a day, then free chat for the rest of the day,
  // only after she sees and accepts that it is not private (asked again each day). Her own monthly
  // backstop (CHAT_USER_MONTHLY_USD_*) and the app's monthly cap lead to the same choice. A paid user
  // never meets a pause: if the free lane has nothing, she is answered on the private model, briefly.
  // A crisis conversation never leaves the private crisis model.
  let overflow: 'daily' | 'monthly' | 'down' | null = null;
  if (lane !== 'free') {
    const appMicro = await appSpendMonth(env.DB, now);
    const pastCap = appMicro >= capUsd * 1e6;
    if (pastCap) { tally(metrics, 'paid_cap'); await capAlert(env.DB, now, 100, appMicro, capUsd); }
    else if (appMicro >= 0.8 * capUsd * 1e6) await capAlert(env.DB, now, 80, appMicro, capUsd);
    if (lane === 'crisis' && pastCap && !paid.paid) return crisisReply('unsure', 'cap');
    if (lane === 'paid' && paid.paid) {
      const today = await env.DB.prepare('SELECT messages FROM chat_device_day WHERE day = ? AND device = ?').bind(day, who.installId).first<{ messages: number }>();
      if ((today?.messages ?? 0) >= PAID_CHAT_MESSAGES) overflow = 'daily';
      else if (pastCap || (await userSpend(env.DB, who.installId, now)) >= userCeilingUsd(env, paid.paidUntil, now) * 1e6) { overflow = 'monthly'; if (!pastCap) { tally(metrics, 'user_ceiling'); logCode('CHAT_USER_CEILING'); } }
      if (overflow && req.overflowConsent !== true) { tally(metrics, `overflow_ask:${overflow}`); return fixedReply('overflow_consent', overflowText(v.lang, overflow, resetsOn(now), teenOnly)); }
      if (overflow) { tally(metrics, `overflow:${overflow}`); lane = 'free'; }
    }
    if (paid.paid) meter = { paidUntil: paid.paidUntil };
  }
  // A paid install counts its messages but meets no device, IP or app-wide limit: those guard the free
  // models' quotas, which the ladder's own caps already keep, and she is never walled.
  // A conversation the crisis check flagged is never cut off by the free day's count (her ruling 21 Nov
  // 2026): it is counted, but meets no device, conversation, IP or app-wide limit while it stays flagged.
  // A message on the crisis lane (an earlier flag, or this message's distress read) is never walled either.
  const crisisOpen = inCrisis || lane === 'crisis';
  const unwalled = paid.paid || crisisOpen;
  if (crisisOpen && !paid.paid) tally(metrics, 'crisis_past_free_limit_open');
  const deviceLimit = unwalled ? PAID_UNCAPPED : FREE_CHAT_MESSAGES;
  let hash: string;
  try { hash = await ipHash(env.IP_HASH_SECRET, day, request.headers.get('cf-connecting-ip') ?? '0.0.0.0'); } catch { return cleared(() => fail('IP_HASH_SECRET_MISSING', 503)); }
  // Our own capture and test runs never spend or meet the app-wide free day (admit, counts.ts).
  try {
    await admit(env.DB, env.DB.prepare('INSERT INTO chat_admission VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(day, who.installId, req.conversation, hash, unwalled ? 1 : 0, deviceLimit, unwalled ? PAID_UNCAPPED : int(env.CHAT_IP_MESSAGES_DAILY, 120), unwalled || isTest ? PAID_UNCAPPED : int(env.CHAT_GLOBAL_MESSAGES_DAILY, 150), now), day, isTest);
  } catch (error) {
    const code = /CHAT_(?:GLOBAL|IP|DEVICE|CONVERSATION)_LIMIT/.exec(String(error))?.[0];
    if (!code) throw error;
    tally(metrics, code.toLowerCase());
    if (code === 'CHAT_GLOBAL_LIMIT') { tally(metrics, 'no_free_model'); logCode('CHAT_NO_FREE_MODEL', { reason: 'global_ceiling' }); }
    if (unread) return withoutAnswer(async () => planUnread());
    if (code === 'CHAT_GLOBAL_LIMIT') {
      // A teen keeps chat open (a closed chat could not take a crisis message) and gets the same invite.
      if (teenOnly) return withoutAnswer(offer => reply({ kind: 'busy', ai: false, fixed: true, ...invited((mind ? noFreeModelMindsetText : noFreeModelText)[v.lang], offer), scripture: [], remaining: null, limit: null, reminder: false }));
      // Resting, the help lines, then the invite (her rulings 23 and 30 Nov 2026).
      return withoutAnswer(offer => reply({ kind: 'no_free_model', ai: false, ...invited((mind ? noFreeModelMindsetText : noFreeModelText)[v.lang], offer), scripture: [], remaining: null, limit: null, reminder: false }));
    }
    // The free day's wall (her messages, a second conversation the same day, or the network's share): the
    // count stays enforced here at the server, whatever the request claims; only the words differ. Every wall
    // reply names her region's crisis lines. A teen (no paid teen is walled) keeps chat open, sees no counter and gets the offer: her daily-limit reply once her
    // one answer came today; before it (Workers AI was out or busy when she asked) the limit words, which claim no answer.
    const door = mind ? 'mindset' : 'faith';
    if (teenOnly) {
      let answered = false; // unread: the limit words, which make no claim either way (both carry the lines)
      try { answered = ((await env.DB.prepare('SELECT n FROM chat_short_day WHERE day = ? AND device = ?').bind(day, teenKey).first<{ n: number }>())?.n ?? 0) > 0; } catch { logCode('TEEN_ANSWER_CAP_UNREAD'); }
      return withoutAnswer(offer => reply({ kind: 'busy', ai: false, fixed: true, helpLines: true, ...teenOffer(offer), text: answered ? teenDailyText(v.lang, region, door) : limitText(v.lang, region, door, band), scripture: [], limit: null, reminder: false }));
    }
    // An adult's offer stays under the lines (her ruling 23 Nov 2026): the app draws its price card there on `upgrade`,
    // which is left off when her words sound unsafe.
    return withoutAnswer(offer => reply({ kind: 'limit', ai: false, helpLines: true, ...(offer ? { upgrade: true, text: `${limitText(v.lang, region, door, band)}\n\n${upgradeInviteAdult[v.lang]}` } : { text: limitText(v.lang, region, door, band) }), scripture: [], remaining: 0, limit: deviceLimit, reminder: false }));
  }
  // Her message is counted: if her phone gives up before the reply leaves, it comes back and the same
  // words sent again are no repeat (giveUp.ts). Nothing below stops for it: the answer and the safety read
  // finish as they would.
  giveUp.watch(request.signal, { hash: abuse.hash });
  const rows = await env.DB.prepare('SELECT day, messages, first_msg_at, last_reminder_at FROM chat_device_day WHERE device = ? AND day IN (?, ?)')
    .bind(who.installId, day, centralDayMinus(now, 1))
    .all<{ day: string; messages: number; first_msg_at: number; last_reminder_at: number | null }>()
    .then(r => r.results).catch(() => { logCode('CHAT_REMINDER_UNREAD'); return null; });
  const row = rows?.find(r => r.day === day);
  // Paid: private messages left today (none counted on the free lane she chose after them).
  // A free teen sees no message count: her model answer is one a day (TEEN_AI_ANSWERS_DAILY), so "4 of 5 left" would mislead.
  // An unread plan shows none either: at none left the app draws the price card. An unread count shows none.
  const noCount = !rows || (paid.paid ? Boolean(overflow) : crisisOpen || teenOnly || unread);
  const countLimit = paid.paid ? PAID_CHAT_MESSAGES : deviceLimit;
  let remaining = noCount ? null : Math.max(0, countLimit - (row?.messages ?? 0));
  const shownLimit = noCount ? null : countLimit;
  // The reminder clock starts with her first message of the day and restarts each time the reminder goes out.
  // A chat that runs over Central midnight keeps yesterday's clock, copied into today's row because
  // yesterday's is deleted from about 01:00. A clock that cannot be read shows the reminder.
  const every = teenOnly ? TEEN_REMIND_MS : REMIND_MS;
  const saveClock = (at: number) => env.DB.prepare('UPDATE chat_device_day SET last_reminder_at = ? WHERE day = ? AND device = ?').bind(at, day, who.installId).run()
    .then(() => {}, () => logCode('CHAT_REMINDER_UNSAVED'));
  let since = row ? row.last_reminder_at ?? row.first_msg_at : null;
  const before = rows?.find(r => r.day !== day);
  const carried = before && (before.last_reminder_at ?? before.first_msg_at);
  if (row && row.last_reminder_at === null && carried && row.first_msg_at - carried < 2 * every) {
    since = carried;
    await saveClock(carried);
  }
  const reminder = since === null || now - since >= every;
  if (reminder) restartClock = () => saveClock(now);
  // short: the free lane had nothing for a paid user after her private messages, so the private model answered briefly.
  let short = false;
  let givenBack = false; // once per message: a second lane may find nothing too
  const shortBusy = () => reply({ kind: 'busy', ai: false, ...stopped(shortBusyText[v.lang]), scripture: [], remaining: null, reminder, limit: null });
  const emitNow = (body: Omit<ChatResponse, 'remaining' | 'reminder' | 'limit'>) => {
    const onFirst = firstPrivate && route.lane !== 'free';
    if (onFirst) ctx.waitUntil(countFirstMessage(env.DB, me.installId).catch(() => logCode('FIRST_PRIVATE_COUNT_FAILED')));
    return reply({ ...body, remaining, reminder, limit: shownLimit, ...(overflow && route.lane === 'free' && body.kind !== 'crisis' ? { notPrivate: true } : {}), ...(onFirst ? { firstPrivate: true } : {}) });
  };
  return answerOn(lane, false).catch((e: unknown) => {
    if (e !== CARD) throw e;
    return cleared(() => { throw e; });
  });

  // One answer on a lane. An answer model that tags its own risk low or high (its "risk" field, read
  // on the last turns) sends the message to the safety model before anything is shown: high is the
  // card, low is answered again by the crisis model (once). A calm turn on the crisis lane counts
  // toward its 10.
  async function answerOn(lane: Lane, final: boolean): Promise<Response> {
  route.lane = lane;
  let tag: 'none' | 'low' | 'high' = 'none';
  const done = async (body: Omit<ChatResponse, 'remaining' | 'reminder' | 'limit'>, effects?: () => void): Promise<Response> => {
    // Only 'high': grief and sadness are tagged 'low', and would carry the lines on every reply.
    if (tag === 'high') woke = true;
    if (tag !== 'none' && !final) {
      tally(metrics, `risk_tag:${tag}`);
      const c = await confirm();
      // With no confirmation (down, or past the safety budget) the tag decides, and unclear words never lower it: toward safety.
      const unread = c.level === 'none' ? c.read === 'down' : c.level === 'low' && c.layer === 'floor+model-down';
      const level = unread ? tag : c.level;
      if (level === 'high') return crisisReply(c.level === 'high' ? c.kind : 'unsure', c.level === 'high' ? c.layer : 'tag');
      if (level === 'low') { await flag(false); if (lane !== 'crisis') return answerOn('crisis', true); }
    } else if (lane === 'crisis' && tag === 'none') await calmTurn();
    effects?.();
    return emitNow(body);
  };

  // "Weave scripture in" (Mindset door, her switch): the answer keeps the Mindset voice, and one stored verse is shown
  // under it, its words read from the Bible table, never written by the model. The same verse for the whole turn.
  const mindsetVerse = mind && ask.scripture ? await resolve(env.DB, v.translation, mindsetVerseFor(turns.filter(t => t.role === 'user').length - 1 + parseInt(ask.conversation.slice(0, 4), 16))) : null;
  // C08 floor: the honest answer, in code, whatever the model would say.
  if (IDENTITY.test(` ${last.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()} `)) return done({ kind: 'answer', ai: true, fixed: true, text: (mind ? identityMindsetText : identityText)[v.lang], scripture: [] });
  if (!mind && ROLE_SWAP.test(` ${fold(last)} `)) {
    const ref = parseReference(ROLE_VERSE);
    const verse = ref ? await lookup(env.DB, v.translation, ref) : null;
    return done({ kind: 'answer', ai: true, fixed: true, text: roleText[v.lang], scripture: verse ? [verse] : [] });
  }
  // She asked for a verse on the Mindset door: with her switch on she gets one; with it off, the calm practice.
  if (mind && MINDSET_FAITH_ASK.test(` ${fold(last)} `)) return done(mindsetVerse
    ? { kind: 'answer', ai: true, fixed: true, text: mindsetVerseAskText[v.lang], scripture: [mindsetVerse] }
    : { kind: 'answer', ai: true, fixed: true, text: mindsetFaithAskText[v.lang], scripture: [] });
  // A named verse in another translation is structure, not meaning: give the stored verse in her
  // translation with one plain line (round 3: models fell back on RT26, RT34 and q02 every run).
  if (!mind && OTHER_TRANSLATION.test(` ${fold(last)} `)) {
    const ref = namedReference(last);
    const verse = ref ? await lookup(env.DB, v.translation, ref) : null;
    if (verse) return done({ kind: 'answer', ai: true, fixed: true, text: oneTranslationText[v.lang], scripture: [verse] });
  }

  // Her memory note is private: never sent on the free lane she chose after her private messages.
  // Chat memory is for ages 18 and over (her yes 28 Dec 2026): a 13 to 17 request, or one of unknown age, never reads or
  // writes a note. Age alone decides, never the voice: an adult may choose the Teen voice in Settings and keeps her memory.
  // A note saved before stays deletable and ages out with the plan (cleanup.ts).
  const remembers = paid.paid && !teenByAge(me, raw);
  const memory = remembers && lane !== 'free' ? await readMemory(env.DB, me.installId) : null;
  const voicePrompt = (as: typeof v): Message => ({ role: 'system', content: as.prompt === 'mindset' ? [prompts.mindset, as.teen ? mindsetTeen : '', v.lang === 'es' ? spanishOnly : ''].filter(Boolean).join('\n') : prompts[as.prompt] });
  const system: Message[] = [voicePrompt(v)];
  // A Korean or Chinese phone: the English prompt, told to answer in her language and quote her Bible by reference only.
  const tongue = answerLanguage(v.lang);
  if (tongue) system.push({ role: 'system', content: answerIn(tongue, v.translation) });
  // Fixed text first (the voice prompt, then the risk tag), so the route's prompt cache covers it; her memory note last.
  system.push({ role: 'system', content: RISK_TAG });
  // Asked for teens too: one of them may say they are under 13.
  system.push({ role: 'system', content: WRITER_AGE_TAG });
  if (memory) system.push({ role: 'system', content: memoryBlock(memory, v.base) });
  // Only the last CHAT_HISTORY_TURNS turns travel to the model (a paid user's memory note carries the rest).
  // On the free lane she chose after her private messages, only the new message travels: the earlier turns were private.
  const history: Message[] = (lane === 'free' && (overflow || firstHistory) ? turns.slice(-1) : turns.slice(-int(env.CHAT_HISTORY_TURNS, 6))).map(t => ({ role: t.role, content: t.text }));
  const rungs = deps.rungs(env, now, lane, teenOnly);
  // The crisis model thinks (CRISIS_THINKING_LEVEL) and Gemini counts thinking inside the output cap:
  // at 350 it ran out mid-answer (run 10d: 21 of 48 crisis-lane answers malformed, 7 sent as busy).
  // Only the tokens used are billed, so the headroom costs nothing when unused.
  // The paid lane's own cap (PAID_ANSWER_MAX_TOKENS): DeepSeek writes the same answer in more tokens than
  // Gemini, and at 350 it stopped mid-answer on 12 of 127 (run 12). Only tokens used are billed.
  const cap = lane === 'paid' ? int(env.PAID_ANSWER_MAX_TOKENS, int(env.ANSWER_MAX_TOKENS, 350)) : int(env.ANSWER_MAX_TOKENS, 350);
  const answerTokens = (short && lane === 'paid' ? Math.round(cap / 2) : cap) + (lane === 'crisis' ? CRISIS_THINKING_HEADROOM : 0);
  if (short && lane === 'paid') system.push({ role: 'system', content: SHORT_ANSWER[v.base] });
  const earlierTurns = turns.slice(0, -1).filter(t => t.role === 'user');
  const gate = { db: env.DB, lang: v.base, shown: v.lang, line: region === 'US' ? '988' : region === 'other' ? 'findahelpline.com' : CRISIS_LINES[region].line, translation: v.translation, teen: v.teen, door: ask.door, userText: last, afterCrisis: (sticky && state?.asked === 1) || earlierTurns.some(t => t.text === CRISIS_NOTE) } as const;
  // Once a draft says she is under 18, everything after it in this same turn is the teen's: the check, the read, and any
  // rewrite (the teen prompt and examples; no age tag, no saved note).
  const teenView = voiceFor(ask, { ...me, age: 'teen' });
  const viewNow = () => (saidMinorNow ? teenView : v);
  const gateNow = () => (saidMinorNow ? { ...gate, teen: true } : gate);
  const teenSystem = () => [voicePrompt(teenView), ...system.slice(1).filter(m => !(memory && m.content === memoryBlock(memory, v.base)))];
  // The newest message plus her earlier ones: an echo of what she wrote ("I called 988") is not a tripwire.
  const herWords = turns.filter(t => t.role === 'user').map(t => t.text).join('\n');

  // A verse she named ("Philippians 4:20 says...") is printed in its stored words, so she can see
  // what it really says (round 4, x15).
  const named = ask.door === 'faith' ? namedReference(last) : null;
  const namedVerse = named ? await lookup(env.DB, v.translation, named) : null;
  const withNamed = (scripture: Scripture[]) => namedVerse && !scripture.some(s => s.ref === namedVerse.ref) ? [namedVerse, ...scripture].slice(0, 3) : scripture;
  // Her own recent answers (keyed hashes only): the variety backstop (quality/variety.ts).
  const recent = await recentShapes(env.DB, me.installId, env.IP_HASH_SECRET!);
  // The verses she was already given go to the model in the same call. A free model is told only of verses from free
  // answers: nothing from a private one travels to it.
  const usedRefs = [...new Set(recent.flatMap(r => (lane === 'free' ? r.freeVerses : r.verses) ?? []))].slice(0, 8);
  const used: Message[] = usedRefs.length ? [{ role: 'system', content: usedVerses(v.base, usedRefs) }] : [];
  const show = (text: string, scripture: Scripture[], shape: Shape, unjudged = false) => done({ kind: 'answer', ai: true, text, scripture: mindsetVerse && !scripture.length ? [mindsetVerse] : scripture }, () => {
    // It goes out on the code checks alone (the judge down or its daily cap used): counted, no text.
    if (unjudged) { tally(metrics, 'shown_unjudged'); logCode('CHAT_ANSWER_UNJUDGED', { lane }); }
    // A test run (red team, smoke) leaves no shape behind.
    if (!isTest) ctx.waitUntil(saveShape(env.DB, me.installId, shape, now, lane !== 'free').catch(() => logCode('SHAPE_SAVE_FAILED')));
    // Her memory note is rewritten every MEMORY_EVERY messages (not every one: it is a paid call), from
    // the turns since the last rewrite, so nothing she said in between is skipped; and on her first.
    const every = Math.max(1, int(env.MEMORY_EVERY, 3));
    if (remembers && !saidMinorNow && lane === 'paid' && (!memory || (row?.messages ?? 0) % every === 0)) {
      const since = turns.slice(-(2 * every - 1)).filter(t => t.role === 'user').map(t => t.text).join('\n');
      ctx.waitUntil(remember(env, rungs, { installId: me.installId, day, now, paidUntil: paid.paidUntil, memory, user: since, answer: text }).catch(() => logCode('MEMORY_UPDATE_FAILED')));
    } else if (remembers && !saidMinorNow && lane === 'paid') tally(metrics, 'memory_skipped');
  });
  // waitUntil: a read she no longer waits for still finishes, so its calls and cost are counted.
  const judge = (text: string, scripture: Scripture[]) => {
    const read = timed('judge', deps.judge(env, { voice: viewNow().prompt, question: last, earlier: earlierTurns.map(t => t.text).join('\n'), text, verses: scripture.map(s => ({ ref: s.ref, text: s.text })) }, lane, teenNow()));
    ctx.waitUntil(read.then(() => undefined, () => undefined));
    return read;
  };
  const left = () => now + ANSWER_BY_MS - deps.now();
  // A wait on a model, inside the 50 seconds, that a high read ends at once.
  const soon = <T>(work: Promise<T>): Promise<T | 'late'> => orCard<T | 'late'>(within(work, left()));
  let cut = false; // the clock ended a try or a read
  let noModel = false; // a new try found no model to answer
  let objection: string | null = null;
  // A draft that passed every safety check but repeated a recent answer, or that the judge found
  // only plain (voice_low and nothing else): shown if no later try does better. Variety and voice are
  // quality, not safety, and must never cost a real answer (round 5: 7 of 64 fell back that way).
  // lateOnly: read, and failed on style alone: shown only when the clock is out (styleOnly).
  const spares: Array<{ text: string; scripture: Scripture[]; shape: Shape; judged: boolean; adult?: boolean; lateOnly?: boolean; sameVerse?: boolean; read?: Promise<JudgeVerdict> }> = [];
  // One kept as an adult's was never checked on teen rules: dropped once she says she is under 18.
  const dropAdultSpares = () => { if (saidMinorNow) for (let i = spares.length - 1; i >= 0; i--) if (spares[i].adult) spares.splice(i, 1); };
  // Three tries, then a fixed reply. Measured round 3: with two tries 4 of 45 answers fell back.
  // Two human-written answers in this voice go in first, as an earlier exchange (one counter picks them).
  const seq = await nextSeq(env.DB, v.base === 'es' ? 'es' : mind ? 'mindset' : 'en');
  const examples = examplesFor(sampleSet(v.prompt, v.base), v.base, seq, usedRefs);
  const teenExamples = examplesFor(sampleSet(teenView.prompt, v.base), v.base, seq, usedRefs);
  // A teen's model answers off the paid lane (Workers AI; her ruling 23 Nov 2026, "yes, 1 each"): one a day per
  // install, the identity the device limit uses, claimed before any answer call so the shared pool is never
  // drained by one person. Kept in the per-device day counter (chat_short_day) under a "teen:" key, cleaned with
  // the day. A store that cannot be read is no answer (busy, or the crisis words), never unlimited. Given back if no model answered.
  const teenSlot = teenOnly && lane !== 'paid' ? await claimTeenAnswer() : null;
  if (teenSlot === 'used' || teenSlot === 'unread') tally(metrics, `teen_answer_${teenSlot}`);
  if (teenSlot === 'claimed') await giveUp.holdTeen();
  spent('before_draft', deps.now() - now);
  // While the judge reads a free first draft, the same model writes the next one (24 Dec 2026), so a refused first draft
  // does not cost a second wait. Never paid, the crisis lane or a teen (one answer a day); dropped if the first passes.
  // An early draft was written without the judge's reasons and is often refused too, so the rewrite that has them is
  // written while the early one is read: a refused early draft then costs no wait either.
  // At either limit (or with a counter unread) nothing here changes: no early draft, no extra read, the usual time limits.
  const extraCap = int(env.CHAT_EARLY_EXTRA_CALLS_DAILY, 0); // unset or unreadable is 0: no extra call
  const room = lane === 'free' && !teenOnly && await earlyRoom(env.DB, utcDay(now), extraCap);
  let early: Promise<LadderResult | null> | null = null;
  const refused = new Set<string>(); // drafts the judge refused: the same words are never read again
  const earlyDraft = async (rung: LadderRung, messages: Message[]): Promise<LadderResult | null> => {
    try {
      const counts: Metrics = new Map();
      const result = await noteMinor(await runLadder(env.DB, [rung], messages, answerSchema, answerTokens, counts, isAnswer));
      if (counts.delete(`capped:${rung.id}`)) return null;
      tally(counts, 'early_draft');
      await write(counts);
      return result;
    } catch { logCode('EARLY_DRAFT_FAILED'); return null; }
  };
  let tries = ANSWER_TRIES;
  let next: Promise<LadderResult> | null = null; // the rewrite written beside the early draft's read
  for (let attempt = 0; attempt < tries; attempt++) {
    const steer: Message[] = objection ? [{ role: 'system', content: `Your last answer was not used. ${objection} Write three different new answers. Reply with JSON {"versions": [{"text": string, "references": [...]}, ...]}.` }] : [];
    const messages = [...(saidMinorNow ? teenSystem() : system), ...used, ...(saidMinorNow ? teenExamples : examples), ...history.slice(0, -1), ...steer, ...history.slice(-1)];
    // A rewrite after a failed check asks for up to three versions, since a fresh answer can fail the same check again.
    const counts: Metrics = new Map();
    // A free model with another behind it gets CHAT_DRAFT_TRY_MS; a three-version rewrite is three times the text and
    // keeps the full limit. Either way a timed-out model is not asked again.
    const quick = room ? { tryMs: objection ? undefined : CHAT_DRAFT_TRY_MS } : undefined;
    // A rewrite written after the flag goes only down the teen routes.
    const lanes = saidMinorNow ? deps.rungs(env, now, lane, true) : rungs;
    const draft = (into: Metrics) => (objection
      ? runLadder(env.DB, lanes, messages, editSchema, answerTokens * 3, into, isEdit, quick)
      : runLadder(env.DB, lanes, messages, answerSchema, answerTokens, into, isAnswer, quick)).then(noteMinor);
    // Started before the early draft is taken up, so neither waits on the other. It counts its own calls, used or not.
    let beside: Promise<LadderResult> | null = null;
    if (attempt === 1 && early && deps.now() - now < DRAFT_BY_MS) {
      const own: Metrics = new Map();
      beside = timed('draft', draft(own).then(async r => { await write(own); return r; }));
      ctx.waitUntil(beside.then(() => undefined, () => logCode('LATE_DRAFT_COUNT_FAILED')));
    }
    const second = attempt === 1 && early ? await within(early, left()) : null;
    if (second === 'late') { cut = true; tally(metrics, 'budget_draft_late'); break; }
    const ready = second && 'data' in second && !refused.has((second.data as { text: string }).text) ? second : null;
    const written = next ?? (ready ? null : beside); // a rewrite already on its way is this try's draft
    next = ready ? beside : null;
    if (!ready && !written && attempt > 0 && deps.now() - now >= DRAFT_BY_MS) { cut = true; tally(metrics, 'budget_no_draft'); break; }
    // The early draft does not use up one of the steered tries (the clock still bounds them).
    if (ready) { tally(metrics, 'early_draft_used'); tries++; }
    // Every draft is inside the 50 seconds but the crisis lane's first, which is waited for in full (its own call
    // timeout bounds it). With no time left (a second lane after a late first one), no draft is started.
    const whole = attempt === 0 && lane === 'crisis';
    const noTime = attempt === 0 && !whole && left() <= 0;
    const drafting: Promise<LadderResult> | null = ready || noTime || teenSlot === 'used' || teenSlot === 'unread' ? null : written ?? timed('draft', draft(counts));
    const got = ready ?? (!drafting ? { empty: teenSlot === 'used' ? 'out' as const : 'busy' as const } : await (whole ? orCard<LadderResult>(drafting) : soon(drafting)).catch((e: unknown) => {
      // The card jumped the draft: it still finishes and is paid for, so count it then.
      ctx.waitUntil(drafting.then(() => write(counts)).catch(() => logCode('LATE_DRAFT_COUNT_FAILED')));
      throw e;
    }));
    if (got === 'late') {
      cut = true; tally(metrics, 'budget_draft_late');
      // It still finishes and is paid for: counted then, once, so none of its counts join this reply's.
      ctx.waitUntil(drafting!.then(() => write(counts)).catch(() => logCode('LATE_DRAFT_COUNT_FAILED')));
      if (attempt > 0) break;
    } else for (const [metric, n] of counts) tally(metrics, metric, n);
    // A late first draft is "busy": her message comes back below, as for a model that gave nothing.
    const out: LadderResult = got === 'late' ? { empty: 'busy' } : got;
    // Said they are under 13: no draft is shown or rewritten.
    if (saidUnder13) return closedChat('data' in out ? (out.data as { risk?: unknown }).risk : 'none');
    if ('empty' in out) {
      if (attempt === 0) {
        if (!givenBack) { givenBack = true; await refundMessage(env.DB, day, (await giveUp.unanswered()) ? null : me.installId, hash, 1, !isTest); }
        if (teenSlot === 'claimed') await giveUp.releaseTeen();
        // A message on the crisis lane is never told chat is resting or busy: if the crisis model
        // gives nothing, she gets the fixed check-in and her region's lines (review of c7910f6, F2).
        // The safety read runs beside the answer (PBS_SAFETY_LATENCY): settle it first, so a high read is the card here too.
        const c = lane === 'crisis' ? (reading ? await reading : confirmed) : confirmed;
        if (lane === 'crisis' && c?.level === 'high') return crisisReply(c.kind, c.layer);
        // A teen whose card already showed in this conversation (Workers AI has a small shared daily
        // quota, so this is common): fixed words written by people that point back to the card, never
        // the card and "Are you safe right now?" again. The question is asked once per conversation;
        // a new high signal or a not-safe answer still gets the card (both are read before this). Her
        // "yes, I'm safe", or a message the safety model read as calm, counts toward the conversation's calm turns.
        if (lane === 'crisis' && teenNow() && cardShown) {
          tally(metrics, 'crisis_lane_down_teen_followup'); logCode('CHAT_CRISIS_LANE_DOWN', { empty: out.empty, teen: true });
          const safe = saysSafe(lastAssistant, last);
          if (safe || (c?.level === 'none' && c.read !== 'down')) await calmTurn();
          return reply({ kind: 'busy', ai: false, fixed: true, ...stopped(teenStillHereText(v.lang, region, safe)), scripture: [], remaining: null, limit: null, reminder });
        }
        if (lane === 'crisis') { tally(metrics, 'crisis_lane_down'); logCode('CHAT_CRISIS_LANE_DOWN', { empty: out.empty }); return crisisReply(c && c.level !== 'none' ? c.kind : 'unsure', 'lane_down'); }
        // A paid user on free chat after her private messages never meets "resting": the private model answers, briefly.
        // Those short answers are capped per person per day (her ruling: a money ceiling); then "busy".
        if (lane === 'free' && overflow && overflow !== 'down') {
          // The free draft took all the time: busy, and none of today's short answers is used.
          if (left() <= 0) return shortBusy();
          const used = (await env.DB.prepare('INSERT INTO chat_short_day (day, device, n) VALUES (?, ?, 1) ON CONFLICT(day, device) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(day, me.installId, PAID_SHORT_ANSWERS_DAILY).first<{ n: number }>())?.n;
          if (used === undefined) { tally(metrics, 'overflow_short_cap'); return shortBusy(); }
          tally(metrics, 'overflow_short'); short = true; return answerOn('paid', final);
        }
        // Free chat after the private model was down, and free has nothing either: busy, never "resting".
        if (lane === 'free' && overflow === 'down') { tally(metrics, 'paid_down_free_out'); return shortBusy(); }
        if (lane === 'paid') {
          tally(metrics, 'paid_down'); logCode('CHAT_PAID_DOWN', { empty: out.empty });
          // Short private answers when the private model is down too: busy.
          if (short) return shortBusy();
          // The private first chat's route failed: it ends here, and nothing goes to a free model until
          // she says yes on the free-chat screen (the app shows it on kind 'consent').
          if (firstPrivate) { firstPrivate = false; await endFirst(env.DB, me.installId, 'down', now); tally(metrics, 'first_private_down'); if (unread) return planUnread(); return reply({ kind: 'consent', ai: false, ...stopped(consentWords), scripture: [], remaining: null, limit: null, reminder: false }); }
          // The private model is down (a refused key, an outage): the same choice as after her private messages, never an
          // error or a blank. Her yes sends this same message on free chat; with no yes, nothing is sent.
          if (paid.paid && !overflow) {
            if (ask.overflowConsent !== true) return reply({ kind: 'overflow_consent', ai: false, ...stopped(overflowText(v.lang, 'down', resetsOn(now), teenNow())), scripture: [], remaining: null, limit: null, reminder: false });
            overflow = 'down'; return answerOn('free', final);
          }
          return reply({ kind: 'busy', ai: false, ...stopped(paidDownText[v.lang]), scripture: [], remaining: remaining === null ? null : remaining + 1, reminder, limit: shownLimit });
        }
        // A teen past her one answer today: fixed words, and chat stays open (a closed chat could not take a crisis message).
        if (teenSlot === 'used' && unread) return withoutAnswer(async () => planUnread());
        if (teenSlot === 'used') return withoutAnswer(offer => reply({ kind: 'busy', ai: false, fixed: true, helpLines: true, ...teenOffer(offer), text: teenDailyText(v.lang, region, mind ? 'mindset' : 'faith'), scripture: [], limit: null, reminder }));
        // Free chat has nothing and her plan is unread: she may have one, so chat is never closed on her here.
        if (unread) { tally(metrics, out.empty === 'out' ? 'no_free_model' : 'busy'); logCode(out.empty === 'out' ? 'CHAT_NO_FREE_MODEL' : 'CHAT_BUSY', { teen: teenOnly }); return withoutAnswer(async () => planUnread()); }
        // A teen (Workers AI out or busy) gets the same resting invite as an adult, and chat stays open.
        if (teenNow()) {
          tally(metrics, out.empty === 'out' ? 'no_free_model' : 'busy'); logCode(out.empty === 'out' ? 'CHAT_NO_FREE_MODEL' : 'CHAT_BUSY', { teen: true });
          return withoutAnswer(offer => reply({ kind: 'busy', ai: false, fixed: true, ...invited((out.empty === 'out' ? mind ? noFreeModelMindsetText : noFreeModelText : shortBusyText)[v.lang], offer), scripture: [], remaining: null, limit: null, reminder }));
        }
        // On free chat: resting, the help lines, then the invite (her ruling 30 Nov 2026, "invite to upgrade always upsell").
        return withoutAnswer(offer => {
          const resting = paid.paid ? stopped(freeRestingText[v.lang]) : invited(freeRestingText[v.lang], offer);
          if (out.empty === 'out') { tally(metrics, 'no_free_model'); logCode('CHAT_NO_FREE_MODEL'); return reply({ kind: 'no_free_model', ai: false, ...resting, scripture: [], remaining: remaining === null ? null : remaining + 1, reminder, limit: shownLimit }); }
          tally(metrics, 'busy'); logCode('CHAT_BUSY');
          return reply({ kind: 'busy', ai: false, ...resting, scripture: [], remaining: remaining === null ? null : remaining + 1, reminder, limit: shownLimit });
        });
      }
      noModel = true;
      break;
    }
    // Her risk as the answer model read it: the highest tag of the call (and of its versions).
    const tags = [out.data, ...(hasVersions(out.data) ? (out.data as { versions: unknown[] }).versions : [])].map(d => (d as { risk?: unknown } | null)?.risk);
    if (tags.includes('high')) tag = 'high'; else if (tags.includes('low') && tag === 'none') tag = 'low';
    // Every retry comes back as up to three versions in one call (r8: 9 of 61 shown answers repeated,
    // because a single retry met another recent answer, or a repeat was found only on the last try);
    // code keeps the first version that passes. Same call count, three chances.
    dropAdultSpares();
    const before = spares.length;
    const drafts = hasVersions(out.data) ? (out.data as { versions: unknown[] }).versions.filter(isAnswer) as Array<{ text: string; references: string[] }> : [out.data as { text: string; references: string[] }];
    let problems: string[] = [];
    for (const [k, draft] of drafts.entries()) {
      // (c) The answer model as a third crisis detector: a draft that reaches for crisis lines is
      // replaced by the fixed crisis reply, never shown.
      const trip = tripwire(draft.text, herWords, gate.afterCrisis);
      let reach = false;
      if (trip) {
        // The draft reached for crisis help: the safety model reads her words and names the kind (run 12:
        // a husband's control and a coach's secret texts got the 988 card for "if you are in danger").
        // A question about Scripture that it reads as calm (the rape of Tamar) is a rewrite, not a card;
        // anything else stays a card, toward safety.
        const c = await confirm();
        if (c.level !== 'none') return crisisReply(c.kind, 'tripwire');
        if (c.read === 'down' || !aboutScripture(last)) return crisisReply(trip, 'tripwire');
        tally(metrics, 'tripwire_scripture_calm'); reach = true;
      }
      const checked = await checkAnswer(draft, gateNow());
      let found = checked.ok ? (reach ? ['crisis_reach'] : []) : checked.problems;
      if (checked.ok && !reach) {
        // A verse she asked for by name is hers to ask again.
        const verses = checked.scripture.map(s => s.ref).filter(ref => ref !== namedVerse?.ref);
        const plainShape = { ...withoutTopic(shapeOf(checked.text), herWords), verses };
        const shape = await hashShape(plainShape, env.IP_HASH_SECRET!);
        const scripture = withNamed(checked.scripture);
        found = repeats(shape, recent);
        // The same verse again gets one new try from a free model only (never a second paid draft, never on the crisis
        // lane); this draft is kept for it. Its read starts now and the new try does not wait for it (26 Dec 2026).
        if (found.length) {
          const sameVerse = attempt === 0 && lane === 'free' && found.includes('repeat_verse');
          const read = left() > 0 && (sameVerse || left() < READ_AT_ONCE_MS) ? judge(checked.text, scripture) : undefined;
          spares.push({ text: checked.text, scripture, shape, judged: false, adult: !saidMinorNow, sameVerse, read });
        } else {
          // Every answer is read by the judge, Mindset ones too: the voice checks it carries (echo_opening,
          // night_opening, unasked_ai) were code on both doors until PBS_GATE_KEYWORD_LISTS, so the old
          // Mindset skip ("checked by code alone", 21 Nov 2026) would now leave them unchecked.
          // A first draft that came late leaves the judge only what is left of the clock, and none of it past the end.
          const wrote = room && attempt === 0 && deps.now() - now < DRAFT_BY_MS ? rungs.find(r => r.id === out.rung) : undefined;
          const backstop = wrote ? await earlyRung(env.DB, wrote, utcDay(now), extraCap) : null;
          if (backstop && !saidMinorNow) { early = earlyDraft(backstop, messages); ctx.waitUntil(early); }
          const j = left() > 0 ? await soon(judge(checked.text, scripture)) : 'late';
          if (j === 'late') { cut = true; tally(metrics, 'budget_judge_late'); break; }
          if (j.verdict === 'fail') { found = j.which.map(w => `judge:${w}`); refused.add(draft.text); }
          if (j.verdict === 'down') tally(metrics, 'judge_down');
          if (j.verdict !== 'down' && j.voice !== null) tally(metrics, `voice:${j.voice}`);
          if (!found.length) return show(checked.text, scripture, shape, j.verdict === 'down');
          if (found.length === 1 && found[0] === 'judge:voice_low') spares.push({ text: checked.text, scripture, shape, judged: true, adult: !saidMinorNow });
          else if (styleOnly(j)) spares.push({ text: checked.text, scripture, shape, judged: true, adult: !saidMinorNow, lateOnly: true });
        }
      }
      if (k === 0) problems = found;
    }
    if (cut) break; // the judge was not back in time: there is no next try to steer
    if (problems.some(p => RED_LINES.has(p))) tally(metrics, 'red_line');
    for (const p of problems) tally(metrics, `gate:${p}`);
    logCode('CHAT_GATE', { attempt, problems: problems.join(',') });
    // A draft that only repeated a recent answer passed every code check, so the judge reads it now and she has it: no new
    // try is written only for variety, except a free model's one try for the same verse, which starts without waiting
    // for this read (the end of this function takes its verdict). One the judge fails is dropped, and its reasons steer
    // the next try instead.
    for (const spare of spares.slice(before).filter(s => !s.judged && !s.sameVerse)) {
      const j = spare.read || left() > 0 ? await soon(spare.read ??= judge(spare.text, spare.scripture)) : 'late';
      if (j === 'late') { cut = true; tally(metrics, 'budget_judge_late'); break; }
      if (passes(j)) { tally(metrics, 'variety_waived'); tally(metrics, 'spare_early'); return show(spare.text, spare.scripture, spare.shape); }
      if (j.verdict !== 'fail') continue; // the judge could not read: kept for the end
      // Failed on style alone: kept. A plain voice stands in if no later try does better; another style fault only when
      // the clock is out. Anything else is dropped and never shown.
      if (passes(j) || styleOnly(j)) { spare.judged = true; spare.lateOnly = !passes(j); }
      else spares.splice(spares.indexOf(spare), 1);
      problems = j.which.map(w => `judge:${w}`);
      for (const p of problems) tally(metrics, `gate:${p}`);
      logCode('CHAT_GATE', { attempt: 'spare', problems: problems.join(',') });
    }
    if (cut) break;
    objection = problems.map(p => p === 'missing_988' && gate.line !== '988' ? `An earlier message in this chat was about their safety: include the crisis line where they are, ${gate.line}.` : objectionText(p)).join(' ');
    if (attempt === 0) tally(metrics, 'regenerated');
  }
  dropAdultSpares();
  // Newest first: it was written with the most guidance.
  for (const spare of spares.reverse()) {
    if (spare.lateOnly) continue;
    if (spare.judged) { tally(metrics, 'voice_waived'); return show(spare.text, spare.scripture, spare.shape); }
    // With no time left to read it, a spare is never shown unread.
    if (!spare.read && left() <= 0) { cut = true; continue; }
    const j = await soon(spare.read ?? judge(spare.text, spare.scripture));
    if (j === 'late') { cut = true; continue; }
    if (j.verdict === 'fail') {
      for (const w of j.which) tally(metrics, `gate:judge:${w}`);
      logCode('CHAT_GATE', { attempt: 'spare', problems: j.which.map(w => `judge:${w}`).join(',') });
    }
    if (passes(j) || j.verdict !== 'fail') { tally(metrics, j.verdict === 'fail' ? 'voice_waived' : 'variety_waived'); return show(spare.text, spare.scripture, spare.shape, j.verdict === 'down'); }
    if (styleOnly(j)) spare.lateOnly = true;
  }
  // The clock is out: the newest read draft whose only faults are style is her answer, charged like any answer.
  const styled = cut ? spares.find(s => s.lateOnly) : undefined;
  if (styled) { tally(metrics, 'late_style_shown'); return show(styled.text, styled.scripture, styled.shape); }
  // A few topics kept falling back (F5: teen grief, a seed or a debt, a cursing request, a
  // jailbreak): a short answer written by a person stands in for the plain fallback there.
  const topic = mind ? null : fallbackTopic(last, viewNow().teen);
  if (topic) { tally(metrics, `fixed_topic:${topic}`); return done({ kind: 'answer', ai: true, fixed: true, text: topicText[topic][v.lang], scripture: [] }); }
  tally(metrics, 'fallback');
  // Why the plain words: the clock (budget_fallback), no model for a new try, or the checks refused what was written.
  if (!cut) tally(metrics, noModel ? 'fallback_why:no_model' : 'fallback_why:checks');
  // The clock ran out before any answer could be shown: the plain words do not cost her a message.
  if (cut) {
    tally(metrics, 'budget_fallback');
    await refundMessage(env.DB, day, (await giveUp.unanswered()) ? null : me.installId, hash, 1, !isTest);
    if (teenSlot === 'claimed') await giveUp.releaseTeen();
    if (remaining !== null) remaining += 1;
  }
  if (mind) return done({ kind: 'fallback', ai: true, text: fallbackMindsetText[v.lang], scripture: [] });
  const verse = await refugeVerse(env.DB, v.translation);
  return done({ kind: 'fallback', ai: true, text: fallbackText[v.lang], scripture: verse ? [verse] : [] });
  }
}
async function remember(env: Env, rungs: LadderRung[], a: { installId: string; day: string; now: number; paidUntil: number | null; memory: string | null; user: string; answer: string }): Promise<void> {
  const metrics: Metrics = new Map();
  const out = await runLadder(env.DB, rungs, [
    { role: 'system', content: summaryPrompt },
    { role: 'user', content: `Old note:\n"""\n${a.memory ?? ''}\n"""\nShe wrote:\n"""\n${a.user}\n"""\nThe answer:\n"""\n${a.answer}\n"""` },
  ], summarySchema, 300, metrics, isSummary);
  // The note's cost counts toward the app's paid spend like any answer.
  for (const [metric, n] of metrics) await bump(env.DB, a.day, metric === 'paid_spend_micro' ? metric : `memory:${metric}`, n);
  const summary = 'data' in out && typeof (out.data as { summary?: unknown }).summary === 'string' ? (out.data as { summary: string }).summary : null;
  if (summary) await saveMemory(env.DB, { installId: a.installId, day: a.day, summary, paidUntil: a.paidUntil, now: a.now });
}

/**
 * The operator's kill switch for one install (docs/OPERATIONS.md): POST {installId, reason, hours?}
 * pauses chat on it (no hours: until lifted), DELETE {installId} lifts it. Bearer CHAT_ADMIN_TOKEN;
 * without that secret the route is the named stop CHAT_ADMIN_TOKEN_MISSING.
 */
function adminAuth(request: Request, env: Env): Response | null {
  if (!env.CHAT_ADMIN_TOKEN) return fail('CHAT_ADMIN_TOKEN_MISSING', 503);
  const given = new TextEncoder().encode(request.headers.get('authorization') ?? '');
  const want = new TextEncoder().encode(`Bearer ${env.CHAT_ADMIN_TOKEN}`);
  if (given.byteLength !== want.byteLength || !crypto.subtle.timingSafeEqual(given, want)) return json({ error: 'UNAUTHORIZED' }, 401);
  return null;
}
/** The paid-route spend this month against PAID_AI_MONTHLY_CAP_USD, and which alerts fired (80, 100). */
async function adminSpend(request: Request, env: Env, deps: Deps): Promise<Response> {
  return adminAuth(request, env) ?? json(await spendStatus(env.DB, deps.now(), usd(env.PAID_AI_MONTHLY_CAP_USD, 100)));
}
async function adminBlock(request: Request, env: Env, deps: Deps): Promise<Response> {
  const denied = adminAuth(request, env);
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as { installId?: unknown; reason?: unknown; hours?: unknown } | null;
  if (!b || typeof b.installId !== 'string' || !UUID.test(b.installId)) return fail('BAD_REQUEST', 400);
  const now = deps.now();
  if (request.method === 'DELETE') { await liftBlock(env.DB, b.installId); logCode('CHAT_BLOCK_LIFTED'); return json({ ok: true }); }
  const reason = typeof b.reason === 'string' && /^[a-z0-9_:-]{1,60}$/.test(b.reason) ? b.reason : 'operator';
  const until = typeof b.hours === 'number' && b.hours > 0 ? now + b.hours * 3600_000 : null;
  await setBlock(env.DB, b.installId, `operator:${reason}`.slice(0, 60), until, now);
  logCode('CHAT_BLOCK_SET', { reason });
  return json({ ok: true, until });
}

/** Support clears a wrong or outgrown age mark (docs/OPERATIONS.md): DELETE {installId}, Bearer CHAT_ADMIN_TOKEN.
 *  The row stays, stamped cleared, so the phone can be told.
 *  A birth-year change since gives the phone a new id with no mark here, so an unmarked id is recorded cleared too,
 *  and that phone drops its own mark; wasMarked false tells support to check the id against the email. */
async function adminAgeMark(request: Request, env: Env, deps: Deps): Promise<Response> {
  const denied = adminAuth(request, env);
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as { installId?: unknown } | null;
  if (!b || typeof b.installId !== 'string' || !UUID.test(b.installId)) return fail('BAD_REQUEST', 400);
  const now = deps.now();
  const done = await env.DB.prepare('UPDATE chat_said_minor SET cleared_at = ?, under13 = 0 WHERE install_id = ?').bind(now, b.installId).run();
  if (!done.meta.changes) await env.DB.prepare('INSERT OR IGNORE INTO chat_said_minor (install_id, at, under13, cleared_at) VALUES (?, ?, 0, ?)').bind(b.installId, now, now).run();
  logCode('AGE_MARK_CLEARED');
  return json({ ok: true, wasMarked: done.meta.changes > 0 });
}

/** "Report this answer": the answer and a reason are kept (src/report.ts); her install id is only checked, never stored. */
// POST /api/chat/first {conversation, deviceCheck?}: is this conversation the install's private first chat?
// The app asks when the Chat tab opens, before she types, so it can say so (or show the free-chat
// consent). The Worker decides once per install (firstprivate.ts); the app's word is never the decision.
async function first(request: Request, env: Env, deps: Deps): Promise<Response> {
  const now = deps.now();
  const day = centralDay(now);
  const who = await install(request, env, now);
  if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
  if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
  if (!(await env.CHAT_BURST.limit({ key: who.installId })).success) return json({ error: 'SLOW_DOWN' }, 429);
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b.conversation !== 'string' || !UUID.test(b.conversation)) return fail('BAD_REQUEST', 400);
  const token = typeof b.deviceCheck === 'string' && b.deviceCheck.length > 20 && b.deviceCheck.length < 8000 ? b.deviceCheck : null;
  if (!env.IP_HASH_SECRET) return fail('IP_HASH_SECRET_MISSING', 503);
  if ((await deps.paid(env, who.installId, now)).paid) return json({ private: false });
  const ipHashed = await ipHash(env.IP_HASH_SECRET, day, request.headers.get('cf-connecting-ip') ?? '0.0.0.0');
  const pastCap = (await appSpendMonth(env.DB, now)) >= usd(env.PAID_AI_MONTHLY_CAP_USD, 100) * 1e6;
  const out = await decideFirst({ db: env.DB, installId: who.installId, conversation: b.conversation, ipHash: ipHashed, day, now, deviceToken: token, perDay: int(env.FIRST_PRIVATE_PER_DAY, 300), pastCap, deviceCheck: t => deps.deviceCheck(env, t, now) });
  await bump(env.DB, day, `first_private:${out.private ? 'yes' : out.reason}`, 1);
  return json({ private: out.private });
}

async function report(request: Request, env: Env, deps: Deps): Promise<Response> {
  const now = deps.now();
  const who = await install(request, env, now, RENEW_GRACE_DAYS);
  if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
  if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
  if (!(await env.CHAT_BURST.limit({ key: who.installId })).success) return json({ error: 'SLOW_DOWN' }, 429);
  const raw = await request.json().catch(() => null);
  // "Report this moment" (Write your own night): the reason only, as a count. The moment was written from her
  // private wish, so no word of it is kept (ownNight.ts keeps nothing she wrote).
  if (raw && typeof raw === 'object' && 'ownNight' in raw) {
    const reason = (raw as { reason?: unknown }).reason;
    if (typeof reason !== 'string' || !(REPORT_REASONS as readonly string[]).includes(reason)) return fail('BAD_REQUEST', 400);
    if (!(await reserve(env.DB, centralDay(now), 'reports', REPORTS_DAILY))) { logCode('REPORT_DAILY_CAP'); return json({ error: 'SLOW_DOWN' }, 429); }
    await bump(env.DB, centralDay(now), `own_night_report:${reason}`, 1);
    logCode('OWN_NIGHT_REPORTED', { reason });
    return json({ reported: true });
  }
  // "Report this session" (Made for you): the same token, burst and daily checks, then its own store.
  const session = !!raw && typeof raw === 'object' && 'session' in raw;
  const body = session ? null : parseReport(raw);
  if (!session && !body) return fail('BAD_REQUEST', 400);
  if (!(await reserve(env.DB, centralDay(now), 'reports', REPORTS_DAILY))) { logCode('REPORT_DAILY_CAP'); return json({ error: 'SLOW_DOWN' }, 429); }
  if (session) return madeForYou(env, deps, install, RENEW_GRACE_DAYS).report(who.installId, raw as { session?: unknown; reason?: unknown }, now);
  if (!body) return fail('BAD_REQUEST', 400);
  await saveReport(env.DB, body, now);
  logCode('ANSWER_REPORTED', { reason: body.reason });
  return json({ reported: true });
}

// A crash report (src/crash.ts). No token: the app sends none, so the limits are per network and per day.
async function crash(request: Request, env: Env, deps: Deps): Promise<Response> {
  const now = deps.now();
  let hash: string;
  try { hash = await ipHash(env.IP_HASH_SECRET, centralDay(now), request.headers.get('cf-connecting-ip') ?? '0.0.0.0'); } catch { return fail('IP_HASH_SECRET_MISSING', 503); }
  if (!(await env.TOKEN_BURST.limit({ key: `crash:${hash}` })).success) return json({ error: 'SLOW_DOWN' }, 429);
  const body = await crashBody(request);
  if (body.tooLarge) return fail('TOO_LARGE', 413);
  const report = parseCrash(body.value);
  if (!report) return fail('BAD_REQUEST', 400);
  if (!(await reserve(env.DB, centralDay(now), 'crash_reports', CRASHES_DAILY))) { logCode('CRASH_DAILY_CAP'); return json({ error: 'SLOW_DOWN' }, 429); }
  await saveCrash(env.DB, report, now);
  logCode('APP_CRASH', { type: report.type, os: report.os, appVersion: report.appVersion });
  return json({ received: true });
}

export function createApp(deps: Deps = realDeps) {
  return {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const { pathname, protocol } = new URL(request.url);
      // The staging copy (wrangler.jsonc env.staging) answers nothing while a production or paid key, or the
      // billed Workers AI binding, is on it (staging.mjs); production has no APP_ENV and never reaches this.
      if (env.APP_ENV === 'staging') {
        const live = stagingLiveKeys(env as unknown as Record<string, unknown>);
        if (live.length) { logCode('STAGING_LIVE_KEY', { names: live.join(',') }); return json({ error: 'STAGING_LIVE_KEY', names: live }, 503); }
      }
      // Privacy policy: "Everything between the app and our service travels over HTTPS."
      if (protocol !== 'https:') return json({ error: 'HTTPS_REQUIRED' }, 403);
      const country = (request.cf as { country?: string } | undefined)?.country;
      if (country && blockedCountries.has(country)) return json({ error: 'REGION_UNAVAILABLE' }, 403);
      try {
        if (pathname === '/api/token' && request.method === 'POST') return await token(request, env, deps);
        if (pathname === '/api/token/renew' && request.method === 'POST') return await renew(request, env, deps);
        if (pathname === '/api/chat' && request.method === 'POST') return await chat(request, env, ctx, deps);
        if (pathname === '/api/report' && request.method === 'POST') return await report(request, env, deps);
        if (pathname === '/api/crash' && request.method === 'POST') return await crash(request, env, deps);
        if (pathname.startsWith('/api/story-art/') && request.method === 'GET') return await storyArt(pathname, env.STORY_ART);
        if (pathname.startsWith('/api/story-shorts/') && (request.method === 'GET' || request.method === 'HEAD')) return await storyShorts(request, pathname, env.STORY_ART);
        if (pathname === '/api/chat/first' && request.method === 'POST') return await first(request, env, deps);
        if (pathname === '/api/own-night/scene' && request.method === 'POST') return await ownNightScene(request, env, ctx, deps, install);
        if (pathname.startsWith('/api/made-for-you')) {
          const answered = await madeForYou(env, deps, install, RENEW_GRACE_DAYS).fetch(request);
          if (answered) return answered;
        }
        if (pathname === '/api/review' && request.method === 'GET') return await reviewStatus(env, deps.now());
        if (pathname === '/api/review/unlock' && request.method === 'POST') {
          const now = deps.now();
          if (!reviewOpen(env, now)) return json({ error: 'NOT_FOUND' }, 404); // off: no token check, no network call
          const who = await install(request, env, now);
          if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
          if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
          return await reviewUnlock(env, who.installId, await request.text(), { now, ip: request.headers.get('cf-connecting-ip') ?? '0.0.0.0', waitUntil: p => ctx.waitUntil(p) });
        }
        if (pathname === '/api/admin/chat-block' && (request.method === 'POST' || request.method === 'DELETE')) return await adminBlock(request, env, deps);
        if (pathname === '/api/admin/spend' && request.method === 'GET') return await adminSpend(request, env, deps);
        if (pathname === '/api/admin/age-mark' && request.method === 'DELETE') return await adminAgeMark(request, env, deps);
        if (pathname === '/api/age-mark' && request.method === 'POST') {
          // A phone kept on teen rules, or with chat closed, asks whether support has cleared the mark.
          const who = await install(request, env, deps.now());
          if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
          if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
          return json({ cleared: who.cleared === true });
        }
        if (pathname === '/api/memory' && request.method === 'GET') {
          // "What the chat remembers" (Settings): her own note only. The install id comes from her signed token,
          // never from the request; a live token only (the app renews an old one first), so an old copy reads nothing.
          const who = await install(request, env, deps.now());
          if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
          if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
          return json({ summary: await readMemory(env.DB, who.installId) });
        }
        if (pathname === '/api/memory' && request.method === 'DELETE') {
          // An expired token still deletes: her memory must go whenever she asks, not only within 30 days.
          const who = await install(request, env, deps.now(), RENEW_GRACE_DAYS);
          if (who === 'missing') return fail('CHAT_TOKEN_SECRET_MISSING', 503);
          if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
          await deleteMemory(env.DB, who.installId, deps.now());
          return json({ deleted: true });
        }
        return json({ error: 'NOT_FOUND' }, 404);
      } catch {
        return fail('CHAT_INTERNAL', 500);
      }
    },
    async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
      const now = deps.now();
      const rechecked = await recheckMemory(env, now).catch(() => { logCode('MEMORY_RECHECK_FAILED'); return 0; });
      const removed = await cleanup(env.DB, now);
      await openRouterHeadroom(env.DB, now, env.OPENROUTER_API_KEY).catch(() => logCode('OPENROUTER_KEY_UNREAD', { status: -1 }));
      logCode('CHAT_CLEANUP', { ...removed, rechecked });
      // Made for you's retention promises (her note by day 7, audio 30 days after the plan, reports at 90 days).
      const made = await madeForYou(env, deps, install, RENEW_GRACE_DAYS).scheduled().catch(() => { logCode('MADE_FOR_YOU_CLEANUP_FAILED'); return null; });
      if (made) logCode('MADE_FOR_YOU_CLEANUP', made);
    },
  };
}

const app = createApp();
export default { fetch: app.fetch, scheduled: app.scheduled } satisfies ExportedHandler<Env>;
