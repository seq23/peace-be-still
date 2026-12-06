/**
 * Linear-time HTML plain-text and comment helpers (zero regex HTML-tag stripping).
 */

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

/** Single-pass entity decoder so &amp;lt; never double-unescapes to <. */
export function decodeEntities(text, map = BASIC_ENTITIES) {
  return String(text ?? '').replace(/&([a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, (full, key) => {
    const k = key.toLowerCase();
    return Object.hasOwn(map, k) ? map[k] : full;
  });
}

/** Remove HTML comments <!-- ... --> linearly without regex backtracking. */
export function stripHtmlComments(input, replacement = '') {
  const s = String(input ?? '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const start = s.indexOf('<!--', i);
    if (start < 0) {
      out.push(s.slice(i));
      break;
    }
    out.push(s.slice(i, start));
    if (replacement) out.push(replacement);
    const end = s.indexOf('-->', start + 4);
    if (end < 0) break;
    i = end + 3;
  }
  return out.join('');
}

/**
 * Extract plain text from HTML in linear time.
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
  const input = String(html ?? '');
  const skipSet = new Set(skipElements.map((t) => t.toLowerCase()));
  const closeSpaceSet = new Set(spaceAfterClose.map((t) => t.toLowerCase()));
  const out = [];
  let i = 0;
  const n = input.length;
  while (i < n) {
    if (input.startsWith('<!--', i)) {
      const end = input.indexOf('-->', i + 4);
      if (commentJoiner) out.push(commentJoiner);
      if (end < 0) break;
      i = end + 3;
      continue;
    }
    if (input[i] === '<') {
      const gt = input.indexOf('>', i + 1);
      if (gt < 0) break;
      const raw = input.slice(i + 1, gt).trim();
      const isClose = raw.startsWith('/');
      const nameBody = isClose ? raw.slice(1).trim() : raw;
      let j = 0;
      while (j < nameBody.length && /[A-Za-z0-9:-]/.test(nameBody[j])) j += 1;
      const tagName = nameBody.slice(0, j).toLowerCase();
      if (!isClose && tagName && skipSet.has(tagName)) {
        const lower = input.toLowerCase();
        let pos = gt + 1;
        let closed = false;
        while (pos < n) {
          const closeIdx = lower.indexOf(`</${tagName}`, pos);
          if (closeIdx < 0) break;
          const afterName = closeIdx + 2 + tagName.length;
          const ch = lower[afterName];
          if (ch === '>' || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '/') {
            const closeGt = input.indexOf('>', afterName);
            if (closeGt >= 0) {
              i = closeGt + 1;
              closed = true;
              break;
            }
          }
          pos = closeIdx + 2;
        }
        if (skipJoiner) out.push(skipJoiner);
        if (!closed) break;
        continue;
      }
      if (quoteTags && tagName === 'q') {
        out.push(isClose ? '”' : '“');
      } else if (brReplacement !== null && !isClose && tagName === 'br') {
        out.push(brReplacement);
      } else if (isClose && tagName && closeSpaceSet.has(tagName)) {
        out.push(' ');
      } else if (tagJoiner) {
        out.push(tagJoiner);
      }
      i = gt + 1;
      continue;
    }
    const nextLt = input.indexOf('<', i);
    if (nextLt < 0) {
      out.push(input.slice(i));
      break;
    }
    out.push(input.slice(i, nextLt));
    i = nextLt;
  }
  return out.join('');
}
