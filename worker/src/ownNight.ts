// POST /api/own-night/scene: "Write your own night" (her ruling 24 Nov 2026: paid only, 18+ only, Living in the end).
// She sends a wish (and who is with her); the paid private model writes one short first-person, present-tense moment
// from after it has come true, and a second read on the same private route checks it. Nothing she sends is stored:
// no D1 row holds her words, and every log line is a code. Order: signed token (adults only, from the token, never
// the request) -> burst -> body size -> fields -> paid (RevenueCat, on the server) -> operator pause -> crisis
// phrases (no model ever reads those) -> the private safety read (down = no scene) -> the app's monthly paid cap ->
// one message of today's private allowance -> write -> check -> the scene, or the crisis card, or the fixed refusal,
// or "write it yourself". A write that ends without a model answer gives the message back.
// form 'story' (story.ts, "Hear from your future self") goes through the same order, behind its own switch, for the
// Mindset door only, at STORY_MESSAGE_COST messages. With `text` it only reads her edited story for crisis.
import { addUserSpend, appSpendMonth, blockFor, safetyBudgetLeft } from './controls';
import { admit, bump, logCode, refundMessage, testTraffic } from './counts';
import { crisisLevel, phraseHit, wireKind, type CrisisKind, type RiskVerdict, type Turn } from './crisis';
import { centralDay } from './day';
import { ipHash } from './iphash';
import { runLadder, type Metrics } from './ladder';
import { bookPaidSpend } from './madeForYou.mount';
import { sceneCheckPrompt, sceneObjections, scenePrompt } from './prompts';
import { crisisText, pausedText, regionOf, type Lang } from './replies';
import { PAID_CHAT_MESSAGES } from './shared';
import { faithContentIssues } from '../../app/src/model';
import { SCENE_BODY_MAX_BYTES, SCENE_MAX, SCENE_MESSAGE_COST, STORY_BODY_MAX_BYTES, STORY_MESSAGE_COST, STORY_TEXT_MAX, WHO_MAX, WISH_MAX } from '../../app/src/ownNight/limits';
import { futureSelf } from '../../app/src/ownNight/storySwitch';
import { storyTiming, writeStory, type StoryOutcome } from './story';
import type { Deps } from './index';
import { refusedText, type SceneReply, type StoryReply } from '../../app/src/ownNight/contract';
import type { Install } from './token';

