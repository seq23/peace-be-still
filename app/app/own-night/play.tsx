import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { onboarded, startRoute } from '../../src/model';
import { useCanUse } from '../../src/purchases/provider';
import { useSettings, useT } from '../../src/settings';
import { BackLink, Body, Screen } from '../../src/ui';
import { savedNights } from '../../src/ownNight/adapters';
import { showsOwnNight } from '../../src/ownNight/Entry';
import { OwnNightPlay } from '../../src/ownNight/Play';
import type { SavedNight } from '../../src/ownNight/saved';

export default function OwnNightPlayRoute() {
  const { settings } = useSettings();
  const t = useT('journey');
  const canUse = useCanUse();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [night, setNight] = useState<SavedNight | null | undefined>(undefined);
  const [unread, setUnread] = useState(false);
  useEffect(() => { let live = true; void savedNights.list().then(list => { if (live) { setUnread(!list); setNight(list?.find(n => n.id === id) ?? null); } }); return () => { live = false; }; }, [id]);
  const close = () => router.canGoBack() ? router.back() : router.replace('/own-night');
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  // The same readers as the screen before it: 18 and over, Mindset door, English or Spanish only. By the age she
  // entered: a night she already kept stays hers to play after chat, a parent or her app store moves her to teen rules or turns AI off
  // (no new ones are written).
  if (!showsOwnNight({ ...settings, saidTeen: undefined, parentAge: undefined, storeAge: undefined, aiOff: undefined })) return <Redirect href="/nights" />;
  if (!canUse('ownNight')) return <Redirect href="/own-night" />;
  if (night === undefined) return null;
  if (!night) return <Screen><BackLink onPress={close}>{t('common.back')}</BackLink><Body>{t(unread ? 'ownNight.readFailed' : 'ownNight.notFound')}</Body></Screen>;
  return <OwnNightPlay key={night.id} night={night} close={close} />;
}
