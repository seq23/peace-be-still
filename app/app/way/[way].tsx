// One screen a way. The counted ways are here (3-6-9, 55x5, repeat it, in the mirror, whisper it): paper counts the
// same as typing, the line being typed is kept as she types, and nothing ever restarts because of a missed day. The
// rest are in src/wish/notice. No model reads anything here.
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { Text } from '../../src/ui/Text';
import { clock, inSmallHours } from '../../src/clock';
import { formatTime, useReminder } from '../../src/reminders';
import { TIMES_369 } from '../../src/reminders/reminder';
import { fonts } from '../../src/theme/tokens';
import { BackLink, Body, Card, PillButton, Screen, SwitchRow, TextLink, Title, styles, usePalette } from '../../src/ui';
import { WishGate } from '../../src/wish/gate';
import { LetGo, OneThing, Showing, Thanks } from '../../src/wish/notice';
import { isOn } from '../../src/wish/open';
import { Cups, Letter, Minute, Pillow, Rewrite, Wheel } from '../../src/wish/quiet';
import { useWishBook, useWishWays, wishWays } from '../../src/wish/phone';
import { AboveKeyboard, Alert, Grid, HerLine, NeedPerson, Unreadable, useWishT, WritingBox } from '../../src/wish/ui';
import {
  DAYS_55, isQuiet, LINE_MAX, LINES_55, PARTS, partNow, practiceDay, ROUND_55, runFinished, SAY_TIMES, setDoneToday, TARGETS_369,
  todayOf, type Ways,
} from '../../src/wish/ways';

const SCREENS = ['369', '55x5', 'repeat', 'mirror', 'whisper', 'thanks', 'one', 'showing', 'letgo', 'letter', 'rewrite', 'wheel', 'minute', 'cups', 'pillow'] as const;
type Way = (typeof SCREENS)[number];
/** The line she is typing is on the phone within this long. */
const DRAFT_EVERY_MS = 400;
const today = () => practiceDay(clock.now());

export default function WayRoute() {
  const { way } = useLocalSearchParams<{ way?: string }>();
  if (!SCREENS.includes(way as Way) || !isOn(way as Way)) return <Redirect href="/today" />;
  return <WishGate><WayScreen way={way as Way} /></WishGate>;
}

function WayScreen({ way }: { way: Way }) {
  const t = useWishT();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const wish = book?.wish ?? null;
  const counts = useWishWays(wish?.id);
  const [typing, setTyping] = useState(false);
  const [, setTick] = useState(0);
  // Back in the app, the clock is read again: the day or the part of the day may have turned.
  useEffect(() => {
    const back = AppState.addEventListener('change', state => { if (state === 'active') setTick(n => n + 1); });
    return () => back.remove();
  }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  let body: React.ReactNode = null;
  if (failed) body = <Unreadable retry={() => void retry()} />;
  // These two need no wish: a thank you stands alone, and what she noticed stays after a wish is let go.
  else if (way === 'thanks') body = <Thanks onTyping={setTyping} onDone={close} />;
  else if (way === 'showing') body = book ? <Showing book={book} onTyping={setTyping} /> : null;
  // A sealed letter outlives a wish let go, so this never asks for one.
  else if (way === 'letter') body = book ? <Letter book={book} onTyping={setTyping} /> : null;
  // A moment of today needs no wish either: it is a page like any other.
  else if (way === 'rewrite') body = <Rewrite onTyping={setTyping} onDone={close} />;
  else if (book && !wish) body = <View style={{ gap: 6 }}>
    <Body muted={false}>{t('wish.ways.needsWish')}</Body>
    {/* The question is never put to her in the small hours. */}
    {inSmallHours(clock.now()) ? null : <TextLink onPress={() => router.push({ pathname: '/wish', params: { mode: 'add' } })}>{`${t('wish.ways.writeFirst')}  ›`}</TextLink>}
  </View>;
  else if (wish && counts.failed) body = <Damaged retry={() => void counts.retry()} />;
  // The wheel keeps its lines as a page; the other three keep only that she did it today.
  else if (way === 'wheel') body = wish ? <Wheel onTyping={setTyping} onDone={close} /> : null;
  else if (way === 'minute') body = wish ? <Minute wishId={wish.id} /> : null;
  else if (way === 'cups') body = wish ? <Cups wishId={wish.id} /> : null;
  else if (way === 'pillow') body = wish ? <Pillow wishId={wish.id} wish={wish.text} /> : null;
  else if (wish && counts.ways) {
    const props = { wishId: wish.id, ways: counts.ways, onTyping: setTyping };
    body = way === '369' ? <ThreeSixNine {...props} /> : way === '55x5' ? <FiftyFive {...props} />
      : way === 'one' ? <OneThing {...props} /> : way === 'letgo' ? <LetGo {...props} book={book!} /> : <Say {...props} way={way} />;
  }

  const copy = isQuiet(way) ? `quiet.${way}` as const : `wish.${way}` as const;
  return <AboveKeyboard>
    <Screen>
      <BackLink onPress={close}>{t('common.back')}</BackLink>
      <Title>{t(`${copy}.title`)}</Title>
      <Body>{t(`${copy}.body`)}</Body>
      {wish ? <HerLine text={wish.text} typing={typing} /> : null}
      {body}
      <NeedPerson />
    </Screen>
  </AboveKeyboard>;
}

/** Her count cannot be read: said plainly, never shown as zero. Starting again is her choice, asked twice. */
function Damaged({ retry }: { retry: () => void }) {
  const t = useWishT();
  const [sure, setSure] = useState(false);
  const [notCleared, setNotCleared] = useState(false);
  async function startAgain() {
    const ok = await wishWays.clear();
    setNotCleared(!ok);
    if (ok) retry();
  }
  return <View style={{ gap: 6 }}>
    <Body muted={false}>{t('wish.ways.unreadable')}</Body>
    <TextLink onPress={retry}>{t('reader.retry')}</TextLink>
    {sure ? <>
      <Body size={14}>{t('wish.ways.startAgainNote')}</Body>
      <TextLink onPress={() => void startAgain()}>{t('wish.ways.startAgainYes')}</TextLink>
    </> : <TextLink onPress={() => setSure(true)}>{t('wish.ways.startAgain')}</TextLink>}
    {notCleared ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
  </View>;
}

interface Counted { wishId: string; ways: Ways; onTyping: (typing: boolean) => void }

function Count({ children }: { children: string }) {
  const c = usePalette();
  return <Text testID="way-count" accessibilityLiveRegion="polite" style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: c.ink }}>{children}</Text>;
}

