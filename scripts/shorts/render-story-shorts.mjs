#!/usr/bin/env node
// Renders 45-60s vertical (1080x1920, 30fps) Peace Be Still Story Shorts MP4s at $0
// using live approved story art (R2), live passed story audio (R2), headless Chrome
// typography overlays (site/public/fonts/), and local ffmpeg.
//
// Usage:
//   node scripts/shorts/render-story-shorts.mjs \
//     --out /Users/sequoiataylor/Work/pbs-story-shorts/batch-01 \
//     [--limit 20] [--only hh-core-001-peace-be-still]
//
// Rules enforced in code:
//   - Hush Harbor uses `hh-` story art; Mi Refugio and Plain use `mr-` story art.
//   - Scripture quoted word for word from story JSON (`type: "scripture"`): KJV (en), RV1909 (es).
//   - Never "Black Bible Stories", never "Speak Life", never Mindset/manifesting words,
//     never unbuilt feature claims.
//   - Every social caption ends with "Made with AI" on the last line (risk R-END-03).
//   - Duration strictly within 45-60s, trimmed at a natural silence boundary with 0.5s fades.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ART_BASE = 'https://peacebestillapp.com/api/story-art';
const AUDIO_BASE = 'https://pbs-audio.professionalresourcelibrary.com';

export const DURATION_BOUNDS = { min: 45, max: 60 };
// The closing card names the app stores, so the app never shows it: inside the app the picture holds on the last story
// frame from just before the card (app/src/shorts/logic.ts HOLD_BEFORE_END_S) while the audio plays to the end.
// NEW VIDEOS SHOULD END THE READING BEFORE THE CARD. The first 20 read 1.9 to 3.7 s into it, under the card.
export const END_CARD_SECONDS = 4.0;

// Curated 20-story launch batch: 10 Hush Harbor, 5 Mi Refugio (Spanish), 5 Plain English.
export const BATCH_01_SPECS = [
  // 10 Hush Harbor (hh- art, KJV)
  { slug: 'hh-core-001-peace-be-still', lane: 'hush-harbor', storyId: 'core-001-peace-be-still' },
  { slug: 'hh-core-002-red-sea', lane: 'hush-harbor', storyId: 'core-002-red-sea' },
  { slug: 'hh-core-003-lions-den', lane: 'hush-harbor', storyId: 'core-003-lions-den' },
  { slug: 'hh-core-004-jonah', lane: 'hush-harbor', storyId: 'core-004-jonah' },
  { slug: 'hh-core-005-david-goliath', lane: 'hush-harbor', storyId: 'core-005-david-goliath' },
  { slug: 'hh-core-006-joseph-coat', lane: 'hush-harbor', storyId: 'core-006-joseph-coat' },
  { slug: 'hh-core-007-prodigal-son', lane: 'hush-harbor', storyId: 'core-007-prodigal-son' },
  { slug: 'hh-core-008-ruth-naomi', lane: 'hush-harbor', storyId: 'core-008-ruth-naomi' },
  { slug: 'hh-core-009-fiery-furnace', lane: 'hush-harbor', storyId: 'core-009-fiery-furnace' },
  { slug: 'hh-core-010-hem-of-his-garment', lane: 'hush-harbor', storyId: 'core-010-hem-of-his-garment' },
  // 5 Mi Refugio Spanish (mr- art, RV1909)
  { slug: 'mr-core-001-peace-be-still', lane: 'mi-refugio', storyId: 'core-001-peace-be-still' },
  { slug: 'mr-core-002-red-sea', lane: 'mi-refugio', storyId: 'core-002-red-sea' },
  { slug: 'mr-core-003-lions-den', lane: 'mi-refugio', storyId: 'core-003-lions-den' },
  { slug: 'mr-core-005-david-goliath', lane: 'mi-refugio', storyId: 'core-005-david-goliath' },
  { slug: 'mr-core-010-hem-of-his-garment', lane: 'mi-refugio', storyId: 'core-010-hem-of-his-garment' },
  // 5 Plain English (mr- art, KJV)
  { slug: 'plain-core-011-noah', lane: 'plain', storyId: 'core-011-noah' },
  { slug: 'plain-core-012-esther', lane: 'plain', storyId: 'core-012-esther' },
  { slug: 'plain-core-013-job', lane: 'plain', storyId: 'core-013-job' },
  { slug: 'plain-core-014-creation', lane: 'plain', storyId: 'core-014-creation' },
  { slug: 'plain-core-015-woman-at-the-well', lane: 'plain', storyId: 'core-015-woman-at-the-well' },
];

