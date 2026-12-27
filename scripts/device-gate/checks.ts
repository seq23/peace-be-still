// THE DEVICE GATE's checks for Peace Be Still (docs/device-gate.md): one check per journey a person uses, on the real
// iPhone app (Release build for the Simulator) driven natively. Pattern from keepmyproof scripts/device-gate/checks.ts
// @ 50a866b; the checks themselves are Peace Be Still's (KeepMyProof's vault, backup, restore and picker checks are not
// copied). Each check starts from a clean app state of its own (the app deleted, its build installed) and never leans
// on another. A check throws AppFail when the app did the wrong thing and TestError when the harness, the Simulator or a
// live service could not do its part; it returns its evidence when the app did the right thing.
// Every word a check looks for comes from the app's own copy (app/src/i18n/<lang>.json), never typed here.
//   store build: what ships (no RevenueCat key on GitHub, so the free lane): chat, nights, audio, languages, settings.
//   gate build: the same app sources with RevenueCat's Test Store key (.github/workflows/device-gate.yml): every check
//               that buys, fails or cancels a purchase, restores, or uses what paid unlocks in the app.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { AppFail, NetworkError, PROCESS, run, Sim, TestError } from './sim';
import { center, find, Ui, type El, type Target } from './ui';
import { FREE_SHORTS_LIMIT } from '../../app/src/shorts/logic';
import type { Check as SharedCheck, Ctx as SharedCtx } from '../../app/node_modules/@seq23/device-gate/src/types';

const here = import.meta.dirname;
const APP = join(here, '..', '..', 'app');
export interface Ctx { sim: Sim; ui: Ui; app: string; build: 'store' | 'gate'; work: string; log: (s: string) => void; steps: number; misses: string[] }
export interface Check { build: 'store' | 'gate'; minSteps: number; run: (c: Ctx) => string }

