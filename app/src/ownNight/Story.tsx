// "Hear from your future self": her hope -> a story about one day after it came true, every word hers to change ->
// read it in her own voice tonight, or keep the words. Nothing is kept or recorded until the server has read
// exactly these words (a story as written has been read; an edited one is sent again, for crisis only).
import { useKeepAwake } from 'expo-keep-awake';
import { getLocales } from 'expo-localization';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../ui/Text';
import { t as say } from '../i18n';
import { crisisLinks } from '../chat/crisisLines';
import { lineLinkProps } from '../chat/HelpLine';
import { useT } from '../settings';
import { fonts, night as dark } from '../theme/tokens';
import { BackLink, Body, Label, NightStatusBar, PillButton, Screen, TextLink, Title, styles, usePalette } from '../ui';
import type { MomentReport } from './api';
import { canRecord, keepRecording, previewRecording } from './adapters';
import { SAVED_NIGHTS_MAX, STORY_RECORDING_MAX_SECONDS, STORY_TEXT_MAX, WHO_MAX, WISH_MAX } from './limits';
import { PlayBack, useTake } from './Recorder';
import type { SavedNight, SavedNights } from './saved';
import { ReportMoment, type OwnNightConsent } from './Screen';
import type { StoryCheckInput, StoryInput, StoryResult } from './storyApi';
import { StorySamples, type SampleUrl } from './StorySamples';

const POLICY = { en: 'https://peacebestillapp.com/privacy', es: 'https://peacebestillapp.com/es/privacidad' } as const;
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type Props = {
  paid: boolean;
  lang: 'en' | 'es';
  saved: SavedNights;
  write: (input: StoryInput) => Promise<StoryResult>;
  /** The server's read of her edited words. */
  check: (input: StoryCheckInput) => Promise<StoryResult>;
  report: (reason: MomentReport) => Promise<boolean>;
  consent: OwnNightConsent;
  close: () => void;
  /** Back to the saved nights, where the kept story now is. */
  kept: () => void;
  plans: () => void;
  sample: SampleUrl;
  /** A saved story opened again. */
  id?: string;
};
type Words = { id: string; wish: string; who: string; story: string; lang: 'en' | 'es'; recording?: string; recordingSeconds?: number };
type Notice = 'busy' | 'offline' | 'limit' | 'checkLimit' | 'checkBusy' | 'saveFailed' | 'full';
const NOTICES = { busy: 'ownNight.story.busy', offline: 'ownNight.story.offline', limit: 'ownNight.story.limit', checkLimit: 'ownNight.story.checkLimit', checkBusy: 'ownNight.story.checkBusy', saveFailed: 'ownNight.saveFailed', full: 'ownNight.full' } as const;
const REFUSED = { other: 'ownNight.story.refused', health: 'ownNight.story.refusedHealth', died: 'ownNight.story.refusedDied' } as const;

const region = () => { try { return getLocales()[0]?.regionCode ?? undefined; } catch { return undefined; } };

