// Variety across answers (hostile review round 4: "the quiet hours of the night make every shadow
// stretch tall" in one answer and "the quiet hours have a way of making every shadow look taller"
// in another). One answer can be fine and still read as a template to someone who chats every night.
// The model writes every answer whole (hostile review of 25c474f, F1/F2: code that chose the first
// word of the prayer, injected a picture and cut sentences out produced "Teach God to guide her" and
// "Mercy is a deep well" to the grieving). Variety comes from the prompt and from human-written voice
// samples rotated in as examples (src/voice/samples.ts, nextSeq below), never from code splicing words.
// This file is only the after-check: each draft is compared with the last answers she was given
// (her install). Not with other people's: 81 of 81 retried red-team answers went out with that check waived.
//  - the same opening shape (first three words, stemmed),
//  - the same closing shape (first three words of the last sentence, a verse reference as REF),
//  - the same image (two or more shared pairs of content words, stemmed),
//  - the same Bible verse as her newest answer (a verse she asked for by name is not counted).
// The verses of her recent answers are listed to the model in the same call, so it picks another (index.ts). A match
// never writes a second paid draft: the judge reads the draft and she has it if it passes; only a free model gets one
// new try, and only for the same verse. Nothing of her words or ours is kept readable: each opener, closer and pair is
// stored only as a keyed hash (HMAC with IP_HASH_SECRET, 8 hex), and each verse reference is stored encrypted
// (AES-GCM, a key derived from the same secret), because the list has to be read back.
// Self-contained (no app imports) so the red-team runner can load it under plain node.
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** freeVerses: the verses of answers a free model wrote, the only ones a free model is ever told about. */
export type Shape = { opener: string; closer: string; pairs: string[]; verses?: string[]; sealed?: string[]; freeVerses?: string[] };
export const RECENT_MINE = 12;
export const SHAPE_DAYS = 14;

// Words that carry no image: function words (EN, ES) and the names of God every answer may use.
// No other exemption (F6): a required line said the same way every time is repetition too.
const STOP = new Set(`a an the and or but so if of to in on at by for with from into onto over under about as than then that this these those there here it its is are was were be been being am do does did have has had will would can could should shall may might must not no nor never very just even also only still yet too more most much many any some all every each one own same such what when where who whom whose why how which while because though although until up down out off again once your you yours yourself i me my mine we us our ours he him his she her hers they them their theirs itself way ways thing things lot let lets get gets got make makes made making take takes like
el la los las un una unos unas y o pero si de del a al en con por para sin sobre como que se su sus tu tus te ti mi mis me nos lo le les es son era fue ser estar esta estas este estos esa ese eso hay muy mas tambien ya aun cuando donde quien porque pues ni no hace hacer cada todo toda todos todas
god gods lord jesus christ dios senor jesucristo
`.split(/\s+/));
const REF = /(?:[123]\s+)?(?:\p{L}+\s+){0,2}\p{L}+\.?\s+\d{1,3}\s*:\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?/gu;
const stem = (w: string) => w.slice(0, 4);
const sentencesOf = (text: string) => text.replace(REF, ' REF ').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
const wordsOf = (s: string) => fold(s).split(' ').filter(Boolean);

export function shapeOf(text: string): Shape {
  const sentences = sentencesOf(text);
  const head = (s: string | undefined) => (s ? wordsOf(s).slice(0, 3).map(stem).join(' ') : '');
  const pairs = new Set<string>();
  for (const s of sentences) {
    const content = wordsOf(s).filter(w => w !== 'ref' && w.length > 2 && !STOP.has(w));
    // Pairs one and two words apart: "every shadow stretch tall" and "every shadow look taller" share two.
    for (let i = 0; i < content.length; i++) for (const j of [i + 1, i + 2]) {
      if (j < content.length && stem(content[i]) !== stem(content[j])) pairs.add(`${stem(content[i])} ${stem(content[j])}`);
    }
  }
  // A last "sentence" that is only a reference is not a shape.
  const closing = sentences.length > 1 && head(sentences.at(-1)).split(' ').length >= 2;
  return { opener: head(sentences[0]), closer: closing ? head(sentences.at(-1)) : '', pairs: [...pairs] };
}

/**
 * Her own topic is not an image (run 12: "sex marriage" to a question about sex before marriage,
 * "husband wife" to one about a husband, were 32 rewrites): a pair whose two words both stand in what
 * she wrote is left out, before the draft is compared or stored. A pair she did not write still counts,
 * so a required line said the same way every time is repetition too (F6).
 */
