// The way home: the brand mark and "Home" at the top of every tab, one tap back to the two doors (her ask
// 29 Nov 2026: "a home page link that takes u back to the 2 doors"). It opens the door screen in change mode, so
// nothing is lost: a door is only kept once a journey behind it starts, and Back returns to this tab.
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { Text } from './Text';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Mark, usePalette } from './index';

export const HOME_ROUTE = { pathname: '/door', params: { change: '1' } } as const;

export function HomeLink() {
  const { settings } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const label = t('home.label');
  return (
    <Pressable testID="home-doors" accessibilityRole="link" accessibilityLabel={t('home.a11y')} hitSlop={8}
      onPress={() => router.push(HOME_ROUTE)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start', paddingRight: 8 }}>
      <Mark size={28} door={settings.door} />
      <Text style={{ fontFamily: fonts.strong, fontSize: 15, color: c.ink }}>{label}</Text>
    </Pressable>
  );
}
