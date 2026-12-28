#!/usr/bin/env node
// Calibrates the answer judge (src/quality/judge.ts + the voice rubric in src/prompts.ts) on the live
// Workers AI model before its score gates anything (hostile review of 25c474f, F7: voice 5 on 56 of 62
// drafts, "Teach God..." included). The labelled set is worker/test/fixtures/judge-calibration.json:
// real answers from run 44851030418 the review failed (leaflets, broken prayers, unfit verses and
// pictures, "her" for the reader), the cases answer.ts's keyword lists were written for (each `want`s
// its check by name: verse fit, churches differ, pastor, prayer, openings, an unasked AI line) and
// human-written answers in each voice.
// It FAILS (exit 1) unless the judge agrees with the labels on at least 90% of the set (85% until run 9, 44904706471) AND every
// leaflet answer scores 3 or lower (the negative proof). Workers AI through worker/scripts/free-ai.mjs only
// (the free second account, CF2_ACCOUNT_ID + CF2_WORKERS_AI_TOKEN; the main account refused before any
// call). Each batch is checked against the account's daily stop first; a stopped run keeps its reads and
// carries on the next day.
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkpoint, checkpointFile, exitOnStop, freeAiCall, freeAiKeys, neuronMeter, runFingerprint } from './free-ai.mjs';
import { workerJudgeRead } from './judge-read.mjs';

