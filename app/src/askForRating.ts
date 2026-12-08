import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';
import { clock, inSmallHours } from './clock';
import type { Age } from './model';
import type { Track } from './player/library';
import { askForRating, isWhisperedSleepTrack, ratingState, type RatingResult } from './ratingPrompt';

/** Thin native wrapper around expo-store-review (src/ratingPrompt.ts holds all gating rules). */
// Two opens close together share one check, so the 90-day cooldown claim cannot race.
let inFlight: Promise<RatingResult> | undefined;

export function askForRatingOnOpen(age: Age | null): Promise<RatingResult> {
  if (Platform.OS === 'web') return Promise.resolve('unavailable');
  return (inFlight ??= (async () => {
    try {
      const now = clock.now();
      return await askForRating(
        { state: ratingState(AsyncStorage), sheet: StoreReview, age, smallHours: inSmallHours(now) },
        now,
      );
    } catch {
      return 'failed' as const;
    } finally {
      inFlight = undefined;
    }
  })());
}

/** Recorded on first app open, so the prompt never fires on first launch. */
export async function noteAppOpened(): Promise<void> {
  try {
    await ratingState(AsyncStorage).recordFirstOpen(clock.now());
  } catch {}
}

/** Recorded when a whispered sleep session plays to completion. */
export async function noteTrackFinished(track: Pick<Track, 'kind' | 'journey'>): Promise<void> {
  if (!isWhisperedSleepTrack(track)) return;
  try {
    await ratingState(AsyncStorage).recordSleepSessionCompleted(clock.now());
  } catch {}
}
