// Copied from: keepmyproof scripts/device-gate/ui.ts @ 50a866b
// THE DEVICE GATE's eyes and finger (scripts/device-gate/checks.ts), driven by AXe (github.com/cameroncooke/AXe): one
// short command per read, tap or type, about a second each (KeepMyProof replaced Maestro with it: 3-6 minutes per
// action there, keepmyproof gate run 46172617809).
// Peace Be Still has few test ids, so a target is found the way a person finds it: by the words it shows (its
// accessibility label, read from the app's own copy in app/src/i18n/<lang>.json, never typed into a check), or by its
// test id where the app has one. Every tap first reads the screen tree, makes the target's centre clear of the
// keyboard, the tab bar and its scroll view's edges (dismissing the keyboard or scrolling), checks it again, and taps
// that exact point. A target that cannot be made clear is a TestError (not-run), never an app failure.
import { mkdirSync, writeFileSync } from 'node:fs';
import { run, sleep, TestError, type Sim } from './sim';

export interface Box { x1: number; y1: number; x2: number; y2: number }
export interface El { id: string; text: string; type: string; box: Box; enabled: boolean; value: string; selected: boolean; view: Box | null }

export interface AxNode { AXUniqueId?: string | null; AXLabel?: string | null; AXValue?: string | null; title?: string | null; type?: string | null;
  role?: string | null; enabled?: boolean; traits?: unknown; frame?: { x: number; y: number; width: number; height: number }; children?: AxNode[] }
/** Every element with a size, in tree order (AXe's describe-ui: frames in points, testID = AXUniqueId). `view` is the
 *  box of the nearest scroll area holding it (null for the tab bar, alerts and the keyboard). */
