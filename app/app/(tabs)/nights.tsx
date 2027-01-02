import { contentLanguage, isCjk } from '../../src/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { TextInput } from '../../src/ui/Text';
import { MadeForYouEntry } from '../../src/madeForYou/Entry';
import { OwnNightEntry } from '../../src/ownNight/Entry';
import { OwnVoiceEntry } from '../../src/ownVoice/Entry';
import { useSettings, useT } from '../../src/settings';
import { isPreviewSample, listenTracks } from '../../src/screens/listen/preview';
import { onePerScript, trackTitle, type Track } from '../../src/player/library';
import { byChapter, chapterOf, groupBible, shelfOf, trackBelongsToDoor } from '../../src/screens/listen/catalog';
import { useAudioList } from '../../src/screens/listen/availability';
import { downloadAvailable, useOffline } from '../../src/screens/listen/offline';
import { Body, Card, Chevron, Label, Screen, styles, TextLink, Title, usePalette } from '../../src/ui';
import { HomeLink } from '../../src/ui/home';
import { BackToSleep, useHushHold, useSmallHours } from '../../src/screens/listen/HushScreen';
import { fonts } from '../../src/theme/tokens';
import { backToSleepTrack } from '../../src/screens/listen/hush';
import { clock } from '../../src/clock';
import { rulesAge } from '../../src/model';

export default function Nights() {
  const { settings } = useSettings();
  const t = useT('journey');
  const router = useRouter();
  const { published, failed, loading, retry } = useAudioList();
  const user = useOffline(rulesAge(settings));
  const playable = (track: Track) => isPreviewSample(track) || published?.get(track.file) === track.sha256 || downloadAvailable(track, user);
  // One row per script: a re-voiced night or story shows its newest playable file, falling back to the older one.
  // The voiced library is English and Spanish: a Korean or Chinese phone lists the English audio and says so.
  const audioLang = contentLanguage(t.locale);
  const visible = onePerScript(listenTracks().filter(track => track.lang === audioLang && trackBelongsToDoor(track, settings.door)), playable);
  const psalms = visible.filter(track => shelfOf(track) === 'psalms').sort(byChapter);
  const bible = groupBible(visible.filter(track => shelfOf(track) === 'bible'), contentLanguage(t.locale));
  const stories = visible.filter(track => shelfOf(track) === (t.locale === 'es' ? 'miRefugio' : 'hushHarbor'));
  // The plain tellings are English only (Spanish phones get Mi Refugio), and listed only once their audio is
  // published: a voiced-but-unpublished story is not shown, and the shelf itself waits for its first story.
  const plainStories = audioLang === 'en' ? visible.filter(track => shelfOf(track) === 'bibleStories' && playable(track)) : [];
  const imagination = visible.filter(track => shelfOf(track) === 'imagination');
  // "For when you've lost someone": its nights are listed only once published, like the plain stories.
  const grief = visible.filter(track => shelfOf(track) === 'grief' && playable(track));
  // In the small hours the tab is only the one back-to-sleep button (until she asks for everything).
  const smallHours = useSmallHours();
  const [held, hold] = useHushHold(loading);
  const hush = smallHours ? backToSleepTrack(listenTracks(), contentLanguage(t.locale), settings.door, clock.now(), playable) : null;

  function row(track: Track) {
    const canPlay = playable(track);
    const open = canPlay ? () => { hold(); router.push({ pathname: '/listen/[track]', params: { track: track.sha256 } }); } : undefined;
    return (
      <Card key={track.file} onPress={open}>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Body capped muted={false}>{trackTitle(track, contentLanguage(t.locale))}</Body>
            {!canPlay && !failed && <Body capped size={14}>{t(loading ? 'listen.loading' : 'listen.notReady')}</Body>}
          </View>
          {canPlay && <Chevron />}
        </View>
      </Card>
    );
  }

  if (hush && !held) return <BackToSleep track={hush} showAll={hold} />;

  return (
    <Screen edges={['top']} onTouch={hold}>
      <HomeLink />
      <Title>{t('tabs.nights')}</Title>
      {isCjk(t.locale) && <Body>{t('content.audioInEnglish')}</Body>}
      {failed && <View style={{ marginTop: 8 }}><Body>{t('listen.listFailed')}</Body><TextLink onPress={retry}>{t('listen.retry')}</TextLink></View>}
      <MadeForYouEntry />
      <OwnNightEntry />
      <OwnVoiceEntry />
      {settings.door === 'mindset' ?
        <Shelf onOpen={hold} title={t('journey.imaginationNights.name')} detail={t('listen.nights', { count: imagination.length })}>{imagination.map(row)}</Shelf> : <>
          <PsalmShelf psalms={psalms} row={row} onOpen={hold} />
          {grief.length > 0 &&
            <Shelf onOpen={hold} title={t('moment.grief.title')} detail={t('listen.nights', { count: grief.length })}>{grief.map(row)}</Shelf>}
          <Shelf onOpen={hold} title={t('listen.bibleByBook')} detail={t('listen.books', { count: bible.length })}>{bible.map(book => (
            <Disclosure key={book.code} title={book.title} detail={t('listen.chapters', { count: book.chapters.length })}>{book.chapters.map(row)}</Disclosure>
          ))}</Shelf>
          {plainStories.length > 0 &&
            <Shelf onOpen={hold} title={t('listen.bibleStories')} detail={t('listen.stories', { count: plainStories.length })}>{plainStories.map(row)}</Shelf>}
          <Shelf onOpen={hold} title={t.locale === 'es' ? t('journey.miRefugio.name') :
            [t('journey.hushHarbor.name'), t('journey.hushHarbor.subtitle')].join(' · ')} detail={t('listen.stories', { count: stories.length })}>{stories.map(row)}</Shelf>
        </>}
    </Screen>
  );
}

