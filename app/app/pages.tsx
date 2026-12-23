// The page writer: one page each time it opens, saving itself as she writes, with her earlier pages and her old
// journal notes below. Everything stays on the phone; no model reads it.
import { Redirect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { onboarded, startRoute } from '../src/model';
import { useCanUse } from '../src/purchases/provider';
import { daily } from '../src/screens/daily/Daily';
import { useSettings } from '../src/settings';
import { BackLink, Body, Card, Label, PillButton, Screen, TextLink, Title, styles } from '../src/ui';
import { newId, PAGE_MAX } from '../src/wish/book';
import { wishShown } from '../src/wish/open';
import { useWishBook, wishBook } from '../src/wish/phone';
import { AboveKeyboard, Alert, HerLine, NeedPerson, Unreadable, useWishT, WritingBox } from '../src/wish/ui';

const PROMPTS = ['wish.prompt.where', 'wish.prompt.who', 'wish.prompt.ordinary'] as const;
/** A keystroke is on the phone within this long. */
export const SAVE_EVERY_MS = 400;

export default function PagesRoute() {
  const { settings } = useSettings();
  const canUse = useCanUse();
  const saved = useWishBook();
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  // Writing belongs to the journal feature, as "Your scene" did.
  const shown = wishShown(settings, saved);
  if (settings.door !== 'mindset' || shown === false || !canUse('journal')) return <Redirect href="/today" />;
  if (shown === null) return null;
  return <Writer />;
}

function Writer() {
  const t = useWishT();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const journal = daily.useRecord();
  const [id] = useState(() => newId());
  const [text, setText] = useState('');
  const [prompt, setPrompt] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const latest = useRef({ text: '', prompt: 0 });
  const onPhone = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warned = useRef(false);

  /** Puts the page on the phone now. False: it is not there. */
  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const page = latest.current;
    if (!page.text.trim() || page.text === onPhone.current) return true;
    const ok = await wishBook.savePage({ id, ...page });
    if (ok) { onPhone.current = page.text; setSaved(page.text); }
    setNotSaved(!ok);
    return ok;
  }, [id]);

  // Saved again when she leaves this screen or the app, however she does it.
  useEffect(() => {
    const away = AppState.addEventListener('change', state => { if (state !== 'active') void flush(); });
    return () => { away.remove(); void flush(); };
  }, [flush]);

  function write(words: string) {
    setText(words);
    latest.current = { ...latest.current, text: words };
    // Not restarted by the next key, so steady typing is saved too.
    timer.current ??= setTimeout(() => { timer.current = null; void flush(); }, SAVE_EVERY_MS);
  }
  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  async function done() {
    // A failed save keeps her here with the words; a second tap is her choice to leave.
    if (await flush() || warned.current) close();
    else warned.current = true;
  }
  async function remove(pageId: string) {
    const ok = await wishBook.deletePage(pageId);
    setDeleteFailed(!ok);
    if (ok) setConfirming(null);
  }

  const date = (at: number | string) => new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' }).format(new Date(at));
  const older = book?.pages.filter(page => page.id !== id) ?? [];
  const notes = Object.entries(journal.value.journal).sort(([a], [b]) => b.localeCompare(a));

  return <AboveKeyboard>
    <Screen footer={<PillButton onPress={() => void done()}>{t('wish.pages.done')}</PillButton>}>
      <BackLink onPress={() => void done()}>{t('common.back')}</BackLink>
      <Title>{t(book && !book.wish ? 'wish.pages.title' : 'wish.pages.firstTitle')}</Title>
      {book?.wish ? <HerLine text={book.wish.text} typing={typing} /> : null}
      {failed ? <Unreadable retry={() => void retry()} /> : null}
      <Body muted={false}>{t(PROMPTS[prompt])}</Body>
      <TextLink onPress={() => { const next = (prompt + 1) % PROMPTS.length; setPrompt(next); latest.current = { ...latest.current, prompt: next }; }}>{t('wish.pages.another')}</TextLink>
      <WritingBox height={220} accessibilityLabel={t(PROMPTS[prompt])} maxLength={PAGE_MAX} value={text}
        onChangeText={write} onFocus={() => setTyping(true)} onBlur={() => { setTyping(false); void flush(); }} />
      {notSaved ? <View style={{ gap: 4 }}>
        <Alert>{t('wish.notSaved')}</Alert>
        <TextLink onPress={() => void flush()}>{t('reader.retry')}</TextLink>
      </View> : text.trim() && saved === text ? <Label>{t('wish.pages.saved')}</Label> : null}
      <NeedPerson />

      {older.length ? <Label>{t('wish.pages.earlier')}</Label> : null}
      {older.map(page => <Card key={page.id}>
        <Label>{date(page.savedAt)}</Label>
        <Body muted={false}>{page.text}</Body>
        {confirming === page.id ? <View style={[styles.row, { flexWrap: 'wrap' }]}>
          <TextLink onPress={() => void remove(page.id)}>{t('wish.pages.deleteYes')}</TextLink>
          <TextLink onPress={() => { setConfirming(null); setDeleteFailed(false); }}>{t('wish.pages.keep')}</TextLink>
        </View> : <TextLink onPress={() => { setConfirming(page.id); setDeleteFailed(false); }}>{t('wish.pages.delete')}</TextLink>}
        {confirming === page.id && deleteFailed ? <Alert>{t('wish.notSaved')}</Alert> : null}
      </Card>)}

      {journal.failed ? <View style={{ gap: 4 }}>
        <Body>{t('wish.pages.journalUnreadable')}</Body>
        <TextLink onPress={() => void journal.retry()}>{t('reader.retry')}</TextLink>
      </View> : null}
      {notes.length ? <Label>{t('wish.pages.fromJournal')}</Label> : null}
      {notes.map(([day, entry]) => <Card key={day}><Label>{date(`${day}T12:00:00`)}</Label><Body muted={false}>{entry}</Body></Card>)}
    </Screen>
  </AboveKeyboard>;
}
