// The only door to the widget. A phone without the native part (an older install given this code over the air,
// Expo Go, the web preview) never loads expo-widgets, which throws as soon as it is imported there.
import { Directory, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { backupExclude } from '../ownNight/folder';
import type { Shown } from './content';

type Widget = { updateSnapshot(props: Shown): void };
let widget: Widget | null = null;

export const widgetAvailable = () => Platform.OS !== 'web' && !!requireOptionalNativeModule('ExpoWidgets');

/** The privacy page promises her wish stays out of backups, and the widget's copy sits in the App Group's own
 * preferences: mark that folder (iPhone; Android's rules are plugins/own-night-backup.js). False: no words go there. */
function keptOutOfBackups(): boolean {
  if (Platform.OS !== 'ios') return true;
  const group = Paths.appleSharedContainers['group.com.peacebestillapp.mobile'];
  const native = backupExclude();
  if (!group || !native) return false;
  const folder = new Directory(group, 'Library', 'Preferences');
  if (!folder.exists) folder.create({ intermediates: true });
  return native.exclude(folder.uri) === true;
}

const marked = () => {
  try { return keptOutOfBackups(); } catch { return false; }
};

/** `quiet` is also what a widget placed before its first update shows. False: nothing was written. */
export function showOnWidget(shown: Shown, quiet: Shown = shown): boolean {
  try {
    if (!widgetAvailable()) return false;
    widget ??= (require('./PBSWish') as typeof import('./PBSWish')).makeWidget(quiet);
    widget.updateSnapshot(shown.line === quiet.line || marked() ? shown : quiet);
    return true;
  } catch {
    return false;
  }
}

/** Her words leave the widget now; it shows the app's name until WidgetSync writes the quiet line. */
export const hushWidget = () => showOnWidget({ line: '' });
