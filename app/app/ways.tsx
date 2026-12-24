// "Choose another way": one row per verb, each opening its short list. No badges, no counts of what she has not tried.
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../src/ui/Text';
import { BackLink, Body, Card, Chevron, Screen, Title, styles, usePalette } from '../src/ui';
import { fonts } from '../src/theme/tokens';
import { WishGate } from '../src/wish/gate';
import { openWay } from '../src/wish/go';
import { isOn } from '../src/wish/open';
import { useWishBook, wishWays } from '../src/wish/phone';
import { useWide, useWishT } from '../src/wish/ui';
import { isQuiet, type WayId } from '../src/wish/ways';

const VERBS = {
  write: ['pages', '369', '55x5', 'thanks', 'letter', 'rewrite', 'wheel'],
  say: ['declaration', 'repeat', 'mirror', 'whisper'],
  see: ['one', 'minute', 'cups'],
  sleep: ['scene', 'pillow'],
  notice: ['showing', 'letgo'],
} as const;
type Verb = keyof typeof VERBS;

// A way's row words: the quiet ways keep theirs under quiet.*.
const row = (way: WayId, part: 'name' | 'hint') => isQuiet(way) ? `quiet.${way}.${part}` as const
  : part === 'name' ? `wish.way.${way}` as const : `wish.way.${way}.hint` as const;

export default function WaysRoute() {
  return <WishGate><Ways /></WishGate>;
}

function Ways() {
  const t = useWishT();
  const c = usePalette();
  const router = useRouter();
  const wide = useWide();
  const { book } = useWishBook();
  const [open, setOpen] = useState<Verb | null>(null);

  function go(way: WayId) {
    // Not waited on: a choice that fails to save costs her nothing but which way Today offers first.
    if (book?.wish) void wishWays.choose(book.wish.id, way);
    openWay(router, way);
  }

  const name = (text: string) => <Text style={[styles.t2, { color: c.ink }]}>{text}</Text>;
  return <Screen>
    <BackLink onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))}>{t('common.back')}</BackLink>
    <Title>{t('wish.ways.title')}</Title>
    {(Object.keys(VERBS) as Verb[]).filter(verb => VERBS[verb].some(isOn)).map(verb => <View key={verb} style={{ gap: 8 }}>
      <Card expanded={open === verb} label={t(`wish.verb.${verb}`)} onPress={() => setOpen(open === verb ? null : verb)} style={{ minHeight: 56, justifyContent: 'center' }}>
        {name(t(`wish.verb.${verb}`))}
        {wide ? <Body size={14}>{t(`wish.verb.${verb}.hint`)}</Body> : null}
      </Card>
      {open === verb ? VERBS[verb].filter(isOn).map(way => <Card key={way} label={t(row(way, 'name'))} onPress={() => go(way)} style={[styles.row, { minHeight: 56, marginLeft: 16 }]}>
        <View style={styles.grow}>
          <Text style={{ fontFamily: fonts.strong, fontSize: 16, color: c.ink }}>{t(row(way, 'name'))}</Text>
          {wide ? <Body size={14}>{t(row(way, 'hint'))}</Body> : null}
        </View>
        <Chevron />
      </Card>) : null}
    </View>)}
  </Screen>;
}
