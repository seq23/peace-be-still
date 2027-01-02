// Settings, pushed from More. App-level, so it follows the app language even inside Mi Refugio.
import Constants from 'expo-constants';
import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Text } from '../src/ui/Text';
import { LANGUAGES } from '../src/i18n';
import { onboarded, rulesAge, startRoute, voicesFor, type Language, type Voice } from '../src/model';
import { installId } from '../src/chat/api';
import { useSettings, useT } from '../src/settings';
import { BackLink, Body, Card, Label, LinkRow, NAME_SCALE, Screen, SwitchRow, TextLink, Title, usePalette } from '../src/ui';
import { fonts } from '../src/theme/tokens';
import { MadeForYouSettings } from '../src/madeForYou/Settings';
import { ReminderSettings } from '../src/reminders';
import { PaidButton } from '../src/purchases/PaidOffer';
import { siteLinks, SUPPORT_EMAIL } from '../src/links';
import { WidgetSettings } from '../src/widget/Settings';

export default function SettingsScreen() {
  const { settings, save } = useSettings();
  const t = useT();
  // The way back is named as the tab it returns to says it (Más inside Mi Refugio).
  const tabs = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const [linkFailed, setLinkFailed] = useState(false);
  // The chat voice list follows the teen mark; a mark under 13 closes chat, not the voices of her reading.
  const voices = voicesFor(rulesAge(settings));
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  const links = siteLinks(settings.language);
  const open = (url: string) => {
    setLinkFailed(false);
    void Linking.openURL(url).catch(() => setLinkFailed(true));
  };
  // The help page and the terms talk about paid plans and prices, which a child is kept away from.
  const band = rulesAge(settings);
  const grown = band !== 'child';
  // Only support can clear a mark set in chat; the email carries the code that finds this phone's record.
  const askToCorrect = async () => {
    const id = await installId(settings.age ?? undefined).catch(() => null);
    open(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('settings.ageMark.subject'))}&body=${encodeURIComponent(id ?? '')}`);
  };
  const version = Constants.expoConfig?.version;

  const radio = (key: string, text: string, selected: boolean, onPress: () => void) => (
    <Card key={key} role="radio" selected={selected} onPress={onPress} label={text} style={{ paddingVertical: 14 }}>
      <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: selected ? fonts.strong : fonts.body, fontSize: 17, color: c.ink }}>{text}</Text>
    </Card>
  );

  return (
    <Screen>
      <BackLink onPress={() => (router.canGoBack() ? router.back() : router.replace('/more'))}>{tabs('tabs.more')}</BackLink>
      <Title>{t('settings.title')}</Title>
      <PaidButton />
      {grown && <LinkRow label={t(band === 'adult' ? 'memory.title' : 'memory.teen.title')} onPress={() => router.push('/chat-memory')} />}
      <LinkRow label={t('settings.door')} value={settings.door ? t(`doorName.${settings.door}`) : null} onPress={() => router.push({ pathname: '/door', params: { change: '1' } })} />
      <LinkRow label={t('settings.birthYear')} onPress={() => router.push({ pathname: '/age', params: { correct: '1' } })} />
      <LinkRow label={t('parent.title')} onPress={() => router.push('/parent')} />
      {settings.saidTeen || settings.saidChild ? <TextLink onPress={() => void askToCorrect()}>{t('settings.ageMark')}</TextLink> : null}
      {settings.door === 'mindset' ? (
        <SwitchRow title={t('journeys.scripture.title')} detail={t('journeys.scripture.detail')} value={!!settings.scripture}
          onChange={on => save({ ...settings, scripture: on || undefined })} />
      ) : null}
      {voices.length ? (
        <View role="radiogroup" style={{ gap: 10, marginTop: 10 }}>
          <Label>{t('settings.voice')}</Label>
          {voices.map((voice: Voice) => radio(voice, t(`voice.${voice}`), settings.voice === voice, () => save({ ...settings, voice })))}
        </View>
      ) : null}
      <ReminderSettings />
      <WidgetSettings />
      <View role="radiogroup" style={{ gap: 10, marginTop: 10 }}>
        <Label>{t('settings.language')}</Label>
        {LANGUAGES.map(language => radio(language, t(`language.${language}`), settings.language === language, () => save({ ...settings, language })))}
      </View>
      <MadeForYouSettings />
      <View style={{ gap: 10, marginTop: 10 }}>
        <Label>{t('settings.helpPrivacy')}</Label>
        {grown ? <LinkRow label={t('settings.help')} onPress={() => open(links.help)} /> : null}
        <LinkRow label={t('paid.privacy')} onPress={() => open(links.privacy)} />
        {/* Chat is for 13 and over, so its crisis protocol is linked for every age that can chat. */}
        {grown ? <LinkRow label={t('settings.crisis')} onPress={() => open(links.crisis)} /> : null}
        {grown ? <LinkRow label={t('paid.terms')} onPress={() => open(links.terms)} /> : null}
        {linkFailed ? <Body size={14}>{t('paid.linkFailed')}</Body> : null}
        {version ? <Body size={14}>{t('settings.version', { version })}</Body> : null}
      </View>
    </Screen>
  );
}
