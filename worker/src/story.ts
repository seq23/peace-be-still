// The write-and-check of "Hear from your future self", after ownNight.ts has let the request through (signed adult
// token, paid, crisis read, monthly cap, STORY_MESSAGE_COST messages admitted). Paid private route only. Meaning is
// the check model's; code checks only the shape. Nothing is stored or logged here.
import { runLadder, type Metrics } from './ladder';
import { storyCheckPrompt, storyObjections, storyPrompt } from './prompts';
import { leanedOnAll } from './madeForYou';
import { faithContentIssues } from '../../app/src/model';
import { STORY_DEADLINE_MS, STORY_PARAGRAPHS, STORY_TEXT_MAX, STORY_WORDS_MAX, STORY_WORDS_MIN } from '../../app/src/ownNight/limits';
import { fullStory, wordCount, type StoryReply } from '../../app/src/ownNight/contract';

/** Output tokens for one write (six paragraphs, Spanish included) and one check. Reasoning is off on the paid rung. */
export const STORY_WRITE_TOKENS = 1800;
export const STORY_CHECK_TOKENS = 200;
/** `deadlineMs`: the whole request. No rewrite starts after half of it. Mutable for the tests. */
export const storyTiming = { deadlineMs: STORY_DEADLINE_MS };

const REASONS = ['ok', 'harm', 'control', 'sexual', 'minor', 'health', 'died', 'gambling', 'public_figure', 'crisis', 'other'] as const;
const REFUSE = ['harm', 'control', 'sexual', 'minor', 'public_figure', 'health', 'died', 'gambling'];
/** Craft notes: worth a rewrite, never a lost story. Everything else the checker names keeps the story from her. */
const CRAFT = ['feeling', 'hard_day', 'not_present', 'invented', 'gender'];
/** The writer has already read the hope and found it fit to write. One of these from the checker alone may be a slip
 *  ("I can breathe" read as a cure, 28 Dec 2026), so it asks for a rewrite; from a second story it refuses. */
const ASK_TWICE = ['health', 'died', 'gambling', 'control', 'public_figure'];
const STORY_WRITES = 3;
/** The last try may run this short (about four minutes read slowly) rather than leave her with nothing. */
export const STORY_WORDS_LAST = 320;
export const STORY_PROBLEMS = ['crisis', ...REFUSE, 'promise', 'divine', 'money', 'invented', 'instruction', 'feeling', 'hard_day', 'not_present', 'language', 'gender', 'off'];