export function OwnStoryScreen({ paid, lang, saved, write, check, report, consent, close, kept, plans, sample, id }: Props) {
  const t = useT('journey');
  const c = usePalette();
  const [w, setW] = useState<Words>(() => ({ id: newId(), wish: '', who: '', story: '', lang }));
  const [step, setStep] = useState<'loading' | 'missing' | 'ask' | 'consent' | 'story' | 'record'>(id ? 'loading' : 'ask');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [refused, setRefused] = useState('');
  const [crisis, setCrisis] = useState('');
  /** The words the server has read; anything else is read before it is kept or recorded. */
  const cleared = useRef('');
  const stored = useRef(false);
  const count = useRef(0);
  const busy = useRef(false);
  // Nothing is sent before her yes to the services that read it; an unreadable answer counts as not yet.
  const agreed = useRef(false);
  // The words the recording says (null: she changed them after recording it).
  const spoken = useRef<string | null>(null);
  useEffect(() => { let live = true; void consent.given().then(yes => { if (live && yes) agreed.current = true; }, () => undefined); return () => { live = false; }; }, [consent]);
  useEffect(() => {
    let live = true;
    void saved.list().then(list => {
      if (!live) return;
      count.current = list?.length ?? 0;
      if (!id) return;
      const row = list?.find(n => n.id === id && n.form === 'story');
      if (!row) { setStep('missing'); return; }
      stored.current = true;
      cleared.current = row.scene;
      spoken.current = row.recordingOld ? null : row.scene;
      setW({ id: row.id, wish: row.wish, who: row.who, story: row.scene, lang: row.lang, recording: row.recording, recordingSeconds: row.recordingSeconds });
      setStep('story');
    });
    return () => { live = false; };
  }, [saved, id]);

  const set = (patch: Partial<Words>) => setW(current => ({ ...current, ...patch }));
  const fail = (result: StoryResult, checking: boolean) => {
    if (result.kind === 'crisis') setCrisis(result.text);
    else if (result.kind === 'refused') setRefused(t(REFUSED[result.why]));
    else if (result.kind === 'paused') setRefused(result.text);
    else if (result.kind === 'unavailable') {
      if (result.reason === 'locked') plans();
      else setNotice(result.reason === 'limit' ? (checking ? 'checkLimit' : 'limit') : checking ? 'checkBusy' : result.reason === 'offline' ? 'offline' : 'busy');
    }
  };
  /** One thing at a time: a second tap while the first is out does nothing. */
  async function once(task: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true; setSending(true); setNotice(null); setRefused('');
    try { await task(); } finally { busy.current = false; setSending(false); }
  }

  const ask = () => once(async () => {
    if (!w.wish.trim()) return;
    if (!agreed.current) { setStep('consent'); return; }
    setStep('ask');
    const result = await write({ wish: w.wish, who: w.who.trim() || undefined, lang: w.lang, region: region() });
    if (result.kind !== 'story') { fail(result, false); return; }
    cleared.current = result.story;
    // A new story never takes over the row or the recording of the one before it.
    set({ id: newId(), story: result.story, recording: undefined, recordingSeconds: undefined });
    stored.current = false;
    setStep('story');
  });

  async function isClear() {
    const words = w.story.trim();
    if (!words) return false;
    if (words === cleared.current.trim()) return true;
    const result = await check({ text: words, lang: w.lang, region: region() });
    if (result.kind !== 'clear') { fail(result, true); return false; }
    cleared.current = words;
    return true;
  }
  const oldRecording = (words: Words) => !!words.recording && words.story.trim() !== spoken.current;
  async function keep(words: Words) {
    if (!stored.current && count.current >= SAVED_NIGHTS_MAX) { setNotice('full'); return false; }
    const night: SavedNight = { id: words.id, form: 'story', scene: words.story, wish: words.wish, who: words.who, lang: words.lang, minutes: 45, voice: 'mine', ai: true,
      recording: words.recording, recordingSeconds: words.recordingSeconds, recordingOld: oldRecording(words) || undefined, savedAt: Date.now() };
    const result = await saved.save(night);
    if (!result.ok) { setNotice(result.reason === 'full' ? 'full' : 'saveFailed'); return false; }
    stored.current = true;
    count.current = result.nights.length;
    return true;
  }

  const alert = (text: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{text}</Text>;
  const said = <>
    {refused ? alert(refused) : null}
    {notice ? alert(t(NOTICES[notice], { max: SAVED_NIGHTS_MAX })) : null}
  </>;
  const input = { minHeight: 52, borderWidth: 1, borderColor: c.line, borderRadius: 16, padding: 14, color: c.ink, backgroundColor: c.card, fontFamily: fonts.body, fontSize: 17, textAlignVertical: 'top' as const };

  if (crisis) return <Screen key="crisis">
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.title')}</Title>
    <Text accessibilityRole="alert" style={{ color: c.ink, fontFamily: fonts.body, fontSize: 17, lineHeight: 25 }}>{crisis}</Text>
    {crisisLinks(crisis, w.lang).map(link => <Pressable key={link.url} accessibilityRole="link" {...lineLinkProps(link.url)}
      style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderColor: c.accent, borderRadius: 24 }}>
      <Text style={{ color: c.ink, fontFamily: fonts.strong, fontSize: 16 }}>{say(link.label, { ...link.values, locale: w.lang })}</Text>
    </Pressable>)}
    {/* A story kept before this edit is still on the phone, so "nothing was kept" is only said when none was. */}
    {!stored.current && <Body>{t('ownNight.crisisNothingSaved')}</Body>}
    <TextLink onPress={() => { cleared.current = ''; stored.current = false; setW({ id: newId(), wish: '', who: '', story: '', lang }); setCrisis(''); setStep('ask'); }}>{t('ownNight.writeAgain')}</TextLink>
  </Screen>;

  if (step === 'loading') return <Screen><BackLink onPress={close}>{t('common.back')}</BackLink></Screen>;
  if (step === 'missing') return <Screen>
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.title')}</Title>
    <Body>{t('ownNight.notFound')}</Body>
  </Screen>;

  if (!paid) return <Screen>
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.title')}</Title>
    <Body>{t('ownNight.story.locked')}</Body>
    <StorySamples lang={lang} url={sample} />
    <PillButton onPress={plans}>{t('ownNight.seePlans')}</PillButton>
  </Screen>;

  // The whole screen, read from the top: her first hope waits on this (Apple 5.1.2(i)).
  if (step === 'consent') return <Screen key="consent">
    <BackLink onPress={() => setStep('ask')}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.consent.title')}</Title>
    <View style={{ gap: 10 }}>
      <Body muted={false} size={15}>{t('ownNight.story.consent.body')}</Body>
      <TextLink onPress={() => void Linking.openURL(POLICY[w.lang])}>{t('ownNight.consent.policy')}</TextLink>
    </View>
    <PillButton onPress={() => { agreed.current = true; void consent.give().catch(() => undefined); void ask(); }}>{t('ownNight.story.consent.agree')}</PillButton>
    <TextLink onPress={() => setStep('ask')}>{t('ownNight.cancel')}</TextLink>
  </Screen>;

  if (step === 'record') return <Reading words={w} back={() => setStep('story')} kept={kept}
    recorded={async (uri, seconds) => {
      const next = { ...w, recording: uri, recordingSeconds: seconds };
      // keep() marks the row from these words; a save that fails leaves the old recording's words as they were.
      const before = spoken.current;
      spoken.current = next.story.trim();
      if (!(await keep(next))) { spoken.current = before; return false; }
      setW(next);
      return true;
    }} />;

  if (step === 'story') return <Screen key="story">
    <BackLink onPress={() => (stored.current ? kept() : setStep('ask'))}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.yours')}</Title>
    <Body size={14}>{t('ownNight.story.writtenWithAi')}</Body>
    <TextInput accessibilityLabel={t('ownNight.story.yours')} multiline maxLength={STORY_TEXT_MAX} editable={!sending} value={w.story}
      onChangeText={story => set({ story })} style={[input, { minHeight: 320, fontFamily: fonts.serif, fontSize: 19, lineHeight: 29 }]} />
    <ReportMoment report={report} labels={{ open: 'ownNight.story.report', sent: 'ownNight.story.report.sent' }} />
    {w.recording ? <PlayBack uri={w.recording} maxSeconds={STORY_RECORDING_MAX_SECONDS} /> : null}
    {oldRecording(w) && <Body size={14}>{t('ownNight.story.oldRecording')}</Body>}
    {said}
    {(canRecord() || previewRecording(w.lang)) && <PillButton disabled={sending || !w.story.trim()}
      onPress={() => void once(async () => { if ((await isClear()) && (await keep(w))) setStep('record'); })}>{t('ownNight.story.record')}</PillButton>}
    <TextLink disabled={sending || !w.story.trim()} onPress={() => void once(async () => { if ((await isClear()) && (await keep(w))) kept(); })}>{t('ownNight.story.keep')}</TextLink>
  </Screen>;

  return <Screen key="ask">
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.story.title')}</Title>
    <Body>{t('ownNight.story.entry')}</Body>
    <StorySamples lang={lang} url={sample} />
    <Label>{t('ownNight.story.wish')}</Label>
    <TextInput accessibilityLabel={t('ownNight.story.wish')} multiline maxLength={WISH_MAX} editable={!sending} value={w.wish}
      onChangeText={wish => set({ wish })} style={[input, { minHeight: 116 }]} />
    <Body size={14}>{t('ownNight.story.wishHint')}</Body>
    <Label>{t('ownNight.story.who')}</Label>
    <TextInput accessibilityLabel={t('ownNight.story.who')} maxLength={WHO_MAX} editable={!sending} value={w.who} onChangeText={who => set({ who })} style={input} />
    <Body size={14}>{t('ownNight.story.whoHint')}</Body>
    {said}
    {sending ? <Text accessibilityLiveRegion="polite" style={{ color: c.ink, fontFamily: fonts.body, fontSize: 16 }}>{t('ownNight.story.writing')}</Text>
      : <PillButton disabled={!w.wish.trim()} onPress={() => void ask()}>{t('ownNight.story.write')}</PillButton>}
  </Screen>;
}

