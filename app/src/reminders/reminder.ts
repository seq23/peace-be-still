// The daily reminder: at most ONE local notification a day, only after the person has said yes. Local only: no push
// server, no token, nothing leaves the phone. This file is the logic; index.tsx wires it to the phone and screens.
//
// One rule keeps it to one a day: every sync clears the whole schedule first, then (if on and allowed) books the
// single daily reminder under one fixed id. The one exception she can turn on herself: up to three 3-6-9 reminders,
// which then stand in for the daily one, so it is never more than three. Reopening the app, a reinstall leaving an old entry behind, a new time
// or a new time zone all go through the same clear-then-book, so nothing can stack.

export const REMINDER_KEY = 'peace-be-still-reminder';
export const REMINDER_ID = 'pbs-daily-reminder';
const DAY = 86_400_000;
/** "Not now" on our own pre-ask: we don't offer again for at least this long. */
export const ASK_AGAIN_MS = 7 * DAY;
/**
 * The default time follows the journey: Morning Word is a morning practice (7:00 AM); 새벽기도 is the dawn prayer
 * (5:00 AM, the hour Korean churches meet); every other journey leads to the night session, so its reminder is early
 * evening (8:30 PM), before bedtime, never at it. A time the person picks replaces the default.
 */
export type ReminderKind = 'dawn' | 'morning' | 'evening';
export const DEFAULT_TIMES: Record<ReminderKind, { hour: number; minute: number }> = {
  dawn: { hour: 5, minute: 0 }, morning: { hour: 7, minute: 0 }, evening: { hour: 20, minute: 30 },
};
export const reminderKind = (journey?: string | null): ReminderKind =>
  journey === 'saebyeok' ? 'dawn' : journey === 'morning-word' || journey === 'morning-word-mindset' ? 'morning' : 'evening';

export type Permission = 'granted' | 'denied' | 'undetermined';

export type ReminderState = {
  on: boolean;
  /** The time the person picked; unset means the journey's default. */
  hour?: number;
  minute?: number;
  /** The first finished session (a night played to the end, or the day's declaration said). Before it, no offer. */
  firstValueAt?: number;
  /** When "Not now" was tapped on our pre-ask. */
  notNowAt?: number;
  /** The phone said no. We never ask the phone again; Settings shows how to turn it on there. */
  osDenied?: boolean;
  /** Which 3-6-9 reminders she turned on (morning, midday, night); unset when none. */
  parts369?: boolean[];
  /** Her 3-6-9 switches while she is on the God's Word door, where 3-6-9 does not exist: back when she returns. */
  kept369?: boolean[];
};

export const initialReminder: ReminderState = { on: false };

/** The time the reminder rings: the person's pick, else the journey's default. */
export const timeOf = (state: ReminderState, kind: ReminderKind) =>
  state.hour !== undefined && state.minute !== undefined ? { hour: state.hour, minute: state.minute } : DEFAULT_TIMES[kind];

/** What the reminder says, and which journey kind it belongs to (that sets the default time). */
export type ReminderContent = { title: string; body: string; body369: string; kind: ReminderKind;
  /** True on the Mindset door only: the one place 3-6-9 exists and has its switches. */
  may369: boolean };

export const IDS_369 = ['pbs-369-morning', 'pbs-369-midday', 'pbs-369-night'] as const;
export const TIMES_369 = [{ hour: 8, minute: 0 }, { hour: 12, minute: 30 }, { hour: 21, minute: 0 }] as const;
export const has369 = (state: ReminderState) => !!state.parts369?.some(Boolean);

/** What the app needs from the phone's notification system (expo-notifications on a phone; a fake in tests). */
export type NotificationsApi = {
  getPermission(): Promise<Permission>;
  /** Shows the phone's own prompt. Called only from turnOn, which only a tap reaches. */
  requestPermission(): Promise<Permission>;
  cancelAll(): Promise<void>;
  scheduleDaily(id: string, content: Omit<ReminderContent, 'may369'>, hour: number, minute: number): Promise<void>;
};

const isTime = (hour: unknown, minute: unknown) =>
  Number.isInteger(hour) && Number.isInteger(minute) && (hour as number) >= 0 && (hour as number) < 24 && (minute as number) >= 0 && (minute as number) < 60;

