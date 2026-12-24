// The quiet ways. Each says what it is for, keeps what it keeps on this phone, and says how to erase it.
// No model reads anything here, and nothing here sends anything anywhere.
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { clock } from '../clock';
import { Body, Card, Label, PillButton, TextLink, usePalette } from '../ui';
import { fonts } from '../theme/tokens';
import { useAutosave } from './autosave';
import { isSealed, lettersReady, newId, opensOn, PAGE_MAX, SPANS, type Book, type Letter as Sealed, type Span } from './book';
import { wishBook } from './phone';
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
  const [sealed, setSealed] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useAutosave(words => wishBook.keepLetterDraft(words));

  const day = today();
  const date = (at: number | string) => new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' })
    .format(new Date(typeof at === 'string' ? `${at}T12:00:00` : at));
  const ready = lettersReady(book.letters, day);
  const waiting = book.letters.filter(letter => isSealed(letter, day)).sort((a, b) => a.opensOn.localeCompare(b.opensOn));
  const opened = book.letters.filter(letter => letter.openedAt);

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
      setSealed(opens);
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
      {sealed ? <Body muted={false}>{t('quiet.letter.sealed', { date: date(sealed) })}</Body> : null}
    </View>

    {waiting.length ? <Label>{t('quiet.letter.waiting')}</Label> : null}
    {waiting.map(letter => <Kept key={letter.id} letter={letter} title={t('quiet.letter.waitingOne', { date: date(letter.opensOn) })}
      note={t('quiet.letter.written', { date: date(letter.at) })} />)}
    {opened.length ? <Label>{t('quiet.letter.opened')}</Label> : null}
    {opened.map(letter => <Kept key={letter.id} letter={letter} title={t('quiet.letter.written', { date: date(letter.at) })} body={letter.text} />)}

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
    <Body size={13}>{t('quiet.rewrite.private')}</Body>
    <TextLink onPress={() => router.push('/pages')}>{`${t('quiet.rewrite.pages')}  ›`}</TextLink>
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
function Kept({ letter, title, note, body }: { letter: Sealed; title: string; note?: string; body?: string }) {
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
    {sure ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
      <TextLink danger onPress={() => void remove()}>{t('quiet.letter.deleteYes')}</TextLink>
      <TextLink onPress={() => { setSure(false); setFailed(false); }}>{t('quiet.letter.keep')}</TextLink>
    </View> : <TextLink onPress={() => setSure(true)}>{t('quiet.letter.delete')}</TextLink>}
    {failed ? <Alert>{t('wish.notSaved')}</Alert> : null}
  </Card>;
}
