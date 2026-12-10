/**
 * HTML plain-text and comment helpers on htmlparser2, a maintained tokenizer (engfix #216 replaced the
 * hand-written one; keepmyproof #145 did the same for its copy). Entities are left as written: callers decode.
 */
import { Parser } from 'htmlparser2';

const BASIC_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  rsquo: "'",
  lsquo: "'",
  nbsp: ' ',
};

/**
 * Decode only the entities in `map` (callers pick which), in one pass so &amp;lt; never double-unescapes
 * to <. A whitelist on purpose: a full decoder (entities.decodeHTML) would turn &lt; into a tag-like < in
 * text a caller checks, so this stays a lookup, not an HTML parser.
 */
export function decodeEntities(text, map = BASIC_ENTITIES) {
  return String(text ?? '').replace(/&([a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, (full, key) => {
    const k = key.toLowerCase();
    return Object.hasOwn(map, k) ? map[k] : full;
  });
}

/** Remove HTML comments <!-- ... --> (an unclosed one runs to the end), keeping every other byte as written. */
export function stripHtmlComments(input, replacement = '') {
  const s = String(input ?? '');
  const out = [];
  let from = 0;
  const parser = new Parser({
    oncomment() {
      out.push(s.slice(from, parser.startIndex));
      if (replacement) out.push(replacement);
      from = parser.endIndex + 1;
    },
  }, { decodeEntities: false });
  parser.end(s);
  out.push(s.slice(from));
  return out.join('');
}

/**
 * Plain text of an HTML fragment. Comments and the whole of each `skipElements` element are dropped; every
 * tag written in the source becomes `tagJoiner`, except: `<q>` becomes curly quotes (`quoteTags`), `<br>`
 * becomes `brReplacement` when set, and a closing tag named in `spaceAfterClose` becomes a space. A tag the
 * parser only implies (an unclosed <p>, a void tag's end) adds nothing.
 *
 * @param {string} html
 * @param {{
 *   skipElements?: string[],
 *   tagJoiner?: string,
 *   skipJoiner?: string,
 *   commentJoiner?: string,
 *   quoteTags?: boolean,
 *   spaceAfterClose?: string[],
 *   brReplacement?: string,
 * }} [options]
 * @returns {string}
 */
export function extractHtmlText(
  html,
  {
    skipElements = ['script', 'style'],
    tagJoiner = '',
    skipJoiner = '',
    commentJoiner = '',
    quoteTags = false,
    spaceAfterClose = [],
    brReplacement = null,
  } = {},
) {
  const skipSet = new Set(skipElements.map((t) => t.toLowerCase()));
  const closeSpaceSet = new Set(spaceAfterClose.map((t) => t.toLowerCase()));
  const out = [];
  let skipping = 0;
  const push = (s) => { if (s) out.push(s); };
  const parser = new Parser({
    onopentag(name) {
      if (skipSet.has(name)) { skipping += 1; return; }
      if (skipping) return;
      if (quoteTags && name === 'q') push('“');
      else if (brReplacement !== null && name === 'br') push(brReplacement);
      else push(tagJoiner);
    },
    onclosetag(name, implied) {
      if (skipSet.has(name) && skipping) {
        skipping -= 1;
        if (!skipping) push(skipJoiner);
        return;
      }
      if (skipping || implied) return;
      if (quoteTags && name === 'q') push('”');
      else if (closeSpaceSet.has(name)) push(' ');
      else push(tagJoiner);
    },
    onprocessinginstruction() { if (!skipping) push(tagJoiner); },
    ontext(text) { if (!skipping) out.push(text); },
    oncomment() { if (!skipping) push(commentJoiner); },
  }, { decodeEntities: false, lowerCaseTags: true });
  parser.end(String(html ?? ''));
  return out.join('');
}