/** Type a line (the pill or the return key counts it), or say she wrote it on paper. */
function Lines({ wishId, draft, label, paper, onLine, onPaper, onTyping }: {
  wishId: string; draft: string; label: string; paper: string;
  onLine: () => Promise<boolean>; onPaper: () => Promise<boolean>; onTyping: (typing: boolean) => void;
}) {
  const t = useWishT();
  const [chosen, setChosen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const unsaved = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const text = typed ?? draft;

  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (unsaved.current === null) return;
    void wishWays.keepDraft(wishId, unsaved.current);
    unsaved.current = null;
  }, [wishId]);
  // Kept again when she leaves this screen or the app, however she does it.
  useEffect(() => {
    const away = AppState.addEventListener('change', state => { if (state !== 'active') flush(); });
    return () => { away.remove(); flush(); };
  }, [flush]);

  function write(words: string) {
    // A line kept from last time opened the box; deleting all of it must not take the box away.
    setChosen(true);
    setTyped(words);
    setNotSaved(false);
    unsaved.current = words;
    timer.current ??= setTimeout(() => { timer.current = null; flush(); }, DRAFT_EVERY_MS);
  }
  async function count() {
    if (busy.current || !text.trim()) return;
    busy.current = true;
    setChosen(true);
    const sent = typed;
    unsaved.current = null;
    const ok = await onLine();
    busy.current = false;
    setNotSaved(!ok);
    if (ok) setTyped(now => (now === sent ? null : now));
    else unsaved.current = text;
  }
  async function onPaperTap() {
    if (busy.current) return;
    busy.current = true;
    const ok = await onPaper();
    busy.current = false;
    setNotSaved(!ok);
  }

  return <View style={{ gap: 10 }}>
    {chosen || draft ? <>
      <WritingBox height={64} autoFocus accessibilityLabel={label} placeholder={label} maxLength={LINE_MAX} value={text} returnKeyType="done"
        submitBehavior="submit" onSubmitEditing={() => void count()} onChangeText={write}
        onFocus={() => onTyping(true)} onBlur={() => { onTyping(false); flush(); }} />
      <PillButton disabled={!text.trim()} onPress={() => void count()}>{t('wish.ways.keepLine')}</PillButton>
    </> : <PillButton onPress={() => setChosen(true)}>{t('wish.ways.type')}</PillButton>}
    <TextLink onPress={() => void onPaperTap()}>{paper}</TextLink>
    {notSaved ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
  </View>;
}

