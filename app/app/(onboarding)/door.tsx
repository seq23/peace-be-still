// Screen 1: the front door. One question, two doors, one tap moves on.
import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../src/ui/Text';
import { partOfDay, type Door } from '../../src/model';
import { useSettings, useT } from '../../src/settings';
import { DoorArt } from '../../src/ui/art';
import { BackLink, Body, Card, Chevron, Logo, NAME_SCALE, Screen, Title, styles, useBigText, usePalette } from '../../src/ui';
import { fonts } from '../../src/theme/tokens';

// The line under a door's title grows this far: the longest word on either card, "Meditaciones", still fits a
// 320 pt phone. Android's largest text (2x) is under it; only the iPhone's largest sizes reach it.
const DETAIL_SCALE = 2.8;

export default function DoorScreen() {
  const { settings, save } = useSettings();
  const t = useT();
  const c = usePalette();
  const router = useRouter();
  const changing = !!settings.journey;
  const greeting = partOfDay(new Date().getHours());

  function choose(door: Door) {
    // From Settings the door is only kept once a journey behind it is started; a first run saves it now.
    if (changing) { router.push({ pathname: '/journeys', params: { door, change: '1' } }); return; }
    save({ ...settings, door });
    router.push(settings.age ? '/journeys' : '/age');
  }

  // At large text the picture and the arrow go above the words, so the words get the card's whole width. Beside
  // them, words were split in the middle. The whole card is still the one tap target.
  const big = useBigText();
  const door = (id: Door) => {
    const words = (
      <>
        <Text maxFontSizeMultiplier={NAME_SCALE} style={[styles.t2, { color: c.ink }]}>{t(`door.${id}.title`)}</Text>
        <Body size={14} maxScale={DETAIL_SCALE}>{t(`door.${id}.detail`)}</Body>
      </>
    );
    return (
      <Card key={id} onPress={() => choose(id)} label={t(`door.${id}.title`)} style={{ minHeight: 112, justifyContent: 'center' }}>
        {big ? (
          <>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <DoorArt door={id} />
              <Chevron />
            </View>
            <View style={{ gap: 3 }}>{words}</View>
          </>
        ) : (
          <View style={styles.row}>
            <DoorArt door={id} />
            <View style={styles.grow}>{words}</View>
            <Chevron />
          </View>
        )}
      </Card>
    );
  };

  return (
    <Screen>
      {changing ? <BackLink onPress={() => router.back()}>{t('common.back')}</BackLink> : null}
      <Logo label={t('brand.name')} door={settings.door} />
      <View style={{ gap: 10, marginTop: 20 }}>
        {greeting ? <Body>{t(`greeting.${greeting}`)}</Body> : null}
        <Title>{t('door.title')}</Title>
        <Body>{t('door.intro')}</Body>
      </View>
      <View style={{ gap: 14, marginTop: 8 }}>{door('faith')}{door('mindset')}</View>
      <Body size={14} style={{ textAlign: 'center' }}>{t('door.later')}</Body>
      <Text style={{ fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 14, color: c.muted, textAlign: 'center', marginTop: 24 }}>{t('door.tagline')}</Text>
    </Screen>
  );
}