const PROBLEMS = { denied: 'ownNight.story.micDenied', failed: 'ownNight.story.recordFailed', short: 'ownNight.story.recordShort', full: 'ownNight.story.phoneFull' } as const;
const NOTES = { stopped: 'ownNight.story.recordingStopped', quiet: 'ownNight.recordQuiet' } as const;

/** Her story filling a night screen while she reads it aloud. The screen stays awake; Stop stays at the bottom. */
function Reading({ words, recorded, back, kept }: { words: Words; recorded: (uri: string, seconds: number) => Promise<boolean>; back: () => void; kept: () => void }) {
  const t = useT('journey');
  useKeepAwake();
  const [unkept, setUnkept] = useState(false);
  const took = (uri: string, seconds: number) => { setUnkept(false); void recorded(uri, seconds).then(ok => setUnkept(!ok)); };
  const { state, start, stop } = useTake(uri => keepRecording(uri, words.id), took, undefined, STORY_RECORDING_MAX_SECONDS);
  const test = previewRecording(words.lang);
  const recording = state === 'recording';
  const line = (text: string, role?: 'alert') => <Text accessibilityRole={role} accessibilityLiveRegion="polite" style={{ color: dark.ink, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{text}</Text>;
  return <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: dark.bg }}>
    <NightStatusBar />
    <View style={{ paddingHorizontal: 20 }}><TextLink color={dark.glow} onPress={back}>{t('common.back')}</TextLink></View>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12 }}>
      <Text style={{ color: dark.ink, fontFamily: fonts.serif, fontSize: 24, lineHeight: 37 }}>{words.story}</Text>
    </ScrollView>
    <View style={[styles.footer, { borderColor: dark.line, backgroundColor: dark.raised, gap: 8 }]}>
      {recording ? <>
        {line(t('ownNight.story.recording'))}
        <Text style={{ color: dark.muted, fontFamily: fonts.body, fontSize: 14 }}>{t('ownNight.leaveDrops')}</Text>
      </> : null}
      {state === 'stopped' || state === 'quiet' ? line(t(NOTES[state])) : null}
      {state === 'denied' || state === 'failed' || state === 'short' || state === 'full' ? line(t(PROBLEMS[state]), 'alert') : null}
      {unkept ? line(t('ownNight.story.recordFailed'), 'alert') : null}
      {state === 'denied' ? <TextLink color={dark.glow} onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink> : null}
      <PillButton onPress={() => (recording ? stop() : test ? took(test.uri, test.seconds) : void start())}>{t(recording ? 'ownNight.stop' : 'ownNight.story.record')}</PillButton>
      {!recording && words.recording ? <>
        <PlayBack uri={words.recording} maxSeconds={STORY_RECORDING_MAX_SECONDS} color={dark.glow} />
        <TextLink color={dark.glow} onPress={kept}>{t('ownNight.story.keep')}</TextLink>
      </> : null}
    </View>
  </SafeAreaView>;
}
