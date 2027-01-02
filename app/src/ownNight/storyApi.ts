// The story's two calls, both to POST /api/own-night/scene with form 'story': write one from her hope, and read her
// edited words for crisis before they are kept or recorded. Nothing else leaves the phone. A reply that is not one of
// the known shapes is "not written" (busy), never a story and never "clear".
import { authorizedPost } from '../chat/api';
import type { Age } from '../model';
import { previewCrisisText } from '../madeForYou/crisis';
import { ChatError } from '../net';
import { isOwnNightPreview } from './api';
import { fullStory, type StoryCheckRequest, type StoryReply, type StoryRequest } from './contract';
import { STORY_TEXT_MAX, STORY_WAIT_MS, WHO_MAX, WISH_MAX } from './limits';
import samples from './storySamples.json';

export type StoryResult = StoryReply | { kind: 'unavailable'; reason: 'offline' | 'locked' };
export type StoryInput = Omit<StoryRequest, 'form' | 'door'>;
export type StoryCheckInput = Omit<StoryCheckRequest, 'form' | 'door'>;

const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const unsure = { kind: 'unavailable', reason: 'busy' } as const;

/** `asked` says which answer was wanted: a write never takes 'clear', a check never takes a story. */
export function readStoryReply(body: unknown, asked: 'write' | 'check'): StoryResult {
  const b = (body ?? {}) as Record<string, unknown>;
  if (asked === 'write' && b.kind === 'story' && text(b.story) && (b.story as string).length <= STORY_TEXT_MAX) return { kind: 'story', story: (b.story as string).trim(), remaining: typeof b.remaining === 'number' ? b.remaining : 0 };
  if (asked === 'check' && b.kind === 'clear') return { kind: 'clear' };
  if (b.kind === 'crisis' && text(b.text) && ['selfharm', 'abuse', 'child_abuse', 'medical'].includes(b.crisis as string)) return { kind: 'crisis', crisis: b.crisis as 'selfharm', text: b.text as string };
  if (b.kind === 'refused' && ['other', 'health', 'died'].includes(b.why as string)) return { kind: 'refused', why: b.why as 'other' };
  if (b.kind === 'paused' && text(b.text)) return { kind: 'paused', text: b.text as string };
  if (b.kind === 'unavailable' && (b.reason === 'cap' || b.reason === 'limit')) return { kind: 'unavailable', reason: b.reason };
  return unsure;
}

async function send(age: Age | null, body: StoryRequest | StoryCheckRequest, asked: 'write' | 'check', fetcher: typeof fetch): Promise<StoryResult> {
  if (age !== 'adult') return { kind: 'unavailable', reason: 'locked' };
  let res: Response;
  try {
    res = await authorizedPost(age, '/own-night/scene', body, fetcher, STORY_WAIT_MS);
  } catch (error) {
    if (error instanceof ChatError && error.message === 'closed') return { kind: 'unavailable', reason: 'locked' };
    // Waited too long is "not written"; only a call that never went is "you are offline".
    return error instanceof ChatError && error.message === 'timeout' ? unsure : { kind: 'unavailable', reason: 'offline' };
  }
  if (res.status === 402 || res.status === 403) return { kind: 'unavailable', reason: 'locked' };
  if (!res.ok) return unsure;
  return readStoryReply(await res.json().catch(() => null), asked);
}

export async function writeStory(age: Age | null, input: StoryInput, fetcher: typeof fetch = fetch): Promise<StoryResult> {
  const wish = input.wish.trim();
  const who = input.who?.trim() ?? '';
  if (!wish || wish.length > WISH_MAX || who.length > WHO_MAX) return unsure;
  return send(age, { form: 'story', door: 'mindset', wish, ...(who ? { who } : {}), lang: input.lang, ...(input.region ? { region: input.region } : {}) }, 'write', fetcher);
}

export async function checkStory(age: Age | null, input: StoryCheckInput, fetcher: typeof fetch = fetch): Promise<StoryResult> {
  const words = input.text.trim();
  if (!words || words.length > STORY_TEXT_MAX) return unsure;
  return send(age, { form: 'story', door: 'mindset', text: words, lang: input.lang, ...(input.region ? { region: input.region } : {}) }, 'check', fetcher);
}

/** The web preview's stand-in (?state=crisis|refused|health|died|busy|limit|cap|offline): fixed TEST replies. */
export const previewStoryText = (lang: 'en' | 'es') => fullStory(lang, samples.job[lang]);
export function previewStory(state: string | undefined) {
  const failed = (lang: 'en' | 'es'): StoryResult | undefined => {
    if (state === 'crisis') return { kind: 'crisis', crisis: 'selfharm', text: previewCrisisText[lang] };
    if (state === 'refused') return { kind: 'refused', why: 'other' };
    if (state === 'health' || state === 'died') return { kind: 'refused', why: state };
    if (state === 'busy' || state === 'limit' || state === 'cap' || state === 'offline') return { kind: 'unavailable', reason: state };
    return undefined;
  };
  return {
    write: async (_age: Age | null, input: StoryInput): Promise<StoryResult> => failed(input.lang) ?? { kind: 'story', story: previewStoryText(input.lang), remaining: 45 },
    check: async (_age: Age | null, input: StoryCheckInput): Promise<StoryResult> => failed(input.lang) ?? { kind: 'clear' },
  };
}
export { isOwnNightPreview };