export const BANNED_PATTERNS = [
  { name: 'trademark_black_bible_stories', re: /\bblack bible stories\b/i },
  { name: 'trademark_speak_life', re: /\bspeak life\b/i },
  { name: 'mindset_manifesting', re: /\b(manifest|manifesting|manifestation|law of attraction|law of assumption|subconscious|vibration|frequency|attract abundance|the universe gives)\b/i },
  { name: 'unbuilt_or_prohibited_claims', re: /\b(black faces|drawn with (?:black )?faces|illustrated bible|free trial|weekly plan)\b/i },
];

export function artIdForStory(lane, storyId) {
  if (lane === 'hush-harbor') return `hh-${storyId}`;
  if (lane === 'mi-refugio' || lane === 'plain') return `mr-${storyId}`;
  throw new Error(`Unsupported lane: ${lane}`);
}

export function translationCode(lane) {
  return lane === 'mi-refugio' ? 'RV1909' : 'KJV';
}

export function translationDisplay(lane) {
  return lane === 'mi-refugio' ? 'Reina-Valera 1909' : 'KJV';
}

export function formatPassageShort(passageLabel) {
  if (!passageLabel || typeof passageLabel !== 'string') return '';
  const parts = passageLabel.split(';').map((s) => s.trim()).filter(Boolean);
  // Prefer the main verse range (e.g. "Mark 4:35-41" over single-verse setting "Mark 4:1").
  const range = parts.find((p) => /-/.test(p)) || parts[0];
  return range.replace(/-/g, '–');
}

export function pickKeyScripture(storyDoc) {
  const blocks = Array.isArray(storyDoc?.blocks) ? storyDoc.blocks : [];
  const valid = blocks
    .map((b, idx) => ({ b, idx }))
    .filter(({ b }) => b?.type === 'scripture' && typeof b.label === 'string' && Array.isArray(b.verses) && b.verses.length > 0)
    .map(({ b, idx }) => ({
      idx,
      ref: b.ref,
      label: b.label.trim(),
      translation: b.translation || (storyDoc.lang === 'es' ? 'RV1909' : 'KJV'),
      text: b.verses.map((v) => String(v.text || '').trim()).filter(Boolean).join(' '),
    }))
    .filter((s) => s.text.length > 0);

  if (!valid.length) throw new Error(`No scripture blocks found in ${storyDoc?.id}`);

  // Prefer the scripture block right before call_response (matches audio/publish.py key_scripture)
  // if its length fits comfortably on a vertical lower-third card (<= 260 chars).
  const callIdx = blocks.findIndex((b) => b?.type === 'call_response');
  if (callIdx > 0) {
    const beforeCall = [...valid].reverse().find((s) => s.idx < callIdx);
    if (beforeCall && beforeCall.text.length <= 260) return beforeCall;
  }

  // Otherwise choose a concise, memorable verse (60-220 chars) near the heart of the story.
  const mid = valid.find((s) => s.text.length >= 55 && s.text.length <= 220);
  if (mid) return mid;
  return valid.reduce((best, cur) => (cur.text.length < best.text.length ? cur : best), valid[0]);
}

export function buildCaption({ lane, title, passageLabel, scripture }) {
  const shortPassage = formatPassageShort(passageLabel || scripture.label);
  if (lane === 'mi-refugio') {
    return [
      `${title} en 60 segundos · RV1909`,
      '',
      `«${scripture.text}» — ${scripture.label} (Reina-Valera 1909)`,
      '',
      `Pasaje: ${shortPassage}. Escucha la historia completa gratis en Peace Be Still en App Store y Google Play.`,
      '',
      'Made with AI',
    ].join('\n');
  }
  return [
    `${title} in 60 seconds · KJV`,
    '',
    `"${scripture.text}" — ${scripture.label} (KJV)`,
    '',
    `Passage: ${shortPassage}. Listen to the full story free in Peace Be Still on the App Store and Google Play.`,
    '',
    'Made with AI',
  ].join('\n');
}

