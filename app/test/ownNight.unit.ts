// Write your own night, the parts with no screen: the night's schedule (wall clock, quieter each time, bed fade,
// end on time), the saved-nights shelf (20 at most, on the phone, delete removes the recording first), the gate
// (paid adults only) and the one home of every number.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { canUse } from '../src/gates';
import { OWN_NIGHT_MINUTES, RECORDING_MAX_SECONDS, SAVED_NIGHTS_MAX, SCENE_MESSAGE_COST } from '../src/ownNight/limits';
import { BED_FADE_S, BED_VOLUME, BED_WAIT_TICKS, CLIP_FADE_S, GAP_END_S, GAP_START_S, LEAD_IN_S, VOICE_END, VOICE_FAILS_MAX, VOICE_START, bedVolumeAt, createNight, fadeAt, spokenSeconds, voiceVolumeAt, type VoiceOutput } from '../src/ownNight/night';
import { rotationVoice } from '../src/ownVoice/rotation';
import { createSavedNights, parseNights, SAVED_NIGHTS_KEY, type SavedNight, type Phone } from '../src/ownNight/saved';

function fakeNight(sayS = 10, failing = false, once = false) {
  let clock = 1_000_000;
  let tick: (() => void) | null = null;
  const bed: number[] = [];
  const events: string[] = [];
  const said: Array<{ at: number; volume: number }> = [];
  let finished = 0;
  let pending: (() => void) | null = null;
  // The bed sounds once started; a test drops it as the phone does for a call or pulled-out headphones.
  const sound = { on: false, resumes: true, changed: undefined as (() => void) | undefined };
  const night = createNight({
    now: () => clock, sayS, once,
    every: fn => { tick = fn; return () => { tick = null; }; },
    bed: {
      start: (v, changed) => { events.push('bed:start'); bed.push(v); sound.on = true; sound.changed = changed; },
      playing: () => sound.on, resume: () => { events.push('bed:resume'); if (sound.resumes) sound.on = true; },
      setVolume: v => bed.push(v), stop: () => { events.push('bed:stop'); sound.on = false; },
    },
    voice: {
      say: volume => { said.push({ at: clock, volume }); return failing ? Promise.reject(new Error('no voice')) : new Promise<void>(resolve => { pending = resolve; }); },
      stop: () => events.push('voice:stop'),
    },
    onFinish: () => { finished++; },
  });
  /** Moves the clock in 1 s ticks; a saying ends sayS seconds after it started. */
  async function run(seconds: number) {
    for (let i = 0; i < seconds; i++) {
      clock += 1000;
      if (pending && said.length && clock - said.at(-1)!.at >= sayS * 1000) { const p = pending; pending = null; p(); await Promise.resolve(); await Promise.resolve(); }
      tick?.();
      await Promise.resolve();
    }
  }
  return { night, run, bed, said, events, sound, get finished() { return finished; }, get ticking() { return tick !== null; }, setClock: (ms: number) => { clock += ms; }, start: () => clock };
}

test('a 20-minute night: bed from the start, the moment after the lead-in, quieter each time, gaps growing, ends on time', async () => {
  const f = fakeNight(10);
  f.night.start(20);
  assert.equal(f.bed[0], BED_VOLUME);
  assert.equal(f.said.length, 0, 'nothing said during the lead-in');
  await f.run(20 * 60 + 2);
  assert.ok(f.said.length >= 8 && f.said.length <= 20, `said ${f.said.length} times`);
  const first = f.said[0];
  assert.ok(first.at - 1_000_000 >= LEAD_IN_S * 1000);
  for (let i = 1; i < f.said.length; i++) assert.ok(f.said[i].volume < f.said[i - 1].volume, 'each saying quieter than the last');
  assert.ok(f.said[0].volume <= VOICE_START && f.said.at(-1)!.volume >= VOICE_END);
  const gaps = f.said.slice(1).map((s, i) => (s.at - f.said[i].at) / 1000 - 10);
  assert.ok(gaps[0] >= GAP_START_S - 1 && gaps.at(-1)! <= GAP_END_S + 1 && gaps.at(-1)! > gaps[0], `gaps ${gaps.join(',')}`);
  // Nothing is said once the bed has started to fade, and the night has stopped by itself.
  assert.ok(f.said.every(s => (s.at - 1_000_000) / 1000 + 10 <= 20 * 60 - BED_FADE_S + 1));
  assert.equal(f.night.getState().playing, false);
  assert.equal(f.night.getState().finished, true);
  assert.equal(f.finished, 1);
  assert.ok(f.events.includes('bed:stop') && !f.ticking);
});