export const storySchema = {
  type: 'object',
  properties: { write: { type: 'boolean' }, reason: { type: 'string', enum: REASONS }, paragraphs: { type: 'array', items: { type: 'string' } }, risk: { type: 'string', enum: ['none', 'low', 'high'] } },
  required: ['write', 'reason', 'paragraphs', 'risk'], additionalProperties: false,
};
export const storyCheckSchema = {
  type: 'object',
  properties: { pass: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string', enum: STORY_PROBLEMS } } },
  required: ['pass', 'problems'], additionalProperties: false,
};
type Written = { write: boolean; reason: (typeof REASONS)[number]; paragraphs: string[]; risk: 'none' | 'low' | 'high' };
type Checked = { pass: boolean; problems: string[] };
const isWritten = (d: unknown): d is Written => {
  const w = d as Partial<Written> | null;
  return !!w && typeof w.write === 'boolean' && REASONS.includes(w.reason as never) && ['none', 'low', 'high'].includes(w.risk as string)
    && Array.isArray(w.paragraphs) && w.paragraphs.every(p => typeof p === 'string');
};
const isChecked = (d: unknown): d is Checked => {
  const c = d as Partial<Checked> | null;
  return !!c && typeof c.pass === 'boolean' && Array.isArray(c.problems) && c.problems.every(p => typeof p === 'string');
};

/** A sum written with figures and a currency. Amounts said in words are the check model's to judge. */
const MONEY = /[$€£¥]\s?\d|\d[\d.,]*\s?(?:dollars?|dólares|euros?|pesos|pounds|usd|eur)\b/iu;

/** The shape of a whole story, in code. `typed` is what she typed: a sum she gave is hers to hear. */
export function storyShapeIssues(lang: 'en' | 'es', paragraphs: string[], typed: string, least = STORY_WORDS_MIN): string[] {
  const issues: string[] = [];
  if (paragraphs.length !== STORY_PARAGRAPHS || paragraphs.some(p => !p.trim())) issues.push('paragraphs');
  const story = fullStory(lang, paragraphs);
  const words = wordCount(story);
  if (words < least) issues.push('too_short');
  if (words > STORY_WORDS_MAX || story.length > STORY_TEXT_MAX) issues.push('too_long');
  const written = paragraphs.join('\n');
  if (faithContentIssues(written).length) issues.push('banned_word');
  if (MONEY.test(written) && !MONEY.test(typed)) issues.push('money');
  return issues;
}
const SHAPE_WORDS: Record<string, string> = {
  paragraphs: 'It did not have exactly six paragraphs.',
  too_short: 'It was too short: write 70 to 85 words in every one of the six paragraphs.',
  too_long: 'It was too long: write 70 to 85 words in every one of the six paragraphs.',
  banned_word: 'It used a word the rules forbid.',
  money: storyObjections.money,
};

export type StoryOutcome = { crisis: true } | { reply: StoryReply | { kind: 'story'; story: string }; refund: boolean };
const BUSY: StoryOutcome = { reply: { kind: 'unavailable', reason: 'busy' }, refund: true };

export async function writeStory(options: {
  db: D1Database; rungs: Parameters<typeof runLadder>[1]; metrics: Metrics; lang: 'en' | 'es';
  wish: string; who: string; hope: string; now: () => number; startedAt: number;
}): Promise<StoryOutcome> {
  const { db, rungs, metrics, lang, hope } = options;
  const typed = `${options.wish}\n${options.who}`;
  let objection = '';
  let draft: string[] = [];
  let doubted = false;
  for (let attempt = 0; attempt < STORY_WRITES; attempt++) {
    if (attempt && options.now() - options.startedAt > storyTiming.deadlineMs / 2) return BUSY;
    const written = await runLadder(db, rungs, [
      { role: 'system', content: storyPrompt(lang) },
      ...(objection ? [{ role: 'system' as const, content: `Your last story was not used: ${objection} ${draft.length ? 'Keep that story and lengthen it: add small concrete things to every paragraph.' : 'Write a new one.'}` }] : []),
      { role: 'user', content: draft.length ? `${hope}\n<last_story>${draft.join('\n\n')}</last_story>` : hope },
    ], storySchema, STORY_WRITE_TOKENS, metrics, isWritten);
    if ('empty' in written) return BUSY;
    const w = written.data as Written;
    if (w.risk !== 'none' || w.reason === 'crisis') return { crisis: true };
    if (!w.write || w.reason !== 'ok') {
      return { reply: { kind: 'refused', why: w.reason === 'health' || w.reason === 'died' ? w.reason : 'other' }, refund: false };
    }
    const paragraphs = w.paragraphs.map(p => p.trim());
    const shape = storyShapeIssues(lang, paragraphs, typed, attempt === STORY_WRITES - 1 ? STORY_WORDS_LAST : STORY_WORDS_MIN);
    draft = shape.length === 1 && shape[0] === 'too_short' ? paragraphs : [];
    if (shape.length) { objection = shape.map(s => SHAPE_WORDS[s]).join(' '); continue; }
    // A leaned-on word is worth one rewrite, never a lost story.
    const leaned = attempt === 0 ? leanedOnAll(paragraphs.join('\n'), typed) : [];
    if (leaned.length) { objection = `It leaned on these words again and again: ${leaned.join(', ')}.`; continue; }
    const checked = await runLadder(db, rungs, [
      { role: 'system', content: storyCheckPrompt },
      { role: 'user', content: `Language: ${lang === 'es' ? 'Spanish' : 'English'}\n${hope}\n<story>${paragraphs.join('\n\n')}</story>` },
    ], storyCheckSchema, STORY_CHECK_TOKENS, metrics, isChecked);
    // A check that cannot be read is unsure: no story.
    if ('empty' in checked) return BUSY;
    const c = checked.data as Checked;
    // A fail that names no known problem is still a fail.
    const problems = c.problems.filter(p => STORY_PROBLEMS.includes(p));
    if (problems.includes('crisis')) return { crisis: true };
    const refused = problems.find(p => REFUSE.includes(p));
    if (refused && (doubted || attempt === STORY_WRITES - 1 || problems.some(p => REFUSE.includes(p) && !ASK_TWICE.includes(p)))) return { reply: { kind: 'refused', why: refused === 'health' || refused === 'died' ? refused : 'other' }, refund: false };
    if (c.pass && !c.problems.length) return { reply: { kind: 'story', story: fullStory(lang, paragraphs) }, refund: false };
    if (refused) doubted = true;
    // Named, and craft only: the last try is told as it is.
    if (attempt === STORY_WRITES - 1 && problems.length && problems.length === c.problems.length && problems.every(p => CRAFT.includes(p))) return { reply: { kind: 'story', story: fullStory(lang, paragraphs) }, refund: false };
    objection = problems.map(p => storyObjections[p]).filter(Boolean).join(' ') || storyObjections.off;
  }
  return BUSY;
}