export function withoutTopic(shape: Shape, herText: string): Shape {
  const hers = new Set(wordsOf(herText).map(stem));
  return { ...shape, pairs: shape.pairs.filter(p => !p.split(' ').every(w => hers.has(w))) };
}

/** Problems for a draft against earlier answers, newest first (plain or hashed shapes, compared like for like). */
export function repeats(draft: Shape, recent: Shape[]): string[] {
  const problems = new Set<string>();
  if (draft.verses?.some(x => recent[0]?.verses?.includes(x))) problems.add('repeat_verse');
  for (const r of recent) {
    if (draft.opener && draft.opener === r.opener) problems.add('repeat_opening');
    if (draft.closer && draft.closer === r.closer) problems.add('repeat_closing');
    const theirs = new Set(r.pairs);
    if (draft.pairs.filter(p => theirs.has(p)).length >= 2) problems.add('repeat_image');
  }
  return [...problems];
}

const encoder = new TextEncoder();
const sealKey = async (secret: string) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', encoder.encode(`verses|${secret}`)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(ref: string, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(ref)));
  return btoa(String.fromCharCode(...iv, ...box));
}
/** A row written under an older secret does not open: it is no verse, never an error. */
async function open(sealed: string, key: CryptoKey): Promise<string> {
  try {
    const bytes = Uint8Array.from(atob(sealed), c => c.charCodeAt(0));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
  } catch {
    return '';
  }
}

/** The same shape with opener, closer and pairs replaced by keyed 8-hex hashes, and the verses sealed for storage. */
export async function hashShape(shape: Shape, secret: string): Promise<Shape> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(`variety|${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const h = async (s: string) => s ? [...new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(s))).slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('') : '';
  const verses = shape.verses ?? [];
  const seals = verses.length ? await sealKey(secret) : null;
  return { opener: await h(shape.opener), closer: await h(shape.closer), pairs: await Promise.all(shape.pairs.map(h)), verses, sealed: await Promise.all(verses.map(x => seal(x, seals!))) };
}

type Row = { opener: string; closer: string; pairs: string };
/** Her own last answers, as hashed shapes, newest first. The pairs column also holds the sealed verses, marked "v:"
 *  (from a free answer) or "p:" (from a private one). */
export async function recentShapes(db: D1Database, installId: string, secret: string): Promise<Shape[]> {
  const rows = (await db.prepare('SELECT opener, closer, pairs FROM answer_shape WHERE scope = ? ORDER BY at DESC LIMIT ?').bind(installId, RECENT_MINE).all<Row>()).results;
  const key = await sealKey(secret);
  return Promise.all(rows.map(async r => {
    const parts = r.pairs ? r.pairs.split(' ') : [];
    const held = await Promise.all(parts.filter(p => /^[vp]:/.test(p)).map(async p => ({ free: p.startsWith('v:'), ref: await open(p.slice(2), key) })));
    const found = held.filter(h => h.ref);
    return { opener: r.opener, closer: r.closer, pairs: parts.filter(p => !/^[vp]:/.test(p)), verses: found.map(h => h.ref), freeVerses: found.filter(h => h.free).map(h => h.ref) };
  }));
}

export async function saveShape(db: D1Database, installId: string, hashed: Shape, now: number, fromPrivate = false): Promise<void> {
  const parts = [...hashed.pairs, ...(hashed.sealed ?? []).map(x => `${fromPrivate ? 'p' : 'v'}:${x}`)].join(' ');
  await db.batch([
    db.prepare('INSERT INTO answer_shape (scope, at, opener, closer, pairs) VALUES (?, ?, ?, ?, ?)').bind(installId, now, hashed.opener, hashed.closer, parts),
    db.prepare('DELETE FROM answer_shape WHERE scope = ? AND at < (SELECT min(at) FROM (SELECT at FROM answer_shape WHERE scope = ? ORDER BY at DESC LIMIT ?))').bind(installId, installId, RECENT_MINE),
  ]);
}

export type Lane = 'en' | 'es' | 'mindset';
/** The next number in one plain counter per lane (no identifier, never reset): picks which voice samples go in. */
export async function nextSeq(db: D1Database, lane: Lane): Promise<number> {
  const row = await db.prepare("INSERT INTO chat_counts (day, metric, n) VALUES ('seq', ?, 1) ON CONFLICT(day, metric) DO UPDATE SET n = n + 1 RETURNING n").bind(`plan:${lane}`).first<{ n: number }>();
  return row?.n ?? Math.floor(Math.random() * 1e6);
}
