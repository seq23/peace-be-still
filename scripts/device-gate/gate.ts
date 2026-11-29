// Copied from: keepmyproof scripts/device-gate/gate.ts @ 50a866b
// THE DEVICE GATE on an iOS Simulator (.github/workflows/device-gate.yml, docs/device-gate.md): runs checks of
// scripts/device-gate/checks.ts and writes <out>/checks.tsv (check, result, evidence) for result.mjs.
//   tsx scripts/device-gate/gate.ts --udid <udid> --gate-app <gate .app> --store-app <store .app> --out <dir>
//        (--group <A-E> | --checks <a,b>) [--expect-fail]
// Each check runs on a clean app state of its own (the app deleted, its build installed), with a screen video, the
// last screen tree, a screenshot and the phone's log saved per try under <out>/evidence/<check>/try-<n>/. Every check
// runs to its end whatever another check did.
// Results: pass | fail | not-run. not-run = the harness, the Simulator or a live service could not do its part (never
// a pass). A failure is tried again on a clean state: failing twice is a SUSPECTED APP BUG (see decide()).
// --expect-fail (mutation proof, scripts/device-gate/mutations/): the app was broken on purpose for these checks, and
// the run exits 0 only if every one of them FAILS (not-run is not a red the mutation caused).
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { PROBE_URLS, PROCESS, run, Sim, TestError } from './sim';
import { Ui, BLIND } from './ui';
import { CHECKS, type Ctx } from './checks';

const here = import.meta.dirname;
export type Result = 'pass' | 'fail' | 'not-run';
export interface Attempt { result: Result; why: string; network?: boolean }
/** What a check's tries add up to, or 'again' for one more try on a clean state.
 *  - a pass with no app failure before it: pass (a not-run before it was the harness, not the app);
 *  - an app failure: tried again; the same failure twice = fail, a SUSPECTED APP BUG; a pass after an app failure is
 *    still a fail (the app did the wrong thing once: unstable);
 *  - not-run: tried again, up to 3 tries; never a pass. */
export function decide(tries: Attempt[], max = 3): { result: Result | 'again'; why: string } {
  const fails = tries.filter(t => t.result === 'fail'), last = tries[tries.length - 1];
  if (!last) return { result: 'again', why: '' };
  if (last.result === 'pass') return fails.length
    ? { result: 'fail', why: `SUSPECTED APP BUG (unstable): failed on a clean state, then passed: ${fails.map(f => f.why).join(' | ')}` }
    : { result: 'pass', why: last.why };
  if (fails.length >= 2) return { result: 'fail', why: fails[0]!.why === fails[1]!.why
    ? `SUSPECTED APP BUG: failed twice the same way on a clean state: ${fails[0]!.why}`
    : `SUSPECTED APP BUG: failed twice on a clean state: ${fails.map(f => f.why).join(' | ')}` };
  if (tries.length >= max) return fails.length ? { result: 'fail', why: `failed once (${fails[0]!.why}); other tries not-run: ${tries.filter(t => t.result === 'not-run').map(t => t.why).join(' | ')}` }
    : { result: 'not-run', why: `test error on all ${tries.length} tries: ${tries.map(t => t.why).join(' | ')}` };
  return { result: 'again', why: '' };
}

/** A not-run that blamed the phone's network stands only when the try's device.log holds a network error from the app
 *  itself (CFNetwork's "NSURLErrorDomain Code=-…" on a PeaceBeStill line: gate runs 46252127351, 46254785239). With none,
 *  the network was fine and the app is what failed: the try is a fail, never a not-run that a passing retry clears. */
export const APP_NET_ERROR = new RegExp(`\\b${PROCESS}\\[\\d+:[0-9a-f]+\\][^\\n]*NSURLErrorDomain Code=-\\d+`);
export function heldToLog(a: Attempt, deviceLog: string | null): Attempt {
  if (!a.network || a.result !== 'not-run' || (deviceLog !== null && APP_NET_ERROR.test(deviceLog))) return a;
  // No log to read is unknown, never the app's fail: it stays a not-run, and says so.
  if (deviceLog === null) return { ...a, why: `${a.why} (device.log missing: the network could not be checked)` };
  return { result: 'fail', why: `the check blamed the phone's network, but device.log has no network error from the app: ${a.why.replace(/^test error: /, '')}` };
}

/** Waits until the phone reaches the app's servers (Sim.probe(), from inside the Simulator) before a try, probing every
 *  `gapMs` up to `waitMs`. Gate run 46259503516: the phone's trust service stalled for ~3.3 minutes (12:30:45 to 12:34:21), so a fixed minute
 *  between tries met the same dead network three times. A network that never answers is a TestError naming what the
 *  probe saw: the try is not-run, no check step runs on it, and it is never read as an app result. */
