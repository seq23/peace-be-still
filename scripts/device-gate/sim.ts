// Copied from: keepmyproof scripts/device-gate/sim.ts @ 50a866b
// THE DEVICE GATE's Simulator hands (scripts/device-gate/gate.ts): install, wipe, the app's container, links, video.
// Peace Be Still: bundle com.peacebestillapp.mobile, process PeaceBeStill. KeepMyProof's Face ID and Keychain-fixture
// helpers are dropped (Peace Be Still keeps nothing in the Keychain and has no Face ID lock).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const BID = 'com.peacebestillapp.mobile';
export const PROCESS = 'PeaceBeStill';
/** A harness or system problem (a tap that cannot be made clear, a Simulator that does not answer): the check is
 *  not-run with this reason, never passed and never called an app failure. */
export class TestError extends Error { readonly kind = 'test'; }
/** A not-run that blames the phone's network. gate.ts holds it to the try's device.log: with no network error from the
 *  app there, the try is the app's fail, so an app bug never hides behind "the network" and a passing retry. */
export class NetworkError extends TestError { readonly network = true; }
/** The app did the wrong thing: the check fails. */
export class AppFail extends Error { readonly kind = 'app'; }

export function run(cmd: string, args: string[], { timeout = 120_000, input }: { timeout?: number; input?: string } = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout, input, maxBuffer: 64 * 1024 * 1024 });
  const timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
  return { status: r.status ?? -1, out: r.stdout ?? '', err: (r.stderr ?? '') + (r.error ? String(r.error) : ''), timedOut };
}
/** The servers the app needs before a check can mean anything: the Worker (chat, tokens), RevenueCat (prices, buying)
 *  and the audio host (app.config.ts audioBaseUrl: the nights' list and sound; gate run 46259503516 nights-audio tries 1
 *  and 2 met the same trust stall there). Any HTTP answer is reached; a GET on these changes nothing. */
