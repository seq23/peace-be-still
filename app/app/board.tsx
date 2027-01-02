// My board: her pictures under her wish, on the Mindset door only. The pictures come from the phone's own picker, so
// no photo access is asked for; the board keeps its own small copies (../src/board/phone.ts) and nothing is sent.
import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { FREE_BOARD, type Photo } from '../src/board/book';
import { boardOffered, boardShown } from '../src/board/open';
import { board, boardCanRun, dropPickedCopies, pickPictures, pictureUri, useBoard } from '../src/board/phone';
import { canUse } from '../src/gates';
import { rulesAge, onboarded, startRoute } from '../src/model';
import { usePurchases } from '../src/purchases/provider';
import { useSettings } from '../src/settings';
import { fonts } from '../src/theme/tokens';
import { BackLink, Body, PillButton, Screen, TextLink, Title, hangulWords, usePalette } from '../src/ui';
import { useWishBook } from '../src/wish/phone';
import { Alert, useWide, useWishT } from '../src/wish/ui';
import { Text } from '../src/ui/Text';

export default function BoardRoute() {
  const { settings } = useSettings();
  const saved = useBoard();
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  const shown = boardShown(settings, saved, boardCanRun());
  if (settings.door !== 'mindset' || shown === false) return <Redirect href="/today" />;
  if (shown === null) return null;
  return <BoardScreen />;
}