/** 181 rows is too many to scroll: typing a psalm number leaves only that psalm. */
function PsalmShelf({ psalms, row, onOpen }: { psalms: Track[]; row: (track: Track) => React.ReactNode; onOpen: () => void }) {
  const t = useT('journey');
  const c = usePalette();
  const [number, setNumber] = useState('');
  const shown = number ? psalms.filter(track => chapterOf(track) === Number(number)) : psalms;
  return (
    <Shelf onOpen={onOpen} title={t('journey.psalmNights.name')} detail={t('listen.whisperedNights', { count: psalms.length })}>{psalms.length ? [
      <TextInput key="number" accessibilityLabel={t('listen.psalmNumber')} placeholder={t('listen.psalmNumber')} placeholderTextColor={c.muted}
        value={number} onChangeText={value => { onOpen(); setNumber(value.replace(/\D/g, '')); }} keyboardType="number-pad" maxLength={3}
        style={{ color: c.ink, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 12, padding: 12, fontFamily: fonts.body, fontSize: 16 }} />,
      ...(shown.length ? shown.map(row) : [<Body key="none">{t('listen.noPsalm')}</Body>]),
    ] : []}</Shelf>
  );
}

function Shelf({ title, detail, children, onOpen }: { title: string; detail: string; children: React.ReactNode[]; onOpen: () => void }) {
  const t = useT('journey');
  return (
    <View style={{ gap: 8, marginTop: 20 }}>
      {children.length ? <Disclosure onOpen={onOpen} title={title} detail={detail}>{children}</Disclosure> :
        <><Label>{title}</Label><Body>{t('listen.emptyShelf')}</Body></>}
    </View>
  );
}

function Disclosure({ title, detail, children, onOpen }: { title: string; detail: string; children: React.ReactNode; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Card onPress={() => { onOpen?.(); setOpen(!open); }} expanded={open}>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Body capped muted={false}>{title}</Body>
            <Body capped size={14}>{detail}</Body>
          </View>
          <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Chevron /></View>
        </View>
      </Card>
      {open && children}
    </View>
  );
}