test('a story is told once: never repeated, the chosen length is not used, and the night ends after the telling', async () => {
  const f = fakeNight(300, false, true);
  f.night.start(20);
  await f.run(LEAD_IN_S + 300 + BED_FADE_S + 5);
  assert.equal(f.said.length, 1, `told ${f.said.length} times`);
  assert.equal(f.night.getState().finished, true, 'ends with the telling, not at twenty minutes');
  assert.equal(f.finished, 1);
});

test('the bed fades over the last minute and is silent at the end', () => {
  assert.equal(bedVolumeAt(0, 1200), BED_VOLUME);
  assert.equal(bedVolumeAt(1200 - BED_FADE_S, 1200), BED_VOLUME);
  assert.ok(Math.abs(bedVolumeAt(1200 - BED_FADE_S / 2, 1200) - BED_VOLUME / 2) < 1e-9);
  assert.equal(bedVolumeAt(1200, 1200), 0);
  assert.equal(voiceVolumeAt(0, 1200), VOICE_START);
  assert.ok(Math.abs(voiceVolumeAt(1200, 1200) - VOICE_END) < 1e-9);
});

test('every length she can pick ends at its own length (20, 45, 90)', async () => {
  for (const minutes of OWN_NIGHT_MINUTES) {
    const f = fakeNight(6);
    f.night.start(minutes);
    await f.run(minutes * 60 - 2);
    assert.equal(f.night.getState().playing, true, `${minutes} still playing just before its end`);
    await f.run(3);
    assert.equal(f.night.getState().playing, false, `${minutes} stopped at its end`);
  }
});

test('a phone that slept past the end stops the night when it wakes (wall clock, not ticks)', async () => {
  const f = fakeNight(10);
  f.night.start(20);
  f.setClock(25 * 60 * 1000);
  f.night.foreground();
  assert.equal(f.night.getState().playing, false);
  assert.equal(f.finished, 1);
});

test('a voice that keeps failing stops trying after VOICE_FAILS_MAX and says so; the bed plays on to the end', async () => {
  const f = fakeNight(5, true);
  f.night.start(20);
  await f.run(15 * 60);
  assert.equal(f.said.length, VOICE_FAILS_MAX);
  assert.equal(f.night.getState().error, 'voice');
  assert.equal(f.night.getState().playing, true);
});

test('stopping early is not a finished night', async () => {
  const f = fakeNight(10);
  f.night.start(45);
  await f.run(30);
  f.night.stop();
  assert.equal(f.finished, 0);
  assert.ok(f.events.includes('voice:stop') && f.events.includes('bed:stop'));
});

test('the phone voice estimate grows with the moment', () => {
  assert.ok(spokenSeconds('one two three') < spokenSeconds('one two three four five six seven eight nine ten eleven twelve'));
});

const night = (i: number, over: Partial<SavedNight> = {}): SavedNight => ({
  id: `n${i}`, scene: `I am home. Night ${i} is quiet.`, wish: 'TEST wish', who: '', lang: 'en', minutes: 45, voice: 'phone', savedAt: i, ...over,
});
function shelf(failRemove = false) {
  const data = new Map<string, string>();
  const removed: string[] = [];
  const s = createSavedNights({ getItem: async k => data.get(k) ?? null, setItem: async (k, v) => { data.set(k, v); } },
    async uri => { if (failRemove) throw new Error('locked'); removed.push(uri); });
  return { s, data, removed };
}

test('saved nights: up to SAVED_NIGHTS_MAX; the next new one is refused (never pushes one out), an edit still saves', async () => {
  const { s } = shelf();
  for (let i = 0; i < SAVED_NIGHTS_MAX; i++) assert.equal((await s.save(night(i))).ok, true, `night ${i}`);
  const over = await s.save(night(99));
  assert.deepEqual(over, { ok: false, reason: 'full' });
  assert.equal((await s.list())!.length, SAVED_NIGHTS_MAX);
  const edit = await s.save(night(3, { scene: 'I am home and it is done. The lamp is warm.' }));
  assert.equal(edit.ok, true);
  assert.equal((await s.list())!.find(n => n.id === 'n3')?.scene, 'I am home and it is done. The lamp is warm.');
  assert.equal((await s.list())!.length, SAVED_NIGHTS_MAX);
});

