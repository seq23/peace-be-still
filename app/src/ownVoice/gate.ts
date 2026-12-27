import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ownNightSupported } from '../ownNight/adapters';
import { isOwnNightPreview } from '../ownNight/api';
import { offersOwnVoice, OWN_VOICE_VERSION } from './rules';

/** The web preview stands in for an iPhone only when asked, so no store picture run shows an iPhone-only link by accident. */
const previewsAnIPhone = () => isOwnNightPreview() && globalThis.localStorage?.getItem('pbs-preview-store') === 'apple';

/** Whether anything about her own voice shows at all. Recording and night playback also need a plan: canUse('ownNight'). */
export const showsOwnVoice = (settings: { age: string | null }) => {
  const previewPhone = previewsAnIPhone();
  // The browser walk can exercise the upcoming screens while the native build is still on an older version.
  const previewWalk = previewPhone && globalThis.localStorage?.getItem('pbs-preview-own-voice') === '1';
  const version = previewWalk ? OWN_VOICE_VERSION : Constants.expoConfig?.version;
  return offersOwnVoice(settings.age, previewPhone || (Platform.OS === 'ios' && ownNightSupported()), version);
};