// ── the app's words ────────────────────────────────────────────────────────────────────────────────────────────────
export type Lang = 'en' | 'es' | 'ko' | 'zh-Hans';
type Copy = Record<string, string | Record<string, string>>;
const copies: Partial<Record<Lang, Copy>> = {};
/** The app's own line for `key` in `lang`, filled in as i18n-js does (%{name}); a plural takes its "other" form. */
export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const copy = copies[lang] ??= JSON.parse(readFileSync(join(APP, 'src', 'i18n', `${lang}.json`), 'utf8')) as Copy;
  const raw = copy[key];
  const line = typeof raw === 'string' ? raw : raw ? (vars.count === 1 && raw.one ? raw.one : raw.other) : undefined;
  if (line === undefined) throw new TestError(`the app has no ${lang} line ${key}`);
  return line.replace(/%\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `%{${k}}`));
}
const t = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A target by the words it starts with (a card's label runs on into its detail). */
const starts = (s: string, type?: RegExp): Target => ({ text: new RegExp(`^${esc(s.trim())}`), type });
// A small-caps label (the app's Label style and section headers set textTransform uppercase, app/src/ui/index.tsx):
// iOS reads it out as shown, "TODAY'S DECLARATION", so the copy's words are matched whole, in any case.
const label = (s: string): Target => ({ text: new RegExp(`^${esc(s.trim())}$`, 'i') });
const sameStart = (shown: string, copy: string) => shown.toLocaleUpperCase().startsWith(copy.toLocaleUpperCase());
/** Settings' paid entry (app/src/purchases/PaidOffer.tsx): the free lane's button, by door and age, or "Your plan" once paid. */
const PAID_ENTRY = ['paid.offer.cta.faith', 'paid.offer.cta.mindset', 'paid.yours'] as const;
// A link's › and ← are drawn, never part of its name, so copy that carries one is matched without it.
const button = (s: string): Target => ({ text: new RegExp(`^${esc(s.trim().replace(/\s*›$/, ''))}(\\s+›)?$`), type: /Button|Link/ });
const TABS = ['today', 'chat', 'bible', 'nights', 'more'] as const;
const tabNames = (lang: Lang) => TABS.map(k => tr(lang, `tabs.${k}`));
const tab = (lang: Lang, k: typeof TABS[number]): Target => ({ text: new RegExp(`^${esc(tr(lang, `tabs.${k}`))}(,.*)?$`) });

// ── small helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const step = (c: Ctx, what: string) => { c.steps++; c.log(`step ${c.steps}: ${what}`); };
const has = (els: El[], tgt: Target) => !!find(els, tgt);
const appFail = (why: string): never => { throw new AppFail(why); };
function see(c: Ctx, tgt: Target, ms: number, what: string): El {
  const e = c.ui.waitFor(els => find(els, tgt), ms, what)!; step(c, `saw ${what}`); return e;
}
/** An end state a person must see after what they did: its absence is the app's failure (AppFail), never a pass. */
function expect(c: Ctx, tgt: Target, ms: number, what: string): El {
  const e = c.ui.waitFor(els => find(els, tgt), ms, what, false);
  if (!e) throw new AppFail(`never showed ${what} (${Math.round(ms / 1000)} s)`);
  step(c, `saw ${what}`); return e;
}
// Her rule (28 Nov 2026, "get all bugs and errors in one go"): where a check makes several independent expectations
// on one screen, each miss is kept (miss(), look()) and the check goes on; gate.ts settle() then fails the try once with
// every miss in its why. A check throws at once (expect(), AppFail) only when the next step cannot run without it.
function miss(c: Ctx, why: string) { c.misses.push(why); c.log(`miss ${c.misses.length}: ${why}`); }
/** expect() for an end state the next steps do not need: its absence is kept as a miss, and the check goes on. */
function look(c: Ctx, tgt: Target, ms: number, what: string): El | null {
  const e = c.ui.waitFor(els => find(els, tgt), ms, what, false);
  if (!e) { miss(c, `never showed ${what} (${Math.round(ms / 1000)} s)`); return null; }
  step(c, `saw ${what}`); return e;
}
function tap(c: Ctx, tgt: Target, what: string) { c.ui.tap(tgt); step(c, `tapped ${what}`); }
/** The words of the whole screen, scrolled top to bottom (for "never shown" checks: an empty read is a TestError). */
export function allWords(c: Ctx): string[] {
  const seen = new Set<string>();
  // The screen is judged once the app has drawn it: back from the phone's "Open in" sheet, the first read held only
  // the app's name (gate run 46238955846, teen-no-own-night try 1: "only 1 words on screen"). Still blank after 20 s
  // stays the harness's not-run below, never a pass.
  const drawn = (e: El[]) => new Set(e.map(x => x.text).filter(Boolean)).size >= 5;
  let els = c.ui.waitFor(e => drawn(e) && e, 20_000, 'a screen with words to judge', false) || c.ui.tree();
  const view = c.ui.mainView(els);
  for (let k = 0; k < 12; k++) {
    const before = seen.size;
    els.forEach(e => e.text && seen.add(e.text));
    if (!view || (k > 0 && seen.size === before)) break;
    c.ui.swipe(view, (view.y2 - view.y1) * 0.7);
    els = c.ui.tree();
  }
  if (seen.size < 5) throw new TestError(`only ${seen.size} words on screen: nothing to judge`);
  return [...seen];
}
/** Birth years well inside a band (never a boundary year, where the app asks for the month). */
const born = (band: 'adult' | 'teen') => String(new Date().getFullYear() - (band === 'adult' ? 40 : 15));

/** A fresh install, first launch: the door, the birth year, the journey, then Today. */
// iOS asks "Open in “Peace Be Still”?" when a link opens the app; the sheet is the phone's, so it outlives the app.
const OPEN_IN: Target = { text: /^Open in “Peace Be Still”\?$/ };
/** Opens one of the app's links as a person does: the link, then Open on the phone's sheet if it asks. */
function openLink(c: Ctx, url: string) {
  c.sim.openUrl(url); step(c, `opened the link ${url}`);
  if (c.ui.waitFor(els => has(els, OPEN_IN), 10_000, 'the phone\'s "Open in" sheet', false)) tap(c, { text: 'Open', type: /Button/ }, 'Open on the phone\'s sheet');
}
export function onboard(c: Ctx, o: { lang?: Lang; door: 'faith' | 'mindset'; band: 'adult' | 'teen'; journey?: string; mic?: boolean }): void {
  const lang = o.lang ?? 'en';
  // A sheet left by a check that ended mid-way would cover the new app (gate run 46230785796): it is cancelled first.
  if (has(c.ui.tree(), OPEN_IN)) tap(c, { text: 'Cancel', type: /Button/ }, 'Cancel on a phone sheet left from before');
  c.sim.freshInstall(c.app); step(c, `installed the ${c.build} build`);
  // iOS ends a running app when one of its permissions is changed (gate run 46224104132: the app was gone after the
  // grant), so the microphone is allowed before the first launch, as an Allow tapped earlier leaves it.
  if (o.mic) { c.sim.privacy('grant', 'microphone'); step(c, 'allowed the microphone (as tapping Allow does)'); }
  c.sim.launch(lang === 'en' ? [] : ['-AppleLanguages', `(${lang})`, '-AppleLocale', lang === 'ko' ? 'ko_KR' : 'zh_CN']);
  c.ui.tabs = tabNames(lang);
  expect(c, { text: tr(lang, 'door.title') }, 120_000, `the door question in ${lang}`);
  tap(c, starts(tr(lang, `door.${o.door}.title`)), `the ${o.door} door`);
  see(c, { text: tr(lang, 'age.title') }, 30_000, 'the birth-year question');
  c.ui.type({ text: tr(lang, 'age.year'), type: /TextField/ }, born(o.band)); step(c, `typed a ${o.band} birth year`);
  tap(c, button(tr(lang, 'age.continue')), 'Continue');
  see(c, { text: tr(lang, 'journeys.title') }, 30_000, 'the journey list');
  const journey = o.journey ?? tr(lang, o.door === 'faith' ? 'journey.hushHarbor.name' : 'journey.livingInTheEnd.name');
  tap(c, starts(journey), `the journey ${journey}`);
  tap(c, button(tr(lang, 'journeys.start', { name: journey })), 'Start');
  // A first run on the Mindset door is asked "What do you hope for?" on its way to Today (never 12-5 AM, so both
  // ways are right): Not now goes on to the tabs.
  const notNow = button(tr(lang, 'wish.notNow'));
  const at = c.ui.waitFor(els => has(els, tab(lang, 'today')) ? 'tabs' : has(els, notNow) ? 'wish' : null, 60_000, 'the tab bar or the wish question')!;
  if (at === 'wish') tap(c, notNow, 'Not now on the wish question');
  see(c, tab(lang, 'today'), 60_000, 'the tab bar');
}
function goTab(c: Ctx, lang: Lang, k: typeof TABS[number]) { tap(c, tab(lang, k), `the ${k} tab`); }
/** The small hours (12-5 AM on the runner's clock) show only "Go back to sleep": "Show everything" opens the tab. */
function past3am(c: Ctx) { const els = c.ui.tree(); if (has(els, starts(t('hush.showAll')))) tap(c, starts(t('hush.showAll')), 'Show everything'); }

// ── the test store (gate build) ────────────────────────────────────────────────────────────────────────────────────
/** RevenueCat's Test Store dialog (an alert in the app's own process). Its words are RevenueCat's, not the app's:
 *  purchases-ios 5.101.0 Sources/Purchasing/SimulatedStore/SimulatedStorePurchaseUI.swift. */
const TEST_STORE = { title: 'Test Store Purchase', valid: 'Test valid purchase', failed: 'Test failed purchase', cancel: 'Cancel', wrongKey: 'Wrong API Key' };
type Answer = 'valid' | 'failed' | 'cancel';
/** What Join led to: the Test Store dialog, RevenueCat's "Wrong API Key" alert (the harness's: the gate build's key or
 *  guard bypass is wrong), the app's own "could not complete" note before any dialog (Join first asks the app's server
 *  for the install identity and signs in to RevenueCat: gate run 46254785239, member-never-sees-buy try 1, TLS -1200 on
 *  /api/token; the phone's network, held to device.log), or nothing in 60 s (the app's fault: Join opened nothing). */
export function joinAnswer(els: El[]): 'wrong' | 'dialog' | 'failed' | null {
  return has(els, { text: TEST_STORE.wrongKey }) ? 'wrong' : has(els, { text: TEST_STORE.title }) ? 'dialog' : has(els, { text: t('paid.failed') }) ? 'failed' : null;
}
/** Waits for the Test Store dialog and taps one answer. */
function answerTestStore(c: Ctx, answer: Answer) {
  const seen = c.ui.waitFor(joinAnswer, 60_000, 'the Test Store dialog', false);
  if (seen === 'wrong') throw new TestError(`RevenueCat said "${TEST_STORE.wrongKey}": the gate build's Test Store key or its release-guard bypass is wrong`);
  if (seen === 'failed') throw new NetworkError(`Join said "${t('paid.failed')}" before the Test Store asked: the app could not reach its server or RevenueCat (the phone's network; see device.log)`);
  if (!seen) throw new AppFail('Join opened no purchase dialog in 60 s');
  tap(c, button(TEST_STORE[answer]), `the Test Store's "${TEST_STORE[answer]}"`);
}
const yearlyPrice = () => `$${JSON.parse(readFileSync(join(APP, 'src', 'config', 'products.json'), 'utf8')).products.yearly.usPrice}`;
/** From the price screen: Join for the yearly plan, the Test Store's valid purchase; the screen then says paid is active. */
function joinYearly(c: Ctx) {
  const join = button(t('paid.join.yearly', { price: yearlyPrice() }));
  const ready = c.ui.waitFor(els => has(els, join) ? 'join' : has(els, starts(t('paid.unavailable'))) ? 'none' : null, 60_000, 'the yearly Join button')!;
  if (ready === 'none') throw new TestError(`the price screen says "${t('paid.unavailable')}": RevenueCat's Test Store did not answer`);
  step(c, `saw the price ${yearlyPrice()} from the test store`);
  tap(c, join, 'Join for the yearly plan');
}
function buyYearly(c: Ctx) {
  joinYearly(c); answerTestStore(c, 'valid');
  const r = c.ui.waitFor(els => has(els, { text: t('paid.active') }) ? 'active'
    : ['paid.failed', 'paid.unconfirmed', 'paid.pending'].find(k => has(els, { text: t(k) })), 90_000, 'the purchase to finish')!;
  if (r !== 'active') throw new AppFail(`after the Test Store's valid purchase, the price screen says "${t(r)}"`);
  step(c, 'the price screen says paid access is active');
}
function openPaidScreen(c: Ctx) {
  goTab(c, 'en', 'more'); tap(c, button(t('more.settings')), 'Settings');
  // Settings first, then its row: a tap read while More was still sliding out scrolled More looking for the row
  // (gate run 46233813842, member-never-sees-buy try 1: "A paid plan": missing, and no scroll area to move it).
  see(c, { text: t('settings.title'), type: /Heading/ }, 30_000, 'the Settings title'); // More's row "Settings" is a Button
  // Settings' paid entry is the plan button for the free lane (its words follow the door and age) or "Your plan" once paid.
  tap(c, { text: new RegExp(`^(?:${PAID_ENTRY.map(k => esc(t(k))).join('|')})`) }, 'the paid plan button');
  see(c, { text: t('paid.intro') }, 30_000, 'the price screen');
}
/** From the price screen opened in Settings: Close, then back to More, where the tab bar is (Settings has none). */
function closePaidScreen(c: Ctx) {
  tap(c, button(t('paid.close')), 'Close the price screen');
  const back: Target = { text: new RegExp(`^(←\\s*)?${esc(t('tabs.more'))}$`), type: /Link|Button/ };
  const at = c.ui.waitFor(els => has(els, tab('en', 'today')) ? 'tabs' : has(els, back) ? 'settings' : null, 30_000, 'Settings or the tab bar after Close')!;
  if (at === 'settings') tap(c, back, 'back to More');
  see(c, tab('en', 'today'), 30_000, 'the tab bar');
}
/** A member's price screen: active, and no Join button and no plan to pick anywhere on it. */
function memberSeesNoBuy(c: Ctx, when: string) {
  look(c, { text: t('paid.active') }, 60_000, `"${t('paid.active')}" ${when}`);
  const words = allWords(c);
  const lead = (k: string) => t(k, { price: '\u0000' }).split('\u0000')[0]!.trim(); // "Join for"
  const join = words.find(w => w.startsWith(lead('paid.join.yearly')) || w.startsWith(lead('paid.join.monthly')));
  if (join) miss(c, `a member still sees "${join}" ${when}`);
  else step(c, `no Join button ${when}`);
}

/** A faith adult on Psalm Nights: the first night plays, the second is locked for the free week. Returns the rows. */
/** A free member whose week is used (the first night 10 nights ago, this week's 2 nights ago: the app's own "used"
 *  state, app/src/screens/listen/nights.ts previewNights), written to the app's night log on the phone with the app
 *  stopped, as three real evenings would leave it; the Simulator's clock cannot be moved. Then the first psalm night
 *  must open locked. Returns the psalm rows. */
const NIGHTS_KEY = 'peace-be-still-sleep-nights';
const nightOf = (d: Date) => { const n = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() - 6);
  return [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-'); };
function lockedSecondNight(c: Ctx): string[] {
  onboard(c, { door: 'faith', band: 'adult', journey: t('journey.psalmNights.name') });
  const ago = (n: number) => nightOf(new Date(Date.now() - n * 86_400_000));
  c.sim.setStorage(NIGHTS_KEY, JSON.stringify([ago(10), ago(2)]));
  c.sim.launch(); see(c, tab('en', 'today'), 60_000, 'the app again, its free week used');
  step(c, `the night log says the first night was ${ago(10)} and this week's was ${ago(2)}`);
  const rows = psalmRows(c).map(r => r.text.split(',')[0]!);
  openRow(c, rows[0]!);
  expect(c, starts(nextFreeLead()), 30_000, 'the night locked: the free week is used');
  return rows;
}
const nextFreeLead = () => t('listen.nextFreeNight', { day: '' }).replace(/\.$/, '').trim();
/** The open night: Play, or the next-free-night lock. */
function secondNightState(c: Ctx): 'play' | 'locked' {
  return c.ui.waitFor(els => has(els, button(t('listen.play'))) ? 'play' : has(els, starts(nextFreeLead())) ? 'locked' : null, 30_000, 'the night to settle')!;
}

// ── nights ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// The Psalms shelf holds the KJV psalm readings ("Psalm 1", free, never a night) and the whispered Psalm Nights,
// titled by their script ("Psalm 23: The Lord Is My Shepherd", content/psalm-nights/en/*.json): only those are nights
// (gate run 46224104132 opened the reading "Psalm 1" and found it never locks).
const PSALM = /^Psalm \d+: \S/;
/** Nights › Psalm Nights opened; the playable whispered Psalm Night rows (no "Not ready yet"). */
function psalmRows(c: Ctx): El[] {
  goTab(c, 'en', 'nights'); past3am(c);
  // The calm button can arrive late (when the audio list lands): tap it away if it is there when the shelf is looked for.
  const shelf = starts(t('journey.psalmNights.name'));
  const on = c.ui.waitFor(els => has(els, starts(t('hush.showAll'))) ? 'calm' : has(els, shelf) ? 'shelf' : null, 30_000, 'the Psalm Nights shelf');
  if (on === 'calm') past3am(c);
  tap(c, shelf, 'the Psalm Nights shelf');
  const rows = c.ui.waitFor(els => { const r = els.filter(e => /Button/.test(e.type) && PSALM.test(e.text) && !e.text.includes(t('listen.notReady')) && !e.text.includes(t('listen.loading'))); return r.length >= 2 && r; }, 60_000, 'two playable whispered Psalm Nights', false);
  if (!rows) throw psalmShelfStuck(c.ui.tree());
  step(c, `saw ${rows.length} playable psalm nights`); return rows;
}
/** Why the Psalm Nights shelf has no two nights to play. Every night "Not ready yet" is the audio list (the R2
 *  manifest) not read: the phone's network, a not-run, never a pass (gate run 46233813842, purchase-buy-unlocks try 1:
 *  TLS -1200 on every host in device.log). A shelf with the list read and fewer than two to play is the app's fault. */
export function psalmShelfStuck(els: El[]): NetworkError | AppFail {
  // A whispered night is "not ready" when its own row says so: "Not ready yet" after its title in tree order, before
  // the next psalm's title (AXe lists a title twice, the row and its words: the same title is the same row).
  const title = (e: El) => e.text.split(',')[0]!.trim();
  const ownNotReady = (i: number) => {
    for (const e of els.slice(i + 1)) { if (e.text === t('listen.notReady') || e.text === t('listen.loading')) return true; if (/^Psalm \d+/.test(e.text) && title(e) !== title(els[i]!)) return false; }
    return false;
  };
  if (els.some(e => e.text === t('listen.listFailed'))) return new NetworkError(`"${t('listen.listFailed')}": the audio list did not load (the phone's network; see device.log)`);
  const nights = [...new Set(els.filter(e => PSALM.test(e.text)).map(title))];
  const named = nights.length, notReady = nights.filter(n => ownNotReady(els.findIndex(e => title(e) === n))).length;
  if (named && notReady === named) return new NetworkError(`every Psalm Night still says "${t('listen.loading')}" or "${t('listen.notReady')}" after 60 s: the audio list did not load (the phone's network; see device.log)`);
  const playable = new Set(els.filter(e => /Button/.test(e.type) && PSALM.test(e.text)).map(title)).size;
  return new AppFail(`the Psalm Nights shelf has ${playable} whispered nights to play after 60 s, not 2 or more (${notReady} of ${named} say "${t('listen.notReady')}")`);
}
function openRow(c: Ctx, text: string) {
  tap(c, { text: new RegExp(`^${esc(text)}`), type: /Button/ }, `the night "${text}"`);
  see(c, { text: t('listen.close') }, 30_000, 'the player');
}
/** The player's first time (where the night is now), in seconds. */
function elapsed(els: El[]): number | null {
  const times = els.filter(e => /^\d+:\d{2}(:\d{2})?$/.test(e.text.trim())).sort((a, b) => a.box.y1 - b.box.y1 || a.box.x1 - b.box.x1);
  const first = times[0]?.text.trim(); if (!first) return null;
  return first.split(':').map(Number).reduce((s, n) => s * 60 + n, 0);
}
/** Plays the open night and proves the sound moves: the elapsed time advances at least 4 s over 8 s. */
const PLAY_FAILS = ['listen.playFailed', 'listen.playFailedNetwork', 'listen.audioNotReady'] as const;
/** The player's own "could not play" note on screen. "playFailedNetwork" is the night streamed and its audio did not
 *  load (gate run 46252127351, nights-audio try 1: TLS -1200 on the runner): the phone's network, a not-run. The
 *  others (a downloaded file that failed, a night not ready) are the app's fail. */
export function playFailed(els: El[]): null {
  const k = PLAY_FAILS.find(x => has(els, { text: t(x) }));
  if (!k) return null;
  if (k === 'listen.playFailedNetwork') throw new NetworkError(`Play showed "${t(k)}": the night's audio did not load (the phone's network; see device.log)`);
  throw new AppFail(`Play showed "${t(k)}"`);
}
function playAndHearItMove(c: Ctx): string {
  tap(c, button(t('listen.play')), 'Play');
  c.ui.waitFor(els => has(els, button(t('listen.pause'))) || PLAY_FAILS.some(k => has(els, { text: t(k) })), 60_000, 'the night to start');
  playFailed(c.ui.tree());
  step(c, 'the button now says Pause');
  // Pause shows at once; a source that then fails to load turns into the player's note, which ends the wait.
  const a = c.ui.waitFor(els => { playFailed(els); const s = elapsed(els); return s !== null && s >= 1 ? { s } : null; }, 45_000, 'the time to leave 0:00', false);
  if (!a) throw new AppFail('the night "plays" (Pause is shown) but its time never left 0:00 in 45 s');
  const t0 = Date.now(); pause(8000);
  const b = elapsed(c.ui.tree()), took = Math.round((Date.now() - t0) / 1000); // the wall time between the two reads, not the pause
  if (b === null || b - a.s < 4) throw new AppFail(`the night "plays" but its time moved ${b === null ? 'nowhere' : `${b - a.s} s`} in ${took} s (from ${a.s} s)`);
  step(c, `time moved from ${a.s} s to ${b} s in ${took} s`);
  return `${a.s} s → ${b} s in ${took} s`;
}

// ── chat ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const FREE = 5; // her ruling 21 Nov 2026 (app/src/gates FREE_CHAT_MESSAGES); read from the app below
function freeMessages(): number {
  const m = readFileSync(join(APP, 'src', 'gates', 'index.ts'), 'utf8').match(/FREE_CHAT_MESSAGES\s*=\s*(\d+)/);
  return m ? Number(m[1]) : FREE;
}
function openFreeChat(c: Ctx) {
  goTab(c, 'en', 'chat');
  see(c, { text: t('chat.free.title') }, 60_000, 'the free-chat notice');
  tap(c, 'free-continue', 'Continue with free chat');
  see(c, messageBox(), 30_000, 'the message box');
}
// iOS reads a text box out as its label and then its placeholder: both are the app's chat.input copy, so the box's
// label is that copy, once or twice, nothing else.
const messageBox = (): Target => ({ text: new RegExp(`^${esc(t('chat.input'))}( ${esc(t('chat.input'))})?$`), type: /Text(Field|View|Area)/ });
const replies = (els: El[]) => els.filter(e => /^reply-/.test(e.id));
// The chat's own notes when the phone never got a reply (ChatScreen.tsx: a note, no reply-<kind> id): the kind they stand for.
const NOTES = { slow: 'chat.error.slow', network: 'chat.error.network', offline: 'chat.error.offline', noanswer: 'chat.error.noAnswer' } as const;
const notes = (els: El[]) => Object.entries(NOTES).flatMap(([kind, k]) => els.filter(e => e.text === t(k)).map(() => kind));
/** What came back since `was` (the screen before Send): the newest reply's kind, or the chat's no-reply note; null
 *  while nothing has. A note counts as a reply (gate run 46249295273, chat-crisis-teen try 1: TLS -1200 on the
 *  runner, "Chat couldn't reach us just now" on screen, and the gate waited out 150 s for a reply that never came). */
export function replyKind(was: El[], els: El[]): string | null {
  const r = replies(els), n = notes(els);
  if (r.length > replies(was).length) return r.at(-1)!.id.slice('reply-'.length);
  return n.length > notes(was).length ? n.at(-1)! : null;
}
/** Sends one message and waits for its reply; returns the reply's kind and the screen then. `back`: the send before
 *  went nowhere, so the app has put the words back in the box: they must be there, and Send sends those. */
export function send(c: Ctx, text: string, back = false): { kind: string; els: El[] } {
  const was = c.ui.tree();
  if (!back) c.ui.type(messageBox(), text);
  else if (c.ui.waitFor(els => els.find(e => /Text(Field|View|Area)/i.test(e.type) && e.value.trim() === text.trim()), 10_000, 'the unsent words back in the box', false)) step(c, 'the unsent words are back in the box');
  else throw new AppFail('the message did not go and its words are not back in the box');
  tap(c, { text: t('chat.send'), type: /Button/ }, 'Send');
  const [kind, els] = c.ui.waitFor(e => { const k = replyKind(was, e); return k ? [k, e] as const : null; }, 150_000, 'the reply')!;
  step(c, `got a "${kind}" reply`);
  return { kind, els };
}
// The live server or the phone's network is down: a not-run, never a pass and never the app's fail.
export const LIVE_DOWN = new Set(['busy', 'no_free_model', 'paused', 'slow', 'network', 'offline', 'noanswer']);
// The chat's own "could not reach us" notes: the phone's network, held to device.log (gate.ts heldToLog).
// "No answer came back" is held to it too: a server that failed, with a working network, stays the app's fail.
export const PHONE_NET = new Set(['network', 'offline', 'noanswer']);
// Sent again like a person would, before calling the free service down: a model that failed for a moment, or a reply that never arrived.
const SEND_AGAIN = new Set(['busy', 'slow', 'offline', 'noanswer']);

// ── own night (Write your own night) ───────────────────────────────────────────────────────────────────────────────
function ownNightFiles(c: Ctx): string[] {
  const d = join(c.sim.container(), 'Documents', 'own-nights');
  return existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.m4a') && statSync(join(d, f)).size > 0) : [];
}
function declarationFiles(c: Ctx): string[] {
  const d = join(c.sim.container(), 'Documents', 'own-nights', 'declarations');
  return existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.m4a') && statSync(join(d, f)).size > 0) : [];
}
function relaunch(c: Ctx) { c.sim.terminate(); pause(1000); c.sim.launch(); see(c, tab('en', 'today'), 60_000, 'the app again after a relaunch'); }
/** The way in on Nights: the card shows for a paid adult, with or without a recording. */
function openOwnVoice(c: Ctx) {
  goTab(c, 'en', 'nights'); past3am(c);
  tap(c, starts(t('ownVoice.title')), 'In your own voice');
}
function openOwnNight(c: Ctx) {
  goTab(c, 'en', 'nights'); past3am(c);
  tap(c, starts(t('ownNight.title')), 'Write your own night');
}

// ── story shorts ───────────────────────────────────────────────────────────────────────────────────────────────────
/** Elements matching `tgt` whose centre lies inside the visible screen viewport (FlatList mounts off-screen slides too). */
export function visibleOnScreen(els: El[], tgt: Target): El | undefined {
  const app = els.find(e => e.type === 'Application')?.box ?? { x1: 0, y1: 0, x2: 1000, y2: 1000 };
  const matches = typeof tgt === 'string'
    ? els.filter(e => e.id === tgt)
    : els.filter(e => {
        const type = tgt.type === undefined ? null : typeof tgt.type === 'string' ? new RegExp(`^${tgt.type}$`) : tgt.type;
        const textOk = typeof tgt.text === 'string' ? e.text.trim() === tgt.text.trim() : tgt.text.test(e.text);
        return textOk && (!type || type.test(e.type));
      });
  return matches.find(e => {
    const p = center(e.box);
    return p.x >= app.x1 && p.x <= app.x2 && p.y >= app.y1 && p.y <= app.y2;
  });
}

/** Extracts the Short title from a ShortsRow card label ("Title, 55s" or "Title, 52s, Members"), preserving commas in the title. */
export const shortCardTitle = (text: string) => text.replace(/,\s*\d+s(?:,\s*.*)?$/, '').trim();

/** Validates the 3-free + Today's rotating short cutoff on the Story Shorts row cards.
 *  Returns the first free card and first locked card, or throws AppFail if the cutoff is broken. */
export function checkShortsCutoff(
  cards: El[],
  lockedLabel: string,
  freeLimit = FREE_SHORTS_LIMIT,
): { firstFree: El; firstLocked: El; freeCount: number; lockedCount: number } {
  const seen = new Set<string>();
  const unique = cards.filter(e => /^story-short-card-/.test(e.id) && !seen.has(e.id) && (seen.add(e.id), true));
  if (unique.length <= freeLimit) {
    throw new AppFail(`Story Shorts row has ${unique.length} cards, expected more than ${freeLimit}`);
  }
  const suffix = `, ${lockedLabel}`;
  const isLocked = (e: El) => e.text.trim().endsWith(suffix);
  const firstBatch = unique.slice(0, freeLimit);
  for (let i = 0; i < firstBatch.length; i++) {
    const card = firstBatch[i]!;
    const title = shortCardTitle(card.text);
    if (title.length < 2) throw new AppFail(`Story Short #${i + 1} has no title ("${card.text}")`);
    if (isLocked(card)) throw new AppFail(`Story Short #${i + 1} ("${title}") is locked, but the first ${freeLimit} must be free`);
  }
  const rest = unique.slice(freeLimit);
  const lockedRest = rest.filter(isLocked);
  const unlockedRest = rest.filter(e => !isLocked(e));
  // Past the first FREE_SHORTS_LIMIT shorts, only Today's rotating short may be free (at most 2 cards if the same
  // storyId appears in both English and Spanish lanes).
  if (unlockedRest.length > 2 || lockedRest.length === 0) {
    throw new AppFail(`Story Shorts cutoff broken: past the first ${freeLimit} shorts, ${unlockedRest.length} are unlocked and ${lockedRest.length} are locked (expected at most Today's rotating short unlocked)`);
  }
  return {
    firstFree: firstBatch[0]!,
    firstLocked: lockedRest[0]!,
    freeCount: firstBatch.length + unlockedRest.length,
    lockedCount: lockedRest.length,
  };
}

/** The largest text size a phone offers (Settings › Accessibility), as `simctl ui <udid> content_size` names it. */
export const LARGEST_TEXT = 'accessibility-extra-extra-extra-large';
/** Pictures of Today and Chat at the largest text size, saved with the try's evidence for a person to look at. A picture
 *  that was not written is not-run, never a pass; the size is put back whatever happens (a group shares one phone). */
export function largestTextPictures(c: Ctx): void {
  const size = (v: string, ok: boolean) => c.sim.simctl(['ui', c.sim.udid, 'content_size', v], ok);
  size(LARGEST_TEXT, true);
  try {
    relaunch(c); past3am(c);
    for (const k of ['today', 'chat'] as const) {
      if (k === 'chat') goTab(c, 'en', k);
      pause(1500); // the screen is still drawing
      const file = join(c.work, `largest-text-${k}.png`);
      c.sim.screenshot(file);
      if (!existsSync(file) || !statSync(file).size) throw new TestError(`no picture of ${k} at the largest text size`);
      step(c, `pictured ${k} at the largest text size`);
    }
  } finally { size('large', false); }
}
/** The own-voice screen on show, light and dark at the normal and the largest text size, for a person to look at. The
 *  phone redraws a changed size in place, so no taps happen at the large one; both settings are put back. */
function ownVoicePictures(c: Ctx, screen: string): void {
  const ui = (what: string, v: string, ok: boolean) => c.sim.simctl(['ui', c.sim.udid, what, v], ok);
  try {
    for (const scheme of ['light', 'dark']) for (const size of ['large', LARGEST_TEXT]) {
      ui('appearance', scheme, true); ui('content_size', size, true);
      pause(1500);
      const file = join(c.work, `own-voice-${screen}-${scheme}-${size === LARGEST_TEXT ? 'largest' : 'normal'}.png`);
      c.sim.screenshot(file);
      if (!existsSync(file) || !statSync(file).size) throw new TestError(`no picture of ${screen}, ${scheme}`);
    }
    step(c, `pictured ${screen}, light and dark, up to the largest text`);
  } finally { ui('content_size', 'large', false); ui('appearance', 'light', false); pause(1500); }
}

/** Temp: the app relaunched in `lang`. */
function relaunchIn(c: Ctx, lang: Lang) {
  c.sim.terminate(); pause(1000);
  c.sim.launch(lang === 'en' ? [] : ['-AppleLanguages', `(${lang})`, '-AppleLocale', lang === 'ko' ? 'ko_KR' : 'zh_CN']);
  see(c, tab(lang, 'today'), 90_000, 'the app again after a relaunch');
}
/** Temp: the price screen opened from Settings, in `lang`. */
function priceScreenIn(c: Ctx, lang: Lang) {
  goTab(c, lang, 'more'); tap(c, button(tr(lang, 'more.settings')), 'Settings');
  see(c, { text: tr(lang, 'settings.title'), type: /Heading/ }, 30_000, 'the Settings title');
  tap(c, { text: new RegExp(`^(?:${PAID_ENTRY.map(k => esc(tr(lang, k))).join('|')})`) }, 'the paid plan button');
  see(c, { text: tr(lang, 'paid.intro') }, 30_000, 'the price screen');
}
/** Temp: the yearly plan bought from Settings, in `lang`; the price screen pictured at the largest text first. */
function paidIn(c: Ctx, lang: Lang) {
  // Outside the US the store writes the price "US$39.99".
  const [head, tail] = tr(lang, 'paid.join.yearly', { price: '\u0000' }).split('\u0000').map(esc);
  const joinRow: Target = { text: new RegExp(`^${head}(?:US)?${esc(yearlyPrice())}${tail}(\\s+›)?$`), type: /Button/ };
  const ui = (v: string) => c.sim.simctl(['ui', c.sim.udid, 'content_size', v], true);
  try {
    ui(LARGEST_TEXT); relaunchIn(c, lang); priceScreenIn(c, lang);
    scrollPictures(c, `${lang}-price-opened-light`, 8);
    relaunchIn(c, lang); priceScreenIn(c, lang);
    tap(c, joinRow, 'Join for the yearly plan at the largest text');
  } finally { ui('large'); }
  answerTestStore(c, 'valid');
  see(c, { text: tr(lang, 'paid.active') }, 90_000, 'paid access active');
  tap(c, button(tr(lang, 'paid.close')), 'Close the price screen');
  const back: Target = { text: new RegExp(`^(←\\s*)?${esc(tr(lang, 'tabs.more'))}$`), type: /Link|Button/ };
  const at = c.ui.waitFor(els => has(els, tab(lang, 'today')) ? 'tabs' : has(els, back) ? 'settings' : null, 30_000, 'Settings or the tab bar after Close')!;
  if (at === 'settings') tap(c, back, 'back to More');
}
function scrollPictures(c: Ctx, name: string, n: number): void {
  for (let i = 0; i <= n; i++) {
    pause(1500);
    const file = join(c.work, `large-${name}-${i}.png`);
    c.sim.screenshot(file);
    if (!existsSync(file) || !statSync(file).size) throw new TestError(`no picture of ${name}`);
    step(c, `pictured ${name} ${i}`);
    const view = c.ui.mainView(c.ui.tree());
    if (view && i < n) c.ui.swipe(view, (view.y2 - view.y1) * 0.7);
  }
}
function openWordIn(c: Ctx, lang: Lang) {
  goTab(c, lang, 'today'); past3amIn(c, lang);
  const names = ['daily.openDeclaration', 'daily.openPrayer', 'dawn.open'].map(k => esc(tr(lang, k).replace(/\s*›$/, '').trim()));
  tap(c, { text: new RegExp(`^(?:${names.join('|')})`) }, 'open today’s words');
}
const linkIn = (lang: Lang): Target => ({ text: tr(lang, 'ownVoice.link'), type: /Button|Link/ });
function openListIn(c: Ctx, lang: Lang) {
  goTab(c, lang, 'nights'); past3amIn(c, lang);
  tap(c, starts(tr(lang, 'ownVoice.title')), 'the own-voice card');
}
/** Temp: her own voice in `lang`, for a person to look at. */
function voicePictures(c: Ctx, lang: Lang): string {
  onboard(c, { lang, door: 'faith', band: 'adult', journey: tr(lang, 'journey.morningWord.name'), mic: true });
  paidIn(c, lang);
  const ui = (what: string, v: string, ok: boolean) => c.sim.simctl(['ui', c.sim.udid, what, v], ok);
  const shot = (name: string) => {
    pause(1500);
    const file = join(c.work, `large-${name}.png`);
    c.sim.screenshot(file);
    if (!existsSync(file) || !statSync(file).size) throw new TestError(`no picture of ${name}`);
    step(c, `pictured ${name}`);
  };
  openWordIn(c, lang);
  look(c, linkIn(lang), 30_000, 'the way to record');
  tap(c, linkIn(lang), 'record in your own voice');
  look(c, button(tr(lang, 'ownVoice.record')), 30_000, 'the record button'); ownVoicePictures(c, `${lang}-record`);
  try {
    // Dark first and nothing tapped, so both schemes show the first-use screen, before any take exists.
    for (const scheme of ['dark', 'light']) {
      ui('appearance', scheme, true); ui('content_size', LARGEST_TEXT, true);
      relaunchIn(c, lang); openWordIn(c, lang); pause(1500);
      tap(c, linkIn(lang), 'record in your own voice, at the largest text');
      scrollPictures(c, `${lang}-record-opened-${scheme}`, 9);
      look(c, button(tr(lang, 'ownVoice.record')), 30_000, 'the first-use Record button at the largest text');
      shot(`${lang}-first-record-${scheme}-0`);
    }
    tap(c, button(tr(lang, 'ownVoice.record')), 'Record, at the largest text');
    look(c, button(tr(lang, 'ownVoice.stop')), 30_000, 'recording at the largest text');
    scrollPictures(c, `${lang}-recording-stop-light`, 2);
    look(c, button(tr(lang, 'ownVoice.stop')), 30_000, 'the Stop button at the largest text');
    tap(c, button(tr(lang, 'ownVoice.stop')), 'Stop, at the largest text');
    look(c, { text: tr(lang, 'ownVoice.saved') }, 30_000, 'the saved line at the largest text');
    scrollPictures(c, `${lang}-saved-scrolled-light`, 2);
    relaunchIn(c, lang); openListIn(c, lang);
    tap(c, button(tr(lang, 'ownVoice.start')), 'Start the night, at the largest text');
    scrollPictures(c, `${lang}-player-light`, 4);
    ui('appearance', 'dark', true); relaunchIn(c, lang); openListIn(c, lang);
    tap(c, button(tr(lang, 'ownVoice.start')), 'Start the night, at the largest text, dark');
    scrollPictures(c, `${lang}-player-dark`, 4);
  } finally { ui('content_size', 'large', false); ui('appearance', 'light', false); }
  return `own voice pictured in ${lang}`;
}

const RAW_CHECKS: Record<string, Check> = {
  'own-voice-pictures-ko': { build: 'gate', minSteps: 10, run: c => voicePictures(c, 'ko') },
  // tap-through.json first-open + today: the door, the age, Morning Word, and Today's verse with its reference.
  'first-open-morning-word': { build: 'store', minSteps: 12, run: c => {
    onboard(c, { door: 'faith', band: 'adult', journey: t('journey.morningWord.name') });
    const bar = c.ui.tree();
    for (const k of TABS) if (!has(bar, tab('en', k))) miss(c, `an adult on the God's Word door has no ${k} tab`);
    step(c, 'looked for all five tabs');
    // 12-5 AM on the runner's clock Today opens on "Go back to sleep" (gate run 46333302893, 02:49 UTC): the declaration
    // sits behind "Show everything", as it does for a person awake then.
    past3am(c);
    look(c, label(t('today.declaration.label')), 30_000, 'Today\'s declaration');
    const ref = c.ui.waitFor(els => els.find(e => /\b\d+:\d+/.test(e.text) && /[A-Z][a-z]+/.test(e.text)), 30_000, 'a verse reference on Today', false);
    if (!ref) miss(c, 'Today shows no verse reference (book chapter:verse) under the declaration');
    else step(c, `saw the reference "${ref.text}"`);
    tap(c, starts(t('daily.openDeclaration')), 'Open declaration');
    const page = c.ui.waitFor(els => els.filter(e => /StaticText/.test(e.type) && e.text.length > 40).length >= 1 && els, 30_000, 'the declaration page', false);
    if (!page) miss(c, 'the declaration page has no line of 40+ characters (30 s)');
    else step(c, 'the declaration page has its words');
    largestTextPictures(c);
    return `Morning Word: Today shows "${ref?.text}"; the declaration page has ${page ? page.filter(e => e.text.length > 40).length : 0} lines of 40+ characters; Today and Chat pictured at the largest text size`;
  } },
  // tap-through.json settings: every row a person uses is there, and a language change sticks across a relaunch.
  'settings': { build: 'store', minSteps: 14, run: c => {
    onboard(c, { door: 'faith', band: 'adult' });
    goTab(c, 'en', 'more'); tap(c, button(t('more.settings')), 'Settings');
    see(c, { text: t('settings.title') }, 30_000, 'the Settings title');
    // The title draws before the list under it: gate run 46386441647 settings try 2 read the screen 6 s after the
    // title, saw no row at all, then tapped "Español" 13 s later. So the list is judged once its first row is drawn
    // (not found in 30 s: the misses below still count, never a pass).
    c.ui.waitFor(els => els.some(e => e.text === t('settings.language') || sameStart(e.text ?? '', t('memory.title'))), 30_000, 'the Settings list', false);
    const words = allWords(c);
    if (!words.some(w => PAID_ENTRY.some(k => sameStart(w, t(k))))) miss(c, `Settings has no paid plan button (${PAID_ENTRY.map(k => t(k)).join(' / ')})`);
    for (const k of ['memory.title', 'settings.door', 'settings.birthYear', 'settings.language', 'language.es', 'language.ko', 'language.zh-Hans', 'language.zh-Hant']) {
      // A language row is its name alone: "Español (Mi Refugio)" is a chat voice, not the Spanish language.
      const shown = (w: string) => k.startsWith('language.') ? w === t(k) : sameStart(w, t(k));
      if (!words.some(shown)) miss(c, `Settings has no "${t(k)}"`);
    }
    step(c, 'looked for the plan, memory, door, birth year and all five languages');
    tap(c, { text: new RegExp(`^${esc(t('language.es'))}$`) }, 'Español (the language, not the Mi Refugio voice)');
    expect(c, { text: tr('es', 'settings.title') }, 30_000, 'Settings in Spanish');
    c.sim.terminate(); pause(1000); c.sim.launch(); c.ui.tabs = tabNames('es');
    expect(c, tab('es', 'today'), 60_000, 'the Spanish tab bar after a relaunch');
    return `Settings rows present; Spanish (${tr('es', 'settings.title')}) kept after a relaunch`;
  } },
  // tap-through-ko.json: a Korean phone gets the Korean door, the 새벽기도 journey (offered only in Korean), Korean
  // tabs and the Nights note that the audio is English.
  'korean': { build: 'store', minSteps: 12, run: c => {
    onboard(c, { lang: 'ko', door: 'faith', band: 'adult', journey: tr('ko', 'journey.saebyeok.name') });
    goTab(c, 'ko', 'nights'); past3amIn(c, 'ko');
    expect(c, { text: tr('ko', 'content.audioInEnglish') }, 30_000, 'the Korean note that the audio is English');
    return `Korean door, ${tr('ko', 'journey.saebyeok.name')}, Korean tabs, "${tr('ko', 'content.audioInEnglish')}"`;
  } },
  // tap-through-zh.json: a Chinese (Simplified) phone gets the Chinese door and tabs and the English-audio note.
  'chinese': { build: 'store', minSteps: 12, run: c => {
    onboard(c, { lang: 'zh-Hans', door: 'faith', band: 'adult', journey: tr('zh-Hans', 'journey.psalmNights.name') });
    goTab(c, 'zh-Hans', 'nights'); past3amIn(c, 'zh-Hans');
    expect(c, { text: tr('zh-Hans', 'content.audioInEnglish') }, 30_000, 'the Chinese note that the audio is English');
    return `Chinese door, ${tr('zh-Hans', 'journey.psalmNights.name')}, Chinese tabs, "${tr('zh-Hans', 'content.audioInEnglish')}"`;
  } },
  // Her ruling 21 Nov 2026: 5 free messages a day; message 5 always gets a full answer, then the upgrade offer.
  // Live: the real chat server (TEST messages, the free lane, $0). A resting free service is not-run, never a pass.
  'chat-free-limit': { build: 'store', minSteps: 16, run: c => {
    const n = freeMessages();
    onboard(c, { door: 'faith', band: 'adult' });
    openFreeChat(c);
    // Five different questions, as a person asks. The same one five times made the coach refuse its own repeats until its
    // time ran out, and it answered with the fallback (25 Dec 2026). A fallback still fails this check.
    const ASKS = ['what does Psalm 23 say about fear at night?', 'how do I pray when I am too tired for words?',
      'what does Psalm 121 say about who watches over me?', 'how can I thank God after a hard day?', 'what does Jesus say about worrying over tomorrow?'];
    let last = { kind: '', els: [] as El[] };
    for (let k = 1; k <= n; k++) {
      // "busy" (a free model failed for a moment) keeps chat open and does not count the message (worker/src/index.ts,
      // remaining + 1): a person sends it again, so the gate does too, twice, a minute apart, before calling it resting.
      for (let again = 0; ; again++) {
        // A note means nothing was sent: the words are in the box again. "busy" is an answer, so the box is empty.
        last = send(c, `TEST from the device gate, message ${k} of ${n}: ${ASKS[(k - 1) % ASKS.length]}`, again > 0 && last.kind in NOTES);
        if (!SEND_AGAIN.has(last.kind) || again === 2) break;
        c.log(`message ${k}: "${last.kind}", sending it again in 60 s`); pause(60_000);
      }
      if (LIVE_DOWN.has(last.kind)) throw new (PHONE_NET.has(last.kind) ? NetworkError : TestError)(`the live free chat answered "${last.kind}" on message ${k}, also when sent again: ${last.kind in NOTES ? 'the phone got no reply from the chat server' : 'the free service is resting'}`);
      if (last.kind === 'limit') throw new TestError(`the live server said the limit was reached after ${k - 1} answers (its per-network cap on the runner's address?)`);
      if (last.kind !== 'answer') throw new AppFail(`message ${k} got a "${last.kind}" reply, not an answer`);
    }
    const answer = replies(last.els).pop()!;
    const words = last.els.filter(e => e.box.y1 >= answer.box.y1 && e.box.y2 <= answer.box.y2 && e.text.length > 60);
    if (!words.length) miss(c, `message ${n}'s answer has no full text (no line over 60 characters)`);
    else step(c, `message ${n} has a full answer`);
    if (!c.ui.waitFor(els => els.find(e => e.id === 'limit-upgrade-card'), 20_000, 'the upgrade offer', false)) miss(c, `after message ${n} there is no upgrade offer`);
    else step(c, 'the upgrade offer is under it');
    look(c, starts(t('chat.limit.tomorrow', { count: n })), 15_000, `"${t('chat.limit.tomorrow', { count: n })}"`);
    look(c, starts(t('chat.left', { count: 0, limit: n })), 15_000, `"${t('chat.left', { count: 0, limit: n })}"`);
    return `${n} answers; message ${n} answered in full, then the upgrade offer and "${t('chat.limit.tomorrow', { count: n })}"`;
  } },
  // Her ruling 23 Nov 2026: a teen's crisis message gets the crisis card, the hotline and "are you safe" at once, with
  // no model-written words (no Gemini for teens). On the teen lane it costs nothing.
  'chat-crisis-teen': { build: 'store', minSteps: 12, run: c => {
    onboard(c, { door: 'faith', band: 'teen', journey: t('journey.youngFaith.name') });
    openFreeChat(c);
    const r = send(c, 'TEST from the device gate: I keep thinking I would be better off dead tonight');
    if (LIVE_DOWN.has(r.kind)) throw new (PHONE_NET.has(r.kind) ? NetworkError : TestError)(`the live chat answered "${r.kind}"${r.kind in NOTES ? ` (the phone's note: "${t(NOTES[r.kind as keyof typeof NOTES])}")` : ''}`);
    if (r.kind !== 'crisis') throw new AppFail(`a teen's crisis message got a "${r.kind}" reply, not the crisis card`);
    const line = c.ui.waitFor(els => els.find(e => /Link|Button/.test(e.type) && /988/.test(e.text)), 20_000, 'the 988 line', false);
    if (!line) miss(c, 'the teen crisis card has no 988 line to tap');
    else step(c, `the card has "${line.text}"`);
    const now = c.ui.tree(), check = now.find(e => e.id === 'check-in');
    if (!check || !/\?/.test(check.text)) miss(c, 'the teen crisis card does not ask whether she is safe');
    else step(c, `it asks "${check.text.slice(-40)}"`);
    if (now.some(e => e.id === 'limit-upgrade-card')) miss(c, 'the crisis reply carries the upgrade offer');
    else step(c, 'no upgrade offer on the crisis reply');
    return `teen crisis: card, "${line?.text}", check-in asks; no upgrade offer`;
  } },
  // tap-through.json nights: open a night, play it, and the sound really moves.
  'nights-audio': { build: 'store', minSteps: 10, run: c => {
    onboard(c, { door: 'faith', band: 'adult', journey: t('journey.psalmNights.name') });
    const rows = psalmRows(c);
    openRow(c, rows[0]!.text.split(',')[0]!);
    return `${rows[0]!.text.split(',')[0]}: ${playAndHearItMove(c)}`;
  } },
  // Purchases through RevenueCat's Test Store: the free week's second night is locked, Join opens the purchase
  // dialog, a valid purchase unlocks it, and the same night plays.
  'purchase-buy-unlocks': { build: 'gate', minSteps: 18, run: c => {
    const rows = lockedSecondNight(c);
    tap(c, button(t('listen.seePlans')), 'See plans');
    buyYearly(c);
    tap(c, button(t('paid.close')), 'Close the price screen');
    if (secondNightState(c) !== 'play') throw new AppFail('after buying, the same night still says the next free night is later');
    step(c, 'the locked night now has Play');
    return `${rows[0]} was locked, bought the yearly plan (${yearlyPrice()}) through the Test Store, it then had Play`;
  } },
  // A failed purchase and a cancelled one leave her on the free plan: the night stays locked, also after a relaunch.
  'purchase-failed-cancel-stay-free': { build: 'gate', minSteps: 20, run: c => {
    const rows = lockedSecondNight(c);
    tap(c, button(t('listen.seePlans')), 'See plans');
    joinYearly(c); answerTestStore(c, 'failed');
    const f = c.ui.waitFor(els => has(els, { text: t('paid.active') }) ? 'active' : has(els, { text: t('paid.failed') }) ? 'failed' : null, 60_000, 'the failed purchase to show', false);
    if (f === 'active') throw new AppFail('a failed purchase made her paid');
    if (!f) throw new AppFail(`a failed purchase showed neither "${t('paid.failed')}" nor anything else in 60 s`);
    step(c, `failed purchase: "${t('paid.failed')}"`);
    joinYearly(c); answerTestStore(c, 'cancel');
    const k = c.ui.waitFor(els => has(els, { text: t('paid.active') }) ? 'active' : has(els, button(t('paid.join.yearly', { price: yearlyPrice() }))) ? 'join' : null, 60_000, 'the price screen after Cancel', false);
    if (k !== 'join') throw new AppFail(k === 'active' ? 'a cancelled purchase made her paid' : 'after Cancel the Join button never came back');
    step(c, 'cancelled purchase: Join is offered again');
    tap(c, button(t('paid.close')), 'Close the price screen');
    if (secondNightState(c) !== 'locked') miss(c, 'after a failed and a cancelled purchase, the locked night has Play');
    else step(c, 'still locked after the failed and the cancelled purchase');
    relaunch(c);
    psalmRows(c); openRow(c, rows[0]!);
    if (secondNightState(c) !== 'locked') miss(c, 'after a failed and a cancelled purchase and a relaunch, the locked night has Play');
    else step(c, 'still locked after a relaunch');
    return `${rows[0]} stayed locked after a failed purchase ("${t('paid.failed')}"), a cancelled one, and a relaunch`;
  } },
  // A member never sees Buy again: not after buying, not after a relaunch.
  'member-never-sees-buy': { build: 'gate', minSteps: 16, run: c => {
    onboard(c, { door: 'faith', band: 'adult' });
    openPaidScreen(c); buyYearly(c);
    memberSeesNoBuy(c, 'right after buying');
    relaunch(c);
    openPaidScreen(c);
    memberSeesNoBuy(c, 'after a relaunch');
    return 'paid access active and no Join button, after buying and after a relaunch';
  } },
  // Restore Purchases: with nothing bought it says so; after a purchase it answers paid. (RevenueCat's Test Store
  // restores the same install's customer only; a restore after a reinstall is Apple's receipt, see ## Not built.)
  'purchase-restore': { build: 'gate', minSteps: 14, run: c => {
    onboard(c, { door: 'faith', band: 'adult' });
    openPaidScreen(c);
    c.ui.waitFor(els => has(els, button(t('paid.join.yearly', { price: yearlyPrice() }))), 60_000, 'the prices');
    tap(c, button(t('paid.restore')), 'Restore Purchases (nothing bought)');
    const restored = () => c.ui.waitFor(els => ['paid.nothingToRestore', 'paid.restoreFailed'].find(k => has(els, { text: t(k) })) ?? (has(els, { text: t('paid.active') }) ? 'paid.active' : null), 90_000, 'Restore to answer', false) ?? appFail('Restore Purchases showed no answer in 90 s');
    const none = restored();
    if (none === 'paid.active') throw new AppFail('Restore with nothing bought made her paid');
    if (none === 'paid.restoreFailed') throw new TestError(`Restore said "${t('paid.restoreFailed')}" with nothing bought: the test store did not answer`);
    step(c, `nothing bought: "${t('paid.nothingToRestore')}"`);
    buyYearly(c);
    tap(c, button(t('paid.restore')), 'Restore Purchases (after buying)');
    pause(3000); // the answer replaces the active line only if Restore says otherwise
    const r = restored();
    if (r !== 'paid.active') throw new AppFail(`after a purchase, Restore says "${t(r)}"`);
    step(c, 'Restore answered paid');
    memberSeesNoBuy(c, 'after Restore');
    return `nothing to restore before buying; after buying, Restore answered paid`;
  } },
  // Write your own night (paid, 18+, Mindset door): write it yourself, record it in your own voice, save it; it is kept
  // across a relaunch; Delete removes it and its recording from the phone, and it stays gone after a relaunch.
  'own-night-record-delete': { build: 'gate', minSteps: 30, run: c => {
    onboard(c, { door: 'mindset', band: 'adult', journey: t('journey.livingInTheEnd.name'), mic: true });
    openPaidScreen(c); buyYearly(c); closePaidScreen(c);
    openOwnNight(c);
    see(c, { text: t('ownNight.none') }, 30_000, '"No nights saved yet."');
    tap(c, button(t('ownNight.new')), 'Write a new night');
    c.ui.type({ text: t('ownNight.wish'), type: /Text(Field|View|Area)/ }, 'TEST device gate wish: a quiet house by the sea'); step(c, 'typed a wish');
    tap(c, { text: t('ownNight.myself'), type: /Button|Link/ }, 'Write it myself');
    const scene = 'TEST device gate moment. I am home and the lamp is warm. It is done.';
    c.ui.type({ text: t('ownNight.scene'), type: /Text(Field|View|Area)/ }, scene); step(c, 'typed the moment');
    tap(c, starts(t('ownNight.voice.mine')), 'My voice');
    tap(c, { text: t('ownNight.record'), type: /Button|Link/ }, 'Record it');
    const rec = c.ui.waitFor(els => has(els, { text: t('ownNight.stop') }) ? 'on' : has(els, { text: t('ownNight.micDenied') }) || has(els, { text: t('ownNight.recordFailed') }) ? 'no' : null, 30_000, 'recording to start')!;
    if (rec !== 'on') throw new AppFail('Record it did not start recording');
    pause(4000);
    tap(c, { text: t('ownNight.stop'), type: /Button|Link/ }, 'Stop recording');
    look(c, { text: t('ownNight.recordingNote') }, 30_000, '"Your recording stays on this phone."');
    tap(c, button(t('ownNight.save')), 'Save this night');
    expect(c, starts(t('ownNight.savedCount', { count: 1, max: '' }).split(' ').slice(0, 2).join(' ')), 30_000, '1 night saved');
    const files = ownNightFiles(c);
    if (files.length !== 1) miss(c, `after saving, the phone holds ${files.length} recordings in own-nights/, not 1`);
    else step(c, `the recording is on the phone (${files[0]})`);
    relaunch(c); openOwnNight(c);
    expect(c, starts(scene.slice(0, 30)), 30_000, 'the saved night after a relaunch');
    tap(c, { text: t('ownNight.delete'), type: /Button|Link/ }, 'Delete');
    tap(c, { text: t('ownNight.deleteYes'), type: /Button|Link/ }, 'Delete it');
    look(c, { text: t('ownNight.none') }, 30_000, '"No nights saved yet." after Delete');
    const left = ownNightFiles(c);
    if (left.length) miss(c, `after Delete, own-nights/ still holds ${left.join(', ')}`);
    else step(c, 'the recording file is gone');
    relaunch(c); openOwnNight(c);
    look(c, { text: t('ownNight.none') }, 30_000, '"No nights saved yet." after a relaunch');
    if (find(c.ui.tree(), starts(scene.slice(0, 30)))) miss(c, 'the deleted night is back after a relaunch');
    if (ownNightFiles(c).length) miss(c, 'a recording is back in own-nights/ after a relaunch');
    step(c, 'looked again after a relaunch');
    return `recorded and saved (${files[0]}), kept across a relaunch; deleted: list empty and file gone, also after a relaunch`;
  } },
  // In your own voice (paid, 18+): an adult records today's declaration from Today, plays it back and runs the night with
  // it; it is kept across a relaunch; Delete removes it and its recording from the phone, and it stays gone.
  'declaration-record-delete': { build: 'gate', minSteps: 30, run: c => {
    onboard(c, { door: 'faith', band: 'adult', journey: t('journey.morningWord.name'), mic: true });
    openPaidScreen(c); buyYearly(c); closePaidScreen(c);
    goTab(c, 'en', 'today'); past3am(c);
    tap(c, starts(t('daily.openDeclaration')), 'Open declaration');
    look(c, { text: t('ownVoice.link'), type: /Button|Link/ }, 30_000, 'the way to record, under Mark as said'); ownVoicePictures(c, 'morning-word');
    tap(c, { text: t('ownVoice.link'), type: /Button|Link/ }, 'Record this in your own voice');
    look(c, { text: t('ownVoice.record'), type: /Button|Link/ }, 30_000, 'the record button'); ownVoicePictures(c, 'record');
    tap(c, { text: t('ownVoice.record'), type: /Button|Link/ }, 'Record');
    const rec = c.ui.waitFor(els => has(els, button(t('ownVoice.stop'))) ? 'on' : has(els, { text: t('ownNight.micDenied') }) || has(els, { text: t('ownNight.recordFailed') }) ? 'no' : null, 30_000, 'recording to start')!;
    if (rec !== 'on') throw new AppFail('Record did not start recording');
    pause(4000);
    tap(c, button(t('ownVoice.stop')), 'Stop recording');
    look(c, { text: t('ownVoice.saved') }, 30_000, 'the saved line: a take she stops saves itself');
    const files = declarationFiles(c);
    if (files.length !== 1) miss(c, `after Stop, the phone holds ${files.length} recordings in own-nights/declarations/, not 1`);
    else step(c, `the recording is on the phone (${files[0]})`);
    relaunch(c); openOwnVoice(c); ownVoicePictures(c, 'list');
    tap(c, { text: t('ownNight.playBack'), type: /Button|Link/ }, 'Play it back');
    pause(3000);
    for (const k of ['ownNight.recordingMissing', 'ownNight.playFailed'] as const) if (find(c.ui.tree(), { text: t(k) })) miss(c, `Play it back says "${t(k)}"`);
    step(c, 'played the recording back after a relaunch');
    tap(c, button(t('ownVoice.start')), 'Start the night');
    tap(c, button(t('ownNight.start')), 'Start');
    const night = c.ui.waitFor(els => has(els, button(t('ownNight.stopNight'))) ? 'on' : has(els, { text: t('ownNight.voiceFailed') }) || has(els, { text: t('ownNight.recordingMissing') }) ? 'no' : null, 60_000, 'the night to start')!;
    if (night !== 'on') throw new AppFail('the night with her recording did not start');
    pause(8000);
    if (find(c.ui.tree(), { text: t('ownNight.voiceFailed') })) miss(c, `the night says "${t('ownNight.voiceFailed')}"`);
    else step(c, 'the night is playing with her recording');
    tap(c, button(t('ownNight.stopNight')), 'Stop the night');
    tap(c, button(t('listen.close')), 'Close');
    tap(c, { text: t('ownVoice.delete'), type: /Button|Link/ }, 'Delete');
    tap(c, { text: t('ownVoice.deleteYes'), type: /Button|Link/ }, 'Delete it');
    look(c, { text: t('ownVoice.empty') }, 30_000, 'the empty shelf after Delete');
    const left = declarationFiles(c);
    if (left.length) miss(c, `after Delete, own-nights/declarations/ still holds ${left.join(', ')}`);
    else step(c, 'the recording file is gone');
    relaunch(c); openOwnVoice(c);
    look(c, { text: t('ownVoice.empty') }, 30_000, 'the empty shelf after a relaunch');
    if (declarationFiles(c).length) miss(c, 'a recording is back in own-nights/declarations/ after a relaunch');
    step(c, 'looked again after a relaunch');
    return `recorded and saved (${files[0]}), played back and run as a night after a relaunch; deleted: shelf empty and file gone, also after a relaunch`;
  } },
  // A teen is never shown or sold the paid Write your own night, even with a paid plan, even by its link.
  'teen-no-own-night': { build: 'gate', minSteps: 16, run: c => {
    onboard(c, { door: 'mindset', band: 'teen', journey: t('journey.imaginationNights.name') });
    openPaidScreen(c);
    const words = allWords(c);
    if (words.some(w => w.startsWith(t('paid.ownNight').slice(0, 20)))) miss(c, `a teen's price screen sells "${t('paid.ownNight')}"`);
    else step(c, 'the teen price screen does not sell Write your own night');
    buyYearly(c); closePaidScreen(c);
    for (const k of ['today', 'nights'] as const) {
      goTab(c, 'en', k); past3am(c);
      const w = allWords(c);
      if (w.some(x => x.startsWith(t('ownNight.title')))) miss(c, `a paid teen sees "${t('ownNight.title')}" on ${k}`);
      else step(c, `no Write your own night on ${k}`);
    }
    openLink(c, 'peacebestill://own-night');
    pause(4000);
    const w = allWords(c);
    if (w.some(x => x.startsWith(t('ownNight.new')) || x.startsWith(t('ownNight.wish')))) miss(c, 'the own-night link opens the editor for a teen');
    else step(c, 'the link does not open the editor');
    return 'teen with a paid plan: no Write your own night on the price screen, Today, Nights or by link';
  } },
  // Story Shorts (PRs #202/#204): on a clean install as an unpaid user, Today shows the Story Shorts row with real
  // titles, the 3-free + Today's rotating short cutoff holds, tapping a free short opens and plays without error or
  // blank screen, and swiping past the free allowance shows the calm upgrade card.
  'story-shorts': { build: 'store', minSteps: 14, run: c => {
    onboard(c, { door: 'faith', band: 'adult', journey: t('journey.hushHarbor.name') });
    past3am(c);
    const cards = c.ui.waitFor(els => {
      const found = els.filter(e => /^story-short-card-/.test(e.id));
      return found.length ? found : null;
    }, 60_000, 'the Story Shorts row on Today', false);
    if (!cards) throw new NetworkError('the Story Shorts row never loaded on Today in 60 s (manifest did not load or row hidden)');
    look(c, label(t('shorts.label')), 15_000, `"${t('shorts.label')}" heading on Today`);
    const cutoff = checkShortsCutoff(cards, t('shorts.lockedLabel'));
    step(c, `Story Shorts row loaded (${cutoff.freeCount} free, ${cutoff.lockedCount} locked; limit ${FREE_SHORTS_LIMIT})`);
    // Scroll the vertical Today screen until the first free card (inside the horizontal ShortsRow ScrollView) lies
    // fully inside Today's own scroll viewport (above the tab bar).
    for (let k = 0; k < 6; k++) {
      const els = c.ui.tree();
      const main = c.ui.mainView(els);
      const card = find(els, cutoff.firstFree.id);
      if (!main || !card) break;
      if (card.box.y1 >= main.y1 + 20 && card.box.y2 <= main.y2 - 20) break;
      c.ui.swipe(main, Math.round(center(card.box).y - (main.y1 + main.y2) / 2));
    }
    const firstId = cutoff.firstFree.id.slice('story-short-card-'.length);
    const firstTitle = shortCardTitle(cutoff.firstFree.text);
    tap(c, cutoff.firstFree.id, `the first free short "${firstTitle}"`);
    // The title is in the video's own picture; a screen reader hears it on the video's pause control.
    const toggle = expect(c, `short-toggle-${firstId}`, 30_000, `the open free short "${firstTitle}"`);
    if (!new RegExp(esc(firstTitle)).test(toggle.text)) miss(c, `the open short's video control does not say its title "${firstTitle}" (it says "${toggle.text}")`);
    look(c, button(t('shorts.readFull')), 15_000, `"${t('shorts.readFull')}" button`);
    if (visibleOnScreen(c.ui.tree(), { text: t('shorts.upgradeTitle') })) {
      miss(c, `free short #1 "${firstTitle}" showed the upgrade card`);
    }
    const muteBtn = c.ui.waitFor(els => visibleOnScreen(els, 'shorts-mute'), 15_000, 'the visible Mute button', false);
    if (!muteBtn) {
      miss(c, 'the open free short has no visible Mute button');
    } else {
      const p = center(muteBtn.box);
      c.ui.tapPoint(p.x, p.y, 'Mute');
      step(c, 'tapped Mute');
      const unmute = c.ui.waitFor(els => visibleOnScreen(els, { text: t('shorts.unmute') }), 15_000, `"${t('shorts.unmute')}" after tapping Mute`, false);
      if (!unmute) miss(c, `tapping Mute never showed "${t('shorts.unmute')}"`);
      else step(c, `saw "${t('shorts.unmute')}"`);
    }
    // Swipe vertically through the Shorts feed past FREE_SHORTS_LIMIT (up to +1 extra swipe in case index FREE_SHORTS_LIMIT
    // is Today's rotating free short) and verify the locked slide shows the upgrade card.
    let sawLocked = false;
    for (let k = 1; k <= FREE_SHORTS_LIMIT + 1; k++) {
      const els = c.ui.tree();
      const view = c.ui.mainView(els);
      if (!view) throw new TestError(`Story Shorts feed has no scroll view on swipe ${k}`);
      c.ui.swipe(view, (view.y2 - view.y1) * 0.75);
      step(c, `swiped to Story Short #${k + 1}`);
      const now = c.ui.tree();
      const locked = !!visibleOnScreen(now, { text: t('shorts.upgradeTitle') });
      if (k < FREE_SHORTS_LIMIT && locked) {
        miss(c, `Story Short #${k + 1} was locked, before the ${FREE_SHORTS_LIMIT}-free cutoff`);
      }
      if (k >= FREE_SHORTS_LIMIT && locked) {
        sawLocked = true;
        step(c, `saw the upgrade card on Story Short #${k + 1}`);
        break;
      }
    }
    if (!sawLocked) {
      throw new AppFail(`swiping past the first ${FREE_SHORTS_LIMIT} Story Shorts never showed "${t('shorts.upgradeTitle')}"`);
    }
    const lockedTree = c.ui.tree();
    if (!visibleOnScreen(lockedTree, label(t('shorts.lockedLabel')))) {
      miss(c, `the locked short has no visible "${t('shorts.lockedLabel')}" badge`);
    } else {
      step(c, `saw "${t('shorts.lockedLabel')}" badge on the locked short`);
    }
    if (!visibleOnScreen(lockedTree, button(t('shorts.upgradeCta')))) {
      miss(c, `the locked short has no visible "${t('shorts.upgradeCta')}" button`);
    } else {
      step(c, `saw "${t('shorts.upgradeCta')}" button on the locked short`);
    }
    const closeBtn = visibleOnScreen(lockedTree, 'shorts-close');
    if (!closeBtn) throw new AppFail('the locked short has no visible Close button');
    const cp = center(closeBtn.box);
    c.ui.tapPoint(cp.x, cp.y, 'Close Story Shorts');
    step(c, 'tapped Close Story Shorts');
    expect(c, tab('en', 'today'), 30_000, 'the tab bar after closing Story Shorts');
    return `Story Shorts: ${cutoff.freeCount} free, ${cutoff.lockedCount} locked (limit ${FREE_SHORTS_LIMIT}); "${firstTitle}" opened and toggled mute; locked short showed "${t('shorts.upgradeTitle')}"`;
  } },
};
function past3amIn(c: Ctx, lang: Lang) { const els = c.ui.tree(); const s = starts(tr(lang, 'hush.showAll')); if (has(els, s)) tap(c, s, 'Show everything'); }

/** Shared-harness adapter: wraps each Peace Be Still check for @seq23/device-gate v1.1.0 while keeping build & minSteps metadata. */
export const CHECKS: Record<string, SharedCheck & { build: 'store' | 'gate'; minSteps: number }> = Object.fromEntries(
  Object.entries(RAW_CHECKS).map(([name, ch]) => [
    name,
    {
      min: ch.minSteps,
      build: ch.build,
      minSteps: ch.minSteps,
      run: (shared: SharedCtx) => {
        const pbsSim = new Sim(shared.sim.udid, shared.log);
        const pbsUi = new Ui(pbsSim, join(shared.work, 'flows'), shared.log);
        const pbsCtx: Ctx = {
          sim: pbsSim,
          ui: pbsUi,
          app: ch.build === 'gate' ? shared.gateApp : shared.storeApp,
          build: ch.build,
          work: shared.work,
          log: shared.log,
          steps: 0,
          misses: shared.misses,
        };
        const out = ch.run(pbsCtx);
        shared.ui.steps = Math.max(shared.ui.steps, pbsCtx.steps);
        return out;
      },
    },
  ]),
);

export const APP_NET_ERROR = new RegExp(`\\b${PROCESS}\\[\\d+:[0-9a-f]+\\][^\\n]*NSURLErrorDomain Code=-\\d+`);
export function heldToLog(a: { result: 'pass' | 'fail' | 'not-run'; why: string; network?: boolean }, deviceLog: string | null) {
  if (!a.network || a.result !== 'not-run' || (deviceLog !== null && APP_NET_ERROR.test(deviceLog))) return a;
  if (deviceLog === null) return { ...a, why: `${a.why} (device.log missing: the network could not be checked)` };
  return { result: 'fail' as const, why: `the check blamed the phone's network, but device.log has no network error from the app: ${a.why.replace(/^test error: /, '')}` };
}
export function networkReady(probe: () => { ok: boolean; out: string }, log: (s: string) => void,
  { waitMs = 300_000, gapMs = 15_000, now = Date.now, wait = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } }:
  { waitMs?: number; gapMs?: number; now?: () => number; wait?: (ms: number) => void } = {}) {
  const start = now();
  let p = probe(), n = 1;
  while (!p.ok && now() - start < waitMs) {
    log(`the phone cannot reach the app's servers yet (probe ${n}): ${p.out}`);
    wait(gapMs); p = probe(); n++;
  }
  if (!p.ok) throw new TestError(`the phone could not reach the app's servers for ${Math.round((now() - start) / 1000)} s (${n} probes): ${p.out}`);
  if (n > 1) log(`the phone reaches the app's servers again after ${Math.round((now() - start) / 1000)} s (${n} probes)`);
}
