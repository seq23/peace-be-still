/** The phone's side of report.ts: what this phone is, where a report goes, and catching the errors. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo-modules-core';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { CHAT_API } from '../chat/api';
import { CALL_WAIT_MS, within } from '../net';
import { createCrashReporter, type Device, type ErrorUtilsLike } from './report';

function device(): Device {
  const constants = Platform.constants as { Model?: string; Release?: string } | undefined;
  // iOS names the model only natively (our DeviceCheck module); an older build without it says nothing.
  const apple = Platform.OS === 'ios' ? requireOptionalNativeModule<{ model?: string }>('PBSDeviceCheck')?.model : undefined;
  return {
    appVersion: Constants.expoConfig?.version,
    update: Updates.updateId,
    model: Platform.OS === 'android' ? constants?.Model : apple,
    os: Platform.OS,
    osVersion: Platform.OS === 'android' ? constants?.Release : Platform.Version,
  };
}

export const crashes = createCrashReporter({
  storage: AsyncStorage,
  // No token, no cookie: nothing says which phone this is.
  post: body => within(CALL_WAIT_MS, signal => fetch(`${CHAT_API}/crash`, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body, signal })),
  device,
});

const utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
// A development build shows its own red screen and names files we never send.
if (utils && (typeof __DEV__ === 'undefined' || !__DEV__)) crashes.install(utils);