export const PROBE_URLS = ['https://peacebestillapp.com/api/token', 'https://api.revenuecat.com/v1/', 'https://pbs-audio.professionalresourcelibrary.com/'];
export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export class Sim {
  constructor(readonly udid: string, private log: (s: string) => void = () => {}) {}
  simctl(args: string[], ok = true, timeout = 120_000) {
    const r = run('xcrun', ['simctl', ...args], { timeout });
    if (ok && r.status !== 0) throw new TestError(`simctl ${args[0]} failed (${r.status}): ${(r.err || r.out).trim().slice(0, 300)}`);
    return r;
  }
  private probeBin = '';
  /** Builds netprobe.swift for this Simulator (once per gate run) into `dir`. A probe that cannot be built is a
   *  harness failure: the gate stops red, never runs a check on an unproven network. */
  buildProbe(dir: string) {
    const arch = process.arch === 'arm64' ? 'arm64' : 'x86_64', bin = join(dir, 'netprobe');
    const r = run('xcrun', ['--sdk', 'iphonesimulator', 'swiftc', '-target', `${arch}-apple-ios16.0-simulator`, '-O',
      join(import.meta.dirname, 'netprobe.swift'), '-o', bin], { timeout: 300_000 });
    if (r.status !== 0 || !existsSync(bin)) throw new TestError(`netprobe did not build (${r.status}): ${(r.err || r.out).trim().slice(-300)}`);
    this.probeBin = bin;
  }
  /** Fetches PROBE_URLS from INSIDE the Simulator (netprobe.swift): the phone's own DNS, TLS and trust service. */
  probe(): { ok: boolean; out: string } {
    if (!this.probeBin) throw new TestError('netprobe was not built');
    const r = run('xcrun', ['simctl', 'spawn', this.udid, this.probeBin, ...PROBE_URLS], { timeout: 90_000 });
    return { ok: r.status === 0, out: (r.out.trim() || r.err.trim() || `exit ${r.status}`).replace(/\s*\n\s*/g, '; ').slice(0, 400) };
  }
  terminate() { this.simctl(['terminate', this.udid, BID], false); }
  /** Shut the Simulator down and boot it again (apps, their data and settings stay). AXe's view of the app can go
   *  blank for the rest of a run (keepmyproof gate run 46188281479). */
  reboot() {
    this.log('rebooting the Simulator (AXe saw nothing on screen)');
    this.simctl(['shutdown', this.udid], false); this.simctl(['boot', this.udid]); this.simctl(['bootstatus', this.udid, '-b'], true, 300_000);
  }
  /** Launches the app; `args` are the process's launch arguments (-AppleLanguages (ko) for a Korean phone). */
  launch(args: string[] = []) { this.simctl(['launch', this.udid, BID, ...args]); }
  /** Opens one of the app's own links (peacebestill://…), as a link from a notification or another app does. */
  openUrl(url: string) { this.simctl(['openurl', this.udid, url]); }
  /** A clean app state: the app deleted and the given build installed (nothing of a check before it survives). */
  freshInstall(app: string) {
    this.terminate(); this.simctl(['uninstall', this.udid, BID], false);
    this.install(app);
  }
  /** The Simulator's unified log for the last `secs` seconds about the app (its own lines and the system's lines naming
   *  it: launches, terminations and their reasons, StoreKit, and trustd, which answers the TLS trust of every fetch), written to `file`; never fails the try. */
  deviceLog(file: string, secs: number) {
    const r = spawnSync('xcrun', ['simctl', 'spawn', this.udid, 'log', 'show', '--style', 'compact', '--last', `${secs}s`, '--predicate',
      `process == "${PROCESS}" OR eventMessage CONTAINS[c] "${BID}" OR process == "storekitd" OR process == "trustd"`],
      { encoding: 'utf8', timeout: 120_000, maxBuffer: 64 * 1024 * 1024 });
    try { writeFileSync(file, (r.stdout || '') + (r.stderr ? `\n[stderr] ${r.stderr}` : '')); } catch { /* evidence only */ }
  }
  /** Sets one key of the app's AsyncStorage (the legacy store: Library/Application Support/<bundle id>/
   *  RCTAsyncLocalStorage_V1/manifest.json) with the app stopped, as the app itself would have written it. */
  setStorage(key: string, value: string) {
    this.terminate();
    const dir = join(this.container(), 'Library', 'Application Support', BID, 'RCTAsyncLocalStorage_V1');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'manifest.json');
    let m: Record<string, string | null> = {};
    try { m = JSON.parse(readFileSync(file, 'utf8')); } catch { /* no manifest yet: the app had written nothing */ }
    m[key] = value; writeFileSync(file, JSON.stringify(m));
  }
  install(app: string) { if (!existsSync(app)) throw new TestError(`no app at ${app}`); this.simctl(['install', this.udid, app]); }
  container(): string {
    const r = this.simctl(['get_app_container', this.udid, BID, 'data']);
    const c = r.out.trim(); if (!c || !existsSync(c)) throw new TestError('the app has no data container');
    return c;
  }
  /** Allows (or takes back) one of the phone's privacy permissions for the app, as Settings › Privacy does. */
  privacy(action: 'grant' | 'revoke' | 'reset', service: 'microphone' | 'all') { this.simctl(['privacy', this.udid, action, service, BID], false); }
  screenshot(file: string) { this.simctl(['io', this.udid, 'screenshot', file], false); }
  /** Screen video of one check attempt; stop() finishes the file. */
  record(file: string): { stop(): Promise<void> } {
    const p: ChildProcess = spawn('xcrun', ['simctl', 'io', this.udid, 'recordVideo', '--codec=h264', '--force', file], { stdio: 'ignore' });
    return { stop: async () => {
      if (p.exitCode !== null) return;
      p.kill('SIGINT');
      await Promise.race([new Promise(r => p.once('exit', r)), sleep(15_000)]);
      if (p.exitCode === null) { p.kill('SIGKILL'); this.log(`video ${file}: recorder did not finish in 15 s`); }
    } };
  }
}
