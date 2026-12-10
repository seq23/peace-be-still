// scripts/lib/html-text.mjs on htmlparser2: what each caller's options mean (engfix #216).
// Run: node --test scripts/test/html-text.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeEntities, extractHtmlText, stripHtmlComments } from '../lib/html-text.mjs';

test('script and style are dropped whole, other text kept, entities left as written', () => {
  assert.equal(extractHtmlText('<p>Peace &amp; rest</p><script>if (a<b) x()</script><style>p{}</style>be still'), 'Peace &amp; restbe still');
  assert.equal(extractHtmlText(null), '');
  assert.equal(stripHtmlComments(undefined), '');
  assert.equal(extractHtmlText('<h2>Psalm 46</h2><p>Be still</p>', { skipElements: ['H2'] }), 'Be still');
  assert.equal(extractHtmlText('a<nav>x<nav>y</nav>z</nav>b', { skipElements: ['nav'], skipJoiner: '|' }), 'a|b');
});

test('a bare < in text is text, not the start of a tag', () => {
  assert.equal(extractHtmlText('if a < b then <b>c</b> > d', { skipElements: [] }), 'if a < b then c > d');
});

test('each tag written in the source joins once; a tag the parser only implies adds nothing', () => {
  assert.equal(extractHtmlText('<p>a<p>b', { tagJoiner: '|' }), '|a|b');
  assert.equal(extractHtmlText('<p>a</p><img src=x><p>b</p>', { tagJoiner: '|' }), '|a|||b|');
});

test('q, br and closing tags follow their options', () => {
  assert.equal(extractHtmlText('He said <q>peace</q>.', { skipElements: [], quoteTags: true }), 'He said “peace”.');
  assert.equal(extractHtmlText('Be<br>still<br/>and know', { brReplacement: ' ' }), 'Be still and know');
  assert.equal(extractHtmlText('<div><p>one</p><span>two</span></div>', { spaceAfterClose: ['p', 'span', 'div'] }), 'one two  ');
});

test('comments join as asked; an unclosed comment runs to the end', () => {
  assert.equal(extractHtmlText('a<!-- note -->b', { commentJoiner: ' ' }), 'a b');
  assert.equal(extractHtmlText('a<!-- never closed <p>b</p>'), 'a');
});

test('stripHtmlComments removes comments and keeps every other byte, wikitext included', () => {
  const wt = '{{verse|1|1}}起初<!-- 註 -->神創造天地。\n{{verse|1|2}}地是空虛<!--x--> 混沌';
  assert.equal(stripHtmlComments(wt), '{{verse|1|1}}起初神創造天地。\n{{verse|1|2}}地是空虛 混沌');
  assert.equal(stripHtmlComments('a<!--x-->b', '|'), 'a|b');
  assert.equal(stripHtmlComments('a <b>c</b><!-- open'), 'a <b>c</b>');
});

test('decodeEntities decodes only the map it is given, in one pass', () => {
  assert.equal(decodeEntities('&amp;lt; &rsquo; &lt;'), '&lt; \' <');
  assert.equal(decodeEntities('&amp; &lt;', { amp: '&' }), '& &lt;');
});