export function validateDuration(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s)) return { ok: false, reason: 'Duration is not a number' };
  if (s < DURATION_BOUNDS.min || s > DURATION_BOUNDS.max) {
    return { ok: false, reason: `Duration ${s.toFixed(2)}s outside ${DURATION_BOUNDS.min}-${DURATION_BOUNDS.max}s` };
  }
  return { ok: true };
}

export function validateShortCopy({ title, passageLabel, scripture, caption }) {
  const errors = [];
  const combined = [title, passageLabel, scripture?.label, scripture?.text, caption].filter(Boolean).join('\n');
  for (const { name, re } of BANNED_PATTERNS) {
    if (re.test(combined)) errors.push(`Banned pattern matched: ${name}`);
  }
  if (!scripture?.label || !/\d+:\d+/.test(scripture.label)) {
    errors.push(`Scripture ref missing book/chapter/verse: ${scripture?.label}`);
  }
  if (!scripture?.text || scripture.text.length < 10) {
    errors.push('Scripture text missing or too short');
  }
  const lines = String(caption || '').trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines[lines.length - 1] !== 'Made with AI') {
    errors.push(`Caption must end with "Made with AI" on the last line (got "${lines[lines.length - 1] || ''}")`);
  }
  return { ok: errors.length === 0, errors };
}

