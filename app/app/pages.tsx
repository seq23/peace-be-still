// The page writer: one page each time it opens, saving itself as she writes, with her earlier pages and her old
// journal notes below. Everything stays on the phone; no model reads it.
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { daily } from '../src/screens/daily/Daily';
import { BackLink, Body, Card, Label, PillButton, Screen, TextLink, Title, styles } from '../src/ui';
import { useAutosave } from '../src/wish/autosave';
import { newId, PAGE_MAX } from '../src/wish/book';
import { WishGate } from '../src/wish/gate';
import { useWishBook, wishBook } from '../src/wish/phone';
import { AboveKeyboard, Alert, HerLine, NeedPerson, Unreadable, useWishT, WritingBox } from '../src/wish/ui';

const PROMPTS = ['wish.prompt.where', 'wish.prompt.who', 'wish.prompt.ordinary'] as const;

export default function PagesRoute() {
  return <WishGate><Writer /></WishGate>;
}

function Writer() {
  const t = useWishT();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const journal = daily.useRecord();
  const [id] = useState(() => newId());
  const [text, setText] = useState('');
  const [prompt, setPrompt] = useState(0);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const warned = useRef(false);
  const { change, flush, saved, notSaved } = useAutosave(words => wishBook.savePage({ id, prompt, text: words }));

  function write(words: string) {
    setText(words);
    change(words);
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
      <TextLink onPress={() => setPrompt((prompt + 1) % PROMPTS.length)}>{t('wish.pages.another')}</TextLink>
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
