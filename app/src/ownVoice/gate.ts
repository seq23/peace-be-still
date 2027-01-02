import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ownNightSupported } from '../ownNight/adapters';
import { isOwnNightPreview } from '../ownNight/api';
import { offersOwnVoice } from './rules';
import { rulesAge } from '../model';

/** The web preview stands in for an iPhone only when asked, so no store picture run shows an iPhone-only link by accident. */
const previewsAnIPhone = () => isOwnNightPreview() && globalThis.localStorage?.getItem('pbs-preview-store') === 'apple';

/** Whether anything about her own voice shows at all. Recording and night playback also need a plan: canUse('ownNight'). */
export const showsOwnVoice = (settings: Parameters<typeof rulesAge<string | null>>[0]) =>
  offersOwnVoice(rulesAge(settings), previewsAnIPhone() || (Platform.OS === 'ios' && ownNightSupported()), Constants.expoConfig?.version);