export function elements(root: AxNode | AxNode[]): El[] {
  const out: El[] = [];
  const walk = (n: AxNode, view: Box | null) => {
    const f = n.frame, box = f && f.width > 0 && f.height > 0 ? { x1: Math.round(f.x), y1: Math.round(f.y), x2: Math.round(f.x + f.width), y2: Math.round(f.y + f.height) } : null;
    const type = n.type ?? n.role ?? '';
    if (box) out.push({ id: n.AXUniqueId || (/keyboard/i.test(`${type} ${n.role ?? ''}`) ? 'inputView' : ''), text: n.AXLabel || n.title || '', type, box,
      enabled: n.enabled !== false, value: n.AXValue ?? '', selected: /selected|checked/i.test(JSON.stringify(n.traits ?? '')) || n.AXValue === '1', view });
    const next = box && /ScrollArea|ScrollView/i.test(type) ? box : view;
    for (const c of n.children ?? []) walk(c, next);
  };
  for (const r of Array.isArray(root) ? root : [root]) walk(r, null);
  return out;
}
/** What a check looks for: a test id, or the words on screen (exact text, or a pattern), optionally of one AXe type. */
export type Target = string | { text: string | RegExp; type?: RegExp | string; nth?: number };
const said = (e: El, w: string | RegExp) => typeof w === 'string' ? e.text.trim() === w.trim() : w.test(e.text);
export function find(els: El[], t: Target): El | undefined {
  if (typeof t === 'string') return els.find(e => e.id === t);
  const type = t.type === undefined ? null : typeof t.type === 'string' ? new RegExp(`^${t.type}$`) : t.type;
  const hits = els.filter(e => said(e, t.text) && (!type || type.test(e.type)));
  // A label is often repeated by its inner text element: the outermost (first in tree order) is the one to tap.
  return hits[t.nth ?? 0];
}
export const name = (t: Target) => typeof t === 'string' ? `#${t}` : `"${String(t.text)}"${t.nth ? ` (#${t.nth + 1})` : ''}`;
export const center = (b: Box) => ({ x: Math.round((b.x1 + b.x2) / 2), y: Math.round((b.y1 + b.y2) / 2) });
export const within = (a: Box, b: Box) => a.x1 >= b.x1 - 1 && a.x2 <= b.x2 + 1 && a.y1 >= b.y1 - 1 && a.y2 <= b.y2 + 1;
const overlaps = (a: Box, b: Box) => Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 2 && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 2;
const KEYBOARD = new Set(['inputView', 'SystemInputAssistantView', 'UIKeyboardLayoutStar Preview']);
export function keyboard(els: El[]): Box | null {
  // A closed keyboard can stay in the tree just below the screen (gate run 46230785796: its assistant bar at y 874 on
  // an 874 pt screen): only a part that starts on the screen is the keyboard.
  const screen = els.find(e => e.type === 'Application')?.box.y2 ?? Infinity;
  const ks = els.filter(e => KEYBOARD.has(e.id) && e.box.y1 < screen - 1).map(e => e.box);
  return ks.length ? { x1: Math.min(...ks.map(b => b.x1)), y1: Math.min(...ks.map(b => b.y1)), x2: Math.max(...ks.map(b => b.x2)), y2: Math.max(...ks.map(b => b.y2)) } : null;
}
/** The tab bar: the buttons named as the app's tabs (Today, Chat, Bible, Nights, More in the phone's language) that sit
 *  in the bottom quarter of the screen, outside any scroll area. */
export function tabBar(els: El[], tabs: string[]): Box | null {
  const h = Math.max(...els.map(e => e.box.y2), 0);
  const bs = els.filter(e => !e.view && e.box.y1 > h * 0.75 && tabs.some(t => e.text === t || e.text.startsWith(`${t},`))).map(e => e.box);
  return bs.length ? { x1: 0, y1: Math.min(...bs.map(b => b.y1)) - 4, x2: Math.max(...bs.map(b => b.x2)), y2: Math.max(...bs.map(b => b.y2)) } : null;
}

export type Clear = { ok: true; x: number; y: number } | { ok: false; why: 'missing' | 'keyboard' | 'tabs' | 'above' | 'below'; target?: Box; view?: Box };
/** Can a tap at the target's centre reach it? Not when any part of it lies under the tab bar (unless it is a tab),
 *  under the keyboard, or outside the scroll area it lives in (keepmyproof gate run 46163383574: a centre just clear
 *  of a bar was still pressed through it). */
export function clear(els: El[], t: Target, tabs: string[] = []): Clear {
  const e = find(els, t);
  if (!e) return { ok: false, why: 'missing' };
  const c = center(e.box), kb = keyboard(els), bar = tabBar(els, tabs);
  if (kb && overlaps(e.box, kb)) return { ok: false, why: 'keyboard', target: e.box };
  if (!e.view && bar && within(e.box, bar)) return { ok: true, ...c }; // a tab itself
  if (bar && e.view && overlaps(e.box, bar)) return { ok: false, why: 'tabs', target: e.box };
  if (e.view && !within(e.box, e.view)) return { ok: false, why: c.y < (e.view.y1 + e.view.y2) / 2 ? 'above' : 'below', target: e.box, view: e.view };
  return { ok: true, ...c };
}

/** The words a try ends with when AXe cannot see the screen; gate.ts reboots the Simulator before the next try. */
export const BLIND = 'AXe saw nothing on screen';
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export class Ui {
  static blankMs = 20_000;
  /** The tab names in the language on screen (checks.ts sets them from the app's copy). */
  tabs: string[] = [];
  constructor(private sim: Sim, private dir: string, private log: (s: string) => void) { mkdirSync(dir, { recursive: true }); }
  /** The screen tree now (AXe's accessibility tree of the whole screen, system alerts and the keyboard included). */
  tree(): El[] {
    for (let k = 0; k < 3; k++) {
      const r = this.axe(['describe-ui']);
      const at = r.out.search(/[[{]/);
      if (r.status === 0 && at >= 0) { try { this.last = r.out.slice(at); return elements(JSON.parse(this.last)); } catch { /* retried */ } }
      this.log(`screen read failed (${r.status}): ${(r.err || r.out).trim().slice(-300)}`);
      pause(1000);
    }
    throw new TestError(`${BLIND}: AXe could not read the screen 3 times`);
  }
  private axe(args: string[]) { return run('axe', [...args, '--udid', this.sim.udid], { timeout: 60_000 }); }
  /** One AXe action. An AXe call that hung (killed at 60 s: gate run 46259503516, erase "Birth year" ETIMEDOUT) is made
   *  once more after a pause; any other failure, or a second hang, is the try's not-run. */
  private act(what: string, args: string[]) {
    let r = this.axe(args);
    if (r.timedOut) { this.log(`${what}: AXe hung for 60 s, once more`); pause(2000); r = this.axe(args); }
    if (r.status !== 0) throw new TestError(`${what} failed (${r.status}${r.timedOut ? ', AXe hung twice' : ''}): ${(r.err || r.out).trim().slice(-300)}`);
  }
  last = '';
  saveTree(file: string) { try { this.tree(); } catch { /* keep the last one read */ } writeFileSync(file, this.last || '{}'); }
  tapPoint(x: number, y: number, what = 'tap') { this.act(what, ['tap', '-x', String(x), '-y', String(y)]); this.settle(); }
  /** A finger-length touch at a point, for views drawn by another process (the App Store sheet, a system alert): they
   *  ignore AXe's simulator tap (keepmyproof gate runs 46194572011, 46197309987); this one rests 0.15 s before it lifts. */
  touchPoint(x: number, y: number, what = 'touch') { this.act(what, ['touch', '-x', String(x), '-y', String(y), '--down', '--up', '--delay', '0.15']); this.settle(); }
  private settle(ms = 700) { pause(ms); }
  swipe(view: Box, dy: number) {
    // A slow drag in the scroll area's left margin (no button there), so the content moves by about dy, no fling.
    // Only the part of the area on the screen is dragged in: a negative point is no place to touch, and AXe reads
    // "-12" as an option (gate run 46230785796: "Missing value for '--end-y'").
    const top = Math.max(view.y1, 0), x = Math.max(view.x1, 0) + 8, mid = Math.round((top + view.y2) / 2), room = (view.y2 - top) / 2 - 20;
    const half = Math.max(-room, Math.min(room, dy / 2));
    this.act('scroll', ['swipe', '--start-x', String(x), '--start-y', String(Math.round(mid + half)), '--end-x', String(x), '--end-y', String(Math.round(mid - half)), '--duration', '1.2']);
    this.settle(1200);
  }
  /** The main scroll area on screen (the largest), for a target not in the tree yet. */
  mainView(els: El[]): Box | null {
    const vs = els.filter(e => /ScrollArea|ScrollView/i.test(e.type)).map(e => e.box);
    return vs.sort((a, b) => (b.x2 - b.x1) * (b.y2 - b.y1) - (a.x2 - a.x1) * (a.y2 - a.y1))[0] ?? null;
  }
  /** Makes the element's centre clear (see clear()) and returns the point to tap. */
  clearPoint(t: Target): { x: number; y: number } {
    let seen = '';
    for (let k = 0; k < 10; k++) {
      const els = this.tree(), c = clear(els, t, this.tabs);
      if (c.ok) return c;
      seen += ` ${c.why}`;
      const view = c.view ?? find(els, t)?.view ?? this.mainView(els);
      if (c.why === 'keyboard') {
        // The keyboard closes on a tap on plain words above it (the scroll area lets that close it), else a drag.
        const kb = keyboard(els)!, words = els.find(e => e.view && /StaticText/.test(e.type) && e.box.y2 < kb.y1 - 10 && e.box.y1 > (e.view?.y1 ?? 0) + 4);
        if (words) { const p = center(words.box); this.tapPoint(p.x, p.y, 'close-keyboard'); }
        else if (view) this.swipe(view, -(view.y2 - view.y1) * 0.3);
        else throw new TestError(`${name(t)}: under the keyboard, and nothing to close it with`);
      } else if (!view && c.why === 'missing' && k < 3) this.settle(1500); // a screen mid-change can read with no scroll area yet
      else if (!view) throw new TestError(`${name(t)}: ${c.why}, and no scroll area to move it`);
      else if (c.why === 'missing') this.swipe(view, (k < 4 ? 1 : -1) * (view.y2 - view.y1) * 0.6); // down four times, then up
      else {
        const bar = tabBar(els, this.tabs), kb = keyboard(els);
        const bottom = Math.min(view.y2, bar && bar.y1 > view.y1 ? bar.y1 : view.y2, kb ? kb.y1 : view.y2);
        this.swipe(view, center(c.target!).y - Math.round((view.y1 + bottom) / 2));
      }
    }
    throw new TestError(`${name(t)}: could not be made clear to tap (${seen.trim()})`);
  }
  tap(t: Target) { const p = this.clearPoint(t); this.log(`tap ${name(t)} at ${p.x},${p.y}`); this.tapPoint(p.x, p.y, `tap ${name(t)}`); }
  /** Types into a text box (found and made clear like a tap), then checks the box holds it. */
  type(t: Target, text: string) {
    const p = this.clearPoint(t); this.log(`type into ${name(t)}`);
    this.tapPoint(p.x, p.y, `focus ${name(t)}`);
    // On a busy runner AXe's fast typing drops keys into a controlled box ("1986" read back "196", gate run
    // 46224104132): the first try types it whole; a box that does not hold it is erased and typed again in small
    // pieces with a pause between them. What the box holds is the only judge.
    const box = (els: El[]) => els.find(e => /Text(Field|View|Area)/i.test(e.type) && find([e], t)) ?? els.find(e => /Text(Field|View|Area)/i.test(e.type) && e.value.trim() === text.trim());
    const holds = (els: El[]) => els.find(e => /Text(Field|View|Area)/i.test(e.type) && e.value.trim() === text.trim());
    let seen = '';
    for (let k = 1; k <= 3; k++) {
      const had = (box(this.tree())?.value.length ?? 0);
      // 42 = Delete. AXe takes 100 keys at most, so a longer box is erased in pieces.
      for (let left = had ? had + 10 : 0; left > 0; left -= 100) this.act(`erase ${name(t)}`, ['key-sequence', '--keycodes', Array(Math.min(left, 100)).fill('42').join(',')]);
      const piece = k === 1 ? text.length : text.length <= 12 ? 1 : 8;
      for (let i = 0; i < text.length; i += piece) { this.act(`type ${name(t)}`, ['type', text.slice(i, i + piece)]); if (k > 1) this.settle(250); }
      this.settle(400);
      // The box is found again by where it was: its label can change once it holds text.
      if (this.waitFor(holds, k === 3 ? 40_000 : 10_000, `${name(t)} to hold what was typed`, false)) return;
      seen = box(this.tree())?.value ?? '';
      this.log(`${name(t)} holds "${seen.slice(0, 40)}", not what was typed (try ${k} of 3)`);
    }
    throw new TestError(`${name(t)}: the box does not hold what was typed (it holds "${seen.slice(0, 40)}" after 3 tries)`);
  }
  /** Scrolls until a target is inside its scroll area (or on screen); returns it. A TestError when it never comes. */
  show(t: Target): El {
    this.clearPoint(t);
    return find(this.tree(), t)!;
  }
  /** For text that can be taller than the screen (the largest text size), where show() can never hold it whole: its
   *  first line is brought on screen, then its last. `atStart` and `atEnd` take the pictures. A TestError when either
   *  end never comes. */
  readThrough(t: Target, atStart: () => void, atEnd: () => void) {
    this.reachEdge(t, 'first'); atStart();
    this.reachEdge(t, 'last'); atEnd();
  }
  private reachEdge(t: Target, edge: 'first' | 'last') {
    for (let k = 0; k < 12; k++) {
      const els = this.tree(), e = find(els, t), view = e?.view ?? this.mainView(els);
      if (!view) throw new TestError(`${name(t)}: no scroll area to move it`);
      const h = view.y2 - view.y1;
      if (!e) { this.swipe(view, (k < 6 ? 1 : -1) * h * 0.6); continue; }
      const y = edge === 'first' ? e.box.y1 : e.box.y2;
      if (y >= view.y1 - 1 && y <= view.y2 + 1) return;
      this.swipe(view, y - Math.round(view.y1 + h / 2));
    }
    throw new TestError(`${name(t)}: its ${edge} line could not be brought on screen`);
  }
  /** Polls the screen until `pick` returns something; undefined after `ms` (or a TestError when `must`). */
  waitFor<T>(pick: (els: El[]) => T | undefined | false | null, ms: number, what: string, must = true): T | undefined {
    const end = Date.now() + ms;
    let blankSince = 0;
    for (;;) {
      const els = this.tree();
      const v = pick(els);
      if (v) return v;
      // A screen with no element at all for 20 s is AXe gone blind, never the app (keepmyproof gate run 46188281479).
      if (els.length > 1) blankSince = 0; else if (!blankSince) blankSince = Date.now();
      else if (Date.now() - blankSince > Ui.blankMs) throw new TestError(`${BLIND}: AXe read no element for ${Math.round(Ui.blankMs / 1000)} s while waiting for ${what}`);
      if (Date.now() > end) { if (must) throw new TestError(`waited ${Math.round(ms / 1000)} s for ${what}`); return undefined; }
      pause(1000);
    }
  }
  /** Every word on screen now, one element per line (for evidence and for "never shown" checks, which scroll first). */
  words(els = this.tree()): string[] { return els.map(e => e.text).filter(Boolean); }
}
export { sleep };