export function networkReady(probe: () => { ok: boolean; out: string }, log: (s: string) => void,
  { waitMs = 300_000, gapMs = 15_000, now = Date.now, wait = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } }:
  { waitMs?: number; gapMs?: number; now?: () => number; wait?: (ms: number) => void } = {}) {
  const start = now();
  let p = probe(), n = 1;
  while (!p.ok && now() - start < waitMs) {
    log(`the phone cannot reach the app's servers yet (probe ${n}): ${p.out}`);
    wait(gapMs); p = probe(); n++;
  }
  if (!p.ok) throw new TestError(`the phone could not reach the app's servers for ${Math.round((now() - start) / 1000)} s before the check (${n} probes; last: ${p.out})`);
  if (n > 1) log(`the phone reaches the app's servers again after ${Math.round((now() - start) / 1000)} s (${n} probes)`);
}

/** A try's result with the misses its check kept (checks.ts miss()): any miss is a fail that names every miss, and
 *  what stopped the check after them, if anything, follows them. No miss: the try as the check ended it. */
export function settle(a: Attempt, misses: string[]): Attempt {
  if (!misses.length) return a;
  const all = misses.length === 1 ? misses[0]! : `${misses.length} misses: ${misses.map((m, k) => `(${k + 1}) ${m}`).join('; ')}`;
  return { result: 'fail', why: a.result === 'pass' ? all : `${all}; then ${a.why}` };
}

