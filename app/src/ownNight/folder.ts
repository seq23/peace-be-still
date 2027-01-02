// The one folder kept out of iCloud, computer and Android backups. Own night's saved nights and recordings live in
// it, and so does My wish (../wish/phone.ts), so one mark (iPhone, modules/backup-exclude) and one set of Android
// rules (plugins/own-night-backup.js) cover both, with no new native code.
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Directory, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export const WISH_FILE = 'my-wish.json';
/** Her counts for the counted ways, beside her wish (../wish/ways.ts). */
export const WAYS_FILE = 'my-wish-ways.json';
/** The parent PIN's lock (../parent/lock.ts). */
export const LOCK_FILE = 'parent-lock.json';
export const BOARD_FOLDER = 'board';
/** The declarations she recorded (../ownVoice), in their own folder so no clean-up of nights reaches them. */
export const DECLARATIONS_FOLDER = 'declarations';
export const keptFolder = () => new Directory(Paths.document, 'own-nights');
/** The iPhone's backup mark for the folder; a binary without it has none. */
export const backupExclude = () => requireOptionalNativeModule<{ exclude(uri: string): boolean }>('PBSBackupExclude');

export function ensureKeptFolder() {
  const dir = keptFolder();
  if (!dir.exists) dir.create({ intermediates: true });
}

/** True only when the folder is out of backups: the iPhone's mark, read back; on Android the build's own rules. */
export function excludeKeptFolder() {
  if (Platform.OS === 'android') return true;
  const native = backupExclude();
  return !!native && native.exclude(keptFolder().uri) === true;
}

/** Deletes her saved nights and their recordings; her wish, pages, counts, board, recorded declarations and the parent lock, kept beside
 *  them, are not theirs to delete. */
export function emptyNightsFolder() {
  const dir = keptFolder();
  if (!dir.exists) return;
  for (const entry of dir.list()) {
    if (!entry.name.startsWith(WISH_FILE) && !entry.name.startsWith(WAYS_FILE) && !entry.name.startsWith(LOCK_FILE) && entry.name !== BOARD_FOLDER && entry.name !== DECLARATIONS_FOLDER) entry.delete();
  }
}
