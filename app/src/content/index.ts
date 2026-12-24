// Stories and Morning Word declarations as the app serves them: which telling a person reads, what her age band
// may see, which story is today's, every past one, and the declarations behind each topic.
import { contentLanguage } from '../i18n';
import type { Age, JourneyId, Language } from '../model';
import raw from './library.json';
import type { DawnWord, Declaration, Library, MomentLine, Story, Telling } from './types';

export type { Block, DawnWord, Declaration, MomentLine, Story, Telling } from './types';

const library = raw as unknown as Library;
export const topics = library.topics;
export type Topic = string;

/** Spanish readers get Mi Refugio's Spanish tellings; Hush Harbor gets its church voice; everyone else (Bible Chat & Stories too) the plain telling. */
export function tellingFor(language: Language, journey: JourneyId | undefined): Telling {
  if (language === 'es') return 'mi-refugio';
  return journey === 'hush-harbor' ? 'hush-harbor' : 'plain';
}

/**
 * QUALITY.md S10, from each story's own content tags: under 13 sees only stories with violence mild at most and
 * nothing sexual; 13 to 17 sees no strong violence; adults see the whole shelf.
 */
export function fitsAge(story: Story, age: Age | null): boolean {
  if (age === 'adult') return true;
  if (age === 'teen') return story.violence !== 'strong';
  return story.violence !== 'strong' && story.sexual === 'none';
}

export function shelf(telling: Telling, age: Age | null): Story[] {
  return library.stories[telling].filter(story => fitsAge(story, age));
}

const EPOCH = Date.UTC(2026, 0, 1);
/** Whole days since 1 Jan 2026 on the phone's calendar (no daylight-saving drift). */
export function dayNumber(date: Date): number {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / 86_400_000);
}
const at = <T>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];

/** Days that have their own story, every year, by month-day on the phone's own calendar. The ids are the same in all three tellings. */
const FEAST_STORIES: Record<string, string> = {
  '12-24': 'core-025-shepherds',
  '12-25': 'core-050-wise-men',
};

/** Easter Sunday of a year, as `month-day`. The date moves, so it is worked out: the Gregorian computus
 * (Meeus, Jones and Butcher), https://en.wikipedia.org/wiki/Date_of_Easter#Anonymous_Gregorian_algorithm */
export function easterDay(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return `${Math.floor(n / 31)}-${(n % 31) + 1}`;
}

/** Today's story: the day's own story when it has one on this person's shelf, else the shelf in order, one a day, round and round. */
export function storyFor(list: readonly Story[], date: Date): Story | undefined {
  if (!list.length) return undefined;
  const day = `${date.getMonth() + 1}-${date.getDate()}`;
  const feast = day === easterDay(date.getFullYear()) ? 'core-059-he-is-risen' : FEAST_STORIES[day];
  return list.find(story => story.id === feast) ?? at(list, dayNumber(date));
}

/** Every past story, newest first, each once, with the last day it was today's story. Today's own story is not repeated. */
export function pastStories(list: readonly Story[], date: Date): { story: Story; date: Date }[] {
  const seen = new Set([storyFor(list, date)?.id]);
  const past: { story: Story; date: Date }[] = [];
  // Two rounds of the shelf: a story whose turn fell on a day with its own story was last shown a round earlier.
  for (let back = 1; back <= 2 * list.length && past.length < list.length - 1; back++) {
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() - back);
    const story = storyFor(list, day)!;
    if (seen.has(story.id)) continue;
    seen.add(story.id);
    past.push({ story, date: day });
  }
  return past;
}

export function declarations(language: Language): readonly Declaration[] {
  return library.declarations[contentLanguage(language)];
}

/** The free daily declaration follows the day of the year; with a paid topic chosen, it comes from that topic. */
export function dailyDeclaration(language: Language, date: Date, topic?: Topic): Declaration {
  const all = declarations(language);
  const chosen = topic ? all.filter(item => item.topic === topic) : [];
  if (chosen.length) return at(chosen, dayNumber(date));
  const start = new Date(date.getFullYear(), 0, 1);
  const dayOfYear = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(start.getFullYear(), 0, 1)) / 86_400_000) + 1;
  return all.find(item => item.day === dayOfYear) ?? at(all, dayOfYear - 1);
}

/** One "For when…" moment's lines, in order (src/moments.ts). Free; the same for every age band. */
export function momentLines(moment: string, language: Language): readonly MomentLine[] {
  return library.moments[contentLanguage(language)].filter(line => line.moment === moment);
}

export function byTopic(language: Language, topic: Topic): Declaration[] {
  return declarations(language).filter(item => item.topic === topic);
}

/** The 새벽기도 journey's mornings, in day order. */
export function dawnWords(): readonly DawnWord[] {
  return library.dawn;
}

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Today's morning of the 새벽기도 journey. Day 1 is the calendar day she picked the journey (`start`, local
 * YYYY-MM-DD); each calendar day after is the next (dayNumber, so a clock change never skips or repeats a day).
 * After the last day the mornings start again from day 1 (`round` 2, 3...). A start in the future (the phone's
 * clock moved back) or unreadable counts as today. Undefined only when no morning passed the content gate.
 */
export function dawnFor(start: string | undefined, now: Date, list: readonly DawnWord[] = library.dawn): { word: DawnWord; day: number; round: number } | undefined {
  if (!list.length) return undefined;
  const match = start ? DAY_KEY.exec(start) : null;
  const begun = match ? dayNumber(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : NaN;
  const since = Number.isFinite(begun) ? Math.max(0, dayNumber(now) - begun) : 0;
  return { word: list[since % list.length], day: (since % list.length) + 1, round: Math.floor(since / list.length) + 1 };
}
