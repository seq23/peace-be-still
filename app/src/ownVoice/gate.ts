import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ownNightSupported } from '../ownNight/adapters';
import { isOwnNightPreview } from '../ownNight/api';
import { offersOwnVoice } from './rules';

/** The web preview stands in for an iPhone, except when the store pictures being taken are Google Play's (shots.mjs). */
const previewsAnIPhone = () => isOwnNightPreview() && globalThis.localStorage?.getItem('pbs-preview-store') !== 'play';

/** Whether anything about her own voice shows at all. Recording and night playback also need a plan: canUse('ownNight'). */
export const showsOwnVoice = (settings: { age: string | null }) =>
  offersOwnVoice(settings.age, previewsAnIPhone() || (Platform.OS === 'ios' && ownNightSupported()), Constants.expoConfig?.version);
