// Her recordings in turn: each saying plays the next one, oldest first, then round again. The night itself
// (timing, gaps, pausing) is ownNight/night.ts. Pure.
import type { VoiceOutput } from '../ownNight/night';

export function rotationVoice(voices: VoiceOutput[]): VoiceOutput {
  let next = 0;
  let current: VoiceOutput | null = null;
  return {
    say(volume) {
      current?.stop();
      if (!voices.length) return Promise.reject(new Error('RECORDING_MISSING'));
      current = voices[next % voices.length];
      next++;
      return current.say(volume);
    },
    stop() { current?.stop(); },
  };
}
