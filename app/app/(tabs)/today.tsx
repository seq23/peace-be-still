// Today keeps the date, week dots and the three daily cards in the shell's order.
import { contentLanguage, isCjk } from '../../src/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../src/ui/Text';
import { aiOpen, dayKey, journeyById } from '../../src/model';
import { HelpLine, phoneRegion } from '../../src/chat/HelpLine';
import { useSettings, useT } from '../../src/settings';
import { StoreNotice } from '../../src/parent/StoreScreens';
import { Body, Card, Chevron, Label, NAME_SCALE, Screen, SpokenWords, TextLink, hangulWords, styles, useBigText, usePalette } from '../../src/ui';
import { fonts, night } from '../../src/theme/tokens';
import { useCanUse } from '../../src/purchases/provider';
import { daily, pages, useDeclaration, useStories, type DailyPage } from '../../src/screens/daily/Daily';
import { DeclarationVerse } from '../../src/screens/daily/DeclarationVerse';
import { dawnLabel } from '../../src/screens/daily/Dawn';
import { WeekStrip } from '../../src/ui/week';
import { HomeLink } from '../../src/ui/home';
import { offersReminder, ReminderOffer, useReminder } from '../../src/reminders';
import { clock } from '../../src/clock';
import { listenTracks, isPreviewSample } from '../../src/screens/listen/preview';
import { useAudioList } from '../../src/screens/listen/availability';
import { BackToSleep, useHushHold, useSmallHours } from '../../src/screens/listen/HushScreen';
import { backToSleepTrack } from '../../src/screens/listen/hush';
import type { Track } from '../../src/player/library';
import { OwnNightEntry } from '../../src/ownNight/Entry';
import { PaidCard } from '../../src/purchases/PaidOffer';
import { MOMENTS } from '../../src/moments';
import { momentKey } from '../../src/screens/moments/Moment';
import { ShortsRow } from '../../src/shorts/ShortsRow';
import { TodayWish } from '../../src/wish/TodayWish';


export default function Today() {
  const { settings } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const now = new Date();
  const canUse = useCanUse();
  const record = daily.useRecord();
  const { today: story } = useStories(now);
  const word = useDeclaration(now);
  const prayer = word.key === 'daily.prayer';
  const open = (page: DailyPage) => router.push({ pathname: '/today/[page]', params: { page } });
  const faith = settings.door !== 'mindset';
  const nights = faith ? journeyById('psalm-nights')! : journeyById('imagination-nights')!;
  // In the small hours Today is only the one back-to-sleep button, once its audio is published (the manifest is read then only).
  // 새벽기도: the small hours end at her dawn time when she picked one before 5:00 (src/clock.ts inSmallHours).
  const reminder = useReminder();
  const smallHours = useSmallHours(settings.journey === 'saebyeok' ? reminder.time : undefined);
  const { published, loading } = useAudioList(smallHours && faith);
  const [held, hold] = useHushHold(smallHours && faith && loading);
  const bigText = useBigText();
  const playable = (track: Track) => isPreviewSample(track) || published?.get(track.file) === track.sha256;
  const hush = smallHours ? backToSleepTrack(listenTracks(), contentLanguage(t.locale), settings.door, clock.now(), playable) : null;

  const item = (label: string, text: string, extra?: React.ReactNode, done = false, spoken = false) => (
    <Card>
      {/* At big text the circle sits above the words: beside them a long word broke in two. */}
      <View testID="today-item" style={[styles.row, { alignItems: 'flex-start' }, bigText && styles.stack]}>
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: done ? c.accent : c.line, backgroundColor: done ? c.accent : undefined, marginTop: 2 }} />
        <View style={[bigText ? { alignSelf: 'stretch' } : styles.grow, { gap: 6 }]}>
          <Label>{label}</Label>
          {spoken ? <SpokenWords size={19} maxScale={NAME_SCALE}>{text}</SpokenWords>
            : <Text maxFontSizeMultiplier={NAME_SCALE} lineBreakStrategyIOS={hangulWords(text).lineBreakStrategyIOS} style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }, hangulWords(text).style]}>{text}</Text>}
          {extra}
        </View>
      </View>
    </Card>
  );

  const openNights = <TextLink onPress={() => router.navigate('/nights')}>{`${t('today.open')}  ›`}</TextLink>;

  // With chat closed (switched off, or under 13) the crisis line is on Today itself, in the small hours too.
  const help = (color: string, link: string) => !aiOpen(settings) && <HelpLine testID="today-help" region={phoneRegion()} t={t}
    style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color }} link={link} />;

  if (hush && !held) return <BackToSleep track={hush} showAll={hold} foot={help(night.muted, night.glow)} />;
  // Under 13 the Chat tab is gone, so what the store's answer changed is said here: never over the back-to-sleep screen.
  if (settings.storeNotice === 'child') return <StoreNotice t={t} notice="child" />;

  return (
    <Screen onTouch={hold} edges={['top']}>
      <HomeLink />
      <JourneyRow />
      {help(c.muted, c.accent)}
      {canUse('streak') && <WeekStrip />}
      <ReminderOffer />
      {canUse(pages.declaration.feature) && item(word.dawn ? dawnLabel(t, word.dawn) : t(prayer ? 'daily.title.prayer' : 'today.declaration.label'), word.key ? t(word.key) : word.text!, <>
        {word.passage && <DeclarationVerse passage={word.passage} />}
        <TextLink onPress={() => open('declaration')}>{t(word.dawn ? 'dawn.open' : prayer ? 'daily.openPrayer' : 'daily.openDeclaration')}</TextLink>
      </>, record.value.declarations.includes(dayKey(now)), true)}
      {faith && canUse(pages.story.feature) && story && item(t('today.story.label'), story.title, <>
        {isCjk(t.locale) && <Body size={14}>{t('content.storyInEnglish')}</Body>}
        <TextLink onPress={() => open('story')}>{t('daily.openStory')}</TextLink>
      </>)}
      {faith && canUse(pages.story.feature) && <ShortsRow todayStoryId={story?.id} />}
      {!faith && canUse(pages.journal.feature) && <TodayWish
        before={item(t('today.scene.label'), t('today.scene.text'), <TextLink onPress={() => open('journal')}>{t('daily.title.journal')}</TextLink>)} />}
      {settings.journey === 'living-in-the-end' && <OwnNightEntry />}
      <Card style={{ paddingVertical: 12 }}>
        <View testID="tonight" style={[styles.row, bigText && styles.stack]}>
          <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: c.line }} />
          <View style={bigText ? { alignSelf: 'stretch', gap: 3 } : styles.grow}>
            <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.strong, fontSize: 16, color: c.ink }}>{t('today.tonight', { name: t(nights.name) })}</Text>
            <Body capped size={14}>{t(faith ? 'today.tonight.faith' : 'today.tonight.mindset')}</Body>
            {bigText && openNights}
          </View>
          {!bigText && openNights}
        </View>
      </Card>
      {/* The paid card sits under today's own items, never above them, and waits while the reminder asks (one pill a screen). */}
      {!offersReminder(reminder) && <PaidCard />}
      {faith && <Moments />}
      {faith && (canUse(pages.plans.feature) || canUse(pages.journal.feature)) && <Card>
        <Label>{t('daily.more')}</Label>
        {canUse(pages.plans.feature) && <TextLink onPress={() => open('plans')}>{t('daily.title.plans')}</TextLink>}
        {canUse(pages.journal.feature) && <TextLink onPress={() => open('journal')}>{t('daily.title.journal')}</TextLink>}
      </Card>}
    </Screen>
  );
}

