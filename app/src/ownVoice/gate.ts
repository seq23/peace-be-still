import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ownNightSupported } from '../ownNight/adapters';
import { isOwnNightPreview } from '../ownNight/api';
import { offersOwnVoice } from './rules';

/** Whether anything about her own voice shows at all. Recording and night playback also need a plan: canUse('ownNight'). */
export const showsOwnVoice = (settings: { age: string | null }) =>
  offersOwnVoice(settings.age, isOwnNightPreview() || (Platform.OS === 'ios' && ownNightSupported()), Constants.expoConfig?.version);
