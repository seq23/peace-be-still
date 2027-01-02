// The parent PIN for Teens and parents. Kept on this phone only: a salted SHA-256 of the four digits and the count of
// wrong tries, in the folder that is left out of backups (../ownNight/folder.ts); the web preview keeps it in the
// browser. A lock that cannot be read stays locked. A try is saved before it is compared, so closing the app in the
// middle of one never gives it back. Nothing here is ever logged.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from 'expo-crypto';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { ensureKeptFolder, excludeKeptFolder, keptFolder, LOCK_FILE } from '../ownNight/folder';
import { safeFile } from '../ownNight/shelf';

export const LOCK_KEY = 'peace-be-still-parent-lock';
export const PIN_LENGTH = 4;
export const TRIES_PER_WAIT = 5;
/** After the first, second and every later run of five wrong tries. */
export const WAITS_MINUTES = [5, 15, 60] as const;

/** `wait.left` is what remained, in milliseconds, when the phone's clock read `wait.at`. */
type Lock = { salt: string; hash: string; tries: number; wait: { left: number; at: number } | null };
export type LockState = 'none' | 'locked' | 'unreadable';
export type TryResult = { kind: 'ok' } | { kind: 'wrong' } | { kind: 'wait'; minutes: number } | { kind: 'unreadable' };

const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

function parse(text: string | null): Lock | 'none' | 'unreadable' {
  if (text === null) return 'none';
  try {
    const { salt, hash, tries, wait } = JSON.parse(text) as Lock;
    if (typeof salt !== 'string' || typeof hash !== 'string' || !salt || !hash || !count(tries)) return 'unreadable';
    if (wait !== null && !(wait && count(wait.left) && count(wait.at))) return 'unreadable';
    return { salt, hash, tries, wait };
  } catch {
    return 'unreadable';
  }
}

const at = (name: string) => new File(keptFolder(), name);
const file = safeFile({
  read(n) { const f = at(n); return f.exists ? f.textSync() : null; },
  write(n, text) { at(n).writeSync(text); },
  move(from, to) { at(from).moveSync(at(to), { overwrite: true }); },
}, LOCK_FILE, `${LOCK_FILE}.tmp`, text => typeof parse(text) === 'object');

async function read(): Promise<Lock | 'none' | 'unreadable'> {
  try {
    return parse(Platform.OS === 'web' ? await AsyncStorage.getItem(LOCK_KEY) : file.read());
  } catch {
    return 'unreadable';
  }
}

async function write(lock: Lock) {
  const text = JSON.stringify(lock);
  if (Platform.OS === 'web') return AsyncStorage.setItem(LOCK_KEY, text);
  ensureKeptFolder();
  if (!excludeKeptFolder()) throw new Error('BACKUP_EXCLUDE_FAILED');
  file.write(text);
}

const digest = (salt: string, pin: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export async function readLockState(): Promise<LockState> {
  const lock = await read();
  return typeof lock === 'object' ? 'locked' : lock;
}

/** A first PIN only: an existing lock, readable or not, is never written over. Throws when it cannot be kept. */
export async function setPin(pin: string): Promise<void> {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) throw new Error('BAD_PIN');
  if ((await read()) !== 'none') throw new Error('ALREADY_LOCKED');
  const salt = Array.from(getRandomBytes(16), b => b.toString(16).padStart(2, '0')).join('');
  await write({ salt, hash: await digest(salt, pin), tries: 0, wait: null });
}

/** Only from a screen the PIN has already opened. */
export async function removeLock(): Promise<void> {
  if (Platform.OS === 'web') return AsyncStorage.removeItem(LOCK_KEY);
  // The copy goes first: left behind alone, it would be read as the lock.
  for (const name of [`${LOCK_FILE}.tmp`, LOCK_FILE]) if (at(name).exists) at(name).delete();
}

async function attempt(pin: string, now: number): Promise<TryResult> {
  const lock = await read();
  if (lock === 'none') return { kind: 'ok' };
  if (lock === 'unreadable') return { kind: 'unreadable' };
  try {
    // A clock moved back gives no time away and adds none: what was left is what is left.
    const left = lock.wait ? lock.wait.left - Math.max(0, now - lock.wait.at) : 0;
    if (left > 0) {
      await write({ ...lock, wait: { left, at: now } });
      return { kind: 'wait', minutes: Math.ceil(left / 60000) };
    }
    const tries = lock.tries + 1;
    const runs = tries % TRIES_PER_WAIT === 0 ? tries / TRIES_PER_WAIT : 0;
    const minutes = runs ? WAITS_MINUTES[Math.min(runs, WAITS_MINUTES.length) - 1] : 0;
    const wait = minutes ? { left: minutes * 60000, at: now } : null;
    await write({ ...lock, tries, wait });
    if ((await digest(lock.salt, pin)) !== lock.hash) return minutes ? { kind: 'wait', minutes } : { kind: 'wrong' };
    // The right PIN is the right PIN even if the count cannot be cleared.
    await write({ ...lock, tries: 0, wait: null }).catch(() => undefined);
    return { kind: 'ok' };
  } catch {
    return { kind: 'unreadable' };
  }
}

// One try at a time: two at once would both read the same count.
let queue: Promise<unknown> = Promise.resolve();
export function tryPin(pin: string, now = Date.now()): Promise<TryResult> {
  const result = queue.then(() => attempt(pin, now));
  queue = result.catch(() => undefined);
  return result;
}