export function chooseTrimDuration(silences, totalDuration, opts = {}) {
  const min = opts.min ?? DURATION_BOUNDS.min;
  const max = opts.max ?? DURATION_BOUNDS.max;
  const idealMin = opts.idealMin ?? 49.0;
  const idealMax = opts.idealMax ?? 56.5;
  const maxAllowed = Math.min(max - 0.5, Number(totalDuration) || max);

  const midpoints = (silences || [])
    .map((s) => (s.start + s.end) / 2)
    .filter((t) => Number.isFinite(t) && t >= min + 0.5 && t <= maxAllowed);

  // Prefer a natural pause in [idealMin, idealMax], closest to 53s.
  const ideal = midpoints.filter((t) => t >= idealMin && t <= idealMax);
  if (ideal.length) {
    return Number(ideal.reduce((best, t) => (Math.abs(t - 53) < Math.abs(best - 53) ? t : best)).toFixed(2));
  }
  if (midpoints.length) {
    return Number(midpoints.reduce((best, t) => (Math.abs(t - 53) < Math.abs(best - 53) ? t : best)).toFixed(2));
  }
  return Number(Math.min(54.0, maxAllowed).toFixed(2));
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function overlayHtml({ kind, lane, title, passageRef, scripture, fontsCss, markSvgDataUri }) {
  const isEs = lane === 'mi-refugio';
  const eyebrow = lane === 'hush-harbor'
    ? 'HUSH HARBOR · STORY SHORT'
    : lane === 'mi-refugio'
      ? 'MI REFUGIO · HISTORIA BÍBLICA'
      : 'PEACE BE STILL · STORY SHORT';
  const trans = translationCode(lane);
  const quoteLen = scripture.text.length;
  const quoteSize = quoteLen > 210 ? 31 : quoteLen > 150 ? 35 : 39;
  const titleSize = title.length > 28 ? 48 : 54;
  const openQ = isEs ? '«' : '“';
  const closeQ = isEs ? '»' : '”';

  const baseCss = `
    ${fontsCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1080px;
      height: 1920px;
      overflow: hidden;
      background: transparent;
      color: #F4F0E6;
      font-family: "Figtree", system-ui, -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
  `;

  if (kind === 'main') {
    return `<!doctype html>
<html lang="${isEs ? 'es' : 'en'}"><head><meta charset="utf-8"><style>
${baseCss}
.canvas {
  position: relative;
  width: 1080px;
  height: 1920px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background:
    linear-gradient(180deg,
      rgba(14, 26, 34, 0.88) 0%,
      rgba(14, 26, 34, 0.56) 19%,
      rgba(14, 26, 34, 0.04) 36%,
      rgba(14, 26, 34, 0.04) 56%,
      rgba(14, 26, 34, 0.72) 73%,
      rgba(14, 26, 34, 0.95) 100%);
  padding: 136px 76px 250px 76px;
}
.top {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  border-radius: 999px;
  background: rgba(14, 26, 34, 0.76);
  border: 1.5px solid rgba(134, 203, 193, 0.38);
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 20px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #86CBC1;
}
.pill img {
  width: 26px;
  height: 26px;
  border-radius: 6px;
}
.title {
  font-family: "Libre Caslon Text", Georgia, serif;
  font-size: ${titleSize}px;
  font-weight: 700;
  line-height: 1.14;
  color: #F4F0E6;
  text-shadow: 0 4px 28px rgba(14, 26, 34, 0.78);
  max-width: 900px;
}
.passage {
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: #E0A33E;
  text-shadow: 0 2px 16px rgba(14, 26, 34, 0.9);
}
.bottom {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-right: 44px;
}
.card {
  background: rgba(14, 26, 34, 0.84);
  border: 1.5px solid rgba(244, 240, 230, 0.14);
  border-left: 6px solid #E0A33E;
  border-radius: 22px;
  padding: 34px 38px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
}
.ref {
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 21px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #E0A33E;
  margin-bottom: 16px;
}
.verse {
  font-family: "Libre Caslon Text", Georgia, serif;
  font-size: ${quoteSize}px;
  font-weight: 400;
  line-height: 1.38;
  color: #F4F0E6;
}
.foot {
  display: flex;
  align-items: center;
  gap: 14px;
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 19px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(244, 240, 230, 0.78);
}
.foot .dot {
  color: #86CBC1;
}
</style></head><body>
<div class="canvas">
  <div class="top">
    <div class="pill"><img src="${markSvgDataUri}" alt=""><span>${escapeHtml(eyebrow)}</span></div>
    <h1 class="title">${escapeHtml(title)}</h1>
    <div class="passage">${escapeHtml(passageRef)} · ${escapeHtml(trans)}</div>
  </div>
  <div class="bottom">
    <div class="card">
      <div class="ref">${escapeHtml(scripture.label)} · ${escapeHtml(trans)}</div>
      <p class="verse">${openQ}${escapeHtml(scripture.text)}${closeQ}</p>
    </div>
    <div class="foot">
      <span>PEACE BE STILL</span>
      <span class="dot">·</span>
      <span>${isEs ? 'ESCUCHA LA HISTORIA COMPLETA' : 'HEAR THE FULL STORY IN THE APP'}</span>
    </div>
  </div>
</div>
</body></html>`;
  }

  // End card (final 4 seconds)
  const headline = isEs ? 'Escucha la historia completa' : 'Listen to the full story';
  const cta = isEs
    ? 'Peace Be Still · Gratis en App Store y Google Play'
    : 'Peace Be Still · Free on the App Store & Google Play';
  const sub = isEs
    ? 'Sin anuncios · Versión gratuita para siempre · peacebestillapp.com'
    : 'No ads · Free version stays free · peacebestillapp.com';

  return `<!doctype html>
<html lang="${isEs ? 'es' : 'en'}"><head><meta charset="utf-8"><style>
${baseCss}
.end {
  width: 1080px;
  height: 1920px;
  background: radial-gradient(circle at 50% 42%, rgba(22, 37, 47, 0.86) 0%, rgba(14, 26, 34, 0.94) 72%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 120px 86px;
  gap: 34px;
}
.mark {
  width: 112px;
  height: 112px;
  border-radius: 26px;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45);
  border: 1.5px solid rgba(244, 240, 230, 0.16);
}
.brand-name {
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 24px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #86CBC1;
}
.headline {
  font-family: "Libre Caslon Text", Georgia, serif;
  font-size: 62px;
  font-weight: 700;
  line-height: 1.15;
  color: #F4F0E6;
  max-width: 840px;
}
.story-meta {
  font-family: "Libre Caslon Text", Georgia, serif;
  font-style: italic;
  font-size: 34px;
  color: #E0A33E;
  max-width: 820px;
}
.cta {
  margin-top: 12px;
  padding: 26px 42px;
  border-radius: 999px;
  background: rgba(29, 106, 100, 0.28);
  border: 2px solid #86CBC1;
  font-family: "Figtree", sans-serif;
  font-size: 28px;
  font-weight: 600;
  color: #F4F0E6;
}
.sub {
  margin-top: 8px;
  font-family: "Spline Sans Mono", ui-monospace, monospace;
  font-size: 20px;
  letter-spacing: 0.06em;
  color: #A9B6BC;
}
</style></head><body>
<div class="end">
  <img class="mark" src="${markSvgDataUri}" alt="Peace Be Still">
  <div class="brand-name">PEACE BE STILL</div>
  <div class="headline">${escapeHtml(headline)}</div>
  <div class="story-meta">${escapeHtml(title)} · ${escapeHtml(passageRef)} (${escapeHtml(trans)})</div>
  <div class="cta">${escapeHtml(cta)}</div>
  <div class="sub">${escapeHtml(sub)}</div>
</div>
</body></html>`;
}

// ---------- CLI runtime helpers ----------

function curlDownload(url, destPath) {
  execFileSync('curl', ['-fsSL', '--retry', '2', url, '-o', destPath], { stdio: 'pipe' });
}

function getSilences(audioPath, noiseDb = -32, minDur = 0.35) {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', audioPath, '-af', `silencedetect=noise=${noiseDb}dB:d=${minDur}`, '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  const out = [];
  let curStart = null;
  for (const line of text.split('\n')) {
    const mStart = /silence_start:\s*([0-9.]+)/.exec(line);
    if (mStart) curStart = parseFloat(mStart[1]);
    const mEnd = /silence_end:\s*([0-9.]+)/.exec(line);
    if (mEnd && curStart !== null) {
      out.push({ start: curStart, end: parseFloat(mEnd[1]) });
      curStart = null;
    }
  }
  return out;
}

function probeMedia(filePath) {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height', '-of', 'json', filePath],
    { encoding: 'utf8' },
  );
  return JSON.parse(raw);
}

