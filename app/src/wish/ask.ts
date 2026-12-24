// Screen one, "What do you hope for?", follows the journey choice once: on a first run, on the Mindset door,
// never in the small hours. Held in memory only, so an app closed there is never asked again (Today has a quiet
// way to add one).
import { inSmallHours } from '../clock';
import type { Door } from '../model';

export const wishAsk = { pending: false };

export const asksForWish = (door: Door, firstRun: boolean, now: Date) => firstRun && door === 'mindset' && !inSmallHours(now);