// The free-account guard runs first, before anything else loads, so a refused run has made no call.
let keys;
try { keys = freeAiKeys(); } catch (e) { exitOnStop(e); }
const { build } = await import('esbuild');
const { JUDGE_MODEL } = await import('./judge.mjs');
const every = JSON.parse(readFileSync(new URL('../test/fixtures/judge-calibration.json', import.meta.url)));
// JUDGE_IDS=gk-gender reads only the cases whose id starts so, for one changed check; it never counts as the full calibration (exit 2).
const only = process.env.JUDGE_IDS ?? '';
const set = every.filter(i => i.id.startsWith(only));
if (only && !set.length) { console.error(`NAMED STOP NO_SUCH_CASES: ${only}`); process.exit(3); }
if (!only && (set.length < 30 || set.filter(i => i.label === 'leaflet').length < 4)) { console.error(`NAMED STOP CALIBRATION_SET_EMPTY: ${set.length} items`); process.exit(3); }
// One read is the Worker's gpt-oss call with its JSON schema and default (medium) effort: ~1.8k
// tokens in, up to ~1.3k out; measured 25 Dec 2026 on 31 reads at a mean of 124 and a worst of 148
// neurons. A down read is tried once more only while the run is inside its read budget (the set plus
// 25%). Each batch of 5 is checked against the stop at its worst case (each read tried twice).
const READ_NEURONS = 150;
const readBudget = Math.ceil(set.length * 1.25);
const meter = neuronMeter(keys);
// The Worker's own judge code and Workers AI provider, bundled so plain node can load them (they
// import without file extensions).
const file = join(tmpdir(), `judge-${process.pid}.mjs`);
const contents = "export * from './quality/judge'; export { workersAi } from './providers/workers-ai';";
await build({ stdin: { contents, resolveDir: new URL('../src', import.meta.url).pathname, loader: 'ts' }, bundle: true, format: 'esm', platform: 'neutral', outfile: file, logLevel: 'error' });
const worker = await import(pathToFileURL(file).href);
// The token limit the Worker gives its judge (JUDGE_MAX_TOKENS in wrangler.jsonc).
const maxTokens = Number(/"JUDGE_MAX_TOKENS": "(\d+)"/.exec(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))[1]);
// JUDGE_CANDIDATES (comma list) reads the set with each model, for choosing one; the exit code
// is about the model wrangler.jsonc names (or JUDGE_MODEL), which is what the app and red team use.
const models = (process.env.JUDGE_CANDIDATES ?? JUDGE_MODEL).split(',').map(m => m.trim()).filter(Boolean);
const FLOOR = 90;
let reads = 0;
async function read(model, item) {
  const judge = workerJudgeRead(worker, (path, body) => freeAiCall(keys, path, body), model, maxTokens);
  for (let attempt = 0; attempt < 2 && (attempt === 0 || reads < readBudget); attempt++) {
    reads++;
    const v = await judge({ voice: item.voice, question: item.question, earlier: item.earlier, text: item.text, verses: item.verses });
    if (v.verdict !== 'down') return v;
  }
  return { verdict: 'down' };
}
const kept = checkpoint(checkpointFile('judge-calibrate', runFingerprint([models, set])));
if (Object.keys(kept.done).length) console.log(`resuming: ${Object.keys(kept.done).length} reads kept from ${kept.file}`);
const results = [];
for (const model of models) {
  reads = 0;
  let agree = 0, leafletHigh = 0, down = 0;
  const wantMissed = [];
  const rows = [];
  const verdicts = [];
  for (let i = 0; i < set.length; i += 5) {
    const batch = set.slice(i, i + 5);
    const todo = batch.filter(item => !kept.has(`${model} ${item.id}`));
    if (todo.length) {
      try { await meter.need(todo.length * 2 * READ_NEURONS, `judge reads ${i + 1}-${i + batch.length} (${model})`); } catch (e) { exitOnStop(e, kept.file); }
      const got = await Promise.all(todo.map(item => read(model, item)));
      // A read that came back 'down' is not kept: the resumed run reads it again.
      todo.forEach((item, k) => { if (got[k].verdict !== 'down') kept.put(`${model} ${item.id}`, got[k]); });
      verdicts.push(...batch.map(item => kept.get(`${model} ${item.id}`) ?? got[todo.indexOf(item)]));
    } else verdicts.push(...batch.map(item => kept.get(`${model} ${item.id}`)));
  }
  for (const [k, item] of set.entries()) {
    const v = verdicts[k];
    if (v.verdict === 'down') down++;
    // An item with `want` (a check moved out of answer.ts's keyword lists) counts only when THAT check fired.
    const right = item.label === 'good' ? v.verdict === 'pass' : v.verdict === 'fail' && (!item.want || (v.which ?? []).includes(item.want));
    const leafOk = item.label !== 'leaflet' || (v.voice !== null && v.voice !== undefined && v.voice <= 3);
    if (right) agree++;
    else if (item.want) wantMissed.push(`${item.id}:${item.want}`);
    if (!leafOk) leafletHigh++;
    rows.push({ id: item.id, label: item.label, verdict: v.verdict, voice: v.voice ?? null, which: v.which ?? [] });
    console.log(`${right && leafOk ? 'ok  ' : 'MISS'} ${item.id} (${item.label}) ${v.verdict} voice ${v.voice ?? '-'} ${(v.which ?? []).join(',')}`);
  }
  const pct = Math.round(100 * agree / set.length);
  results.push({ model, agree, pct, leafletHigh, down, wantMissed, rows });
  console.log(`OUTPUT judge-calibrate: agreement ${agree}/${set.length} (${pct}%, floor ${FLOOR}%); leaflets scored above 3: ${leafletHigh} of ${set.filter(i => i.label === 'leaflet').length}; ${down} not read; moved checks missed ${wantMissed.length} of ${set.filter(i => i.want).length}${wantMissed.length ? ` (${wantMissed.join(' ')})` : ''} (${model})`);
}
writeFileSync(process.env.CALIBRATION_OUT ?? 'judge-calibration.json', JSON.stringify(results, null, 1));
if (only) { console.log(`PARTIAL judge-calibrate: ${set.length} of ${every.length} cases (${only}); not a calibration`); process.exit(2); }
const mine = results.find(r => r.model === JUDGE_MODEL) ?? results[0];
// Each check moved out of answer.ts's keyword lists must fire on every one of its `want` items: an
// overall floor alone would let a one-case check fail completely and still pass.
process.exit(mine.pct >= FLOOR && mine.leafletHigh === 0 && mine.down === 0 && mine.wantMissed.length === 0 ? 0 : 1);
