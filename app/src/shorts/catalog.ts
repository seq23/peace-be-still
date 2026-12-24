// Story Shorts catalog (60-second vertical story videos served from R2 via /api/story-shorts/*).
// Fails gracefully to an empty list offline or before any shorts are uploaded, so Today never breaks
// or shows an empty box.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { CHAT_API } from '../chat/api';
import { CALL_WAIT_MS, within } from '../net';
import { useSettings } from '../settings';
import { ART_BASE } from '../story/art';
import {
  EMPTY_SHORTS_MANIFEST,
  FREE_SHORTS_LIMIT,
  isShortFree,
  parseShortsManifest,
  shortsForLanguage,
  shouldShowShortPaywall,
  startsMuted,
  type StoryShortItem,
  type StoryShortsManifest,
} from './logic';

export {
  EMPTY_SHORTS_MANIFEST,
  FREE_SHORTS_LIMIT,
  isShortFree,
  parseShortsManifest,
  shouldShowShortPaywall,
  startsMuted,
  type StoryShortItem,
  type StoryShortsManifest,
};

export const SHORTS_BASE = `${CHAT_API}/story-shorts`;
export const SHORTS_MANIFEST_KEY = 'peace-be-still-story-shorts-manifest';
const CACHE_TTL_MS = 5 * 60_000;

type Kept = { at: number; manifest: StoryShortsManifest };

export function shortVideoUrl(id: string, version: number): string {
  return `${SHORTS_BASE}/${encodeURIComponent(id)}.mp4?v=${version}`;
}

export function shortPosterUrl(posterId: string, version?: number): string {
  return `${ART_BASE}/${encodeURIComponent(posterId)}.webp${version ? `?v=${version}` : ''}`;
}

let pending: Promise<StoryShortsManifest> | null = null;

/** Fetches the approved Story Shorts manifest, using the cached copy for 5m or when offline. */
export function storyShortsManifest(fetcher: typeof fetch = fetch, now = Date.now()): Promise<StoryShortsManifest> {
  return (pending ??= (async () => {
    const kept = await AsyncStorage.getItem(SHORTS_MANIFEST_KEY)
      .then(v => (v ? (JSON.parse(v) as Kept) : null))
      .catch(() => null);
    const cached = kept?.manifest ? parseShortsManifest(kept.manifest) : null;
    if (cached && kept && now - kept.at < CACHE_TTL_MS) return cached;
    try {
      const body = await within(CALL_WAIT_MS, async signal => {
        const res = await fetcher(`${SHORTS_BASE}/manifest.json`, { signal });
        return res.ok ? parseShortsManifest(await res.json().catch(() => null)) : null;
      });
      if (!body) return cached ?? EMPTY_SHORTS_MANIFEST;
      await AsyncStorage.setItem(SHORTS_MANIFEST_KEY, JSON.stringify({ at: now, manifest: body } satisfies Kept)).catch(() => undefined);
      return body;
    } catch {
      return cached ?? EMPTY_SHORTS_MANIFEST;
    }
  })().finally(() => { pending = null; }));
}

export function useStoryShorts(): { manifest: StoryShortsManifest; items: StoryShortItem[]; loading: boolean } {
  const [manifest, setManifest] = useState<StoryShortsManifest>(EMPTY_SHORTS_MANIFEST);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    void storyShortsManifest().then(
      m => { if (live) { setManifest(m); setLoading(false); } },
      () => { if (live) setLoading(false); },
    );
    return () => { live = false; };
  }, []);
  // The app language (Settings, from the phone at first launch) picks the feed; the cached manifest stays whole.
  const { settings } = useSettings();
  const items = useMemo(() => shortsForLanguage(manifest.items, settings.language), [manifest.items, settings.language]);
  return { manifest, items, loading };
}
