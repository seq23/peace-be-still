#!/usr/bin/env node
// Upload approved Story Shorts MP4s and shorts/manifest.json to the Peace Be Still R2 bucket (pbs-story-art).
// Dry-run by default: prints planned uploads and manifest without touching R2. Pass --apply to upload.
// Usage:
//   node scripts/shorts/upload-story-shorts.mjs [--manifest <path>] [--bucket pbs-story-art] [--version <n>] [--apply]
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

function parseArgs(argv) {
  const opts = {
    manifest: process.env.PBS_SHORTS_MANIFEST || join(homedir(), 'Work', 'pbs-story-shorts', 'batch-01', 'manifest.json'),
    bucket: 'pbs-story-art',
    version: null,
    apply: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') opts.apply = true;
    else if (a === '--manifest' && argv[i + 1]) opts.manifest = argv[++i];
    else if (a === '--bucket' && argv[i + 1]) opts.bucket = argv[++i];
    else if (a === '--version' && argv[i + 1]) opts.version = Number.parseInt(argv[++i], 10);
    else if (a === '-h' || a === '--help') {
      console.log('Usage: node scripts/shorts/upload-story-shorts.mjs [--manifest <path>] [--bucket pbs-story-art] [--version <n>] [--apply]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(2);
    }
  }
  return opts;
}

function runWrangler(args) {
  const res = spawnSync('npx', ['--prefix', 'worker', 'wrangler', ...args], { stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`wrangler exited with status ${res.status ?? 'unknown'}`);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const manifestPath = resolve(opts.manifest);
  if (!existsSync(manifestPath)) {
    console.error(`SHORTS_MANIFEST_MISSING: ${manifestPath}`);
    process.exit(1);
  }
  const batchDir = dirname(manifestPath);
  const raw = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const videos = Array.isArray(raw?.videos) ? raw.videos : [];
  if (!videos.length) {
    console.error('SHORTS_MANIFEST_EMPTY: no videos in batch manifest');
    process.exit(1);
  }

  const version = Number.isInteger(opts.version) && opts.version > 0
    ? opts.version
    : Number.isInteger(raw?.art_manifest_version) && raw.art_manifest_version > 0
      ? raw.art_manifest_version
      : 1;

  const items = [];
  const uploads = [];
  for (const v of videos) {
    const id = String(v.slug ?? '').trim();
    const storyId = String(v.story_id ?? '').trim();
    const posterId = String(v.art_id ?? id).trim();
    const title = String(v.title ?? '').trim();
    const file = String(v.file ?? `${id}.mp4`).trim();
    if (!ID.test(id)) throw new Error(`Invalid short slug: ${id}`);
    if (!ID.test(storyId)) throw new Error(`Invalid story_id for ${id}: ${storyId}`);
    if (!ID.test(posterId)) throw new Error(`Invalid art_id for ${id}: ${posterId}`);
    if (!title) throw new Error(`Missing title for ${id}`);
    const filePath = resolve(batchDir, file);
    if (!existsSync(filePath)) throw new Error(`Missing MP4 file for ${id}: ${filePath}`);
    const bytes = statSync(filePath).size;
    if (bytes <= 0) throw new Error(`Empty MP4 file for ${id}: ${filePath}`);

    const item = {
      id,
      storyId,
      posterId,
      title,
      passageRef: String(v.passage_ref ?? '').trim(),
      translation: String(v.translation ?? 'KJV').trim() || 'KJV',
      durationS: typeof v.duration_s === 'number' && Number.isFinite(v.duration_s) && v.duration_s > 0 ? v.duration_s : 60,
    };
    if (typeof v.lane === 'string' && v.lane.trim()) item.lane = v.lane.trim();
    if (typeof v.lang === 'string' && v.lang.trim()) item.lang = v.lang.trim();
    items.push(item);
    uploads.push({ key: `shorts/${id}.mp4`, filePath, bytes });
  }

  const outManifest = { version, items };
  const mode = opts.apply ? 'APPLY' : 'DRY-RUN';
  console.log(`[${mode}] bucket=${opts.bucket} version=${version} videos=${uploads.length}`);
  for (const u of uploads) {
    console.log(`  PUT ${opts.bucket}/${u.key} <- ${u.filePath} (${(u.bytes / 1_048_576).toFixed(2)} MB)`);
  }
  console.log(`  PUT ${opts.bucket}/shorts/manifest.json (${items.length} item(s))`);

  if (!opts.apply) {
    console.log('Dry-run only. Re-run with --apply to upload to R2.');
    return;
  }

  const tmp = mkdtempSync(join(tmpdir(), 'pbs-shorts-upload-'));
  try {
    for (const u of uploads) {
      runWrangler([
        'r2', 'object', 'put', `${opts.bucket}/${u.key}`,
        '--file', u.filePath,
        '--content-type', 'video/mp4',
        '--remote',
      ]);
    }
    const manifestOutPath = join(tmp, 'manifest.json');
    writeFileSync(manifestOutPath, JSON.stringify(outManifest, null, 2) + '\n', 'utf8');
    runWrangler([
      'r2', 'object', 'put', `${opts.bucket}/shorts/manifest.json`,
      '--file', manifestOutPath,
      '--content-type', 'application/json',
      '--remote',
    ]);
    console.log(`Uploaded ${uploads.length} MP4(s) and shorts/manifest.json (v${version}) to ${opts.bucket}.`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

main();
