// Chat time each day: the seconds the chat screen was open and in front today, on this phone only. A day is the
// phone's own calendar day. A clock moved back gives no new time; a count that cannot be read is treated as used up.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../model';

export const CHAT_TIME_KEY = 'peace-be-still-chat-time';
export const TICK_MS = 5000;
export type Used = { day: string; seconds: number };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAhead = (day: string, today: string) => Math.round((Date.parse(day) - Date.parse(today)) / DAY_MS);

/** The count as it stands today. A saved day later than today (the clock was moved back, or she flew west) is still
 *  in use, so it keeps its count; one more than two days later means the clock was wildly wrong, and is brought back
 *  to today so that "tomorrow" comes. */
export function onDay(saved: Used | null, today: string): Used {
  if (!saved || today > saved.day) return { day: today, seconds: 0 };
  return daysAhead(saved.day, today) > 2 ? { day: today, seconds: saved.seconds } : saved;
}

export const timeUsedUp = (used: Used, minutes: number) => used.seconds >= minutes * 60;

async function read(today: string): Promise<Used | null> {
  const text = await AsyncStorage.getItem(CHAT_TIME_KEY);
  if (text === null) return null;
  try {
    const { day, seconds } = JSON.parse(text) as Used;
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(seconds) && seconds >= 0) return { day, seconds };
  } catch { /* spoiled: below */ }
  // Spoiled: today's time counts as used, and tomorrow starts clean.
  const spent = { day: today, seconds: DAY_MS / 1000 };
  await AsyncStorage.setItem(CHAT_TIME_KEY, JSON.stringify(spent));
  return spent;
}

/** Counts while `open` (the chat is on screen) and the app is in front; with no limit it keeps nothing. */
export function useChatTime(minutes: number | undefined, open: boolean): { ready: boolean; usedUp: boolean } {
  const [state, setState] = useState<{ minutes: number; usedUp: boolean } | null>(null);
  const [front, setFront] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  // The count in memory, so a phone that cannot write it still counts while the app is open.
  const held = useRef<Used | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setFront(next === 'active'));
    return () => sub.remove();
  }, []);
  const counting = open && front;
  useEffect(() => {
    if (!minutes) return;
    let live = true;
    let last = Date.now();
    let loaded = false;
    // Adds the time since the last look, when this is counting and there is time left.
    const look = (add: boolean) => {
      const now = Date.now();
      const passed = Math.min(Math.max(0, now - last), TICK_MS * 2) / 1000;
      last = now;
      let used = onDay(held.current, dayKey(new Date(now)));
      if (add && passed > 0 && !timeUsedUp(used, minutes)) used = { day: used.day, seconds: used.seconds + passed };
      if (used.day !== held.current?.day || used.seconds !== held.current.seconds) {
        held.current = used;
        void AsyncStorage.setItem(CHAT_TIME_KEY, JSON.stringify(used)).catch(() => undefined);
      }
      if (live) setState({ minutes, usedUp: timeUsedUp(used, minutes) });
    };
    read(dayKey(new Date())).then(saved => {
      if (!live) return;
      const mine = held.current;
      if (!mine || (saved && (saved.day > mine.day || (saved.day === mine.day && saved.seconds > mine.seconds)))) held.current = saved;
      loaded = true;
      last = Date.now();
      look(false);
    }).catch(() => { if (live) setState({ minutes, usedUp: true }); });
    const timer = setInterval(() => { if (loaded) look(counting); }, TICK_MS);
    return () => {
      clearInterval(timer);
      live = false;
      // Leaving the chat, or the app, still counts the seconds since the last tick.
      if (loaded && counting) look(true);
    };
  }, [minutes, counting]);
  if (!minutes) return { ready: true, usedUp: false };
  return { ready: state?.minutes === minutes, usedUp: state?.minutes === minutes && state.usedUp };
}