/** Her journey's name and "Change ›", one tap to the journey picker for this door (her words 29 Nov 2026: "the page u see
 * after u select god's word is hard to find again too!!!"). Change mode, so Back returns here and nothing is lost. */
function JourneyRow() {
  const { settings } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const journey = settings.journey ? journeyById(settings.journey) : undefined;
  const bigText = useBigText();
  if (!journey) return null;
  return (
    <View testID="journey-row" style={[styles.row, { alignItems: 'center', marginTop: -6 }, bigText && [styles.stack, { gap: 2 }]]}>
      <View style={[!bigText && styles.grow, { gap: 2 }]}>
        <Label>{t('today.journey.label')}</Label>
        <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.strong, fontSize: 16, color: c.ink }}>{t(journey.name)}</Text>
        {journey.subtitle && <Body size={14}>{t(journey.subtitle)}</Body>}
      </View>
      <Pressable testID="journey-change" accessibilityRole="link" accessibilityLabel={t('today.journey.changeA11y')} hitSlop={10}
        onPress={() => router.push({ pathname: '/journeys', params: { change: '1', door: settings.door ?? 'faith' } })}
        style={{ minHeight: 44, justifyContent: 'center', paddingLeft: bigText ? 0 : 12 }}>
        <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: c.accent }}>{`${t('today.journey.change')}  ›`}</Text>
      </Pressable>
    </View>
  );
}

/** "For when…": every moment of the God's Word door, one quiet row each (src/moments.ts). */
function Moments() {
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  return (
    <Card style={{ paddingVertical: 8 }}>
      <View testID="moments" accessibilityRole="list">
        <Label style={{ paddingTop: 8, paddingBottom: 4 }}>{t('moment.list.label')}</Label>
        {MOMENTS.map((moment, i) => (
          <Pressable key={moment.id} accessibilityRole="link" accessibilityLabel={t(momentKey(moment.id, 'title'))}
            onPress={() => router.push({ pathname: '/moment/[id]', params: { id: moment.id } })}
            style={({ pressed }) => [styles.row, { minHeight: 48, borderTopWidth: i ? 1 : 0, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}>
            <Text maxFontSizeMultiplier={NAME_SCALE} style={[styles.grow, { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: c.ink, paddingVertical: 10 }, hangulWords(t(momentKey(moment.id, 'row'))).style]}>{t(momentKey(moment.id, 'row'))}</Text>
            <Chevron />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
