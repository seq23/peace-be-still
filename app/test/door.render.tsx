// The first screen at large text: no word on either door is split in the middle. The words are measured with the
// real font files (fontkit) against the room the rendered card leaves them on the narrowest phone (320 pt).
import React from 'react';
import { join } from 'node:path';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { create as openFont } from 'fontkit';
import { readFileSync } from 'node:fs';
import { fonts } from '../src/theme/tokens';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
let stored = '';
(globalThis as any).__pbsStorage = { getItem: async () => stored || null, setItem: async () => {}, removeItem: async () => {} };
const moved: unknown[] = [];
(globalThis as any).__pbsRouter = { push: (to: unknown) => moved.push(to), replace() {}, navigate() {}, back() {}, canGoBack: () => false };
const { SettingsProvider, useSettings } = require('../src/settings');
const DoorScreen = require('../app/(onboarding)/door').default;
const { styles } = require('../src/ui');

const PHONE = 320;
const file = (name: string, weight: string) => join(process.cwd(), 'node_modules/@expo-google-fonts', name, weight);
const FACES: Record<string, any> = {
  [fonts.serif]: openFont(readFileSync(file('libre-caslon-text', '400Regular/LibreCaslonText_400Regular.ttf'))),
  [fonts.body]: openFont(readFileSync(file('figtree', '400Regular/Figtree_400Regular.ttf'))),
};

const flat = (style: unknown): any => (Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : style || {});
const host = (node: ReactTestInstance, name: string) => (node.type as unknown) === name;
const words = (node: ReactTestInstance): string => node.children.map(c => (typeof c === 'string' ? c : words(c))).join('');

async function mount(language: string, fontScale: number): Promise<ReactTestRenderer> {
  (globalThis as any).__pbsFontScale = fontScale;
  stored = JSON.stringify({ language });
  const Ready = () => (useSettings().ready ? <DoorScreen /> : null);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  return tree;
}

const cards = (tree: ReactTestRenderer) => tree.root.findAll(n => host(n, 'Pressable') && n.findAll(t => host(t, 'Text')).length > 1);

/** The rows between a piece of text and its card: each one makes it share the width with what sits beside it. */
function rows(text: ReactTestInstance, card: ReactTestInstance): number {
  let found = 0;
  for (let at = text.parent; at && at !== card; at = at.parent) {
    if (host(at, 'View') && flat(at.props.style).flexDirection === 'row') found += 1;
  }
  return found;
}

/** The widest single word of this text as it is drawn: its own font, size and cap at this text size. */
function widest(text: ReactTestInstance, fontScale: number): { word: string; px: number } {
  const style = flat(text.props.style);
  const face = FACES[style.fontFamily];
  assert.ok(face, `a font we can measure for "${words(text)}" (${style.fontFamily})`);
  const size = style.fontSize * Math.min(fontScale, text.props.maxFontSizeMultiplier || Infinity);
  return words(text).split(/\s+/)
    .map(word => ({ word, px: face.layout(word).advanceWidth * size / face.unitsPerEm }))
    .reduce((a, b) => (b.px > a.px ? b : a));
}

// 1.3 is Android's common large setting (still side by side), 2 its largest; 3.571 is the iPhone's largest.
for (const language of ['en', 'es']) {
  for (const fontScale of [1.786, 2, 3.571]) {
    test(`both doors, ${language}, text ${fontScale}x: every word has the whole card width and fits on one line`, async () => {
      const tree = await mount(language, fontScale);
      const all = cards(tree);
      assert.equal(all.length, 2, 'both doors are on the screen, each one a single tap target');
      const catalog = require(`../src/i18n/${language}.json`) as Record<string, string>;
      for (const [i, door] of ['faith', 'mindset'].entries()) {
        const card = all[i];
        const look = flat(typeof card.props.style === 'function' ? card.props.style({ pressed: false }) : card.props.style);
        const room = PHONE - 2 * flat(styles.wrap).paddingHorizontal - 2 * look.padding - 2 * look.borderWidth;
        for (const key of [`door.${door}.title`, `door.${door}.detail`]) {
          const text = card.findAll(n => host(n, 'Text') && words(n) === catalog[key])[0];
          assert.ok(text, `${key} is on its card`);
          assert.equal(rows(text, card), 0, `${key} sits beside nothing, so it has the card's whole width`);
          const { word, px } = widest(text, fontScale);
          assert.ok(px <= room, `"${word}" is ${Math.round(px)} wide and the card has ${room}: it would be split`);
        }
      }
    });
  }

  for (const fontScale of [1, 1.3]) {
    test(`both doors, ${language}, text ${fontScale}x: the picture, words and arrow stay side by side, and no word is split`, async () => {
      const tree = await mount(language, fontScale);
      const all = cards(tree);
      assert.equal(all.length, 2);
      for (const card of all) {
        const look = flat(typeof card.props.style === 'function' ? card.props.style({ pressed: false }) : card.props.style);
        const texts = card.findAll(n => host(n, 'Text'));
        const [title, detail, arrow] = texts;
        assert.equal(words(arrow), '›');
        assert.equal(rows(title, card), 1);
        assert.equal(rows(arrow, card), 1);
        // What the words have left: the card, less the 56 pt picture, two gaps and the arrow (a generous 12 at 1x).
        const room = PHONE - 2 * flat(styles.wrap).paddingHorizontal - 2 * look.padding - 2 * look.borderWidth
          - 56 - 2 * flat(styles.row).gap - 12 * fontScale;
        for (const text of [title, detail]) {
          const { word, px } = widest(text, fontScale);
          assert.ok(px <= room, `"${word}" is ${Math.round(px)} wide and the words have ${Math.round(room)}: it would be split`);
        }
      }
    });
  }
}

test('at large text a tap anywhere on a card still chooses that door', async () => {
  for (const [i, door] of ['faith', 'mindset'].entries()) {
    const tree = await mount('en', 2);
    moved.length = 0;
    await act(async () => { cards(tree)[i].props.onPress(); });
    assert.equal(moved.length, 1, `the ${door} card moves on`);
  }
});
