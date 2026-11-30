// The "For when…" moments of the God's Word door (her ask 29 Nov 2026: "for when you've lost someone" but no other
// life scenarios"). One screen, driven by this list: grief (21 Nov 2026) is one entry. Each moment's lines are in
// content/moments (through the content gate); its words are `moment.<id>.*` in every app language. The Mindset door
// never sees them (app/moment/[id].tsx redirects; Today lists them on the faith door only).
import type { Track } from './player/library';

export const MOMENT_IDS = ['grief', 'anxious', 'night', 'sick', 'lonely', 'family', 'money', 'waiting', 'forgive'] as const;
export type MomentId = (typeof MOMENT_IDS)[number];

export type Moment = {
  id: MomentId;
  /** The crisis line card (the phone's region picks the line), for the moments that can touch harm. */
  help: boolean;
  /** Whispered Psalm Nights that fit it, by psalm. Shown only once published; none published, no shelf. */
  psalms: readonly number[];
};

export const MOMENTS: readonly Moment[] = [
  { id: 'grief', help: true, psalms: [] }, // its own grief nights (journey: grief) are its shelf
  { id: 'anxious', help: true, psalms: [56, 62, 131, 46] },
  { id: 'night', help: true, psalms: [4, 91, 121, 3, 139, 63] },
  { id: 'sick', help: true, psalms: [61] },
  { id: 'lonely', help: true, psalms: [27, 42] },
  { id: 'family', help: true, psalms: [] },
  { id: 'money', help: false, psalms: [23] },
  { id: 'waiting', help: false, psalms: [130, 27, 40, 62] },
  { id: 'forgive', help: false, psalms: [103, 32] },
];

export function momentById(id: unknown): Moment | undefined {
  return MOMENTS.find(moment => moment.id === id);
}

/** The psalm a Psalm Night whispers (its scriptureRef, "PSA 4:1-8"), or null for any other track. */
function psalmOf(track: Track): number | null {
  const ref = track.kind === 'psalm-night' && !track.journey ? track.scriptureRef?.match(/^PSA (\d+)/) : null;
  return ref ? Number(ref[1]) : null;
}

/** The nights that sit on a moment's shelf, in the moment's own order (before the published filter). */
export function momentNights(moment: Moment, tracks: readonly Track[]): Track[] {
  if (moment.id === 'grief') return tracks.filter(track => track.kind === 'psalm-night' && track.journey === 'grief');
  return moment.psalms.flatMap(psalm => tracks.filter(track => psalmOf(track) === psalm));
}