function renderTransparentOverlay(chrome, html, pngPath, tmpDir, name) {
  const htmlPath = path.join(tmpDir, `${name}.html`);
  const profileDir = path.join(tmpDir, `chrome-profile-${name}`);
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(htmlPath, html, 'utf8');
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-sandbox',
      `--user-data-dir=${profileDir}`,
      '--allow-file-access-from-files',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      '--window-size=1080,1920',
      '--virtual-time-budget=1500',
      `--screenshot=${pngPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'ignore' },
  );
  fs.rmSync(profileDir, { recursive: true, force: true });
  if (!fs.existsSync(pngPath)) throw new Error(`Chrome failed to write overlay PNG: ${pngPath}`);
}

function renderOneShort({ spec, audioRow, artVersion, outDir, cacheDir, tmpDir, chrome, fontsCss, markSvgDataUri }) {
  const storyRel = audioRow.ref.split('#')[0];
  const storyDoc = JSON.parse(fs.readFileSync(path.join(ROOT, storyRel), 'utf8'));
  const artId = artIdForStory(spec.lane, spec.storyId);
  const scripture = pickKeyScripture(storyDoc);
  const passageRef = formatPassageShort(storyDoc.passage?.label || scripture.label);
  const caption = buildCaption({
    lane: spec.lane,
    title: storyDoc.title,
    passageLabel: storyDoc.passage?.label,
    scripture,
  });

  const copyCheck = validateShortCopy({
    title: storyDoc.title,
    passageLabel: passageRef,
    scripture,
    caption,
  });
  if (!copyCheck.ok) {
    throw new Error(`Compliance check failed for ${spec.slug}: ${copyCheck.errors.join('; ')}`);
  }

  // Download art & audio into cacheDir (idempotent)
  const artPath = path.join(cacheDir, `${artId}.webp`);
  if (!fs.existsSync(artPath)) {
    curlDownload(`${ART_BASE}/${artId}.webp?v=${artVersion}`, artPath);
  }
  const audioPath = path.join(cacheDir, `${spec.slug}.m4a`);
  if (!fs.existsSync(audioPath)) {
    curlDownload(`${AUDIO_BASE}/${audioRow.file}`, audioPath);
  }

  // Pick natural pause boundary between 45s and 60s
  let silences = getSilences(audioPath, -32, 0.35);
  let trimDur = chooseTrimDuration(silences, audioRow.seconds);
  if (!silences.some((s) => (s.start + s.end) / 2 >= 45.5 && (s.start + s.end) / 2 <= 59.5)) {
    silences = getSilences(audioPath, -28, 0.2);
    trimDur = chooseTrimDuration(silences, audioRow.seconds);
  }
  const durCheck = validateDuration(trimDur);
  if (!durCheck.ok) throw new Error(`${spec.slug}: ${durCheck.reason}`);

  // Pre-scale 4:3 art once to 2720x2040 for smooth, distortion-free Ken Burns pan
  const scaledArt = path.join(tmpDir, `${spec.slug}-art.png`);
  execFileSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', artPath, '-vf', 'scale=2720:2040:flags=lanczos', scaledArt],
    { stdio: 'pipe' },
  );

  // Render transparent PNG overlays via headless Chrome
  const mainPng = path.join(tmpDir, `${spec.slug}-main.png`);
  const endPng = path.join(tmpDir, `${spec.slug}-end.png`);
  renderTransparentOverlay(
    chrome,
    overlayHtml({ kind: 'main', lane: spec.lane, title: storyDoc.title, passageRef, scripture, fontsCss, markSvgDataUri }),
    mainPng,
    tmpDir,
    `${spec.slug}-main`,
  );
  renderTransparentOverlay(
    chrome,
    overlayHtml({ kind: 'endcard', lane: spec.lane, title: storyDoc.title, passageRef, scripture, fontsCss, markSvgDataUri }),
    endPng,
    tmpDir,
    `${spec.slug}-end`,
  );

  // Composite with ffmpeg: smooth Ken Burns pan + main overlay + 4s closing CTA + audio fades
  const outMp4 = path.join(outDir, `${spec.slug}.mp4`);
  const endStart = Number((trimDur - END_CARD_SECONDS).toFixed(2));
  const mainOutStart = Number((endStart - 0.35).toFixed(2));
  const fadeOutAudioStart = Number((trimDur - 0.5).toFixed(2));

  const filterComplex = [
    `[0:v]crop=1080:1920:x='480+680*t/${trimDur}':y='60+50*sin(t*0.09)',eq=saturation=1.06:contrast=1.03[bg]`,
    `[1:v]format=rgba,fade=t=in:st=0:d=0.4:alpha=1,fade=t=out:st=${mainOutStart}:d=0.4:alpha=1[ov_main]`,
    `[2:v]format=rgba,fade=t=in:st=${endStart}:d=0.45:alpha=1[ov_end]`,
    `[bg][ov_main]overlay=0:0:shortest=1[v1]`,
    `[v1][ov_end]overlay=0:0:shortest=1,format=yuv420p[vout]`,
    `[3:a]volume=5dB,alimiter=limit=0.95,afade=t=in:st=0:d=0.5,afade=t=out:st=${fadeOutAudioStart}:d=0.5[aout]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-loop', '1', '-framerate', '30', '-t', String(trimDur), '-i', scaledArt,
      '-loop', '1', '-framerate', '30', '-t', String(trimDur), '-i', mainPng,
      '-loop', '1', '-framerate', '30', '-t', String(trimDur), '-i', endPng,
      '-ss', '0', '-t', String(trimDur), '-i', audioPath,
      '-filter_complex', filterComplex,
      '-map', '[vout]', '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-movflags', '+faststart',
      outMp4,
    ],
    { stdio: 'pipe' },
  );

  // Verify real rendered MP4 via ffprobe
  const probe = probeMedia(outMp4);
  const vStream = (probe.streams || []).find((s) => s.codec_type === 'video');
  const aStream = (probe.streams || []).find((s) => s.codec_type === 'audio');
  const actualDuration = Number(probe.format?.duration || 0);
  const actualSize = Number(probe.format?.size || 0);
  if (!vStream || vStream.width !== 1080 || vStream.height !== 1920) {
    throw new Error(`${spec.slug}: invalid video stream ${vStream?.width}x${vStream?.height}`);
  }
  if (!aStream) throw new Error(`${spec.slug}: missing audio stream`);
  if (!validateDuration(actualDuration).ok) {
    throw new Error(`${spec.slug}: rendered duration ${actualDuration.toFixed(2)}s out of 45-60s range`);
  }
  if (actualSize <= 0) throw new Error(`${spec.slug}: empty output file`);

  // Clean per-video temp artifacts immediately
  for (const p of [scaledArt, mainPng, endPng]) fs.rmSync(p, { force: true });

  return {
    slug: spec.slug,
    file: `${spec.slug}.mp4`,
    lane: spec.lane,
    lang: storyDoc.lang,
    story_id: spec.storyId,
    art_id: artId,
    title: storyDoc.title,
    passage_ref: passageRef,
    translation: translationCode(spec.lane),
    scripture_ref: scripture.label,
    scripture_text: scripture.text,
    duration_s: Number(actualDuration.toFixed(2)),
    size_bytes: actualSize,
    width: vStream.width,
    height: vStream.height,
    caption,
  };
}

