// The daily reminder wired to the phone: the saved state (its own small record, so a player finishing outside React
// can mark first value), the expo-notifications adapter, the calm pre-ask card and the Settings section.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Text } from '../ui/Text';
import { useSettings, useT } from '../settings';
import { Body, Card, Label, PillButton, SwitchRow, TextLink, styles, usePalette } from '../ui';
import { fonts } from '../theme/tokens';
import { LETTER_PREFIX, type LetterNotifications } from '../wish/notify';
import { TimePicker, type Time } from './TimePicker';
import {
  REMINDER_KEY, formatTime, initialReminder, reminderKind, timeOf, markFirstValue as withFirstValue, notNow as withNotNow, parseReminder,
  shouldOffer, sync, withTime, turnOff, turnOn, has369, off369, set369, type NotificationsApi, type Permission, type ReminderContent, type ReminderState,
} from './reminder';

const isPreview = () => Platform.OS === 'web' && process.env.EXPO_PUBLIC_PBS_PREVIEW === '1';

/** Phones only. The CI web preview gets a stand-in that says yes, so reviewers can walk the flow; plain web has none. */
export function reminderApi(): (NotificationsApi & LetterNotifications) | null {
  if (Platform.OS === 'ios' || Platform.OS === 'android') return phoneApi();
  return isPreview() ? previewApi : null;
}

let phone: (NotificationsApi & LetterNotifications) | null = null;
function phoneApi(): NotificationsApi & LetterNotifications {
  if (phone) return phone;
  // Loaded only on a phone: the web bundle never needs the native module.
  const Notifications = require('expo-notifications') as typeof import('expo-notifications');
  // The reminder is for when the app is closed; while it is open, nothing pops up.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  const read = (p: { granted: boolean; canAskAgain: boolean; status: string }): Permission =>
    p.granted ? 'granted' : p.status === 'undetermined' && p.canAskAgain ? 'undetermined' : 'denied';
  phone = {
    getPermission: async () => read(await Notifications.getPermissionsAsync()),
    requestPermission: async () => read(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } })),
    // Everything but the letter notices: those follow the book (wish/notify), not the reminder.
    cancelAll: async () => {
      for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
        if (!identifier.startsWith(LETTER_PREFIX)) await Notifications.cancelScheduledNotificationAsync(identifier);
      }
    },
    scheduled: async () => (await Notifications.getAllScheduledNotificationsAsync()).map(each => each.identifier),
    cancel: identifier => Notifications.cancelScheduledNotificationAsync(identifier),
    scheduleAt: async (identifier, content, date) => {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { title: content.title, body: content.body, sound: false },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    },
    scheduleDaily: async (identifier, content, hour, minute) => {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { title: content.title, body: content.body, sound: false },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
      });
    },
  };
  return phone;
}

let previewPermission: Permission = 'undetermined';
const previewApi: NotificationsApi & LetterNotifications = {
  getPermission: async () => previewPermission,
  requestPermission: async () => (previewPermission = 'granted'),
  cancelAll: async () => undefined,
  scheduleDaily: async () => undefined,
  scheduled: async () => [],
  cancel: async () => undefined,
  scheduleAt: async () => undefined,
};

// One shared copy of the saved state, so the Today card, the declaration page and Settings agree at once.
let current: ReminderState = initialReminder;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
function publish(next: ReminderState) {
  current = next;
  for (const l of listeners) l();
  void AsyncStorage.setItem(REMINDER_KEY, JSON.stringify(next)).catch(() => undefined);
}
/** Every change waits for the one before it, so two switches flipped at once each start from the other's result. */
let line: Promise<unknown> = Promise.resolve();
function apply(change: (s: ReminderState) => Promise<ReminderState> | ReminderState): Promise<void> {
  const done = line.then(async () => {
    const next = await change(current);
    if (next !== current) publish(next);
  });
  line = done.catch(() => undefined);
  return done;
}
function load(): Promise<void> {
  loaded ??= AsyncStorage.getItem(REMINDER_KEY)
    .then(value => { current = value ? parseReminder(JSON.parse(value)) : initialReminder; for (const l of listeners) l(); })
    .catch(() => undefined);
  return loaded;
}
/** Tests start each case from a clean phone. */
export function resetReminderForTests() { current = initialReminder; loaded = null; syncedFor = null; line = Promise.resolve(); previewPermission = 'undetermined'; }

