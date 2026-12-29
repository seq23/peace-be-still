// "Write your own night": the saved nights on this phone, and the editor (wish -> one short moment she can change
// -> voice -> save). Paid adults only; a free adult sees what it is and the existing price screen. When the moment
// cannot be written (offline, busy, today's private messages used) the editor stays open for her to write it.
import { getLocales } from 'expo-localization';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text, TextInput } from '../ui/Text';
import { t as say, type Key } from '../i18n';
import { crisisLinks } from '../chat/crisisLines';
import { lineLinkProps } from '../chat/HelpLine';
import { PAID_CHAT_MESSAGES } from '../gates';
import { useT } from '../settings';
import { useWishT } from '../wish/ui';
import { fonts } from '../theme/tokens';
import { BackLink, Body, Card, Label, PillButton, Screen, TextLink, Title, styles, usePalette } from '../ui';
import { REPORT_REASONS, type MomentReport, type SceneResult } from './api';
import { canRecord, previewRecording, recordingExists } from './adapters';
import { OWN_NIGHT_MINUTES, SAVED_NIGHTS_MAX, SCENE_MAX, WHO_MAX, WISH_MAX, type OwnNightMinutes } from './limits';
import { PlayBack, Recorder } from './Recorder';
import type { NightVoice, SavedNight, SavedNights } from './saved';
import type { DraftShelf } from './shelf';

type Write = (input: { wish: string; who?: string; lang: 'en' | 'es'; region?: string }) => Promise<SceneResult>;
/** Her one-time yes (Apple 5.1.2(i)) to the services that read her wish, asked before the first one is sent. */
export type OwnNightConsent = { given: () => Promise<boolean>; give: () => Promise<void> };
/** The privacy policy in her language (legal/privacy.md, legal/es/privacidad.md). */
const POLICY = { en: 'https://peacebestillapp.com/privacy', es: 'https://peacebestillapp.com/es/privacidad' } as const;
type Props = {
  /** A saved "future self" story, opened on its own screen; it never opens the moment editor. */
  editStory?: (id: string) => void;
  paid: boolean;
  lang: 'en' | 'es';
  saved: SavedNights;
  write: Write;
  /** Sends a reason-only report of an AI-written moment; resolves whether the server took it. */
  report: (reason: MomentReport) => Promise<boolean>;
  consent: OwnNightConsent;
  close: () => void;
  plans: () => void;
  play: (id: string) => void;
  /** Opens straight into the editor (the web preview's ?state=… switches). */
  startEditing?: boolean;
  /** Her saved wish, on this phone. It fills a new night's hope only once she has said yes to the services above. */
  hope?: string;
  /** Keeps what is typed and not saved yet. Absent in the preview. */
  drafts?: DraftShelf;
};
type Draft = Omit<SavedNight, 'savedAt' | 'ai'> & { ai: boolean; isNew: boolean };
type Notice = 'busy' | 'offline' | 'limit' | 'saveFailed' | 'needRecording' | 'full';

