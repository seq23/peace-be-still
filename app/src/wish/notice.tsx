// Notice and return: what showed up, three lines of thank you, one small thing, and letting go. Everything stays
// on the phone; no model reads it, nothing is scored, and nothing here says what will happen.
import React, { useState } from 'react';
import { View } from 'react-native';
import { clock } from '../clock';
import { BackLink, Body, Card, Label, PillButton, SwitchRow, TextLink, styles } from '../ui';
import { useAutosave } from './autosave';
import { newId, SEEN_MAX, type Book } from './book';
import { wishBook, wishWays } from './phone';
import { Alert, useWishT, WritingBox } from './ui';
import { LINE_MAX, practiceDay, todayOf, type Ways } from './ways';

type Typing = (typing: boolean) => void;
const today = () => practiceDay(clock.now());

/** Said when a box is not on the phone, with the way to try again. */
function NotSaved({ retry }: { retry: () => Promise<boolean> }) {
  const t = useWishT();
  return <View style={{ gap: 4 }}>
    <Alert>{t('wish.notSaved')}</Alert>
    <TextLink onPress={() => void retry()}>{t('reader.retry')}</TextLink>
  </View>;
}

/** "It's showing up": a line about what happened, the lines she has kept, and the day she says it is here. */
export function Showing({ book, onTyping }: { book: Book; onTyping: Typing }) {
  const t = useWishT();
  const [id, setId] = useState(() => newId());
  const [text, setText] = useState('');
  const box = useAutosave(words => wishBook.saveSeen(id, words));
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [arriving, setArriving] = useState(false);
  const [notArrived, setNotArrived] = useState(false);
  const wish = book.wish;

  async function keep() {
    onTyping(false);
    if (!await box.flush()) return;
    box.reset();
    setText('');
    setId(newId());
  }
  async function remove(line: string) {
    const ok = await wishBook.deleteSeen(line);
    setDeleteFailed(!ok);
    if (ok) setConfirming(null);
  }
  async function arrive(wishId: string) {
    const ok = await wishBook.arrive(wishId);
    setNotArrived(!ok);
    if (ok) setArriving(false);
  }

  const date = (at: number) => new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' }).format(new Date(at));
  // The one in the box is not listed under it as well.
  const kept = book.seen.filter(line => line.id !== id);

  return <View style={{ gap: 12 }}>
    {wish?.arrivedAt ? <Label>{t('wish.today.arrived', { date: date(wish.arrivedAt) })}</Label> : null}
    {wish ? <>
      <WritingBox height={110} accessibilityLabel={t('wish.showing.body')} maxLength={SEEN_MAX} value={text}
        onChangeText={words => { setText(words); box.change(words); }}
        onFocus={() => onTyping(true)} onBlur={() => { onTyping(false); void box.flush(); }} />
      <PillButton disabled={!text.trim()} onPress={() => void keep()}>{t('wish.showing.keep')}</PillButton>
      {box.notSaved ? <NotSaved retry={box.flush} /> : null}
    </> : null}

    {kept.length ? null : <Body size={15}>{t('wish.showing.empty')}</Body>}
    {kept.map(line => <Card key={line.id}>
      <Label>{date(line.at)}</Label>
      <Body muted={false}>{line.text}</Body>
      {confirming === line.id ? <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <TextLink onPress={() => void remove(line.id)}>{t('wish.pages.deleteYes')}</TextLink>
        <TextLink onPress={() => { setConfirming(null); setDeleteFailed(false); }}>{t('wish.pages.keep')}</TextLink>
      </View> : <TextLink onPress={() => { setConfirming(line.id); setDeleteFailed(false); }}>{t('wish.showing.delete')}</TextLink>}
      {confirming === line.id && deleteFailed ? <Alert>{t('wish.notSaved')}</Alert> : null}
    </Card>)}

    {wish && !wish.arrivedAt ? arriving ? <View style={{ gap: 4 }}>
      <Body size={14}>{t('wish.showing.hereNote')}</Body>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <TextLink onPress={() => void arrive(wish.id)}>{t('wish.showing.hereYes')}</TextLink>
        <TextLink onPress={() => { setArriving(false); setNotArrived(false); }}>{t('wish.showing.hereNo')}</TextLink>
      </View>
      {notArrived ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
    </View> : <TextLink onPress={() => setArriving(true)}>{t('wish.showing.here')}</TextLink> : null}
  </View>;
}

const EMPTY = ['', '', ''];

/** Three lines of thank you, kept as one of her pages. "Keep going" adds a line. */
export function Thanks({ onTyping, onDone }: { onTyping: Typing; onDone: () => void }) {
  const t = useWishT();
  const [id] = useState(() => newId());
  const [lines, setLines] = useState(EMPTY);
  const [warned, setWarned] = useState(false);
  const box = useAutosave(words => (words.trim()
    ? wishBook.savePage({ id, prompt: 0, text: `${t('wish.now.thanks')}\n${words}` })
    : Promise.resolve(true)));
  const joined = (all: string[]) => all.filter(line => line.trim()).join('\n');
  function write(at: number, words: string) {
    const next = lines.map((line, i) => (i === at ? words : line));
    setLines(next);
    box.change(joined(next));
  }
  async function done() {
    // A failed save keeps her here with the words; a second tap is her choice to leave.
    if (await box.flush() || warned) onDone();
    else setWarned(true);
  }
  return <View style={{ gap: 12 }}>
    {lines.map((line, at) => <WritingBox key={at} height={52} multiline={false} maxLength={LINE_MAX} value={line}
      accessibilityLabel={t('wish.thanks.line', { n: at + 1 })} placeholder={t('wish.now.thanks')}
      onChangeText={words => write(at, words)} onFocus={() => onTyping(true)} onBlur={() => { onTyping(false); void box.flush(); }} />)}
    <TextLink onPress={() => setLines([...lines, ''])}>{t('wish.thanks.more')}</TextLink>
    <PillButton onPress={() => void done()}>{t('wish.pages.done')}</PillButton>
    {box.notSaved ? <NotSaved retry={box.flush} /> : joined(lines) && box.saved === joined(lines) ? <Label>{t('wish.pages.saved')}</Label> : null}
  </View>;
}

interface Kept { wishId: string; ways: Ways; onTyping: Typing }

/** A line in today's count that saves itself; empty is kept too, so clearing it is her choice. */
function DayLine({ wishId, ways, field, label, onTyping }: Kept & { field: 'thing' | 'then'; label: string }) {
  const t = useWishT();
  const day = today();
  const [typed, setTyped] = useState<string | null>(null);
  const box = useAutosave(words => wishWays.thing(wishId, day, field, words));
  return <View style={{ gap: 6 }}>
    <Label>{label}</Label>
    <WritingBox height={84} accessibilityLabel={label} maxLength={LINE_MAX} value={typed ?? todayOf(ways, day)[field]}
      placeholder={t(`wish.one.${field}.start`)}
      onChangeText={words => { setTyped(words); box.change(words); }}
      onFocus={() => onTyping(true)} onBlur={() => { onTyping(false); void box.flush(); }} />
    {box.notSaved ? <NotSaved retry={box.flush} /> : null}
  </View>;
}

/** Acting as if, as one small thing today, with what she will do if something gets in the way. */
export function OneThing(props: Kept) {
  const t = useWishT();
  const [notSaved, setNotSaved] = useState(false);
  const day = today();
  const done = todayOf(props.ways, day).did > 0;
  return <View style={{ gap: 12 }}>
    <DayLine {...props} field="thing" label={t('wish.one.thing')} />
    <DayLine {...props} field="then" label={t('wish.one.then')} />
    {done ? <Body muted={false}>{t('wish.one.done')}</Body>
      : <PillButton onPress={() => void wishWays.did(props.wishId, day).then(ok => setNotSaved(!ok))}>{t('wish.one.did')}</PillButton>}
    {notSaved ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
  </View>;
}

/** Mine to do stays. Not mine to carry is typed, let go and never stored: not in a file, not anywhere. */
export function LetGo({ book, ...props }: Kept & { book: Book }) {
  const t = useWishT();
  const [theirs, setTheirs] = useState('');
  const [released, setReleased] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const [notSet, setNotSet] = useState(false);
  async function letItGo() {
    setTheirs('');
    props.onTyping(false);
    const ok = await wishWays.release(props.wishId, today());
    setNotSaved(!ok);
    setReleased(ok);
  }
  return <View style={{ gap: 12 }}>
    <DayLine {...props} field="thing" label={t('wish.letgo.mine')} />
    <View style={{ gap: 6 }}>
      <Label>{t('wish.letgo.notMine')}</Label>
      <WritingBox height={110} accessibilityLabel={t('wish.letgo.notMine')} maxLength={LINE_MAX} value={theirs}
        onChangeText={words => { setTheirs(words); setReleased(false); }}
        onFocus={() => props.onTyping(true)} onBlur={() => props.onTyping(false)} />
      <Body size={14}>{t('wish.letgo.note')}</Body>
    </View>
    <PillButton disabled={!theirs.trim()} onPress={() => void letItGo()}>{t('wish.letgo.button')}</PillButton>
    {released ? <Body muted={false}>{t('wish.letgo.done')}</Body> : null}
    {notSaved ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
    <SwitchRow title={t('wish.letgo.monthly')} detail={t('wish.letgo.monthlyNote', { day: book.monthly ?? clock.now().getDate() })}
      value={book.monthly !== null}
      onChange={on => void wishBook.setMonthly(on ? clock.now().getDate() : null).then(ok => setNotSet(!ok))} />
    {notSet ? <Alert>{t('wish.way.notSaved')}</Alert> : null}
  </View>;
}
