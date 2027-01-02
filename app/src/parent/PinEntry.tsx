// The parent PIN's two forms: choosing a first one (typed twice) and entering the one kept. The digits are hidden
// and go nowhere but lock.ts; a forgotten PIN has one honest way out, writing to us.
import React, { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { SUPPORT_EMAIL } from '../links';
import { useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, TextLink, usePalette } from '../ui';
import { Text, TextInput } from '../ui/Text';
import { PIN_LENGTH, setPin, tryPin } from './lock';

/** `onDone` runs only when the PIN was saved (choose) or was the right one (enter). */
export function PinEntry({ mode, onDone }: { mode: 'choose' | 'enter'; onDone: () => void }) {
  const t = useT();
  const c = usePalette();
  const [typed, setTyped] = useState('');
  const [first, setFirst] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /** What to say after a try that did not get through, or null when it did. */
  async function check(pin: string): Promise<string | null> {
    if (mode === 'enter') {
      const result = await tryPin(pin);
      if (result.kind === 'ok') return null;
      if (result.kind === 'wait') return t('parent.pin.wait', { count: result.minutes });
      return t(result.kind === 'wrong' ? 'parent.pin.wrong' : 'reader.storageError');
    }
    await setPin(pin);
    return null;
  }

  async function submit(pin: string) {
    if (mode === 'choose' && !first) { setFirst(pin); setTyped(''); return; }
    if (mode === 'choose' && pin !== first) { setFirst(''); setTyped(''); setProblem(t('parent.pin.mismatch')); return; }
    busy.current = true;
    const said = await check(pin).catch(() => t('reader.storageError'));
    busy.current = false;
    if (!alive.current) return;
    if (said === null) { onDone(); return; }
    setFirst('');
    setTyped('');
    setProblem(said);
  }

  function change(value: string) {
    if (busy.current) return;
    const digits = value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setTyped(digits);
    if (digits) setProblem(null);
    if (digits.length === PIN_LENGTH) void submit(digits);
  }

  const prompt = t(mode === 'enter' ? 'parent.pin.enter' : first ? 'parent.pin.again' : 'parent.pin.choose');
  return (
    <>
      <Body muted={false} size={18}>{prompt}</Body>
      <TextInput testID="parent-pin" accessibilityLabel={prompt} value={typed} onChangeText={change} autoFocus
        keyboardType="number-pad" inputMode="numeric" secureTextEntry maxLength={PIN_LENGTH} autoComplete="off"
        style={{ fontFamily: fonts.body, fontSize: 24, letterSpacing: 12, textAlign: 'center', color: c.ink, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 16, outlineColor: c.accent }} />
      {problem ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.body, fontSize: 15, color: c.wine }}>{problem}</Text> : null}
      {mode === 'enter' ? (
        <TextLink onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('parent.title'))}`).catch(() => setProblem(SUPPORT_EMAIL))}>
          {t('parent.pin.forgot')}
        </TextLink>
      ) : null}
    </>
  );
}
