import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import React from 'react';
import { onboarded, startRoute } from '../../src/model';
import { useCanUse } from '../../src/purchases/provider';
import { useSettings, useT } from '../../src/settings';
import { nightDrafts, previewRecording, savedNights } from '../../src/ownNight/adapters';
import { isOwnNightPreview, previewWrite, reportMoment, writeScene } from '../../src/ownNight/api';
import { showsOwnNight, showsStory } from '../../src/ownNight/Entry';
import { OwnNightScreen, type OwnNightConsent } from '../../src/ownNight/Screen';
import { OwnStoryScreen } from '../../src/ownNight/Story';
import { checkStory, previewStory, writeStory } from '../../src/ownNight/storyApi';
import { sampleFile, type SampleUrl } from '../../src/ownNight/StorySamples';
import { audioBaseUrl } from '../../src/player/library';
import { wishHope } from '../../src/wish/open';
import { useWishBook } from '../../src/wish/phone';

/** Her one-time yes to the services that read a wish (Apple 5.1.2(i)); kept on this phone. */
export const OWN_NIGHT_CONSENT_KEY = 'peace-be-still-own-night-consent';
/** The story's own yes: its words say what a story sends, which the moment's do not. */
export const STORY_CONSENT_KEY = 'peace-be-still-own-night-story-consent';
const consentAt = (key: string): OwnNightConsent => ({
  given: () => AsyncStorage.getItem(key).then(v => v === 'yes'),
  give: () => AsyncStorage.setItem(key, 'yes'),
});
const consent = consentAt(OWN_NIGHT_CONSENT_KEY);
const storyConsent = consentAt(STORY_CONSENT_KEY);
/** A sample story on the audio host; the web preview has no files there, so it plays the marked TEST take. */
const sample: SampleUrl = (which, lang) => {
  const base = audioBaseUrl(Constants.expoConfig?.extra?.audioBaseUrl);
  return previewRecording(lang)?.uri ?? (base ? new URL(sampleFile(which, lang), base).href : null);
};

export default function OwnNightRoute() {
  const { settings } = useSettings();
  const { locale } = useT('journey');
  const canUse = useCanUse();
  const router = useRouter();
  const hope = wishHope(settings, useWishBook());
  const { state, form, id } = useLocalSearchParams<{ state?: string; form?: string; id?: string }>();
  const preview = isOwnNightPreview();
  const previewState = preview ? state : undefined;
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  // 18 and over, Mindset door, English or Spanish only: anyone else is sent back, whatever link they followed.
  if (!showsOwnNight(settings)) return <Redirect href="/nights" />;
  const lang = locale === 'es' ? 'es' : 'en';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/nights'));
  const play = (night: string) => router.push({ pathname: '/own-night/play', params: { id: night } });
  if (form === 'story') {
    // Switched off, or a phone that cannot record: a link to it lands on Write your own night.
    if (!showsStory(settings)) return <Redirect href="/own-night" />;
    const story = previewState !== undefined ? previewStory(previewState) : { write: writeStory, check: checkStory };
    return <OwnStoryScreen key={`${settings.age}:${locale}:${id ?? ''}:${previewState ?? ''}`} lang={lang} id={id}
      paid={canUse('ownNight') && previewState !== 'locked'} saved={savedNights}
      write={input => story.write(settings.age, input)} check={input => story.check(settings.age, input)}
      consent={storyConsent} sample={sample}
      report={reason => previewState !== undefined ? Promise.resolve(true) : reportMoment(settings.age, reason)}
      close={close} kept={() => router.replace('/own-night')} plans={() => router.push('/paid')} />;
  }
  const write = previewState !== undefined ? previewWrite(previewState) : writeScene;
  return <OwnNightScreen key={`${settings.age}:${locale}:${previewState ?? ''}`} lang={lang}
    paid={canUse('ownNight') && previewState !== 'locked'} saved={savedNights}
    write={input => write(settings.age, input)}
    consent={consent} hope={hope} drafts={previewState === undefined ? nightDrafts : undefined}
    report={reason => previewState !== undefined ? Promise.resolve(true) : reportMoment(settings.age, reason)} startEditing={!!previewState && previewState !== 'locked'}
    close={close}
    plans={() => router.push('/paid')}
    editStory={night => router.push({ pathname: '/own-night', params: { form: 'story', id: night } })}
    play={play} />;
}
