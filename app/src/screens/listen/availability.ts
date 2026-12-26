import Constants from 'expo-constants';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { asManifestRows, audioBaseUrl, liveLibrary } from '../../player/library';
import { readTwice } from '../../player/readTwice';
import { setLiveTracks } from './preview';

const base = audioBaseUrl(Constants.expoConfig?.extra?.audioBaseUrl);

// The tracks published after this build (chapters, stories, nights), saved from the last good read so a downloaded one still lists offline.
// Read through the same checks as the network copy; a network read that already landed wins.
const LIVE_KEY = 'pbs.liveScripture.v1';
let readLive = false;
AsyncStorage.getItem(LIVE_KEY).then(text => { if (text && !readLive) setLiveTracks(liveLibrary(text)); }).catch(() => {});

/** The published files (R2 manifest), read on focus; its rows also add every track published after this build. `enabled` false skips the request (Today outside the small hours). */
export function usePublishedAudio(enabled = true) {
  return useAudioList(enabled).published;
}

/** The same list with what a screen must say while it has none: still `loading`, or `failed` with a `retry`. */
export function useAudioList(enabled = true) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const focused = useIsFocused();
  const [published, setPublished] = useState<ReadonlyMap<string, string> | null>(null);

  useEffect(() => {
    if (!focused || !base || !enabled) return;
    let active = true;
    const left = new AbortController();

    async function refresh(url: string) {
      try {
        // One dropped or slow read would hide every night on a moment's page until she came back to it: read twice.
        const text = await readTwice(async signal => {
          const response = await fetch(new URL('manifest.jsonl', url).href, { signal });
          if (!response.ok) throw new Error('Audio catalog unavailable');
          return response.text();
        }, left.signal);
        const rows = new Map<string, string>();
        for (const line of text.split('\n')) {
          if (!line.trim()) continue;
          const row = JSON.parse(line);
          if (row?.status === 'passed' && typeof row.file === 'string' && typeof row.sha256 === 'string') {
            rows.set(row.file, row.sha256);
          }
        }
        if (!left.signal.aborted) {
          const live = liveLibrary(text);   // before setPublished: its re-render lists the new tracks
          if (live.length) {
            readLive = true;
            AsyncStorage.setItem(LIVE_KEY, asManifestRows(setLiveTracks(live))).catch(() => {});
          }
          setPublished(rows);
          setFailed(false);
        }
      } catch {
        if (active) { setPublished(null); setFailed(true); }
      }
    }

    void refresh(base);
    return () => {
      active = false;
      left.abort();
    };
  }, [focused, enabled, attempt]);

  const retry = () => { setFailed(false); setAttempt(n => n + 1); };
  return { published, failed, loading: !!base && !published && !failed, retry };
}