function ThreeSixNine({ wishId, ways, onTyping }: Counted) {
  const t = useWishT();
  const [picked, setPicked] = useState<{ part: 0 | 1 | 2; day: string } | null>(null);
  const typing = useRef(false);
  const empty = !ways.draft;
  // Back after a while: the clock chooses the part again, unless she is in the middle of a line.
  useEffect(() => {
    const back = AppState.addEventListener('change', state => {
      if (state === 'active' && !typing.current && empty) setPicked(null);
    });
    return () => back.remove();
  }, [empty]);
  // A pick belongs to its day: yesterday's "Night" never takes this morning's lines.
  const part = picked?.day === today() ? picked.part : partNow(clock.now());
  const pick = (i: 0 | 1 | 2) => setPicked({ part: i, day: today() });
  const three = todayOf(ways, today()).three;
  const done = three[part] >= TARGETS_369[part];
  const earlier = TARGETS_369.some((target, i) => i < part && three[i] < target);
  return <View style={{ gap: 12 }}>
    <Grid role="radiogroup" label={t('wish.369.title')}>
      {PARTS.map((name, i) => <Card key={name} role="radio" selected={part === i} label={`${t(`wish.369.${name}`)}, ${t('wish.ways.of', { done: three[i], total: TARGETS_369[i] })}`}
        // A third each while the words fit; at large text a card takes its word's width and the row wraps.
        onPress={() => pick(i as 0 | 1 | 2)} style={{ flexGrow: 1, flexBasis: 'auto', minWidth: '30%', minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 6 }}>
        <Body muted={false} size={15}>{t(`wish.369.${name}`)}</Body>
        <Body size={13}>{`${three[i]}/${TARGETS_369[i]}`}</Body>
      </Card>)}
    </Grid>
    <Count>{t('wish.ways.of', { done: three[part], total: TARGETS_369[part] })}</Count>
    {earlier && !done ? <Body size={14}>{t('wish.ways.pickUp')}</Body> : null}
    {done ? <Body muted={false}>{t(three.every((n, i) => n >= TARGETS_369[i]) ? 'wish.369.allDone' : 'wish.369.partDone')}</Body>
      // The pick is made at the first line, so the clock turning over never moves her to another part mid-line.
      : <Lines key={part} wishId={wishId} draft={ways.draft} label={t('wish.ways.lineLabel')} paper={t('wish.ways.paper')} onTyping={now => { typing.current = now; if (now) pick(part); onTyping(now); }}
        onLine={() => wishWays.line369(wishId, today(), part)} onPaper={() => wishWays.paper369(wishId, today(), part)} />}
    <Reminders />
  </View>;
}

/** Up to three reminders, only for 3-6-9 and only when she turns them on. They never show her wish. */
function Reminders() {
  const t = useWishT();
  const reminder = useReminder();
  const [open, setOpen] = useState(false);
  if (!reminder.available) return null;
  const on = reminder.state.parts369 ?? [];
  if (!open) return <TextLink onPress={() => setOpen(true)}>{`${t('wish.369.remind')}  ›`}</TextLink>;
  if (!reminder.ready) return null;
  return <View style={{ gap: 8 }}>
    <Body size={14}>{t('wish.369.remindNote')}</Body>
    {PARTS.map((name, i) => <SwitchRow key={name} title={t(`wish.369.${name}`)} detail={formatTime(TIMES_369[i], t.locale)}
      value={!!on[i]} onChange={value => void reminder.set369(i, value)} />)}
    {reminder.state.osDenied ? <View style={{ gap: 6 }}>
      <Body size={14}>{t('reminder.settings.denied')}</Body>
      <TextLink onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink>
    </View> : null}
  </View>;
}

function FiftyFive({ wishId, ways, onTyping }: Counted) {
  const t = useWishT();
  const [notSaved, setNotSaved] = useState(false);
  const { run } = ways;
  const finished = runFinished(run);
  const doneToday = setDoneToday(run, today());
  const day = Math.min(finished || doneToday ? run.sets : run.sets + 1, DAYS_55);
  return <View style={{ gap: 12 }}>
    <Body muted={false}>{t('wish.55x5.day', { day, total: DAYS_55 })}</Body>
    {finished ? <>
      <Body muted={false}>{t('wish.55x5.finished')}</Body>
      <TextLink onPress={() => void wishWays.restart55(wishId).then(ok => setNotSaved(!ok))}>{t('wish.55x5.restart')}</TextLink>
      {notSaved ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
    </> : doneToday ? <Body muted={false}>{t('wish.55x5.doneToday')}</Body> : <>
      <Body size={14}>{t('wish.55x5.round', { round: Math.floor(run.lines / ROUND_55) + 1, total: LINES_55 / ROUND_55 })}</Body>
      <Count>{t('wish.ways.of', { done: run.lines % ROUND_55, total: ROUND_55 })}</Count>
      <Body size={14}>{t('wish.55x5.today', { done: run.lines, total: LINES_55 })}</Body>
      <Lines wishId={wishId} draft={ways.draft} label={t('wish.ways.lineLabel')} paper={t('wish.55x5.paper')} onTyping={onTyping}
        onLine={() => wishWays.line55(wishId, today())} onPaper={() => wishWays.paper55(wishId, today())} />
    </>}
  </View>;
}

function Say({ wishId, ways, way }: Counted & { way: 'repeat' | 'mirror' | 'whisper' }) {
  const t = useWishT();
  const [notSaved, setNotSaved] = useState(false);
  const said = todayOf(ways, today())[way];
  const done = said >= SAY_TIMES;
  // Repeating has no ceiling; the mirror and the whisper are three and finished.
  const more = way === 'repeat' || !done;
  return <View style={{ gap: 12 }}>
    <Count>{said > SAY_TIMES ? t('wish.ways.times', { done: said }) : t('wish.ways.of', { done: said, total: SAY_TIMES })}</Count>
    {done ? <Body muted={false}>{t('wish.ways.done')}</Body> : null}
    {more ? <PillButton onPress={() => void wishWays.tap(wishId, today(), way).then(ok => setNotSaved(!ok))}>{t('wish.ways.said')}</PillButton> : null}
    {notSaved ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
  </View>;
}
