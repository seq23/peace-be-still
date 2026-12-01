// The store pictures are byte for byte one green capture run's output (PR #191 review, 30 Nov 2026: 34 committed
// pictures differed from the run that was judged, so the run proved nothing about what would be uploaded).
//
// store/shots-proof.json is written by that run (.github/workflows/store-shots.yml, job `proof`): { run, sha,
// workflow, files: { <repo path>: <sha256> } }, and copied in with the pictures by take.mjs, never by hand.
//
//   node scripts/store-shots/proof.mjs           local: every store picture and shots.json record matches the proof,
//                                                 and the proof lists nothing that is missing (no network)
//   node scripts/store-shots/proof.mjs --remote  also (CI, GH_TOKEN): the run is a green Store screenshots run on
//                                                 proof.sha, its own proof artifact is this exact file, and the
//                                                 capture's inputs are unchanged between proof.sha and HEAD_SHA
// Exits 1 with NAMED STOP STORE_PROOF_MISMATCH (pictures) or STORE_PROOF_RUN (the run); prints what it checked.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// What a capture run writes, as repo paths. The Play icon is the app's own icon (sips on a Mac), not a capture.
export const ROOTS = ['store/app-store', 'store/google-play/main', 'store/google-play/custom'];
export const NOT_CAPTURED = new Set(['store/google-play/custom/icon-512.png']);
export const PROOF = 'store/shots-proof.json';
// The capture's inputs: if any changed after the proof run, the run no longer proves these pictures.
export const INPUTS = ['scripts/store-shots', '.github/workflows/store-shots.yml'];

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); }
  return out;
}
/** Every captured file under the store roots, as repo paths: the PNGs and each root's shots.json. */
export function capturedFiles(root) {
  return ROOTS.flatMap(r => walk(join(root, r))).map(p => relative(root, p).split(sep).join('/'))
    .filter(p => (p.endsWith('.png') || p.endsWith('/shots.json')) && !NOT_CAPTURED.has(p)).sort();
}
/** Problems between the store files in `root` and the committed proof; [] when every byte matches. */
export function checkLocal(root) {
  const proofPath = join(root, PROOF);
  if (!existsSync(proofPath)) return [`${PROOF} is missing`];
  const proof = JSON.parse(readFileSync(proofPath, 'utf8'));
  const files = proof.files ?? {};
  const problems = [];
  if (!Number.isInteger(proof.run) || !/^[0-9a-f]{40}$/.test(proof.sha ?? '')) problems.push(`${PROOF} has no run id or commit`);
  const have = capturedFiles(root);
  if (!have.length) problems.push('no store pictures found');
  for (const p of have) {
    if (!(p in files)) problems.push(`${p} is not in the proof run's output`);
    else if (sha256(join(root, p)) !== files[p]) problems.push(`${p} differs from the proof run's picture`);
  }
  for (const p of Object.keys(files)) if (!have.includes(p)) problems.push(`${p} is in the proof run's output but not committed`);
  return problems;
}

function remote(root, proof) {
  const repo = process.env.GITHUB_REPOSITORY ?? 'seq23/peace-be-still';
  const head = process.env.HEAD_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const run = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/actions/runs/${proof.run}`], { encoding: 'utf8' }));
  const problems = [];
  if (run.path !== '.github/workflows/store-shots.yml') problems.push(`run ${proof.run} is ${run.path}, not the Store screenshots workflow`);
  if (run.conclusion !== 'success') problems.push(`run ${proof.run} concluded ${run.conclusion}, not success`);
  if (run.head_sha !== proof.sha) problems.push(`run ${proof.run} ran on ${run.head_sha}, the proof says ${proof.sha}`);
  const dir = mkdtempSync(join(tmpdir(), 'pbs-proof-'));
  try {
    execFileSync('gh', ['run', 'download', String(proof.run), '-R', repo, '-n', 'store-shots-proof', '-D', dir], { stdio: 'inherit' });
    if (sha256(join(dir, 'shots-proof.json')) !== sha256(join(root, PROOF))) problems.push(`${PROOF} is not byte for byte the proof run ${proof.run} wrote`);
  } catch (e) { problems.push(`could not read run ${proof.run}'s proof artifact: ${String(e.message ?? e).slice(0, 160)}`); }
  finally { rmSync(dir, { recursive: true, force: true }); }
  execFileSync('git', ['fetch', '--quiet', '--no-tags', 'origin', proof.sha], { cwd: root, stdio: 'inherit' });
  const changed = execFileSync('git', ['diff', '--name-only', proof.sha, head, '--', ...INPUTS], { cwd: root, encoding: 'utf8' }).trim();
  if (changed) problems.push(`the capture's inputs changed after run ${proof.run} (${proof.sha.slice(0, 8)}..${head.slice(0, 8)}): ${changed.split('\n').join(', ')}`);
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const local = checkLocal(root);
  if (local.length) { console.error(`NAMED STOP STORE_PROOF_MISMATCH\n- ${local.join('\n- ')}`); process.exit(1); }
  const proof = JSON.parse(readFileSync(join(root, PROOF), 'utf8'));
  console.log(`OUTPUT ${Object.keys(proof.files).length} store files match proof run ${proof.run} (${proof.sha.slice(0, 8)}) byte for byte`);
  if (process.argv.includes('--remote')) {
    const r = remote(root, proof);
    if (r.length) { console.error(`NAMED STOP STORE_PROOF_RUN\n- ${r.join('\n- ')}`); process.exit(1); }
    console.log(`OUTPUT run ${proof.run} is a green Store screenshots run on ${proof.sha.slice(0, 8)}; its proof artifact is this file; capture inputs unchanged since`);
  }
}
