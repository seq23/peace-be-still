// Story Shorts from R2 (prefix shorts/ in the existing STORY_ART bucket): approved 60-second vertical
// videos go live from R2 with no app build.
// GET /api/story-shorts/manifest.json -> { version, items }: only approved short items. Missing or
// broken manifest returns { version: 0, items: [] } (never 500).
// GET /api/story-shorts/<id>.mp4 -> that MP4, only when its id is in the manifest, with HTTP Range
// (206 Partial Content) support so iOS AVPlayer and Android ExoPlayer stream smoothly.
import { logCode } from './counts';

export type StoryShortItem = {
  id: string;
  storyId: string;
  posterId: string;
  title: string;
  passageRef: string;
  translation: string;
  durationS: number;
  lane?: string;
  lang?: string;
};

export type StoryShortsManifest = { version: number; items: StoryShortItem[] };

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const MANIFEST_CACHE = 'public, max-age=300';
const OPEN = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };

function validItem(raw: unknown): StoryShortItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !ID.test(r.id)) return null;
  if (typeof r.storyId !== 'string' || !ID.test(r.storyId)) return null;
  const posterId = typeof r.posterId === 'string' && ID.test(r.posterId) ? r.posterId : r.id;
  if (typeof r.title !== 'string' || !r.title.trim()) return null;
  const passageRef = typeof r.passageRef === 'string' ? r.passageRef.trim() : '';
  const translation = typeof r.translation === 'string' && r.translation.trim() ? r.translation.trim() : 'KJV';
  const durationS = typeof r.durationS === 'number' && Number.isFinite(r.durationS) && r.durationS > 0 ? r.durationS : 60;
  const item: StoryShortItem = { id: r.id, storyId: r.storyId, posterId, title: r.title.trim(), passageRef, translation, durationS };
  if (typeof r.lane === 'string' && r.lane.trim()) item.lane = r.lane.trim();
  if (typeof r.lang === 'string' && r.lang.trim()) item.lang = r.lang.trim();
  return item;
}

export async function readShortsManifest(bucket: R2Bucket): Promise<StoryShortsManifest> {
  const obj = await bucket.get('shorts/manifest.json');
  if (!obj) return { version: 0, items: [] };
  const raw = (await obj.json().catch(() => null)) as Partial<StoryShortsManifest> | null;
  const version = Number.isInteger(raw?.version) ? (raw!.version as number) : 0;
  const items = Array.isArray(raw?.items)
    ? raw!.items.map(validItem).filter((x): x is StoryShortItem => x !== null)
    : [];
  return { version, items };
}

type ParsedRange =
  | { kind: 'bounds'; start: number; end: number | null }
  | { kind: 'suffix'; suffix: number }
  | { kind: 'invalid' };

function parseRangeHeader(header: string): ParsedRange {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return { kind: 'invalid' };
  const [, startStr, endStr] = m;
  if (!startStr && !endStr) return { kind: 'invalid' };
  if (!startStr) {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { kind: 'invalid' };
    return { kind: 'suffix', suffix };
  }
  const start = Number.parseInt(startStr, 10);
  if (!Number.isSafeInteger(start) || start < 0) return { kind: 'invalid' };
  if (!endStr) return { kind: 'bounds', start, end: null };
  const end = Number.parseInt(endStr, 10);
  if (!Number.isSafeInteger(end) || end < start) return { kind: 'invalid' };
  return { kind: 'bounds', start, end };
}

export async function storyShorts(request: Request, pathname: string, bucket: R2Bucket | undefined): Promise<Response> {
  if (!bucket) {
    logCode('STORY_SHORTS_BUCKET_MISSING');
    return Response.json({ error: 'STORY_SHORTS_BUCKET_MISSING' }, { status: 503 });
  }
  const name = pathname.slice('/api/story-shorts/'.length);
  const manifest = await readShortsManifest(bucket);
  if (name === 'manifest.json') {
    const body = request.method === 'HEAD' ? null : JSON.stringify(manifest);
    return new Response(body, {
      status: 200,
      headers: { ...OPEN, 'content-type': 'application/json', 'cache-control': MANIFEST_CACHE },
    });
  }
  const id = /^(.+)\.mp4$/.exec(name)?.[1];
  if (!id || !ID.test(id) || !manifest.items.some(item => item.id === id)) {
    return new Response('Not found', { status: 404, headers: OPEN });
  }
  const key = `shorts/${id}.mp4`;
  if (request.method === 'HEAD') {
    const head = await bucket.head(key);
    if (!head) {
      logCode('STORY_SHORT_VIDEO_MISSING', { id });
      return new Response('Not found', { status: 404, headers: OPEN });
    }
    return new Response(null, {
      status: 200,
      headers: {
        ...OPEN,
        'content-type': 'video/mp4',
        'accept-ranges': 'bytes',
        'content-length': String(head.size),
        'cache-control': IMMUTABLE,
        etag: head.httpEtag,
      },
    });
  }

  const rangeHeader = request.headers.get('range');
  if (rangeHeader) {
    const parsed = parseRangeHeader(rangeHeader);
    if (parsed.kind === 'invalid') {
      return new Response('Range Not Satisfiable', { status: 416, headers: OPEN });
    }
    const head = await bucket.head(key);
    if (!head) {
      logCode('STORY_SHORT_VIDEO_MISSING', { id });
      return new Response('Not found', { status: 404, headers: OPEN });
    }
    const total = head.size;
    let start: number;
    let end: number;
    if (parsed.kind === 'suffix') {
      const length = Math.min(parsed.suffix, total);
      start = total - length;
      end = total - 1;
    } else {
      start = parsed.start;
      end = parsed.end === null ? total - 1 : Math.min(parsed.end, total - 1);
    }
    if (total === 0 || start >= total || start > end) {
      return new Response('Range Not Satisfiable', {
        status: 416,
        headers: { ...OPEN, 'content-range': `bytes */${total}` },
      });
    }
    const length = end - start + 1;
    const obj = await bucket.get(key, { range: { offset: start, length } });
    if (!obj) {
      logCode('STORY_SHORT_VIDEO_MISSING', { id });
      return new Response('Not found', { status: 404, headers: OPEN });
    }
    return new Response(obj.body, {
      status: 206,
      headers: {
        ...OPEN,
        'content-type': 'video/mp4',
        'accept-ranges': 'bytes',
        'content-range': `bytes ${start}-${end}/${total}`,
        'content-length': String(length),
        'cache-control': IMMUTABLE,
        etag: obj.httpEtag,
      },
    });
  }

  const obj = await bucket.get(key);
  if (!obj) {
    logCode('STORY_SHORT_VIDEO_MISSING', { id });
    return new Response('Not found', { status: 404, headers: OPEN });
  }
  return new Response(obj.body, {
    status: 200,
    headers: {
      ...OPEN,
      'content-type': 'video/mp4',
      'accept-ranges': 'bytes',
      'content-length': String(obj.size),
      'cache-control': IMMUTABLE,
      etag: obj.httpEtag,
    },
  });
}
