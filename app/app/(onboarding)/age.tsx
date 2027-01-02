// The birth-year step. First run: sets the band. From Settings (?correct=1): a re-entry that may go younger any
// time and older once, 7 days after the first entry; under-13s never move up. With a parent PIN set (Teens and
// parents), an older birth year needs the PIN as well.
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '../../src/ui/Text';
import { ageBand, correctAge, needsBirthMonth, raisesAge, withAge, type Age, type Settings } from '../../src/model';
import { readLockState } from '../../src/parent/lock';
import { PinEntry } from '../../src/parent/PinEntry';
import { ANSWER_WAIT_MS, askStore, mayAsk, sayWhy, storeName, withStoreAnswer } from '../../src/parent/storeAge';
import { useSettings, useT } from '../../src/settings';
import { BackLink, Body, Label, PillButton, Screen, Title, usePalette } from '../../src/ui';
import { fonts } from '../../src/theme/tokens';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function AgeScreen() {
  const { settings, update } = useSettings();
  const t = useT();
  const c = usePalette();
  const router = useRouter();
  const correcting = useLocalSearchParams<{ correct?: string }>().correct === '1' && !!settings.age;
  const [year, setYear] = useState('');
  const [month, setMonth] = useState<number | 'skip' | null>(null);
  // Wine is only for a year that cannot be right. A refusal to move up is not an error: it replaces the rule
  // line with the date (or the reason) in muted ink, so the rule is said once.
  const [problem, setProblem] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  // The year that waits for the parent PIN.
  const [locked, setLocked] = useState<Age | null>(null);
  // First run only: the phone's store is asked as the screen opens. A shared 18 or over skips the question; anything
  // else leaves the year box, with an under-18 mark kept on top of whatever she types. Nothing shared within
  // ANSWER_WAIT_MS shows the box, and an answer that comes later still applies. Once she is typing, or has left, her
  // own answer stands: a late 'adult' moves nothing.
  const [asking, setAsking] = useState(() => !settings.age && !!storeName());
  const first = useRef(asking);
  const now = useRef({ age: settings.age, year });
  now.current = { age: settings.age, year };
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    const timer = setTimeout(() => setAsking(false), ANSWER_WAIT_MS);
    void (async () => {
      if (!(await mayAsk())) return 'unknown';
      // Google's own request shows a sheet of its own and waits for the card on Chat: here it is only read.
      const answer = await askStore(Platform.OS === 'ios');
      if (answer === 'unknown' && Platform.OS === 'android') return answer;
      update(s => withStoreAnswer(s, answer));
      return answer;
    })().then(answer => {
      clearTimeout(timer);
      setAsking(false);
      if (answer !== 'adult' || !here.current || now.current.age || now.current.year) return;
      update(s => withAge(s, 'adult'));
      router.push('/journeys');
    });
  }, [update, router]);
  const boundary = needsBirthMonth(Number(year));
  const monthName = (m: number) => new Intl.DateTimeFormat(t.locale, { month: 'short' }).format(new Date(2000, m - 1, 15));

  function changeYear(value: string) {
    setYear(value.replace(/\D/g, ''));
    setMonth(null);
    setProblem(null);
    setRefusal(null);
  }

  async function next() {
    // Skipping the month keeps the younger band (the birthday is treated as not yet passed).
    const age = ageBand(Number(year), undefined, boundary && typeof month === 'number' ? month : undefined);
    if (!age || year.length !== 4) { setProblem(t('age.invalid')); return; }
    const result = correcting ? correctAge(settings, age) : { ok: true as const, settings: withAge(settings, age) };
    if (!result.ok) {
      setRefusal(result.reason === 'wait'
        ? t('age.blocked.wait', { date: new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'long' }).format(new Date(result.until)) })
        : t(result.reason === 'child' ? 'age.blocked.child' : 'age.blocked.used'));
      return;
    }
    if (raisesAge(settings.age, age) && await readLockState() !== 'none') { setLocked(age); return; }
    apply(age);
  }

  /** The year goes onto the settings as they are when it is saved, so a store answer that landed meanwhile stays.
   *  Where the store's range is younger than the year, the app then says why. */
  function apply(age: Age) {
    const change = (was: Settings) => {
      const result = correcting ? correctAge(was, age) : { ok: true as const, settings: withAge(was, age) };
      return result.ok ? sayWhy(result.settings) : was;
    };
    const next = change(settings);
    update(change);
    if (!correcting) router.push('/journeys');
    else if (next.journey) router.back();
    else router.replace('/journeys');
  }

  if (locked) return (
    <Screen>
      <BackLink onPress={() => setLocked(null)}>{t('common.back')}</BackLink>
      <Title>{t('age.title')}</Title>
      <Body muted={false}>{t('parent.locked')}</Body>
      <PinEntry mode="enter" onDone={() => apply(locked)} />
    </Screen>
  );

  const chip = (key: string, text: string, selected: boolean, onPress: () => void) => (
    <Pressable key={key} role="radio" aria-checked={selected} onPress={onPress}
      style={{ minWidth: 72, minHeight: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: selected ? 2 : 1, borderColor: selected ? c.accent : c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: selected ? fonts.strong : fonts.body, fontSize: 15, color: c.ink }}>{text}</Text>
    </Pressable>
  );

  return (
    <Screen footer={<PillButton onPress={next}>{t('age.continue')}</PillButton>}>
      <BackLink onPress={() => (router.canGoBack() ? router.back() : router.replace('/door'))}>{t('common.back')}</BackLink>
      <View style={{ gap: 8 }}>
        <Label>{t('age.label')}</Label>
        <Title>{t('age.title')}</Title>
        <Body>{t('age.intro')}</Body>
        {asking ? <Body muted={false}>{t('age.checking')}</Body> : null}
      </View>
      <TextInput accessibilityLabel={t('age.year')} placeholder={t('age.year')} placeholderTextColor={c.muted}
        keyboardType="number-pad" inputMode="numeric" maxLength={4} value={year} onChangeText={changeYear} onSubmitEditing={next}
        style={{ fontFamily: fonts.body, fontSize: 20, color: c.ink, backgroundColor: c.card, borderColor: problem ? c.wine : c.line, borderWidth: 1, borderRadius: 14, padding: 16, outlineColor: c.accent }} />
      {boundary ? (
        <View style={{ gap: 10 }}>
          <Body muted={false}>{t('age.month')}</Body>
          <View role="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MONTHS.map(m => chip(String(m), monthName(m), month === m, () => setMonth(m)))}
            {chip('skip', t('age.monthSkip'), month === 'skip', () => setMonth('skip'))}
          </View>
        </View>
      ) : null}
      {problem ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.body, fontSize: 15, color: c.wine }}>{problem}</Text> : null}
      {refusal ? <Body size={14}><Text accessibilityRole="alert">{refusal}</Text></Body>
        : correcting && settings.age === 'teen' && !settings.ageRaised ? <Body size={14}>{t('age.raiseOnce')}</Body> : null}
    </Screen>
  );
}
