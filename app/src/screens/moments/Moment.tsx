// A "For when…" moment (src/moments.ts) in the God's Word door: grief (21 Nov 2026) and the moments added 29 Nov 2026.
// Free: every stored verse (KJV, RV1909, 개역한글 or 1919 和合本, read by reference from the bundled Bible) with one
// short first-person line, "Talk it through" into Bible chat with the moment as her first words (never sent for her),
// a shelf of whispered nights only once their audio is published, and the region's crisis line where it can touch harm.
import { contentLanguage, isCjk } from '../../i18n';
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/Text';
import { citation, formatReference, parseReference, translationFor } from '../../bible/core';
import { momentLines, type MomentLine } from '../../content';
import type { Key } from '../../i18n';
import { rulesAge, tabsFor } from '../../model';
import { momentNights, type Moment as MomentEntry } from '../../moments';
import { onePerScript, trackTitle, type Track } from '../../player/library';
import { useSettings, useT } from '../../settings';
import { fonts } from '../../theme/tokens';
import { BackLink, Body, CARD_INSET, Card, Chevron, Label, PillButton, Screen, Title, styles, usePalette } from '../../ui';
import { HelpLine, phoneRegion } from '../../chat/HelpLine';
import { useStoredVerses, VerseText } from '../daily/DeclarationVerse';
import { usePublishedAudio } from '../listen/availability';
import { trackBelongsToDoor } from '../listen/catalog';
import { downloadAvailable, useOffline } from '../listen/offline';
import { isPreviewSample, listenTracks } from '../listen/preview';

export const momentKey = (id: string, part: 'title' | 'row' | 'intro' | 'chat' | 'help') => `moment.${id}.${part}` as Key;

export function Moment({ moment, back, listen, talk }: { moment: MomentEntry; back: () => void; listen: (track: Track) => void; talk: () => void }) {
  const t = useT('journey');
  const c = usePalette();
  const { settings } = useSettings();
  const published = usePublishedAudio();
  const user = useOffline(rulesAge(settings));
  const playable = (track: Track) => isPreviewSample(track) || published?.get(track.file) === track.sha256 || downloadAvailable(track, user);
  const mine = listenTracks().filter(track => track.lang === contentLanguage(t.locale) && trackBelongsToDoor(track, settings.door));
  const nights = onePerScript(momentNights(moment, mine), playable).filter(playable);
  // Under 13 there is no chat, so no way into it either.
  const canTalk = tabsFor(settings).includes('chat');
  return (
    <Screen>
      <BackLink onPress={back}>{t('common.back')}</BackLink>
      <View style={{ gap: 6 }}>
        <Label>{t('doorName.faith')}</Label>
        <Title>{t(momentKey(moment.id, 'title'))}</Title>
        <Body>{t(momentKey(moment.id, 'intro'))}</Body>
      </View>
      {momentLines(moment.id, t.locale).map(line => <Line key={line.id} line={line} />)}
      {canTalk && <View style={{ gap: 8 }}>
        <Body size={14}>{t('moment.talk.detail')}</Body>
        <PillButton onPress={talk}>{t('moment.talk')}</PillButton>
      </View>}
      {nights.length > 0 && <View style={{ gap: 8 }}>
        <Label>{t('moment.nights')}</Label>
        {isCjk(t.locale) && <Body size={14}>{t('content.audioInEnglish')}</Body>}
        {nights.map(track => <Card key={track.file} onPress={() => listen(track)} label={trackTitle(track, contentLanguage(t.locale))}>
          <View style={styles.row}>
            <View style={styles.grow}><Body muted={false}>{trackTitle(track, contentLanguage(t.locale))}</Body></View>
            <Chevron />
          </View>
        </Card>)}
      </View>}
      {moment.help && <Card style={{ gap: 8 }}>
        <Label>{t('moment.help.label')}</Label>
        <Body muted={false}>{t(momentKey(moment.id, 'help'))}</Body>
        <HelpLine region={phoneRegion()} t={t} style={{ color: c.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }} link={c.accent} />
      </Card>}
    </Screen>
  );
}

function Line({ line }: { line: MomentLine }) {
  const t = useT('journey');
  const c = usePalette();
  const translation = translationFor(t.locale);
  const verses = useStoredVerses(line.ref, translation);
  const ref = parseReference(line.ref);
  return (
    <Card style={{ gap: 10 }}>
      {verses === undefined ? <Body size={14}>{t('reader.loading')}</Body>
        : !verses ? <Body size={14}>{t('daily.verseUnavailable')}</Body>
        : <VerseText verses={verses} inset={CARD_INSET} style={{ fontFamily: fonts.serif, fontSize: 18, lineHeight: 27, color: c.ink }} />}
      {ref && <Label>{citation(formatReference(ref, t.locale), translation)}</Label>}
      {/* The quiet lines are written in English and Spanish: a Korean or Chinese screen shows the verse alone, never English. */}
      {!isCjk(t.locale) && <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: c.muted }}>{line.text}</Text>}
    </Card>
  );
}
