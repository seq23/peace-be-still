// A link's arrow is drawn and never read: a screen reader says "Back", not "left arrow Back".
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
(globalThis as any).__pbsStorage = { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
const { SettingsProvider } = require('../src/settings');
const { BackLink, TextLink } = require('../src/ui');

const host = (node: ReactTestInstance, name: string) => (node.type as unknown) === name;
const words = (node: ReactTestInstance): string => node.children.map(c => (typeof c === 'string' ? c : words(c))).join('');

test('a back link and a "… ›" link announce the plain words and draw the arrow as before', async () => {
  const none = () => {};
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <BackLink onPress={none}>Back</BackLink>
        <BackLink onPress={none}>Más</BackLink>
        <TextLink onPress={none}>{'See plans ›'}</TextLink>
        <TextLink onPress={none}>{'Abrir  ›'}</TextLink>
        <TextLink onPress={none}>Privacy</TextLink>
      </SettingsProvider>,
    );
  });
  const links = tree.root.findAll(node => host(node, 'Pressable') && node.props.accessibilityRole === 'link');
  assert.deepEqual(links.map(link => [link.props.accessibilityLabel, words(link)]), [
    ['Back', '←  Back'],
    ['Más', '←  Más'],
    ['See plans', 'See plans ›'],
    ['Abrir', 'Abrir  ›'],
    ['Privacy', 'Privacy'],
  ]);
  await act(async () => tree.unmount());
});