function main() {
  const arg = (n: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  const out = resolve(arg('--out') ?? 'gate-out'), udid = arg('--udid'), gateApp = arg('--gate-app'), storeApp = arg('--store-app');
  if (!udid || !gateApp || !storeApp) { console.log('NAMED STOP [GATE_USAGE] --udid, --gate-app and --store-app are needed'); process.exit(2); }
  const groups = JSON.parse(readFileSync(join(here, 'groups.json'), 'utf8')) as Record<string, string[]>;
  const names = arg('--checks')?.split(',') ?? groups[arg('--group') ?? ''] ?? [];
  const unknown = names.filter(n => !CHECKS[n]);
  if (!names.length || unknown.length) { console.log(`NAMED STOP [GATE_UNKNOWN_CHECK] ${unknown.join(', ') || 'no check named'}`); process.exit(2); }
  mkdirSync(out, { recursive: true });
  const logFile = join(out, 'gate.log'), tsv = join(out, 'checks.tsv'); writeFileSync(tsv, '');
  const log = (s: string) => { const line = `${new Date().toISOString().slice(11, 19)} ${s}`; console.log(line); appendFileSync(logFile, line + '\n'); };
  if (run('xcrun', ['simctl', 'list', 'devices', udid]).out.indexOf('Booted') < 0) { console.log(`NAMED STOP [GATE_NO_SIMULATOR] ${udid} is not a booted Simulator`); process.exit(2); }
  const sim = new Sim(udid, log);
  try { sim.buildProbe(out); } catch (e) { console.log(`NAMED STOP [GATE_NO_NETPROBE] ${(e as Error).message}`); process.exit(2); }
  // A probe that did not run on the phone at all (no line for any URL) would make every try wait and end not-run.
  const first = sim.probe(); log(`netprobe on the phone: ${first.out}`);
  if (!PROBE_URLS.some(u => first.out.includes(u))) { console.log(`NAMED STOP [GATE_NO_NETPROBE] netprobe did not run in the Simulator: ${first.out}`); process.exit(2); }
  (async () => {
    const final: Record<string, { result: Result; why: string }> = {};
    for (const name of names) {
      const check = CHECKS[name]!;
      const tries: Attempt[] = [];
      let d = decide(tries);
      while (d.result === 'again') {
        const n = tries.length + 1, work = join(out, 'evidence', name, `try-${n}`); mkdirSync(work, { recursive: true });
        log(`── ${name} (${check.build} build), try ${n}`);
        const ui = new Ui(sim, join(work, 'steps'), log);
        const video = sim.record(join(work, 'screen.mp4')), started = Date.now();
        const ctx: Ctx = { sim, ui, app: resolve(check.build === 'gate' ? gateApp : storeApp), build: check.build, work, log, steps: 0, misses: [] };
        let a: Attempt;
        try { networkReady(() => sim.probe(), log); a = { result: 'pass', why: check.run(ctx) }; }
        catch (e) {
          const err = e as Error & { kind?: string; network?: boolean };
          a = { result: err.kind === 'app' ? 'fail' : 'not-run', why: `${err.kind === 'app' ? '' : 'test error: '}${err.message}`, network: err.network === true };
          if (!err.kind) log(String(err.stack));
        }
        a = settle(a, ctx.misses);
        // Rule 0: a pass must have done its work (checks.ts counts each step; a check sets its own floor).
        if (a.result === 'pass' && ctx.steps < check.minSteps) a = { result: 'not-run', why: `test error: only ${ctx.steps} steps done, the check needs at least ${check.minSteps} (${a.why})` };
        ui.saveTree(join(work, 'final-tree.json')); sim.screenshot(join(work, 'final.png'));
        sim.deviceLog(join(work, 'device.log'), Math.ceil((Date.now() - started) / 1000) + 5);
        a = heldToLog(a, existsSync(join(work, 'device.log')) ? readFileSync(join(work, 'device.log'), 'utf8') : null);
        const crashes = crashReports(started);
        crashes.forEach((f, k) => copyFileSync(f, join(work, `crash-${k + 1}.ips`)));
        if (crashes.length) { const head = crashSummary(crashes[0]!); log(`the app crashed: ${head}`); if (a.result !== 'fail') a = { result: 'fail', why: `the app crashed (crash-1.ips): ${head}; the check had said: ${a.why}` }; }
        await video.stop();
        // Evidence or it did not happen: a pass with no screen video is not a pass.
        if (a.result === 'pass' && !(existsSync(join(work, 'screen.mp4')) && statSync(join(work, 'screen.mp4')).size > 10_000)) a = { result: 'not-run', why: `test error: no screen video for this try (${a.why})` };
        log(`${name}, try ${n}: ${a.result} — ${a.why}`);
        tries.push(a); d = decide(tries);
        if (d.result === 'again' && a.why.includes(BLIND)) sim.reboot();
        // A live service that could not answer gets a minute before the next try (the phone's network itself is waited
        // for by networkReady() at the start of every try).
        else if (d.result === 'again' && a.result === 'not-run') { log('not-run: one minute before the next try'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60_000); }
      }
      final[name] = { result: d.result as Result, why: `${d.why} (tries: ${tries.map(t => t.result).join(', ')}; evidence/${name}/)` };
      appendFileSync(tsv, `${name}\t${final[name]!.result}\t${final[name]!.why.replace(/[\t\n]/g, ' ')}\n`);
    }
    for (const [name, r] of Object.entries(final)) console.log(`${r.result.padEnd(7)} ${name}: ${r.why}`);
    if (process.argv.includes('--expect-fail')) {
      const notRed = Object.entries(final).filter(([, r]) => r.result !== 'fail');
      console.log(notRed.length ? `MUTATION NOT CAUGHT: ${notRed.map(([n, r]) => `${n} ${r.result}`).join(', ')}` : `MUTATION CAUGHT: ${names.join(', ')} failed`);
      process.exit(notRed.length ? 1 : 0);
    }
    process.exit(Object.values(final).every(r => r.result === 'pass') ? 0 : 1);
  })().catch(e => { console.log(`NAMED STOP [GATE_CRASHED] ${(e as Error).stack}`); process.exit(2); });
}
/** Peace Be Still crash reports macOS wrote for the Simulator since `since` (~/Library/Logs/DiagnosticReports). */
export function crashReports(since: number, dir = join(homedir(), 'Library', 'Logs', 'DiagnosticReports')): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => /^PeaceBeStill.*\.(ips|crash)$/i.test(f)).map(f => join(dir, f)).filter(f => statSync(f).mtimeMs >= since - 1000);
}
/** One line from a crash report: the exception and the first frames of the crashed thread. */
export function crashSummary(file: string): string {
  const raw = readFileSync(file, 'utf8'), nl = raw.indexOf('\n');
  try {
    const b = JSON.parse(raw.slice(nl + 1)) as { exception?: { type?: string; signal?: string }; asi?: Record<string, string[]>; termination?: { indicator?: string };
      faultingThread?: number; threads?: { frames?: { symbol?: string; imageIndex?: number }[] }[]; usedImages?: { name?: string }[] };
    const fr = (b.threads?.[b.faultingThread ?? 0]?.frames ?? []).slice(0, 6).map(f => f.symbol ?? b.usedImages?.[f.imageIndex ?? -1]?.name ?? '?');
    return [b.exception?.type, b.exception?.signal, b.termination?.indicator, Object.values(b.asi ?? {}).flat().join(' ').slice(0, 300), fr.join(' < ')].filter(Boolean).join(' | ');
  } catch { return raw.slice(0, 300).replace(/\s+/g, ' '); }
}
if (process.argv[1]?.endsWith('gate.ts')) main();