/** The words kept from an editor that was closed before saving; null when there are none, or they are not words. */
function readDraft(text: string | null): Partial<Draft> | null {
  let value: Record<string, unknown>;
  try { value = JSON.parse(text ?? 'null') as Record<string, unknown>; } catch { return null; }
  if (!value || (!value.wish && !value.who && !value.scene)) return null;
  const words = (v: unknown) => (typeof v === 'string' ? v : '');
  return { wish: words(value.wish), who: words(value.who), scene: words(value.scene), ai: value.ai === true,
    ...(value.lang === 'en' || value.lang === 'es' ? { lang: value.lang } : {}) };
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const blank = (lang: 'en' | 'es'): Draft => ({ id: newId(), wish: '', who: '', scene: '', lang, minutes: 45, voice: 'phone', ai: false, isNew: true });

export function OwnNightScreen({ paid, lang, saved, write, report, consent, close, plans, play, startEditing, hope, drafts, editStory }: Props) {
  const t = useT('journey');
  const c = usePalette();
  const [nights, setNights] = useState<SavedNight[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(startEditing ? blank(lang) : null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    let live = true;
    // Files no row names are removed first; then the list. Unread is said, never shown as "no nights".
    void saved.sweep().then(() => saved.list()).then(list => { if (live) { setNights(list); setUnread(!list); } });
    return () => { live = false; };
  }, [saved]);

  async function clearAll() {
    setDeleteFailed(false);
    const result = await saved.clear();
    if (result.ok) { setNights(result.nights); setUnread(false); setConfirming(null); } else setDeleteFailed(true);
  }
  async function remove(id: string) {
    setDeleteFailed(false);
    const result = await saved.remove(id);
    if (result.ok) { setNights(result.nights); setConfirming(null); } else setDeleteFailed(true);
  }

  if (draft && paid) return <Editor draft={draft} hope={draft.isNew ? hope : undefined} write={write} report={report} consent={consent} saved={saved} drafts={drafts} count={nights?.length ?? 0}
    done={list => { if (list) setNights(list); setDraft(null); }} />;

  const full = (nights?.length ?? 0) >= SAVED_NIGHTS_MAX;
  const voiceName = (voice: NightVoice) => t(voice === 'mine' ? 'ownNight.voice.mine' : 'ownNight.voice.phone');
  const list = nights && <View style={{ gap: 10 }}>
    <Label>{t('ownNight.saved')}</Label>
    <Body size={14}>{!paid ? t('ownNight.savedLocked') : nights.length ? t('ownNight.savedCount', { count: nights.length, max: SAVED_NIGHTS_MAX }) : t('ownNight.none')}</Body>
    {nights.map(night => {
      const found = !night.recording || recordingExists(night.recording);
      const story = night.form === 'story';
      const words = <>
        <Text numberOfLines={2} style={[styles.t3, { color: c.ink }]}>{story ? t('ownNight.story.title') : night.scene}</Text>
        <Body size={14}>{story ? t(night.recording ? 'ownNight.story.aiLabel' : 'ownNight.story.writtenWithAi') : t('ownNight.row', { minutes: night.minutes, voice: voiceName(night.voice) })}</Body>
        {!found && <Body size={14} muted={false}>{t('ownNight.recordingMissing')}</Body>}
      </>;
      return <Card key={night.id}>
        {paid ? <Pressable accessibilityRole="button" onPress={() => (story && !(night.recording && found) ? editStory?.(night.id) : play(night.id))} style={{ gap: 4, minHeight: 44 }}>{words}</Pressable>
          : <View style={{ gap: 4 }}>{words}</View>}
        {confirming === night.id ? <View style={{ gap: 4 }}>
          <Body muted={false}>{t('ownNight.deleteConfirm')}</Body>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            <TextLink onPress={() => void remove(night.id)}>{t('ownNight.deleteYes')}</TextLink>
            <TextLink onPress={() => setConfirming(null)}>{t('ownNight.deleteNo')}</TextLink>
          </View>
        </View> : <View style={[styles.row, { flexWrap: 'wrap' }]}>
          {paid ? <TextLink onPress={() => (story ? editStory?.(night.id) : setDraft({ ...night, ai: night.ai ?? false, isNew: false }))}>{t('ownNight.edit')}</TextLink>
            : night.recording && found ? <PlayBack uri={night.recording} /> : null}
          <TextLink onPress={() => { setDeleteFailed(false); setConfirming(night.id); }}>{t('ownNight.delete')}</TextLink>
        </View>}
      </Card>;
    })}
    {deleteFailed && <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{t('ownNight.deleteFailed')}</Text>}
  </View>;
  const warning = (text: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{text}</Text>;
  // A list that stays unreadable has one way out, and only on her confirmed word.
  const unreadNote = unread && <View style={{ gap: 6 }}>
    {warning(t('ownNight.readFailed'))}
    {confirming === 'all' ? <View style={{ gap: 4 }}>
      <Body muted={false}>{t('ownNight.deleteAllConfirm')}</Body>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <TextLink onPress={() => void clearAll()}>{t('ownNight.deleteAllYes')}</TextLink>
        <TextLink onPress={() => setConfirming(null)}>{t('ownNight.deleteAllNo')}</TextLink>
      </View>
    </View> : <TextLink onPress={() => { setDeleteFailed(false); setConfirming('all'); }}>{t('ownNight.deleteAll')}</TextLink>}
    {deleteFailed && warning(t('ownNight.deleteAllFailed'))}
  </View>;

  // Without a plan: what it is and the price screen; nights already on this phone can still be played back once
  // and deleted. Playing a night, writing and recording stay paid.
  if (!paid) return <Screen>
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.title')}</Title>
    <Body>{t('ownNight.locked')}</Body>
    <PillButton onPress={plans}>{t('ownNight.seePlans')}</PillButton>
    {unreadNote}
    {nights?.length ? list : null}
  </Screen>;

  return <Screen>
    <BackLink onPress={close}>{t('common.back')}</BackLink>
    <Label>{t('journey.livingInTheEnd.name')}</Label>
    <Title>{t('ownNight.title')}</Title>
    <Body>{t('ownNight.intro')}</Body>
    {unreadNote}
    {list}
    {full ? <Body muted={false}>{t('ownNight.full', { max: SAVED_NIGHTS_MAX })}</Body>
      : nights && <PillButton onPress={() => setDraft(blank(lang))}>{t('ownNight.new')}</PillButton>}
  </Screen>;
}

export function Choices<T extends string | number>({ label, options, value, onChange }: { label: string; options: Array<{ value: T; text: string }>; value: T; onChange: (v: T) => void }) {
  return <View style={{ gap: 8 }}>
    <Label>{label}</Label>
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(o => <Card key={String(o.value)} role="radio" selected={o.value === value} label={o.text} onPress={() => onChange(o.value)}
        style={{ paddingVertical: 10, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' }}>
        <Body muted={false} size={15}>{o.text}</Body>
      </Card>)}
    </View>
  </View>;
}

function Editor({ draft: start, hope, write, report, consent, saved, drafts, count, done }: { draft: Draft; hope?: string; write: Write; report: Props['report']; consent: OwnNightConsent; saved: SavedNights; drafts?: DraftShelf; count: number; done: (list?: SavedNight[]) => void }) {
  const t = useT('journey');
  const wishT = useWishT();
  const c = usePalette();
  const [d, setD] = useState<Draft>(start);
  const [recordingNow, setRecordingNow] = useState(false);
  const [step, setStep] = useState<'ask' | 'scene'>(start.isNew ? 'ask' : 'scene');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [crisis, setCrisis] = useState('');
  const [refused, setRefused] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const busy = useRef(false);
  // Nothing is sent before her yes to the services that read it; an unreadable answer counts as not yet.
  const agreed = useRef(false);
  const [given, setGiven] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => { let live = true; void consent.given().then(yes => { if (live && yes) { agreed.current = true; setGiven(true); } }, () => undefined); return () => { live = false; }; }, [consent]);
  // Her wish fills the box once, and only after her yes: a box she has typed in, or cleared after a crisis line, is left alone.
  const filled = useRef(false);
  useEffect(() => {
    if (!given || !hope || filled.current) return;
    filled.current = true;
    setD(current => (current.wish ? current : { ...current, wish: hope }));
  }, [given, hope]);
  // A new night's words are kept as she types and put back if the app closed before she saved. Nothing is
  // written until the old ones are read, so an empty box never covers them.
  const restored = useRef(false);
  useEffect(() => {
    if (!start.isNew || !drafts) return;
    let live = true;
    void drafts.load().then(text => {
      if (!live) return;
      restored.current = true;
      const old = readDraft(text);
      if (!old) return;
      setD(current => (current.who || current.scene || (current.wish && current.wish !== hope) ? current : { ...current, ...old }));
      if (old.scene) setStep('scene');
    }, () => { restored.current = true; });
    return () => { live = false; };
  }, [drafts]);
  // Words that brought up the crisis line are never kept.
  useEffect(() => {
    if (!start.isNew || !restored.current) return;
    const words = crisis ? {} : { wish: d.wish, who: d.who, scene: d.scene, ai: d.ai, lang: d.lang };
    void drafts?.keep(JSON.stringify(words)).catch(() => undefined);
  }, [d.wish, d.who, d.scene, d.ai, d.lang, crisis]);
  const dropDraft = () => { restored.current = false; if (start.isNew) void drafts?.keep('{}').catch(() => undefined); };
  // A recording made here and not saved is deleted when she leaves (only the saved night's own file is kept).
  const unsaved = useRef<string | null>(null);
  const set = (patch: Partial<Draft>) => setD(current => ({ ...current, ...patch }));
  const recordingAllowed = canRecord() || !!previewRecording(d.lang);
  const input = { minHeight: 52, borderWidth: 1, borderColor: c.line, borderRadius: 16, padding: 14, color: c.ink, backgroundColor: c.card, fontFamily: fonts.body, fontSize: 17, textAlignVertical: 'top' as const };

  async function ask(wish = d.wish) {
    if (busy.current || !wish.trim()) return;
    if (!agreed.current) { setAsking(true); return; }
    busy.current = true; setSending(true); setNotice(null); setRefused(''); setCrisis('');
    let region: string | undefined;
    try { region = getLocales()[0]?.regionCode ?? undefined; } catch { region = undefined; }
    try {
      const result = await write({ wish, who: d.who || undefined, lang: d.lang, region });
      if (result.kind === 'scene') { set({ scene: result.scene, ai: true }); setRemaining(result.remaining); setStep('scene'); }
      else if (result.kind === 'crisis') setCrisis(result.text);
      else if (result.kind === 'refused' || result.kind === 'paused') setRefused(result.text);
      else { setNotice(result.reason === 'offline' ? 'offline' : result.reason === 'limit' ? 'limit' : 'busy'); setStep('scene'); }
    } finally { busy.current = false; setSending(false); }
  }

  async function save() {
    if (busy.current || !d.scene.trim()) return;
    if (d.voice === 'mine' && !d.recording) { setNotice('needRecording'); return; }
    if (start.isNew && count >= SAVED_NIGHTS_MAX) { setNotice('full'); return; }
    busy.current = true; setNotice(null);
    const { isNew: _isNew, ...night } = d;
    const mine = d.voice === 'mine';
    const result = await saved.save({ ...night, recording: mine ? d.recording : undefined, recordingSeconds: mine ? d.recordingSeconds : undefined, savedAt: Date.now() });
    busy.current = false;
    if (!result.ok) { setNotice(result.reason === 'full' ? 'full' : 'saveFailed'); return; }
    // A recording she made, then switched to the phone voice before saving, is not kept.
    if (unsaved.current && unsaved.current !== result.nights.find(n => n.id === d.id)?.recording) await saved.discard(unsaved.current);
    unsaved.current = null;
    dropDraft();
    done(result.nights);
  }
  async function cancel() {
    if (unsaved.current && unsaved.current !== start.recording) await saved.discard(unsaved.current);
    unsaved.current = null;
    dropDraft();
    done();
  }

  const alert = (text: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{text}</Text>;
  const noticeText = !notice ? '' : notice === 'limit' ? t('ownNight.limit', { count: PAID_CHAT_MESSAGES }) : notice === 'full' ? t('ownNight.full', { max: SAVED_NIGHTS_MAX })
    : t(({ busy: 'ownNight.busy', offline: 'ownNight.offline', saveFailed: 'ownNight.saveFailed', needRecording: 'ownNight.needRecording' } as const)[notice]);

  if (crisis) return <Screen>
    <BackLink onPress={() => void cancel()}>{t('common.back')}</BackLink>
    <Title>{t('ownNight.title')}</Title>
    <Text accessibilityRole="alert" style={{ color: c.ink, fontFamily: fonts.body, fontSize: 17, lineHeight: 25 }}>{crisis}</Text>
    {crisisLinks(crisis, d.lang).map(link => <Pressable key={link.url} accessibilityRole="link" {...lineLinkProps(link.url)}
      style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderColor: c.accent, borderRadius: 24 }}>
      <Text style={{ color: c.ink, fontFamily: fonts.strong, fontSize: 16 }}>{say(link.label, { ...link.values, locale: d.lang })}</Text>
    </Pressable>)}
    <Body>{t('ownNight.crisisNothingSaved')}</Body>
    <TextLink onPress={() => { setCrisis(''); set({ wish: '', who: '' }); }}>{t('ownNight.writeAgain')}</TextLink>
  </Screen>;

  // Apple 5.1.2(i): her first wish waits on this, so it is the whole screen, read from the top at any width (#153
  // review N4: below the form it opened under the fold at 390x844). Her words stay in the form behind it.
  if (step === 'ask' && asking) return <Screen key="consent">
    <BackLink onPress={() => setAsking(false)}>{t('ownNight.consent.back')}</BackLink>
    <Title>{t('ownNight.consent.title')}</Title>
    <Card style={{ gap: 10 }}>
      <Body muted={false} size={15}>{t('ownNight.consent.body')}</Body>
      <TextLink onPress={() => void Linking.openURL(POLICY[d.lang])}>{t('ownNight.consent.policy')}</TextLink>
    </Card>
    <PillButton onPress={() => {
      agreed.current = true; setGiven(true); setAsking(false); void consent.give().catch(() => undefined);
      // She came here from "Use my wish" with an empty box: her wish is what she agreed to send.
      const wish = d.wish.trim() ? d.wish : hope ?? '';
      set({ wish }); void ask(wish);
    }}>{t('ownNight.consent.agree')}</PillButton>
    <TextLink onPress={() => { setAsking(false); setNotice(null); setStep('scene'); }}>{t('ownNight.consent.no')}</TextLink>
  </Screen>;

  return <Screen key="form">
    <BackLink onPress={() => void cancel()}>{t('ownNight.cancel')}</BackLink>
    <Title>{t('ownNight.title')}</Title>
    {step === 'ask' ? <>
      <Label>{t('ownNight.wish')}</Label>
      <TextInput accessibilityLabel={t('ownNight.wish')} multiline maxLength={WISH_MAX} editable={!sending} value={d.wish}
        onChangeText={wish => set({ wish })} style={[input, { minHeight: 116 }]} />
      <Body size={14}>{t('ownNight.wishHint')}</Body>
      {/* Before her yes her wish is not put in the box: this opens the consent screen first. */}
      {hope && !given && !d.wish.trim() && !sending ? <TextLink onPress={() => setAsking(true)}>{`${wishT('wish.night.use')}  ›`}</TextLink> : null}
      <Label>{t('ownNight.who')}</Label>
      <TextInput accessibilityLabel={t('ownNight.who')} maxLength={WHO_MAX} editable={!sending} value={d.who} onChangeText={who => set({ who })} style={input} />
    </> : <>
      <Label>{t('ownNight.scene')}</Label>
      {notice && ['busy', 'offline', 'limit'].includes(notice) && alert(noticeText)}
      {d.ai && <Body size={14}>{t('ownNight.writtenWithAi')}</Body>}
      <TextInput accessibilityLabel={t('ownNight.scene')} multiline maxLength={SCENE_MAX} value={d.scene}
        onChangeText={scene => set({ scene })} style={[input, { minHeight: 300, fontFamily: fonts.serif, fontSize: 19, lineHeight: 27 }]} />
      <Body size={14}>{t('ownNight.sceneHint')}</Body>
      {remaining !== null && <Body size={13}>{t('ownNight.remaining', { count: remaining })}</Body>}
      {d.ai && <ReportMoment report={report} />}
    </>}
    <Choices<OwnNightMinutes> label={t('ownNight.length')} value={d.minutes} onChange={minutes => set({ minutes })}
      options={OWN_NIGHT_MINUTES.map(m => ({ value: m, text: t('listen.minutes', { minutes: m }) }))} />
    {recordingAllowed && <Choices<NightVoice> label={t('ownNight.voice')} value={d.voice} onChange={voice => set({ voice })}
      options={[{ value: 'phone', text: t('ownNight.voice.phone') }, { value: 'mine', text: t('ownNight.voice.mine') }]} />}
    <Choices<'en' | 'es'> label={t('ownNight.language')} value={d.lang} onChange={lang => set({ lang })}
      options={[{ value: 'en', text: t('ownNight.language.en') }, { value: 'es', text: t('ownNight.language.es') }]} />
    {step === 'scene' && d.voice === 'mine' && recordingAllowed &&
      <Recorder onBusy={setRecordingNow} nightId={d.id} lang={d.lang} recording={d.recording}
        onRecorded={(uri, seconds) => { if (unsaved.current && unsaved.current !== start.recording && unsaved.current !== uri) void saved.discard(unsaved.current); unsaved.current = uri; set({ recording: uri, recordingSeconds: seconds }); setNotice(null); }} />}
    {step === 'ask' && <Body size={14}>{t('ownNight.privacy')}</Body>}
    {refused ? alert(refused) : null}
    {notice && !['busy', 'offline', 'limit'].includes(notice) && alert(noticeText)}
    {step === 'ask'
      ? <>{sending ? <Body>{t('ownNight.writing')}</Body> : <PillButton disabled={!d.wish.trim()} onPress={() => void ask()}>{t('ownNight.write')}</PillButton>}
          {!sending && <TextLink onPress={() => { setNotice(null); setStep('scene'); }}>{t('ownNight.myself')}</TextLink>}</>
      : <PillButton disabled={!d.scene.trim() || recordingNow} onPress={() => void save()}>{t('ownNight.save')}</PillButton>}
  </Screen>;
}

const REPORT_KEYS = { hurtful: 'ownNight.report.hurtful', wrong: 'ownNight.report.wrong', unsafe: 'ownNight.report.unsafe', other: 'ownNight.report.other' } as const;
/** App Review 1.2: an AI-written moment can be reported. Only the reason is sent. */
export function ReportMoment({ report, labels = { open: 'ownNight.report', sent: 'ownNight.report.sent' } }: { report: Props['report']; labels?: { open: Key; sent: Key } }) {
  const t = useT('journey');
  const c = usePalette();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  if (state === 'sent') return <Body size={14}>{t(labels.sent)}</Body>;
  if (!open) return <TextLink onPress={() => setOpen(true)}>{t(labels.open)}</TextLink>;
  return <View style={{ gap: 2 }}>
    <Body muted={false} size={15}>{t('ownNight.report.why')}</Body>
    {REPORT_REASONS.map(reason => <TextLink key={reason} disabled={state === 'sending'} onPress={() => {
      setState('sending');
      void report(reason).then(ok => setState(ok ? 'sent' : 'failed'));
    }}>{t(REPORT_KEYS[reason])}</TextLink>)}
    {state === 'failed' && <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{t('ownNight.report.failed')}</Text>}
  </View>;
}
