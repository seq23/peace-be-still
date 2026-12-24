// A box that saves itself as she writes: soon after a key, when she leaves the box, the screen or the app.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** A keystroke is on the phone within this long. */
export const SAVE_EVERY_MS = 400;

/** `save` says false when nothing was saved. It is always the latest one passed in. */
export function useAutosave(save: (text: string) => Promise<boolean>) {
  const [saved, setSaved] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  /** What she has typed, or null before the first key. */
  const latest = useRef<string | null>(null);
  const onPhone = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saver = useRef(save);
  useEffect(() => { saver.current = save; });

  /** Puts it on the phone now. False: it is not there. */
  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const text = latest.current;
    if (text === null || text === onPhone.current) return true;
    const ok = await saver.current(text);
    if (ok) { onPhone.current = text; setSaved(text); }
    setNotSaved(!ok);
    return ok;
  }, []);

  useEffect(() => {
    const away = AppState.addEventListener('change', state => { if (state !== 'active') void flush(); });
    return () => { away.remove(); void flush(); };
  }, [flush]);

  const change = useCallback((text: string) => {
    latest.current = text;
    // Not restarted by the next key, so steady typing is saved too.
    timer.current ??= setTimeout(() => { timer.current = null; void flush(); }, SAVE_EVERY_MS);
  }, [flush]);
  /** The box is empty again and belongs to something new. */
  const reset = useCallback(() => { latest.current = null; onPhone.current = null; setSaved(null); setNotSaved(false); }, []);

  return { change, flush, reset, saved, notSaved };
}