const CLOCK_LOCALE: Record<string, string> = { es: 'es-MX', ko: 'ko-KR', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' };
/** The time as the phone shows it in the app's language (8:30 PM, 8:30 p.m., 오전 5:00, 上午5:00). */
export const formatTime = (time: { hour: number; minute: number }, locale: string) =>
  new Intl.DateTimeFormat(CLOCK_LOCALE[locale] ?? 'en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 0, 1, time.hour, time.minute));

/** Reads what was saved; anything unreadable falls back to off at the default time. */
export function parseReminder(raw: unknown): ReminderState {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<ReminderState>;
  const time = isTime(saved.hour, saved.minute) ? { hour: saved.hour!, minute: saved.minute! } : {};
  const at = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
  return {
    on: saved.on === true,
    ...time,
    ...(at(saved.firstValueAt) !== undefined && { firstValueAt: at(saved.firstValueAt) }),
    ...(at(saved.notNowAt) !== undefined && { notNowAt: at(saved.notNowAt) }),
    ...(saved.osDenied === true && { osDenied: true }),
    ...(Array.isArray(saved.parts369) && saved.parts369.some(on => on === true) && { parts369: IDS_369.map((_, i) => saved.parts369![i] === true) }),
    ...(Array.isArray(saved.kept369) && saved.kept369.some(on => on === true) && { kept369: IDS_369.map((_, i) => saved.kept369![i] === true) }),
  };
}

/** Our calm pre-ask shows only after first value, never while it is on or the phone said no, and not within 7 days of "Not now". */
export function shouldOffer(state: ReminderState, now = Date.now()): boolean {
  if (state.on || has369(state) || state.osDenied || state.firstValueAt === undefined) return false;
  return state.notNowAt === undefined || now - state.notNowAt >= ASK_AGAIN_MS;
}

export const markFirstValue = (state: ReminderState, now = Date.now()): ReminderState =>
  state.firstValueAt === undefined ? { ...state, firstValueAt: now } : state;

export const notNow = (state: ReminderState, now = Date.now()): ReminderState => ({ ...state, notNowAt: now });

/** A time from the phone's picker; anything out of range is ignored. */
export const withTime = (state: ReminderState, hour: number, minute: number): ReminderState =>
  isTime(hour, minute) ? { ...state, hour, minute } : state;

/** Books what the state asks for on a cleared schedule; throws when the phone cannot. */
async function book(api: NotificationsApi, state: ReminderState, content: ReminderContent): Promise<ReminderState> {
  await api.cancelAll();
  if (!content.may369 && state.parts369) state = { ...state, parts369: undefined, kept369: state.parts369 };
  if (content.may369 && state.kept369) state = { ...state, parts369: state.parts369 ?? state.kept369, kept369: undefined };
  if (!state.on && !has369(state)) return state;
  const permission = await api.getPermission();
  if (permission !== 'granted') {
    return { ...state, on: false, ...(state.parts369 && { parts369: undefined }), ...(permission === 'denied' && { osDenied: true }) };
  }
  const words = { title: content.title, kind: content.kind };
  if (has369(state)) {
    for (const [i, id] of IDS_369.entries()) {
      if (state.parts369![i]) await api.scheduleDaily(id, { ...words, body: content.body369, body369: content.body369 }, TIMES_369[i].hour, TIMES_369[i].minute);
    }
  } else {
    const { hour, minute } = timeOf(state, content.kind);
    await api.scheduleDaily(REMINDER_ID, { ...words, body: content.body, body369: content.body369 }, hour, minute);
  }
  return { ...state, osDenied: undefined };
}

/**
 * Makes the phone's schedule match the state: clear everything, then book the one reminder (or her 3-6-9 ones) if on
 * and the phone allows it. Never prompts. If the phone has since said no, the state turns off and remembers that.
 * A failing notification system never crashes the app: the state comes back unchanged and the error is logged.
 */
export async function sync(api: NotificationsApi, state: ReminderState, content: ReminderContent): Promise<ReminderState> {
  try {
    return await book(api, state, content);
  } catch (error) {
    console.warn('Daily reminder could not be updated', error);
    return state;
  }
}

/** A switch turned off: if the phone cannot clear them, it still says on, because they may still ring. */
async function stop(api: NotificationsApi, state: ReminderState, next: ReminderState, content: ReminderContent): Promise<ReminderState> {
  try {
    return await book(api, next, content);
  } catch (error) {
    console.warn('Reminder could not be turned off', error);
    return state;
  }
}

/**
 * One 3-6-9 reminder on or off, from a tap. Turning one on may ask the phone; one that cannot be booked stays off,
 * so the switch never says on when nothing will ring.
 */
export async function set369(api: NotificationsApi, state: ReminderState, content: ReminderContent, part: number, on: boolean): Promise<ReminderState> {
  const parts = IDS_369.map((_, i) => (i === part ? on : !!state.parts369?.[i]));
  const next = { ...state, parts369: parts.some(Boolean) ? parts : undefined };
  if (!on) return stop(api, state, next, content);
  try {
    let permission = await api.getPermission();
    if (permission === 'undetermined') permission = await api.requestPermission();
    if (permission === 'denied') return { ...state, osDenied: true };
    if (permission !== 'granted') return state;
    return await book(api, { ...next, osDenied: undefined }, content);
  } catch (error) {
    console.warn('3-6-9 reminder could not be turned on', error);
    return sync(api, state, content);
  }
}

/** Her wish was let go: its reminders stop, and the daily one (if on) comes back. */
export const off369 = (api: NotificationsApi, state: ReminderState, content: ReminderContent) =>
  (state.parts369 || state.kept369 ? sync(api, { ...state, parts369: undefined, kept369: undefined }, content) : Promise.resolve(state));

/**
 * The only path to the phone's prompt, reached from a tap ("Turn on" on our pre-ask, or the Settings switch).
 * If the phone already said no, it is not asked again: we re-read the permission (they may have allowed it in the
 * phone's Settings) and otherwise stay off.
 */
export async function turnOn(api: NotificationsApi, state: ReminderState, content: ReminderContent, now = Date.now()): Promise<ReminderState> {
  try {
    let permission = await api.getPermission();
    if (permission === 'undetermined') permission = await api.requestPermission();
    if (permission === 'granted') return sync(api, { ...state, on: true, osDenied: undefined }, content);
    if (permission === 'denied') return { ...state, on: false, osDenied: true };
    return { ...state, on: false, notNowAt: now };
  } catch (error) {
    console.warn('Daily reminder could not be turned on', error);
    return { ...state, on: false };
  }
}

/** Off clears every scheduled notification at once, the 3-6-9 ones too. */
export const turnOff = (api: NotificationsApi, state: ReminderState, content: ReminderContent) =>
  stop(api, state, { ...state, on: false, parts369: undefined, kept369: undefined }, content);