function BoardScreen() {
  const { settings } = useSettings();
  const { paid } = usePurchases();
  const t = useWishT();
  const c = usePalette();
  const router = useRouter();
  // Two pictures across a small phone, three across a wider one.
  const width = useWide() ? '31.5%' as const : '48.5%' as const;
  const { photos, failed, retry } = useBoard();
  const wish = useWishBook().book?.wish;
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<'one' | 'all' | null>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<{ key: 'board.pickFailed' | 'board.notSaved' | 'board.missed'; count?: number } | null>(null);
  const busy = useRef(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/today'));
  const back = <BackLink onPress={leave}>{t('common.back')}</BackLink>;
  if (failed) return <Screen>
    {back}
    <Body muted={false}>{t('board.unreadable')}</Body>
    <TextLink onPress={() => void retry()}>{t('reader.retry')}</TextLink>
  </Screen>;
  if (!photos) return null;

  const max = canUse('bigBoard', { paid, age: rulesAge(settings) }) ? Infinity : FREE_BOARD;
  const full = photos.length >= max;
  const canAdd = boardOffered(settings, boardCanRun());
  const say = (photo: Photo) => t('board.picture', { n: photos.indexOf(photo) + 1, total: photos.length });

  async function add() {
    if (busy.current || full) return;
    busy.current = true;
    setProblem(null);
    setAsking(null);
    try {
      const picked = await pickPictures(max - (board.state().photos?.length ?? 0));
      if (!picked.length) return;
      setAdding(true);
      const result = await board.add(picked, max);
      if (!result.saved) setProblem({ key: 'board.notSaved' });
      else if (result.missed) setProblem({ key: 'board.missed', count: result.missed });
    } catch {
      setProblem({ key: 'board.pickFailed' });
    } finally {
      dropPickedCopies();
      setAdding(false);
      busy.current = false;
    }
  }
  /** Saves one change; a change that did not save is said. */
  async function change(job: Promise<boolean>) {
    const ok = await job;
    setProblem(ok ? null : { key: 'board.notSaved' });
    if (ok) setAsking(null);
    return ok;
  }
  const trouble = problem ? <Alert>{t(problem.key, problem.count ? { count: problem.count } : {})}</Alert> : null;
  const confirm = (text: string, yes: string, no: string, act: () => void) => <View style={{ gap: 4 }}>
    <Body size={14} muted={false}>{text}</Body>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
      <TextLink onPress={act}>{yes}</TextLink>
      <TextLink onPress={() => { setAsking(null); setProblem(null); }}>{no}</TextLink>
    </View>
  </View>;

  const viewed = photos.find(photo => photo.file === open);
  if (viewed) {
    const at = photos.indexOf(viewed);
    const close = () => { setOpen(null); setAsking(null); setProblem(null); };
    return <Screen>
      <BackLink onPress={close}>{t('board.title')}</BackLink>
      <Picture file={viewed.file} label={say(viewed)} whole />
      <Body size={15}>{say(viewed)}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 20 }}>
        <TextLink disabled={at === 0} onPress={() => void change(board.move(viewed.file, -1))}>{t('board.earlier')}</TextLink>
        <TextLink disabled={at === photos.length - 1} onPress={() => void change(board.move(viewed.file, 1))}>{t('board.later')}</TextLink>
      </View>
      {asking === 'one'
        ? confirm(t('board.removeAsk'), t('board.removeYes'), t('board.removeNo'), () => void change(board.remove(viewed.file)).then(ok => { if (ok) setOpen(null); }))
        : <TextLink onPress={() => setAsking('one')}>{t('board.remove')}</TextLink>}
      {trouble}
    </Screen>;
  }

  const words = wish ? hangulWords(wish.text) : null;
  // Empty places she can tap: the six of a board without a plan.
  const slots = canAdd && (max === FREE_BOARD || !photos.length) ? Math.max(0, FREE_BOARD - photos.length) : 0;
  return <Screen footer={canAdd && !full ? <PillButton disabled={adding} onPress={() => void add()}>{t(adding ? 'board.adding' : 'board.add')}</PillButton> : undefined}>
    {back}
    <Title>{t('board.title')}</Title>
    {wish && words ? <Text lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }, words.style]}>{wish.text}</Text> : null}
    {photos.length ? null : <Body>{t('board.empty')}</Body>}
    {trouble}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {photos.map(photo => <Pressable key={photo.file} accessibilityRole="button" accessibilityLabel={say(photo)} onPress={() => { setOpen(photo.file); setAsking(null); setProblem(null); }} style={{ width }}>
        <Picture file={photo.file} />
      </Pressable>)}
      {/* An empty place is built like a filled one, so the two are the same size: the width outside, the shape inside. */}
      {Array.from({ length: slots }, (_, i) => <Pressable key={`slot-${i}`} testID="board-slot" accessibilityRole="button" accessibilityLabel={t('board.add')} disabled={adding} onPress={() => void add()} style={{ width }}>
        <View style={{ width: '100%', aspectRatio: 0.8, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 28, color: c.muted }}>+</Text>
        </View>
      </Pressable>)}
    </View>
    {full && canAdd ? <View style={{ gap: 2 }}>
      <Body muted={false} size={15}>{t('board.full', { count: FREE_BOARD })}</Body>
      {rulesAge(settings) === 'child' ? null : <TextLink onPress={() => router.push('/paid')}>{`${t('board.plans')}  ›`}</TextLink>}
    </View> : null}
    <Body size={13}>{t('board.private')}</Body>
    <Body size={13}>{t('board.practice')}</Body>
    {photos.length ? (asking === 'all'
      ? <>{confirm(t('board.removeAllAsk'), t('board.removeAllYes'), t('board.removeAllNo'), () => void change(board.removeAll()))}</>
      : <TextLink onPress={() => setAsking('all')}>{t('board.removeAll')}</TextLink>) : null}
  </Screen>;
}

/** Her picture, held in memory only: the image library writes no second copy of it anywhere. */
function Picture({ file, label, whole = false }: { file: string; label?: string; whole?: boolean }) {
  const c = usePalette();
  return <Image testID="board-picture" source={{ uri: pictureUri(file) }} recyclingKey={file} cachePolicy="memory" contentFit={whole ? 'contain' : 'cover'}
    accessible={!!label} accessibilityLabel={label} style={{ width: '100%', aspectRatio: whole ? 0.75 : 0.8, borderRadius: 14, backgroundColor: c.line }} />;
}
