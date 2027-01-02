// The switch and the age stop the AI calls themselves, whatever screen or stale state asks: read at the moment of the
// call from what is saved on the phone. A read that fails refuses the call; nothing saved yet closes nothing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SETTINGS_KEY, aiOpen, migrateSettings, rulesAge, type Age } from '../model';

export async function savedRules(): Promise<{ open: boolean; age: Age | null }> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return { open: true, age: null };
  const saved = migrateSettings(JSON.parse(raw));
  return { open: aiOpen(saved), age: rulesAge(saved) };
}
