// Teens and parents, pushed from Settings, for every age. Making things stricter never needs proof. Once a PIN is
// set, each loosening asks for it again, so nothing stays open when the phone is handed back. The age a parent
// picks is its own mark, always behind a PIN, and can only make the rules stricter.
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { CHAT_MINUTES, onboarded, rulesAge, startRoute, type Settings } from '../src/model';
import { readLockState, removeLock, type LockState } from '../src/parent/lock';
import { PinEntry } from '../src/parent/PinEntry';
import { StoreShows } from '../src/parent/StoreScreens';
import { usePurchases } from '../src/purchases/provider';
import { APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS } from '../src/purchases/subscriptions';
import { useSettings, useT } from '../src/settings';
import { fonts } from '../src/theme/tokens';
import { BackLink, Body, Card, Label, LinkRow, NAME_SCALE, Screen, SwitchRow, TextLink, Title, usePalette } from '../src/ui';
import { Text } from '../src/ui/Text';

type Ask = { mode: 'choose' | 'enter'; patch?: Partial<Settings>; remove?: boolean };

export default function ParentScreen() {
  const { settings, save } = useSettings();
  const t = useT();
  const c = usePalette();
  const router = useRouter();
  const { paid } = usePurchases();
  // Null until it is read: nothing can be changed on the strength of a lock that has not been looked at.
  const [lock, setLock] = useState<LockState | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  // A half-typed PIN step does not wait for whoever picks the phone up next.
  useFocusEffect(useCallback(() => {
    let live = true;
    void readLockState().then(state => { if (live) setLock(state); });
    return () => { live = false; setAsk(null); };
  }, []));

  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  const band = rulesAge(settings);
  // The store is not asked about a child, so a plan bought before the parent's mark cannot be seen from here:
  // the way to cancel is shown rather than hidden. Never under a birth year below 13.
  const plan = paid || (band === 'child' && settings.age !== 'child');

  /** `loosens` needs the PIN once there is a lock; the parent's age mark needs one even to be set. */
  function change(patch: Partial<Settings>, loosens: boolean) {
    setFailed(null);
    const marks = patch.parentAge !== undefined;
    if (lock === 'none' && !marks) { save({ ...settings, ...patch }); return; }
    if (marks || loosens) { setAsk({ mode: lock === 'none' ? 'choose' : 'enter', patch }); return; }
    save({ ...settings, ...patch });
  }

  async function done({ patch, remove }: Ask) {
    setAsk(null);
    if (remove) await removeLock().catch(() => setFailed(t('reader.storageError')));
    if (patch) save({ ...settings, ...patch });
    setLock(await readLockState());
  }

  const radio = (key: string, text: string, selected: boolean, onPress: () => void, detail?: string) => (
    <Card key={key} role="radio" selected={selected} onPress={selected ? () => undefined : onPress}
      label={detail ? `${text}. ${detail}` : text} style={{ paddingVertical: 14 }}>
      <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: selected ? fonts.strong : fonts.body, fontSize: 17, color: c.ink }}>{text}</Text>
      {detail ? <Body size={14} capped>{detail}</Body> : null}
    </Card>
  );

  const manage = () => {
    setFailed(null);
    void Linking.openURL(Platform.OS === 'ios' ? APPLE_SUBSCRIPTIONS : PLAY_SUBSCRIPTIONS).catch(() => setFailed(t('paid.linkFailed')));
  };
  const back = () => (ask ? setAsk(null) : router.canGoBack() ? router.back() : router.replace('/settings'));

  return (
    <Screen>
      <BackLink onPress={back}>{t('common.back')}</BackLink>
      <Title>{t('parent.title')}</Title>
      {ask ? <PinEntry key={ask.mode} mode={ask.mode} onDone={() => void done(ask)} /> : lock === null ? null : (
        <>
          <Body>{t('parent.body')}</Body>
          <Body size={14}>{t('parent.private')}</Body>
          {lock !== 'none' ? <Body muted={false}>{t('parent.locked')}</Body> : null}
          <SwitchRow title={t('parent.ai')} detail={t(band === 'child' ? 'store.child.title' : settings.aiOff ? 'parent.ai.off' : 'parent.ai.on')} value={band !== 'child' && !settings.aiOff} disabled={band === 'child'}
            onChange={on => change({ aiOff: on ? undefined : true }, on)} />

          <View role="radiogroup" style={{ gap: 10, marginTop: 10 }}>
            <Label>{t('parent.who')}</Label>
            {radio('asIs', t('parent.who.asIs'), !settings.parentAge, () => change({ parentAge: undefined }, true))}
            {radio('teen', t('parent.who.teen'), settings.parentAge === 'teen', () => change({ parentAge: 'teen' }, false), t('parent.who.teen.detail'))}
            {radio('child', t('parent.who.child'), settings.parentAge === 'child', () => change({ parentAge: 'child' }, false), t('parent.who.child.detail'))}
          </View>

          <View role="radiogroup" style={{ gap: 10, marginTop: 10 }}>
            <Label>{t('parent.time')}</Label>
            {[undefined, ...CHAT_MINUTES].map(minutes => radio(String(minutes), t(minutes ? `parent.time.${minutes}` : 'parent.time.none'), settings.chatMinutes === minutes,
              () => change({ chatMinutes: minutes }, !!settings.chatMinutes && (!minutes || minutes > settings.chatMinutes))))}
          </View>

          {lock === 'none'
            ? <LinkRow label={t('parent.lock')} onPress={() => { setFailed(null); setAsk({ mode: 'choose' }); }} />
            : <TextLink onPress={() => { setFailed(null); setAsk({ mode: 'enter', remove: true }); }}>{t('parent.pin.remove')}</TextLink>}
          {band !== 'child' && <LinkRow label={t(band === 'adult' ? 'memory.title' : 'memory.teen.title')} onPress={() => router.push('/chat-memory')} />}
          <Body>{t('parent.reinstall')}</Body>
          <StoreShows t={t} />
          {plan && !settings.storeAge ? (
            <>
              <Body size={14}>{t('parent.plan')}</Body>
              <TextLink onPress={manage}>{t('parent.manage')}</TextLink>
            </>
          ) : null}
        </>
      )}
      {failed ? <Body size={14}><Text accessibilityRole="alert">{failed}</Text></Body> : null}
    </Screen>
  );
}