/** A finished session: a night played to the end, or the day's declaration said. Safe to call from anywhere. */
export async function markFirstValue(now = Date.now()) {
  await load();
  await apply(s => s.firstValueAt === undefined ? withFirstValue(s, now) : s);
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** The kind and language the phone's schedule was last made to match in this app open; null before the first. */
let syncedFor: string | null = null;

/** Each journey kind's own words, written out so every string is visibly used. */
const WORDS = {
  dawn: { offer: 'reminder.offer.title.dawn', body: 'reminder.body.dawn' },
  morning: { offer: 'reminder.offer.title.morning', body: 'reminder.body.morning' },
  evening: { offer: 'reminder.offer.title.evening', body: 'reminder.body.evening' },
} as const;

export function useReminder() {
  // The reminder speaks the journey's language (Spanish inside Mi Refugio), like the screens it brings you back to.
  const t = useT('journey');
  const state = useSyncExternalStore(subscribe, () => current, () => current);
  const [ready, setReady] = useState(false);
  const api = reminderApi();
  // 새벽기도 gets a dawn reminder, Morning Word a morning one, the other journeys an evening one, each in its own words.
  const { journey, door } = useSettings().settings;
  const kind = reminderKind(journey);
  const content: ReminderContent = { title: t('reminder.title'), body: t(WORDS[kind].body), body369: t('reminder.body.369'), kind, may369: door === 'mindset' };
  const time = timeOf(state, kind);
  useEffect(() => {
    let live = true;
    void load().then(async () => {
      // Once per app open, and again when the journey's kind, language or door changes (Psalm Nights' 8:30 PM to
      // 새벽기도's 5:00): the phone's schedule is made to match (clears anything stale, books what the state asks).
      const key = `${kind}|${t.locale}|${door}`;
      if (api && syncedFor !== key) { syncedFor = key; await apply(s => sync(api, s, content)); }
      if (live) setReady(true);
    });
    return () => { live = false; };
  }, [kind, t.locale, door]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    state, time, kind, ready, available: !!api,
    turnOn: () => api && apply(s => turnOn(api, s, content)),
    turnOff: () => api && apply(s => turnOff(api, s, content)),
    set369: (part: number, on: boolean) => api && apply(s => set369(api, s, content, part, on)),
    /** Her wish is let go: no 3-6-9 reminder rings for it, whether or not this screen has read the state yet. */
    off369: () => api && load().then(() => apply(s => off369(api, s, content))),
    /** One reschedule per closed picker; an unchanged time books nothing new. */
    setTime: (next: Time | null) => api && next && apply(s => {
      const now = timeOf(s, kind);
      return now.hour === next.hour && now.minute === next.minute ? s : sync(api, withTime(s, next.hour, next.minute), content);
    }),
    notNow: () => apply(s => withNotNow(s)),
  };
}

export { formatTime } from './reminder';

/** Always mounted (app/_layout), so a change of door or language rebooks even when no reminder screen is open. */
export function ReminderSync() {
  useReminder();
  return null;
}

/** Whether Today shows the reminder's pre-ask now (its pill is then Today's one button, so the paid card waits). */
export function offersReminder(reminder: ReturnType<typeof useReminder>) {
  return reminder.ready && reminder.available && shouldOffer(reminder.state);
}

/** Our own calm pre-ask, shown after first value. "Turn on" leads to the phone's prompt; "Not now" waits 7 days. */
export function ReminderOffer() {
  const t = useT('journey');
  const c = usePalette();
  const reminder = useReminder();
  if (!offersReminder(reminder)) return null;
  return (
    <Card>
      <View testID="reminder-offer" style={{ gap: 8 }}>
        <Label>{t('reminder.offer.label')}</Label>
        <Text style={{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }}>{t(WORDS[reminder.kind].offer)}</Text>
        <Body>{t('reminder.offer.body', { time: formatTime(reminder.time, t.locale) })}</Body>
        <PillButton onPress={() => void reminder.turnOn()}>{t('reminder.offer.yes')}</PillButton>
        <TextLink onPress={() => void reminder.notNow()}>{t('reminder.offer.notNow')}</TextLink>
      </View>
    </Card>
  );
}

/** Settings: one switch for every reminder, the daily one's time, and (if the phone said no) how to allow it there. */
export function ReminderSettings() {
  const t = useT();
  const c = usePalette();
  const reminder = useReminder();
  if (!reminder.available) return null;
  const { state } = reminder;
  const time = formatTime(reminder.time, t.locale);
  const any = state.on || has369(state);
  return (
    <View style={{ gap: 10, marginTop: 10 }}>
      <SwitchRow title={t('reminder.settings.title')} detail={has369(state) ? t('reminder.settings.replaced') : state.on ? t('reminder.settings.on', { time }) : t('reminder.settings.off')}
        value={any} onChange={on => void (on ? reminder.turnOn() : reminder.turnOff())} />
      {state.on && <Card>
        <TimePicker value={reminder.time} label={t('reminder.settings.time')} shown={time} onClose={next => void reminder.setTime(next)} />
      </Card>}
      {!any && state.osDenied && <Card>
        <Body>{t('reminder.settings.denied')}</Body>
        <Body>{t('reminder.settings.deniedInApp')}</Body>
        <TextLink onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink>
      </Card>}
    </View>
  );
}