function runCli() {
  const arg = (name) => {
    const i = process.argv.indexOf(name);
    return i > 0 ? process.argv[i + 1] : null;
  };
  const outDir = path.resolve(arg('--out') || '/Users/sequoiataylor/Work/pbs-story-shorts/batch-01');
  const limit = Number(arg('--limit') || 0);
  const only = arg('--only');
  const chrome = process.env.CHROME
    || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
  if (!chrome) {
    console.error('NAMED STOP: CHROME_MISSING - set CHROME to a Chrome or Chromium binary');
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pbs-shorts-'));
  const cacheDir = path.join(tmpDir, 'cache');
  fs.mkdirSync(cacheDir, { recursive: true });

  try {
    // Fetch live manifests
    const artManifestPath = path.join(tmpDir, 'art-manifest.json');
    const audioManifestPath = path.join(tmpDir, 'audio-manifest.jsonl');
    curlDownload(`${ART_BASE}/manifest.json`, artManifestPath);
    curlDownload(`${AUDIO_BASE}/manifest.jsonl`, audioManifestPath);

    const artManifest = JSON.parse(fs.readFileSync(artManifestPath, 'utf8'));
    const artSet = new Set(artManifest.ids || []);
    const audioRows = fs.readFileSync(audioManifestPath, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));

    // Index passed story audio by content/stories/<lane>/<id>.json, preferring rows with scripture_ref
    const audioByRef = new Map();
    for (const r of audioRows) {
      if (r.status !== 'passed' || !r.ref || !r.ref.startsWith('content/stories/')) continue;
      const rel = r.ref.split('#')[0];
      const prev = audioByRef.get(rel);
      if (!prev || (!prev.scripture_ref && r.scripture_ref)) audioByRef.set(rel, r);
    }

    const fontsDir = path.join(ROOT, 'site', 'public', 'fonts');
    const fontsCss = fs.readFileSync(path.join(fontsDir, 'fonts.css'), 'utf8')
      .replaceAll('url(/fonts/', `url(file://${fontsDir}/`)
      .replaceAll('font-display: swap', 'font-display: block');
    const markSvg = fs.readFileSync(path.join(ROOT, 'site', 'public', 'brand', 'pbs-mark-dark.svg'), 'utf8');
    const markSvgDataUri = `data:image/svg+xml;base64,${Buffer.from(markSvg).toString('base64')}`;

    let specs = BATCH_01_SPECS;
    if (only) specs = specs.filter((s) => s.slug === only);
    if (limit > 0) specs = specs.slice(0, limit);
    if (!specs.length) throw new Error('No stories matched selection');

    const results = [];
    for (const [idx, spec] of specs.entries()) {
      const artId = artIdForStory(spec.lane, spec.storyId);
      if (!artSet.has(artId)) throw new Error(`Art not live in manifest: ${artId}`);
      const rel = `content/stories/${spec.lane}/${spec.storyId}.json`;
      const audioRow = audioByRef.get(rel);
      if (!audioRow) throw new Error(`No passed R2 audio found for ${rel}`);

      const t0 = Date.now();
      const item = renderOneShort({
        spec,
        audioRow,
        artVersion: artManifest.version,
        outDir,
        cacheDir,
        tmpDir,
        chrome,
        fontsCss,
        markSvgDataUri,
      });
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      results.push(item);
      console.log(`[${idx + 1}/${specs.length}] ${item.slug}.mp4  ${item.duration_s}s  ${(item.size_bytes / 1e6).toFixed(2)}MB  (${elapsed}s)`);
    }

    const manifestOut = {
      generated_at: new Date().toISOString(),
      art_manifest_version: artManifest.version,
      count: results.length,
      videos: results,
    };
    fs.writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifestOut, null, 2)}\n`, 'utf8');
    console.log(`OUTPUT rendered ${results.length} Story Shorts into ${outDir}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