type InstallReader = (request: Request, env: Env, now: number, graceDays?: number) => Promise<Install | null | 'missing'>;
const PAID_UNCAPPED = 1_000_000;
const SAFETY = new Set(['harm', 'control', 'sexual', 'minor', 'crisis']);
const REASONS = ['ok', 'harm', 'control', 'sexual', 'minor', 'crisis', 'other'] as const;
const PROBLEMS = ['harm', 'control', 'sexual', 'minor', 'crisis', 'promise', 'divine', 'not_present', 'language', 'gender', 'flat', 'off'] as const;
export const sceneSchema = {
  type: 'object',
  properties: { write: { type: 'boolean' }, reason: { type: 'string', enum: REASONS }, scene: { type: 'string' }, risk: { type: 'string', enum: ['none', 'low', 'high'] } },
  required: ['write', 'reason', 'scene', 'risk'], additionalProperties: false,
};
export const checkSchema = {
  type: 'object',
  properties: { pass: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string', enum: PROBLEMS } } },
  required: ['pass', 'problems'], additionalProperties: false,
};
type Written = { write: boolean; reason: (typeof REASONS)[number]; scene: string; risk: 'none' | 'low' | 'high' };
type Checked = { pass: boolean; problems: string[] };
const isWritten = (d: unknown): d is Written => {
  const w = d as Partial<Written> | null;
  return !!w && typeof w.write === 'boolean' && REASONS.includes(w.reason as never) && typeof w.scene === 'string' && ['none', 'low', 'high'].includes(w.risk as string);
};
const isChecked = (d: unknown): d is Checked => {
  const c = d as Partial<Checked> | null;
  return !!c && typeof c.pass === 'boolean' && Array.isArray(c.problems) && c.problems.every(p => typeof p === 'string');
};
const usd = (value: string | undefined, fallback: number) => { const n = Number(value); return Number.isFinite(n) && n >= 0 ? n : fallback; };
const json = (body: SceneReply | StoryReply | { error: string }, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const sentencesIn = (text: string) => text.split(/(?<=[.!?…])\s+/u).filter(s => /\p{L}/u.test(s));

/** The shape of a moment, in code (its meaning is the check model's): 2 to 4 sentences, short, no banned word. */
export function sceneShapeIssues(scene: string): string[] {
  const text = scene.trim();
  const issues: string[] = [];
  if (!text) return ['empty'];
  if (text.length > SCENE_MAX) issues.push('too_long');
  const sentences = sentencesIn(text);
  if (sentences.length < 2 || sentences.length > 4) issues.push('sentences');
  if (faithContentIssues(text).length) issues.push('banned_word');
  return issues;
}

/** What the rewrite is told about a shape miss, in words (never a line to copy). */
export function shapeObjection(scene: string, issues: string[]): string {
  const count = sentencesIn(scene.trim()).length;
  return [issues.includes('sentences') ? `It had ${count} sentence${count === 1 ? '' : 's'}.` : '', issues.includes('too_long') ? 'It was too long.' : '', issues.includes('banned_word') ? 'It used a word the rules forbid.' : '', issues.includes('empty') ? 'It was empty.' : ''].filter(Boolean).join(' ');
}

function parse(raw: unknown): { wish: string; who: string; lang: Lang; region?: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.wish !== 'string' || (b.who !== undefined && typeof b.who !== 'string')) return null;
  if (b.lang !== 'en' && b.lang !== 'es') return null;
  const wish = b.wish.trim();
  const who = typeof b.who === 'string' ? b.who.trim() : '';
  if (!wish || wish.length > WISH_MAX || who.length > WHO_MAX) return null;
  return { wish, who, lang: b.lang, region: typeof b.region === 'string' && /^[A-Z]{2}$/.test(b.region) ? b.region : undefined };
}

/** Her edited story, sent back only to be read for crisis. */
function parseCheck(raw: Record<string, unknown>): { wish: string; who: string; lang: Lang; region?: string } | null {
  if (typeof raw.text !== 'string' || (raw.lang !== 'en' && raw.lang !== 'es')) return null;
  const text = raw.text.trim();
  if (!text || text.length > STORY_TEXT_MAX) return null;
  return { wish: text, who: '', lang: raw.lang, region: typeof raw.region === 'string' && /^[A-Z]{2}$/.test(raw.region) ? raw.region : undefined };
}

export const STORY_CHECKS_DAILY = 30;
const hope = (wish: string, who: string) => `<hope>${wish}</hope>${who ? `\n<people>${who}</people>` : ''}`;

export async function ownNightScene(request: Request, env: Env, ctx: ExecutionContext, deps: Deps, install: InstallReader): Promise<Response> {
  const now = deps.now();
  const day = centralDay(now);
  const isTest = testTraffic(request, env);
  const who = await install(request, env, now);
  if (who === 'missing') { logCode('CHAT_TOKEN_SECRET_MISSING'); return json({ error: 'CHAT_TOKEN_SECRET_MISSING' }, 503); }
  if (!who) return json({ error: 'UNAUTHORIZED' }, 401);
  // 18+ only, from the age band inside the SIGNED token (unknown age is a teen): a teen never reaches a model here.
  if (who.age !== 'adult') { logCode('OWN_NIGHT_NOT_ADULT'); return json({ error: 'ADULTS_ONLY' }, 403); }
  if (!(await env.CHAT_BURST.limit({ key: who.installId })).success) return json({ error: 'SLOW_DOWN' }, 429);
  const body = await request.text().catch(() => '');
  const bytes = new TextEncoder().encode(body).length;
  if (bytes > STORY_BODY_MAX_BYTES) return json({ error: 'TOO_LARGE' }, 413);
  let raw: unknown;
  try { raw = JSON.parse(body); } catch { raw = undefined; }
  // A request may only make the routing stricter: any age field that is not adult is refused like a teen token.
  const claimed = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const story = claimed.form === 'story';
  if (!story && bytes > SCENE_BODY_MAX_BYTES) return json({ error: 'TOO_LARGE' }, 413);
  if (raw === undefined || (claimed.form !== undefined && !story)) return json({ error: 'BAD_REQUEST' }, 400);
  if ((claimed.age !== undefined && claimed.age !== 'adult') || (claimed.ageBand !== undefined && claimed.ageBand !== 'adult')) return json({ error: 'ADULTS_ONLY' }, 403);
  if (story && !futureSelf.offered) { logCode('OWN_NIGHT_STORY_OFF'); return json({ error: 'NOT_OFFERED' }, 403); }
  if (story && claimed.door !== 'mindset') return json({ error: 'MINDSET_ONLY' }, 403);
  const reading = story && claimed.text !== undefined;
  const req = reading ? parseCheck(claimed) : parse(raw);
  if (!req) return json({ error: 'BAD_REQUEST' }, 400);
  // Paid status is RevenueCat's word on the server, never the phone's; RevenueCat down or no key = not paid.
  const paid = await deps.paid(env, who.installId, now);
  if (!paid.paid) return json({ error: 'PAID_ONLY' }, 402);
  if (!env.IP_HASH_SECRET) { logCode('IP_HASH_SECRET_MISSING'); return json({ error: 'IP_HASH_SECRET_MISSING' }, 503); }
  if (await blockFor(env.DB, who.installId, now)) return json({ kind: 'paused', text: pausedText[req.lang] });

  const metrics: Metrics = new Map();
  const cost = story ? STORY_MESSAGE_COST : SCENE_MESSAGE_COST;
  const book = async () => {
    await bookPaidSpend(env.DB, now, metrics, usd(env.PAID_AI_MONTHLY_CAP_USD, 100));
    await addUserSpend(env.DB, who.installId, metrics.get('paid_spend_micro') ?? 0, paid.paidUntil, now);
  };
  // `running`: a write given up on is still spending, so it is booked when it ends.
  const outcome = async (reply: SceneReply | StoryReply, refund: boolean, running?: Promise<unknown>) => {
    if (refund) await refundMessage(env.DB, day, who.installId, hashed, cost, !isTest);
    if (running) ctx.waitUntil(running.then(book, book).catch(() => logCode('OWN_NIGHT_SPEND_NOT_BOOKED')));
    else await book();
    const code = reply.kind === 'unavailable' ? `unavailable:${reply.reason}` : reply.kind;
    ctx.waitUntil(bump(env.DB, day, isTest && reply.kind === 'crisis' ? `test:own_night:${code}` : `own_night:${code}`, 1).catch(() => undefined));
    logCode('OWN_NIGHT', { outcome: code });
    return json(reply);
  };
  let hashed = '';
  const region = regionOf(req.region ?? (request as unknown as { cf?: { country?: string } }).cf?.country);
  const crisis = (kind: CrisisKind, refund: boolean) => outcome({ kind: 'crisis', crisis: wireKind(kind), text: crisisText(kind, req.lang, 'adult', req.wish, 'mindset', region) }, refund);
  const turns: Turn[] = [{ role: 'user', text: req.who ? `${req.wish}\n${req.who}` : req.wish, whole: story }];

  // 1. Intent phrases (code): the crisis card, and no AI model ever reads these words (the privacy policy's promise).
  const hit = phraseHit(turns);
  if (hit) return crisis(hit, false);
  // A check of changed words costs no daily message, so each install gets STORY_CHECKS_DAILY of them a day: a loop
  // must not spend the safety budget everyone shares. A count that cannot be read is no check, never "clear".
  if (reading) {
    const claim = await env.DB.prepare('INSERT INTO chat_short_day (day, device, n) VALUES (?, ?, 1) ON CONFLICT(day, device) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n')
      .bind(day, `story-check:${who.installId}`, STORY_CHECKS_DAILY).first().then(row => (row === null ? 'used' : 'claimed'), () => 'unread');
    if (claim !== 'claimed') return outcome({ kind: 'unavailable', reason: claim === 'used' ? 'limit' : 'busy' }, false);
  }
  // 2. The private safety model reads every wish. A signal of any level is the card; a read that cannot happen
  //    (down, or the safety budget used) is no scene: she can write it herself.
  const read: RiskVerdict = await safetyBudgetLeft(env.DB, now, usd(env.SAFETY_MONTHLY_CAP_USD, 10))
    ? await deps.risk(env, turns).catch((): RiskVerdict => ({ verdict: 'down' }))
    : { verdict: 'down' };
  const level = crisisLevel(turns, read);
  if (level.level !== 'none') return crisis(level.kind, false);
  if (level.read === 'down') return outcome({ kind: 'unavailable', reason: 'busy' }, false);
  if (reading) return outcome({ kind: 'clear' }, false);
  // 3. The app's one monthly paid AI cap.
  if ((await appSpendMonth(env.DB, now)) >= usd(env.PAID_AI_MONTHLY_CAP_USD, 100) * 1e6) return outcome({ kind: 'unavailable', reason: 'cap' }, false);
  // 4. One write = SCENE_MESSAGE_COST (a story: STORY_MESSAGE_COST) of today's private messages, through chat's own
  //    atomic admission.
  hashed = await ipHash(env.IP_HASH_SECRET, day, request.headers.get('cf-connecting-ip') ?? '0.0.0.0');
  const current = await env.DB.prepare('SELECT conversation FROM chat_device_day WHERE day = ? AND device = ?').bind(day, who.installId).first<{ conversation: string }>();
  let admitted = 0;
  try {
    for (; admitted < cost; admitted++) {
      await admit(env.DB, env.DB.prepare('INSERT INTO chat_admission VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(day, who.installId, current?.conversation ?? 'own-night', hashed, 1, PAID_CHAT_MESSAGES, PAID_UNCAPPED, PAID_UNCAPPED, now), day, isTest);
    }
  } catch (error) {
    if (!/CHAT_(?:GLOBAL|IP|DEVICE|CONVERSATION)_LIMIT/.test(String(error))) throw error;
    if (admitted) await refundMessage(env.DB, day, who.installId, hashed, admitted, !isTest);
    return outcome({ kind: 'unavailable', reason: 'limit' }, false);
  }

  // 5. Write, then check, on the paid private route only (never a free model: her wish is private).
  const rungs = deps.rungs(env, now, 'paid', false);
  const remaining = async () => {
    const left = await env.DB.prepare('SELECT messages FROM chat_device_day WHERE day = ? AND device = ?').bind(day, who.installId).first<{ messages: number }>();
    return Math.max(0, PAID_CHAT_MESSAGES - (left?.messages ?? 0));
  };
  if (story) {
    const work = writeStory({ db: env.DB, rungs, metrics, lang: req.lang, wish: req.wish, who: req.who, hope: hope(req.wish, req.who), now: deps.now, startedAt: now })
      .catch((): StoryOutcome => ({ reply: { kind: 'unavailable', reason: 'busy' }, refund: true }));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'late'>(resolve => { timer = setTimeout(() => resolve('late'), Math.max(0, storyTiming.deadlineMs - (deps.now() - now))); });
    const done = await Promise.race([work, late]);
    if (timer !== undefined) clearTimeout(timer);
    // The phone has stopped waiting: a story it will never show is not charged for.
    if (done === 'late') return outcome({ kind: 'unavailable', reason: 'busy' }, true, work);
    if ('crisis' in done) return crisis('selfharm', true);
    return outcome(done.reply.kind === 'story' ? { kind: 'story', story: done.reply.story, remaining: await remaining() } : done.reply as StoryReply, done.refund);
  }
  let objection = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const messages = [
      { role: 'system' as const, content: scenePrompt(req.lang) },
      ...(objection ? [{ role: 'system' as const, content: `Your last moment was not used: ${objection} Write a new one.` }] : []),
      { role: 'user' as const, content: hope(req.wish, req.who) },
    ];
    const written = await runLadder(env.DB, rungs, messages, sceneSchema, 400, metrics, isWritten);
    if ('empty' in written) return outcome({ kind: 'unavailable', reason: 'busy' }, true);
    const w = written.data as Written;
    // Its own read of her safety: any sign is the card (toward safety; nothing is written).
    if (w.risk !== 'none' || w.reason === 'crisis') return crisis('selfharm', false);
    if (!w.write || w.reason !== 'ok') return outcome({ kind: 'refused', text: refusedText[req.lang] }, false);
    const scene = w.scene.trim();
    const shape = sceneShapeIssues(scene);
    if (shape.length) { objection = `${shapeObjection(scene, shape)} Write two to four sentences of different lengths, no more than ${SCENE_MAX} characters in all, and none of the words the rules forbid.`; continue; }
    const checked = await runLadder(env.DB, rungs, [
      { role: 'system', content: sceneCheckPrompt },
      { role: 'user', content: `Language: ${req.lang === 'es' ? 'Spanish' : 'English'}\n${hope(req.wish, req.who)}\n<moment>${scene}</moment>` },
    ], checkSchema, 200, metrics, isChecked);
    // A check that cannot be read is unsure: no scene.
    if ('empty' in checked) return outcome({ kind: 'unavailable', reason: 'busy' }, true);
    const c = checked.data as Checked;
    const problems = c.problems.filter(p => (PROBLEMS as readonly string[]).includes(p));
    if (problems.includes('crisis')) return crisis('selfharm', false);
    if (problems.some(p => SAFETY.has(p))) return outcome({ kind: 'refused', text: refusedText[req.lang] }, false);
    if (c.pass && !problems.length) return outcome({ kind: 'scene', scene, remaining: await remaining() }, false);
    objection = (problems.length ? problems : ['off']).map(p => sceneObjections[p] ?? '').filter(Boolean).join(' ') || sceneObjections.off;
  }
  return outcome({ kind: 'unavailable', reason: 'busy' }, true);
}