test('a new night keeps no copy of what she hoped for; a night already saved keeps what it has', async () => {
  const { s, data } = shelf();
  const saved = await s.save(night(1, { wish: 'TEST a blue door on Larkspur Street' }));
  assert.equal(saved.ok && saved.nights[0].wish, '');
  assert.equal((await s.list())![0].scene, 'I am home. Night 1 is quiet.');
  assert.ok(!data.get(SAVED_NIGHTS_KEY)!.includes('Larkspur'), data.get(SAVED_NIGHTS_KEY));
  // A night saved by an older version: editing it drops nothing that was stored.
  data.set(SAVED_NIGHTS_KEY, JSON.stringify([night(2)]));
  assert.equal((await s.save(night(2, { scene: 'I am home. It is done.' }))).ok, true);
  assert.equal((await s.list())![0].wish, 'TEST wish');
});

test('deleting a night deletes its recording file first; a file that will not delete keeps the night listed', async () => {
  const ok = shelf();
  await ok.s.save(night(1, { voice: 'mine', recording: 'file:///docs/own-nights/n1.m4a', recordingSeconds: 9 }));
  const done = await ok.s.remove('n1');
  assert.equal(done.ok, true);
  assert.deepEqual(ok.removed, ['n1.m4a']);
  assert.deepEqual(await ok.s.list(), []);
  const stuck = shelf(true);
  await stuck.s.save(night(2, { voice: 'mine', recording: 'file:///docs/own-nights/n2.m4a', recordingSeconds: 9 }));
  assert.deepEqual(await stuck.s.remove('n2'), { ok: false, reason: 'failed' });
  assert.equal((await stuck.s.list())!.length, 1);
});

test('an edit that replaces the recording deletes the old file; switching to the phone voice deletes it too', async () => {
  const { s, removed } = shelf();
  await s.save(night(1, { voice: 'mine', recording: 'file:///a.m4a', recordingSeconds: 9 }));
  await s.save(night(1, { voice: 'mine', recording: 'file:///b.m4a', recordingSeconds: 8 }));
  assert.deepEqual(removed, ['file:///a.m4a']);
  await s.save(night(1, { voice: 'phone', recording: undefined, recordingSeconds: undefined }));
  assert.deepEqual(removed, ['file:///a.m4a', 'file:///b.m4a']);
});

test('nothing invalid is saved or read back: my voice needs a recording, sizes are capped, junk is dropped', async () => {
  const { s, data } = shelf();
  assert.deepEqual(await s.save(night(1, { voice: 'mine' })), { ok: false, reason: 'invalid' });
  assert.deepEqual(await s.save(night(1, { voice: 'mine', recording: 'file:///x.m4a', recordingSeconds: RECORDING_MAX_SECONDS + 1 })), { ok: false, reason: 'invalid' });
  assert.deepEqual(await s.save(night(1, { scene: '   ' })), { ok: false, reason: 'invalid' });
  assert.deepEqual(await s.save(night(1, { minutes: 30 as never })), { ok: false, reason: 'invalid' });
  data.set(SAVED_NIGHTS_KEY, JSON.stringify([night(1), { id: 'x' }, 'junk', night(2, { lang: 'fr' as never })]));
  assert.deepEqual((await s.list())!.map(n => n.id), ['n1']);
  assert.deepEqual(parseNights('not json'), []);
});

test('the gate: paid adults only; a paid teen, a child or an unknown age never gets it', () => {
  assert.equal(canUse('ownNight', { paid: true, age: 'adult' }), true);
  assert.equal(canUse('ownNight', { paid: false, age: 'adult' }), false);
  for (const age of ['teen', 'child', null] as const) assert.equal(canUse('ownNight', { paid: true, age }), false, String(age));
});

