// The only way capture pictures reach store/ (PR #191 review, 30 Nov 2026): exactly one green run's output.
//   node scripts/store-shots/take.mjs bundle <artifacts dir> <out dir> <run id> <commit>
//        (the workflow's `proof` job) lays the three capture artifacts out as repo paths under <out dir>/store and
//        writes <out dir>/shots-proof.json, every file's sha256.
//   node scripts/store-shots/take.mjs <run id>
//        (a person, on the PR branch) downloads that run's bundle, replaces every captured file under store/ with it
//        (pictures and shots.json only; listing .md files and the Play icon stay), copies the proof, and runs the
//        proof check. Nothing is renamed, resized or re-encoded on the way.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capturedFiles, checkLocal, NOT_CAPTURED, PROOF } from './proof.mjs';

// Capture artifact -> where its files live in the repo.
const MAP = { 'store-shots-apple': 'store/app-store', 'store-shots-play-main': 'store/google-play/main', 'store-shots-play-custom': 'store/google-play/custom' };
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const walk = (d, out = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };
const [cmd, ...rest] = process.argv.slice(2);

if (cmd === 'bundle') {
  const [art, out, run, sha] = rest;
  if (!art || !out || !/^\d+$/.test(run ?? '') || !/^[0-9a-f]{40}$/.test(sha ?? '')) { console.error('usage: take.mjs bundle <artifacts dir> <out dir> <run id> <commit>'); process.exit(2); }
  const files = {};
  for (const [name, target] of Object.entries(MAP)) {
    const from = join(art, name);
    if (!existsSync(from)) { console.error(`NAMED STOP STORE_PROOF_RUN artifact ${name} is missing`); process.exit(1); }
    for (const p of walk(from)) {
      const rel = relative(from, p).split(sep).join('/');
      if (rel.startsWith('raw/') || !(rel.endsWith('.png') || rel === 'shots.json')) continue;
      const repoPath = `${target}/${rel}`;
      if (NOT_CAPTURED.has(repoPath)) continue;
      mkdirSync(dirname(join(out, repoPath)), { recursive: true });
      copyFileSync(p, join(out, repoPath));
      files[repoPath] = sha256(p);
    }
  }
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(out, 'shots-proof.json'), `${JSON.stringify({ run: Number(run), sha, workflow: '.github/workflows/store-shots.yml', files: sorted }, null, 1)}\n`);
  console.log(`OUTPUT bundle: ${Object.keys(sorted).length} files from run ${run} on ${sha.slice(0, 8)}`);
  if (Object.keys(sorted).length < 100) { console.error('NAMED STOP STORE_PROOF_RUN fewer than 100 captured files'); process.exit(1); }
} else if (/^\d+$/.test(cmd ?? '')) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'pbs-take-'));
  try {
    execFileSync('gh', ['run', 'download', cmd, '-R', 'seq23/peace-be-still', '-n', 'store-shots-store', '-D', dir], { stdio: 'inherit' });
    const proof = JSON.parse(readFileSync(join(dir, 'shots-proof.json'), 'utf8'));
    if (proof.run !== Number(cmd)) { console.error(`NAMED STOP STORE_PROOF_RUN the bundle says run ${proof.run}`); process.exit(1); }
    for (const p of capturedFiles(root)) rmSync(join(root, p));
    for (const p of Object.keys(proof.files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); copyFileSync(join(dir, p), join(root, p)); }
    copyFileSync(join(dir, 'shots-proof.json'), join(root, PROOF));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const problems = checkLocal(root);
  if (problems.length) { console.error(`NAMED STOP STORE_PROOF_MISMATCH\n- ${problems.join('\n- ')}`); process.exit(1); }
  console.log(`OUTPUT took run ${cmd}: store/ now holds exactly its ${capturedFiles(root).length} captured files`);
} else { console.error('usage: take.mjs <run id> | take.mjs bundle <artifacts dir> <out dir> <run id> <commit>'); process.exit(2); }
