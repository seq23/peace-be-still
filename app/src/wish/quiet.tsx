// The quiet ways. Each says what it is for, keeps what it keeps on this phone, and says how to erase it.
// No model reads anything here, and nothing here sends anything anywhere.
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Linking, Modal, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { Text } from '../ui/Text';
import { clock } from '../clock';
import { reminderApi } from '../reminders';
import type { Permission } from '../reminders/reminder';
import { Body, Card, hangulWords, Label, NightStatusBar, PillButton, SwitchRow, TextLink, usePalette } from '../ui';
import { fonts, night } from '../theme/tokens';
import { useAutosave } from './autosave';
import { isSealed, lettersReady, newId, opensOn, PAGE_MAX, SEEN_MAX, SPANS, type Book, type Letter as Sealed, type Span } from './book';
import { syncLetterNotices } from './notify';
import { wishBook, wishWays } from './phone';
import { Alert, Grid, useWishT, WritingBox } from './ui';
import { practiceDay } from './ways';

type Typing = (typing: boolean) => void;
const today = () => practiceDay(clock.now());

/** A letter to herself from today: written, sealed, and closed until the day she picks. */
export function Letter({ book, onTyping }: { book: Book; onTyping: Typing }) {
  const t = useWishT();
  const [id, setId] = useState(() => newId());
  const [text, setText] = useState(book.letterDraft);
  const [span, setSpan] = useState<Span>('month');
  const [sealing, setSealing] = useState(false);
  const [sealed, setSealed] = useState<{ id: string; opens: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useAutosave(words => wishBook.keepLetterDraft(words));

  const day = today();
  const date = (at: number | string) => new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' })
    .format(new Date(typeof at === 'string' ? `${at}T12:00:00` : at));
  const ready = lettersReady(book.letters, day);
  const waiting = book.letters.filter(letter => isSealed(letter, day)).sort((a, b) => a.opensOn.localeCompare(b.opensOn));
  const opened = book.letters.filter(letter => letter.openedAt);
  const justSealed = waiting.find(letter => letter.id === sealed?.id);

  function write(words: string) {
    setText(words);
    setSealed(null);
    box.change(words);
  }
  async function seal() {
    if (sealing) return;
    setSealing(true);
    // What she typed is on the phone first, so no late save puts it back in the box after it is sealed.
    await box.flush();
    const opens = opensOn(today(), span);
    const ok = await wishBook.sealLetter(id, text, span, today());
    setFailed(!ok);
    if (ok) {
      box.reset();
      setText('');
      setId(newId());
      setSealed({ id, opens });
    }
    setSealing(false);
  }
  async function open(letterId: string) {
    setFailed(!await wishBook.openLetter(letterId, today()));
  }

  return <View style={{ gap: 14 }}>
    {ready.map(letter => <Card key={letter.id}>
      <Label>{t('quiet.letter.written', { date: date(letter.at) })}</Label>
      <Body muted={false}>{t('quiet.letter.ready')}</Body>
      <PillButton onPress={() => void open(letter.id)}>{t('quiet.letter.open')}</PillButton>
    </Card>)}

    <WritingBox height={200} editable={!sealing} accessibilityLabel={t('quiet.letter.box')} placeholder={t('quiet.letter.placeholder')}
      maxLength={PAGE_MAX} value={text} onChangeText={write} onFocus={() => onTyping(true)}
      onBlur={() => { onTyping(false); void box.flush(); }} />
    <Label>{t('quiet.letter.opensIn')}</Label>
    <Grid role="radiogroup" label={t('quiet.letter.opensIn')}>
      {SPANS.map(each => <Chip key={each} label={t(`quiet.letter.${each}`)} selected={span === each} onPress={() => { setSpan(each); setSealed(null); }} />)}
    </Grid>
    <Body size={14}>{t('quiet.letter.opensOn', { date: date(opensOn(day, span)) })}</Body>
    <PillButton disabled={!text.trim() || sealing} onPress={() => void seal()}>{t('quiet.letter.seal')}</PillButton>
    {failed || box.notSaved ? <Alert>{t('wish.notSaved')}</Alert> : null}
    <View accessibilityLiveRegion="polite">
      {sealed ? <Body muted={false}>{t('quiet.letter.sealed', { date: date(sealed.opens) })}</Body> : null}
    </View>
    {justSealed ? <Tell letter={justSealed} /> : null}

    {waiting.length ? <Label>{t('quiet.letter.waiting')}</Label> : null}
    {waiting.map(letter => <Kept key={letter.id} letter={letter} title={t('quiet.letter.waitingOne', { date: date(letter.opensOn) })}
      note={t('quiet.letter.written', { date: date(letter.at) })}
      tell={letter === justSealed ? null : <Tell letter={letter} />} />)}
    {opened.length ? <Label>{t('quiet.letter.opened')}</Label> : null}
    {opened.map(letter => <Kept key={letter.id} letter={letter} title={t('quiet.letter.written', { date: date(letter.at) })} body={letter.text}
      copy={`${t('quiet.letter.written', { date: date(letter.at) })}\n\n${letter.text}`} />)}

    <Body size={13}>{t('quiet.letter.private')}</Body>
  </View>;
}

/** One moment of today, written the way she wishes it had gone. It is kept with her pages, and deleted there. */
export function Rewrite({ onTyping, onDone }: { onTyping: Typing; onDone: () => void }) {
  const t = useWishT();
  const router = useRouter();
  const [id] = useState(() => newId());
  const [text, setText] = useState('');
  const box = useAutosave(words => wishBook.savePage({ id, prompt: 0, text: words }));
  const [warned, setWarned] = useState(false);

  async function done() {
    // A failed save keeps her here with the words; a second tap is her choice to leave.
    if (await box.flush() || warned) onDone();
    else setWarned(true);
  }

  return <View style={{ gap: 14 }}>
    <WritingBox height={200} accessibilityLabel={t('quiet.rewrite.box')} placeholder={t('quiet.rewrite.placeholder')} maxLength={PAGE_MAX}
      value={text} onChangeText={words => { setText(words); box.change(words); }} onFocus={() => onTyping(true)}
      onBlur={() => { onTyping(false); void box.flush(); }} />
    <Saved box={box} text={text} />
    <PillButton disabled={!text.trim()} onPress={() => void done()}>{t('quiet.rewrite.done')}</PillButton>
    <Body size={13}>{t('quiet.pageKept')}</Body>
    <TextLink onPress={() => router.push('/pages')}>{`${t('quiet.pages')}  ›`}</TextLink>
  </View>;
}

const WHEEL_LINES = 12;

/** Her wish in the middle, and around it up to twelve lines that already feel true. A list of steps, not a drawing. */
export function Wheel({ onTyping, onDone }: { onTyping: Typing; onDone: () => void }) {
  const t = useWishT();
  const router = useRouter();
  const [id] = useState(() => newId());
  const [lines, setLines] = useState<string[]>(['']);
  const [warned, setWarned] = useState(false);
  const box = useAutosave(words => wishBook.savePage({ id, prompt: 0, text: words }));
  const filled = lines.filter(line => line.trim());
  const text = filled.join('\n');

  function write(at: number, words: string) {
    const next = lines.map((line, i) => (i === at ? words.replace(/\n/g, ' ') : line));
    // The next empty line appears once the last one has words in it.
    if (next.length < WHEEL_LINES && next[next.length - 1].trim()) next.push('');
    setLines(next);
    box.change(next.filter(line => line.trim()).join('\n'));
  }
  async function done() {
    if (await box.flush() || warned) onDone();
    else setWarned(true);
  }

  return <View style={{ gap: 14 }}>
    {lines.map((line, at) => <View key={at} style={{ gap: 4 }}>
      <Label>{t('quiet.wheel.line', { n: String(at + 1), total: String(WHEEL_LINES) })}</Label>
      <WritingBox height={56} accessibilityLabel={t('quiet.wheel.line', { n: String(at + 1), total: String(WHEEL_LINES) })}
        placeholder={at === 0 ? t('quiet.wheel.placeholder') : undefined} maxLength={SEEN_MAX} value={line}
        onChangeText={words => write(at, words)} onFocus={() => onTyping(true)}
        onBlur={() => { onTyping(false); void box.flush(); }} />
    </View>)}
    <Saved box={box} text={text} />
    <PillButton disabled={!filled.length} onPress={() => void done()}>{t('quiet.wheel.done')}</PillButton>
    <Body size={13}>{t('quiet.pageKept')}</Body>
    <TextLink onPress={() => router.push('/pages')}>{`${t('quiet.pages')}  ›`}</TextLink>
  </View>;
}

const MINUTE = 60;
const MINUTE_PROMPTS = ['quiet.minute.prompt1', 'quiet.minute.prompt2', 'quiet.minute.prompt3'] as const;

/** Sixty seconds of picturing it, with three short prompts read out. Nothing moves on the screen but the count. */
export function Minute({ wishId }: { wishId: string }) {
  const t = useWishT();
  const [from, setFrom] = useState<number | null>(null);
  const [left, setLeft] = useState(MINUTE);
  const [finished, setFinished] = useState(false);
  const [notSaved, setNotSaved] = useState(false);

  useEffect(() => {
    if (from === null) return;
    // Read from the clock, so a minute spent away from the app is not started again.
    const tick = setInterval(() => {
      const now = Math.max(0, MINUTE - Math.floor((clock.now().getTime() - from) / 1000));
      setLeft(now);
      if (now > 0) return;
      clearInterval(tick);
      setFrom(null);
      setFinished(true);
      void wishWays.quiet(wishId, today()).then(ok => setNotSaved(!ok));
    }, 250);
    return () => clearInterval(tick);
  }, [from, wishId]);

  const prompt = t(MINUTE_PROMPTS[left > 40 ? 0 : left > 20 ? 1 : 2]);
  const words = from !== null ? prompt : finished ? t('quiet.minute.done') : null;
  // Android reads the polite region below by itself; only an iPhone needs to be told, or Android hears it twice.
  useEffect(() => { if (words && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(words); }, [words]);

  return <View style={{ gap: 14 }}>
    <View accessibilityLiveRegion="polite" style={{ gap: 14, minHeight: 120, justifyContent: 'center' }}>
      {words ? <Body muted={false} size={21}>{words}</Body> : null}
    </View>
    {from !== null ? <>
      <Body>{t('quiet.minute.left', { n: String(left) })}</Body>
      <TextLink onPress={() => { setFrom(null); setLeft(MINUTE); }}>{t('quiet.minute.stop')}</TextLink>
    </> : <PillButton onPress={() => { setFinished(false); setNotSaved(false); setLeft(MINUTE); setFrom(clock.now().getTime()); }}>{t('quiet.minute.start')}</PillButton>}
    {notSaved ? <Alert>{t('wish.notSaved')}</Alert> : null}
    <Body size={13}>{t('quiet.didKept')}</Body>
  </View>;
}

const CUPS = ['quiet.cups.step1', 'quiet.cups.step2', 'quiet.cups.step3', 'quiet.cups.step4'] as const;

/** Two cups of water, four steps, one on the screen at a time. Nothing is written down. */
export function Cups({ wishId }: { wishId: string }) {
  const t = useWishT();
  const [at, setAt] = useState(0);
  const [finished, setFinished] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  async function finish() {
    setFinished(true);
    setNotSaved(!await wishWays.quiet(wishId, today()));
  }

  return <View style={{ gap: 14 }}>
    <View accessibilityLiveRegion="polite" style={{ gap: 8, minHeight: 140 }}>
      {finished ? <Body muted={false} size={21}>{t('quiet.cups.finished')}</Body> : <>
        <Label>{t('quiet.cups.count', { n: String(at + 1), total: String(CUPS.length) })}</Label>
        <Body muted={false} size={21}>{t(CUPS[at])}</Body>
      </>}
    </View>
    {finished ? <TextLink onPress={() => { setFinished(false); setNotSaved(false); setAt(0); }}>{t('quiet.cups.again')}</TextLink>
      : <PillButton onPress={() => (at + 1 < CUPS.length ? setAt(at + 1) : void finish())}>{t(at + 1 < CUPS.length ? 'quiet.cups.next' : 'quiet.cups.done')}</PillButton>}
    {!finished && at > 0 ? <TextLink onPress={() => setAt(at - 1)}>{t('quiet.cups.back')}</TextLink> : null}
    {notSaved ? <Alert>{t('wish.notSaved')}</Alert> : null}
    <Body size={13}>{t('quiet.didKept')}</Body>
  </View>;
}

/** Her line, last thing before sleep: on a dimmed screen, or on paper under the pillow. */
export function Pillow({ wishId, wish }: { wishId: string; wish: string }) {
  const t = useWishT();
  const [dim, setDim] = useState(false);
  const [noted, setNoted] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const did = () => void wishWays.quiet(wishId, today()).then(ok => setNotSaved(!ok));
  const words = hangulWords(wish);

  return <View style={{ gap: 14 }}>
    <PillButton onPress={() => { setDim(true); setNoted(false); did(); }}>{t('quiet.pillow.dim')}</PillButton>
    <TextLink onPress={() => { setNoted(true); did(); }}>{t('quiet.pillow.paper')}</TextLink>
    <View accessibilityLiveRegion="polite">{noted && !notSaved ? <Body muted={false}>{t('quiet.pillow.noted')}</Body> : null}</View>
    {notSaved ? <Alert>{t('wish.notSaved')}</Alert> : null}
    <Body size={13}>{t('quiet.didKept')}</Body>
    {dim ? <Modal visible animationType="none" onRequestClose={() => setDim(false)}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${wish}. ${t('quiet.pillow.back')}`} onPress={() => setDim(false)}
        style={{ flex: 1, backgroundColor: '#000000' }}>
        <NightStatusBar />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 24, padding: 32 }}>
          <Text lineBreakStrategyIOS={words.lineBreakStrategyIOS}
            style={[{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 34, color: night.muted, textAlign: 'center' }, words.style]}>{wish}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: night.muted, opacity: 0.75, textAlign: 'center' }}>{t('quiet.pillow.back')}</Text>
        </ScrollView>
      </Pressable>
    </Modal> : null}
  </View>;
}

/** What became of her words: kept, or said plainly that they were not. */
function Saved({ box, text }: { box: ReturnType<typeof useAutosave>; text: string }) {
  const t = useWishT();
  if (box.notSaved) return <View style={{ gap: 4 }}>
    <Alert>{t('wish.notSaved')}</Alert>
    <TextLink onPress={() => void box.flush()}>{t('reader.retry')}</TextLink>
  </View>;
  return text.trim() && box.saved === text ? <Label>{t('wish.pages.saved')}</Label> : null;
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  return <Card role="radio" selected={selected} label={label} onPress={onPress} style={{ flexGrow: 1, flexBasis: '40%', minHeight: 48, justifyContent: 'center', alignItems: 'center' }}>
    <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: c.ink, textAlign: 'center' }}>{label}</Text>
  </Card>;
}

/** One sealed or opened letter. Deleting is asked twice; a sealed one never shows its words. */
function Kept({ letter, title, note, body, copy, tell }: { letter: Sealed; title: string; note?: string; body?: string; copy?: string; tell?: React.ReactNode }) {
  const t = useWishT();
  const [sure, setSure] = useState(false);
  const [failed, setFailed] = useState(false);
  async function remove() {
    setFailed(!await wishBook.deleteLetter(letter.id));
  }
  return <Card>
    <Label>{title}</Label>
    {note ? <Body size={14}>{note}</Body> : null}
    {body ? <Body muted={false}>{body}</Body> : null}
    {tell}
    {copy ? <Copy words={copy} /> : null}
    {sure ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
      <TextLink onPress={() => void remove()}>{t('quiet.letter.deleteYes')}</TextLink>
      <TextLink onPress={() => { setSure(false); setFailed(false); }}>{t('quiet.letter.keep')}</TextLink>
    </View> : <TextLink onPress={() => setSure(true)}>{t('quiet.letter.delete')}</TextLink>}
    {failed ? <Alert>{t('wish.notSaved')}</Alert> : null}
  </Card>;
}

/** The notice for one closed letter: off until she turns it on, asked for only then. On means the phone allows it and
 *  has it set; anything that fails leaves the switch as it was and says so. */
function Tell({ letter }: { letter: Sealed }) {
  const t = useWishT();
  const [permission, setPermission] = useState<Permission | null>(null);
  const [problem, setProblem] = useState<'denied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const read = () => { reminderApi()?.getPermission().then(setPermission, () => setPermission(null)); };
    read();
    const listening = AppState.addEventListener('change', next => { if (next === 'active') read(); });
    return () => listening.remove();
  }, []);
  if (!reminderApi()) return null;
  const on = !!letter.tell && permission === 'granted';

  async function save(tell: boolean) {
    if (!await wishBook.tellLetter(letter.id, tell)) throw new Error('NOT_SAVED');
    await syncLetterNotices(reminderApi()!, wishBook.state().book!.letters, { title: t('reminder.title'), body: t('quiet.letter.notice') }, clock.now());
  }
  async function turn(want: boolean) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      if (want) {
        const api = reminderApi()!;
        let now = await api.getPermission();
        if (now === 'undetermined') now = await api.requestPermission();
        setPermission(now);
        if (now !== 'granted') setProblem('denied');
        else await save(true);
      } else await save(false);
    } catch {
      setProblem('failed');
      await wishBook.tellLetter(letter.id, !want);
    }
    setBusy(false);
  }

  return <View style={{ gap: 8 }}>
    <SwitchRow title={t('quiet.letter.tell')} detail={t('quiet.letter.tellDetail')} value={on} onChange={want => void turn(want)} />
    {problem === 'denied' ? <>
      <Alert>{t('quiet.letter.denied')}</Alert>
      <TextLink onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink>
    </> : null}
    {problem === 'failed' ? <Alert>{t('quiet.letter.tellFailed')}</Alert> : null}
  </View>;
}

/** A copy of one opened letter, by the phone's own share sheet: only after she is told it leaves the app, and taps. */
function Copy({ words }: { words: string }) {
  const t = useWishT();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  async function share() {
    setFailed(false);
    try {
      await Share.share({ message: words });
      setAsking(false);
    } catch { setFailed(true); }
  }
  if (!asking) return <TextLink onPress={() => setAsking(true)}>{t('quiet.letter.share')}</TextLink>;
  return <View style={{ gap: 8 }}>
    <Body size={14}>{t('quiet.letter.leaves')}</Body>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
      <TextLink onPress={() => void share()}>{t('quiet.letter.shareYes')}</TextLink>
      <TextLink onPress={() => { setAsking(false); setFailed(false); }}>{t('quiet.letter.shareNo')}</TextLink>
    </View>
    {failed ? <Alert>{t('quiet.letter.shareFailed')}</Alert> : null}
  </View>;
}