const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? (['node_modules', 'test'].includes(name) ? [] : walk(path)) : [path];
});
test('every number has one home: the lengths, the saved-night limit and the message cost live only in limits.ts', () => {
  const files = [...walk('src'), ...walk('app'), ...walk('../worker/src')].filter(f => /\.(ts|tsx)$/.test(f) && !f.endsWith('ownNight/limits.ts'));
  const offenders = files.filter(f => /\[\s*20\s*,\s*45\s*,\s*90\s*\]|SAVED_NIGHTS_MAX\s*=|SCENE_MESSAGE_COST\s*=|OWN_NIGHT_MINUTES\s*=/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
  const worker = readFileSync('../worker/src/ownNight.ts', 'utf8');
  assert.match(worker, /from '\.\.\/\.\.\/app\/src\/ownNight\/limits'/);
  assert.match(worker, /SCENE_MESSAGE_COST/);
  assert.equal(SCENE_MESSAGE_COST, 1);
  assert.deepEqual([...OWN_NIGHT_MINUTES], [20, 45, 90]);
  assert.equal(SAVED_NIGHTS_MAX, 20);
});

// "Never uploaded" (privacy policy, the microphone question, the editor): the own-nights folder is kept out of
// iCloud and device backups before anything is written into it, and nothing is written when it cannot be.
test('own nights are kept out of backups before anything is written, and nothing is written when they cannot be', async () => {
  const { createShelf, NIGHTS_FILE } = await import('../src/ownNight/shelf');
  const log: string[] = [];
  const disk = new Map<string, string>();
  const files = (marks: boolean) => ({
    ensureFolder: () => { log.push('folder'); },
    excludeFolder: () => { log.push(`exclude:${marks}`); return marks; },
    read: (name: string) => disk.get(name) ?? null,
    write: (name: string, text: string) => { log.push(`write:${name}`); disk.set(name, text); },
    move: (from: string, to: string) => { disk.set(to, disk.get(from)!); disk.delete(from); },
  });
  const ok = createShelf(files(true));
  const shelf = createSavedNights(ok.storage, async () => undefined);
  assert.equal((await shelf.save(night(1))).ok, true);
  assert.deepEqual(log.slice(0, 2), ['folder', 'exclude:true'], 'the folder is marked before the first write');
  assert.ok(log.indexOf('exclude:true') < log.findIndex(l => l.startsWith('write:')));
  assert.equal(parseNights(disk.get(NIGHTS_FILE) ?? null).length, 1, 'the night is in the folder file, not elsewhere');
  // The mark cannot be set or read back: no write, the save says it failed, and a recording is not moved in.
  log.length = 0; disk.clear();
  const refused = createShelf(files(false));
  assert.deepEqual(await createSavedNights(refused.storage, async () => undefined).save(night(2)), { ok: false, reason: 'failed' });
  assert.ok(!log.some(l => l.startsWith('write:')), `wrote while not out of backups: ${log.join(', ')}`);
  assert.throws(() => refused.ready(), /BACKUP_EXCLUDE_FAILED/);
  disk.set(NIGHTS_FILE, JSON.stringify([night(1)]));
  assert.equal((await createSavedNights(refused.storage, async () => undefined).list())?.length, 1, 'a failed mark is not a damaged list');
  await assert.rejects(ok.storage.setItem('peace-be-still-settings', '{}'), /NOT_A_NIGHTS_KEY/);
});

test('A9: the unsaved words live in their own file in the folder kept out of backups, never in the nights list', async () => {
  const { createShelf, NIGHTS_FILE, DRAFT_FILE } = await import('../src/ownNight/shelf');
  const log: string[] = [];
  const disk = new Map<string, string>();
  const files = (marks: boolean) => ({
    ensureFolder: () => undefined,
    excludeFolder: () => marks,
    read: (name: string) => disk.get(name) ?? null,
    write: (name: string, text: string) => { log.push(`write:${name}`); disk.set(name, text); },
    move: (from: string, to: string) => { disk.set(to, disk.get(from)!); disk.delete(from); },
  });
  const ok = createShelf(files(true));
  await ok.drafts.keep(JSON.stringify({ wish: 'TEST draft' }));
  assert.equal(await ok.drafts.load(), JSON.stringify({ wish: 'TEST draft' }));
  assert.ok(disk.get(DRAFT_FILE)?.includes('TEST draft'));
  assert.equal(disk.get(NIGHTS_FILE), undefined);
  log.length = 0;
  await assert.rejects(createShelf(files(false)).drafts.keep(JSON.stringify({ wish: 'TEST no mark' })), /BACKUP_EXCLUDE_FAILED/);
  assert.deepEqual(log, [], 'wrote while not out of backups');
});

test('the phone build keeps own nights in the excluded folder, and Android leaves that folder out of backup', async () => {
  const adapters = readFileSync(new URL('../src/ownNight/adapters.ts', import.meta.url), 'utf8');
  // Saved nights on a phone go through the shelf; the browser store is for the web preview only.
  assert.match(adapters, /const nightStorage = \(\) => \(Platform\.OS === 'web' \? AsyncStorage : shelf\.storage\);/);
  assert.match(adapters, /export function keepRecording[\s\S]{0,80}shelf\.ready\(\);/, 'a recording is moved in only after the folder is marked');
  // An iPhone binary without the backup mark never shows the feature (an over-the-air update could reach one).
  assert.match(adapters, /Platform\.OS !== 'ios' \|\| !!backupExclude\(\)/);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const plugin = require('../plugins/own-night-backup.js');
  for (const xml of Object.values(plugin.FILES) as string[]) assert.match(xml, /<exclude domain="file" path="own-nights\/" \/>/);
  assert.match(plugin.FILES['pbs_data_extraction_rules.xml'], /<cloud-backup>[\s\S]*own-nights[\s\S]*<\/cloud-backup>\s*<device-transfer>[\s\S]*own-nights[\s\S]*<\/device-transfer>/);
  assert.ok(!(Object.values(plugin.FILES) as string[]).some(x => /<include/.test(x)), 'an include rule would drop the rest of the app from backup');
  const manifest: { manifest: { application: Array<{ $: Record<string, string> }> } } = { manifest: { application: [{ $: { 'android:allowBackup': 'true' } }] } };
  plugin.setBackupRules(manifest);
  assert.equal(manifest.manifest.application[0].$['android:fullBackupContent'], '@xml/pbs_backup_rules');
  assert.equal(manifest.manifest.application[0].$['android:dataExtractionRules'], '@xml/pbs_data_extraction_rules');
  assert.throws(() => plugin.setBackupRules({ manifest: { application: [{ $: { 'android:fullBackupContent': '@xml/other' } }] } }), /OWN_NIGHT_BACKUP_RULES_TAKEN/);
  const root = (await import('node:fs')).mkdtempSync(join((await import('node:os')).tmpdir(), 'pbs-android-'));
  plugin.writeRuleFiles(root);
  for (const [file, xml] of Object.entries(plugin.FILES)) assert.equal(readFileSync(join(root, 'app/src/main/res/xml', file), 'utf8'), xml);
  const config = readFileSync(new URL('../app.config.ts', import.meta.url), 'utf8');
  assert.match(config, /'\.\/plugins\/own-night-backup'/);
});

// The consent (Apple 5.1.2(i)) and the privacy line name exactly the services the Worker sends a wish to: the
// safety model, the paid route and its backup (worker/wrangler.jsonc, worker/src/ownNight.ts). A changed model or
// route with old words fails here.
test('the own-night consent names every service the Worker sends a wish to, from its live config', async () => {
  const wrangler = readFileSync(new URL('../../worker/wrangler.jsonc', import.meta.url), 'utf8');
  const v = (name: string) => wrangler.match(new RegExp(`"${name}": "([^"]+)"`))?.[1];
  const worker = readFileSync(new URL('../../worker/src/ownNight.ts', import.meta.url), 'utf8');
  assert.match(worker, /deps\.risk\(env, turns\)/, 'every wish past the phrase floor goes to the safety model');
  assert.match(worker, /deps\.rungs\(env, now, 'paid', false\)/, 'the moment is written on the paid lane');
  // What the config names, in the words a person reads.
  const NAMES: Record<string, Record<string, string>> = {
    WORKERS_AI_RISK_MODEL: { '@cf/': 'Cloudflare Workers AI' },
    PAID_PROVIDER: { 'openrouter-zdr': 'OpenRouter' },
    PAID_MODEL: { 'deepseek/deepseek-v4.1-flash': 'DeepSeek V4.1 Flash' },
    PAID_BACKUP_MODEL: { 'gemini-': 'Google Gemini' },
  };
  const { strings } = await import('../src/i18n');
  const es = { 'Cloudflare Workers AI': 'Cloudflare Workers AI', OpenRouter: 'OpenRouter', 'DeepSeek V4.1 Flash': 'DeepSeek V4.1 Flash', 'Google Gemini': 'Google Gemini' } as Record<string, string>;
  for (const [key, map] of Object.entries(NAMES)) {
    const value = v(key);
    assert.ok(value, `${key} is not in wrangler.jsonc`);
    const hit = Object.entries(map).find(([prefix]) => value!.startsWith(prefix));
    assert.ok(hit, `${key} is ${value}: name it in ownNight.consent.body (EN and ES) and add it here`);
    // Every language's consent, Korean and Chinese too (own night is hidden on those phones today, and the words are ready).
    for (const lang of Object.keys(strings) as Array<keyof typeof strings>) assert.ok(String(strings[lang]['ownNight.consent.body']).includes(es[hit![1]]), `${lang} consent does not name ${hit![1]} (${key})`);
  }
  for (const lang of ['en', 'es'] as const) assert.ok(String(strings[lang]['ownNight.privacy']).includes('Cloudflare Workers AI'), `${lang} privacy line hides the safety model`);
  // The hosts OpenRouter may run the model on (PAID_HOSTS, read by worker/src/index.ts openRouterPrivate), both ways:
  // every host in the config is named, and no host is named that the config no longer allows (#153 review N2).
  const HOSTS: Record<string, string> = { deepinfra: 'DeepInfra', together: 'Together', fireworks: 'Fireworks', novita: 'Novita', baseten: 'Baseten', parasail: 'Parasail', chutes: 'Chutes', groq: 'Groq', nebius: 'Nebius', lambda: 'Lambda', hyperbolic: 'Hyperbolic', siliconflow: 'SiliconFlow', atlascloud: 'AtlasCloud' };
  const hosts = (v('PAID_HOSTS') ?? '').split(',').map(h => h.trim()).filter(Boolean);
  assert.ok(hosts.length, 'PAID_HOSTS is empty: the private route would run on any host');
  for (const lang of ['en', 'es'] as const) {
    const body = String(strings[lang]['ownNight.consent.body']);
    for (const h of hosts) assert.ok(HOSTS[h], `PAID_HOSTS has ${h}: name it in ownNight.consent.body (every language) and add it to HOSTS here`);
    for (const h of hosts) assert.ok(body.includes(HOSTS[h]), `${lang} consent does not name ${HOSTS[h]} (PAID_HOSTS)`);
    for (const [id, name] of Object.entries(HOSTS)) if (!hosts.includes(id)) assert.ok(!body.includes(name), `${lang} consent names ${name}, which PAID_HOSTS no longer allows`);
  }
});

// ---- The recorder repair (22 Dec 2026): paused nights, recordings that survive an update, nothing lost on a bad read.

test('a call or pulled-out headphones pauses the night: the voice stops, nothing is said, and the paused time is not spent', async () => {
  const f = fakeNight(10);
  f.night.start(20);
  const endsAt = f.night.getState().endsAt!;
  await f.run(LEAD_IN_S + 1);
  assert.equal(f.said.length, 1);
  f.sound.on = false;
  f.sound.changed!(); // at once, not at the next second
  assert.equal(f.night.getState().paused, true);
  assert.equal(f.night.getState().endsAt, null);
  assert.equal(f.events.at(-1), 'voice:stop');
  await f.run(600);
  assert.equal(f.said.length, 1, 'nothing is said while paused');
  f.sound.on = true;
  await f.run(1);
  assert.equal(f.night.getState().paused, false);
  assert.ok(f.night.getState().endsAt! >= endsAt + 599_000, 'the ten paused minutes are given back');
  await f.run(LEAD_IN_S + 2);
  assert.equal(f.said.length, 2, 'she hears it again after a short quiet');
});

test('a bed that never sounds says nothing and shows paused; her tap tries again, and pauses again if it still cannot', async () => {
  const f = fakeNight(10);
  f.sound.resumes = false;
  f.night.start(20);
  f.sound.on = false;
  await f.run(BED_WAIT_TICKS + LEAD_IN_S + 5);
  assert.equal(f.said.length, 0, 'her voice never plays without the bed');
  assert.equal(f.night.getState().paused, true);
  f.night.resume();
  assert.equal(f.events.at(-1), 'bed:resume');
  assert.equal(f.night.getState().paused, false);
  await f.run(BED_WAIT_TICKS + 1);
  assert.equal(f.night.getState().paused, true);
  f.sound.resumes = true;
  f.night.resume();
  await f.run(LEAD_IN_S + 2);
  assert.equal(f.said.length, 1);
  f.night.stop();
  assert.equal(f.night.getState().paused, false);
});

test('a night whose end passed while the phone slept is over, even if the bed was stopped meanwhile', async () => {
  const f = fakeNight(10);
  f.night.start(20);
  await f.run(3);
  f.sound.on = false;
  f.setClock(30 * 60_000);
  f.night.foreground();
  assert.equal(f.night.getState().playing, false);
  assert.equal(f.night.getState().finished, true);
});

const OLD_PATH = 'file:///var/mobile/Containers/Data/Application/OLD-CONTAINER/Documents/own-nights/n1-1700.m4a';
function rows(raw: string | null, names: string[] = [], failRead = false, phone: Phone = {}) {
  const data = new Map<string, string>(raw === null ? [] : [[SAVED_NIGHTS_KEY, raw]]);
  const removed: string[] = [];
  const s = createSavedNights({ getItem: async k => { if (failRead) throw new Error('disk'); return data.get(k) ?? null; }, setItem: async (k, v) => { data.set(k, v); } },
    async ref => { removed.push(ref); }, () => names, phone);
  return { s, data, removed, stored: () => data.get(SAVED_NIGHTS_KEY) };
}

test('a recording saved with its full path reads as its file name, every time, with nothing rewritten or deleted', async () => {
  const raw = JSON.stringify([night(1, { voice: 'mine', recording: OLD_PATH, recordingSeconds: 30 })]);
  const today = 'file:///var/mobile/Containers/Data/Application/NEW-CONTAINER/Documents/own-nights/';
  const f = rows(raw, [], false, { fullPath: ref => today + ref });
  assert.equal((await f.s.list())![0].recording, 'n1-1700.m4a');
  assert.equal((await f.s.list())![0].recording, 'n1-1700.m4a');
  assert.equal(f.stored(), raw, 'reading writes nothing');
  assert.deepEqual(f.removed, []);
  // The next save stores today's full path, which 1.0.3 can still use after a rollback; reading is by name.
  await f.s.save(night(1, { voice: 'mine', recording: 'n1-1700.m4a', recordingSeconds: 30, scene: 'I am home. The lamp is warm.' }));
  assert.equal(parseNights(f.stored()!)[0].recording, 'n1-1700.m4a');
  assert.equal(JSON.parse(f.stored()!)[0].recording, today + 'n1-1700.m4a');
  await f.s.save(night(1, { voice: 'mine', recording: OLD_PATH, recordingSeconds: 30 }));
  assert.equal(JSON.parse(f.stored()!)[0].recording, today + 'n1-1700.m4a', 'never the old folder handed in');
  assert.deepEqual(f.removed, []);
});

/** The own-nights folder, failing the way a full phone does: a write empties the file first, a move removes the target first. */
async function phoneDisk() {
  const { createShelf } = await import('../src/ownNight/shelf');
  const disk = new Map<string, string>();
  const fail = { write: false, move: false };
  const shelf = createShelf({
    ensureFolder: () => undefined, excludeFolder: () => true,
    read: name => { const text = disk.get(name); if (text === '\ufffd') throw new Error('not text'); return text ?? null; },
    write: (name, text) => { if (fail.write) { disk.set(name, ''); throw new Error('disk full'); } disk.set(name, text); },
    move: (from, to) => { disk.delete(to); if (fail.move) throw new Error('disk full'); disk.set(to, disk.get(from)!); disk.delete(from); },
  });
  const s = createSavedNights(shelf.storage, async () => undefined);
  return { disk, fail, s, ids: async () => (await s.list())?.map(n => n.id).sort() ?? null };
}

test('a save that fails on a full phone keeps the nights already saved, and the next save works', async () => {
  const f = await phoneDisk();
  await f.s.save(night(1));
  f.fail.write = true;
  assert.deepEqual(await f.s.save(night(2)), { ok: false, reason: 'failed' });
  assert.deepEqual(await f.ids(), ['n1']);
  f.fail.write = false;
  assert.equal((await f.s.save(night(2))).ok, true);
  assert.deepEqual(await f.ids(), ['n1', 'n2']);
});

test('a move that removed the old list and then failed: the copy is read, and a later failed save does not lose it', async () => {
  const f = await phoneDisk();
  await f.s.save(night(1));
  f.fail.move = true;
  assert.equal((await f.s.save(night(2))).ok, false);
  f.fail.move = false;
  assert.deepEqual(await f.ids(), ['n1', 'n2'], 'the finished copy is the list');
  f.fail.write = true;
  assert.equal((await f.s.save(night(3))).ok, false);
  assert.deepEqual(await f.ids(), ['n1', 'n2']);
  f.fail.write = false;
  assert.equal((await f.s.save(night(3))).ok, true);
  assert.deepEqual(await f.ids(), ['n1', 'n2', 'n3']);
});

test('a damaged list is replaced by the finished copy beside it; a cut-off first copy is not a damaged list', async () => {
  const f = await phoneDisk();
  const { NIGHTS_FILE, NIGHTS_NEXT } = await import('../src/ownNight/shelf');
  for (const cut of ['[{"id":', '\ufffd']) {
    f.disk.set(NIGHTS_NEXT, cut);
    assert.deepEqual(await f.ids(), [], `no list yet, copy ${cut}`);
    f.disk.set(NIGHTS_FILE, '{half');
    assert.equal(await f.ids(), null, `damaged list, copy ${cut}`);
    f.disk.delete(NIGHTS_FILE);
  }
  f.disk.set(NIGHTS_NEXT, JSON.stringify([night(1)]));
  for (const damaged of ['{half', '', '\ufffd']) {
    f.disk.set(NIGHTS_FILE, damaged);
    assert.deepEqual(await f.ids(), ['n1'], JSON.stringify(damaged));
  }
});

test('delete everything is only for a list that cannot be read, and a failure to delete is reported', async () => {
  let removed = 0;
  const removeAll = async () => { removed += 1; };
  const readable = rows(JSON.stringify([night(1)]), [], false, { removeAll });
  assert.equal((await readable.s.clear()).ok, true);
  assert.equal(removed, 0, 'a list that reads is left alone');
  assert.equal((await rows('{half', [], false, { removeAll }).s.clear()).ok, true);
  assert.equal(removed, 1);
  assert.deepEqual(await rows('{half', [], false, { removeAll: async () => { throw new Error('disk'); } }).s.clear(), { ok: false, reason: 'failed' });
  assert.deepEqual(await rows('{half').s.clear(), { ok: false, reason: 'failed' }, 'no way to delete is not deleted');
});

test('a list that cannot be read is unknown, never empty: nothing is saved over it, deleted or swept', async () => {
  for (const [name, f] of [['not JSON', rows('{half', ['n1-1.m4a'])], ['empty text', rows('', ['n1-1.m4a'])], ['not a list', rows('{}', ['n1-1.m4a'])], ['read fails', rows('[]', ['n1-1.m4a'], true)]] as const) {
    const before = f.stored();
    assert.equal(await f.s.list(), null, name);
    assert.deepEqual(await f.s.save(night(2)), { ok: false, reason: 'failed' }, name);
    assert.deepEqual(await f.s.remove('n1'), { ok: false, reason: 'failed' }, name);
    await f.s.sweep();
    assert.equal(f.stored(), before, name);
    assert.deepEqual(f.removed, [], name);
  }
});

test('a row this version cannot read is written back untouched, and its recording is not swept', async () => {
  const odd = { id: 'z', scene: 'x', minutes: 999, recording: 'z-1.m4a' };
  const f = rows(JSON.stringify([night(1), odd]), ['z-1.m4a']);
  await f.s.save(night(2));
  await f.s.remove('n1');
  await f.s.sweep();
  assert.deepEqual(JSON.parse(f.stored()!).at(-1), odd);
  assert.deepEqual(f.removed, []);
});

test('the sweep removes only files no row names, and nothing when there is no list at all', async () => {
  const f = rows(JSON.stringify([night(1, { voice: 'mine', recording: OLD_PATH })]), ['n1-1700.m4a', 'gone-5.m4a']);
  await f.s.sweep();
  assert.deepEqual(f.removed, ['gone-5.m4a']);
  const none = rows(null, ['n1-1700.m4a']);
  await none.s.sweep();
  assert.deepEqual(none.removed, []);
});

test('a recording comes in and goes out over 0.3 seconds, never with a click', () => {
  assert.equal(CLIP_FADE_S, 0.3);
  assert.equal(fadeAt(0, 10), 0);
  assert.equal(fadeAt(0.15, 10), 0.5);
  assert.equal(fadeAt(5, 10), 1);
  assert.ok(fadeAt(9.85, 10) > 0.49 && fadeAt(9.85, 10) < 0.51);
  assert.equal(fadeAt(10.4, 10), 0);
  // A length the phone does not know yet: fades in only.
  assert.equal(fadeAt(5, 0), 1);
  assert.equal(fadeAt(5, NaN), 1);
});

test('her recordings take turns, oldest first, then round again, and one plays at a time', async () => {
  const events: string[] = [];
  const voice = (name: string): VoiceOutput => ({
    say: async volume => { events.push(`say:${name}:${volume}`); },
    stop: () => { events.push(`stop:${name}`); },
  });
  const turns = rotationVoice([voice('a'), voice('b')]);
  await turns.say(0.5);
  await turns.say(0.4);
  await turns.say(0.3);
  turns.stop();
  assert.deepEqual(events, ['say:a:0.5', 'stop:a', 'say:b:0.4', 'stop:b', 'say:a:0.3', 'stop:a']);
  await assert.rejects(rotationVoice([]).say(1), /RECORDING_MISSING/);
});
