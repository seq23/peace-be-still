// Clean edges for a store shot (PR #191 review, 30 Nov 2026: a Bible line sliced at the top of the Korean and Chinese
// closing shots, a stray "Not now" cut in half, a "Save this night" button cut at the bottom). Pure functions, so
// scripts/test/store-shots-frame.test.mjs proves them without a browser; shots.mjs feeds them what the page measured.
//
// A "line" is one rendered line of text, or one button-sized control (72 px or less tall), as [top, bottom, box] in px.
// A line is cut when any of it is on screen (more than TOL px) and it is not SAFE px clear of the frame's edge. There is
// no sliver allowance for text: at 3x density 1.3 px of Hangul tops reads as a sliced line (run 46489133699, Korean
// Isaiah 55 closing shot); a 3 px allowance had passed it.
export const TOL = 0;
export const BUTTON_MAX = 72;
// A whole line still needs SAFE px of clear space from the frame's edge: a descender touching the phone's border reads
// as cut (Psalm 4's last line, run 46473754948).
export const SAFE = 6;

/** Lines cut by the frame's top (y = 0) or bottom (y = h) edge. Each item: { top, bottom, clipTop, clipBottom, scrolls, text };
 *  a line past the edge is cut; one in a scroll area (`scrolls`) is also cut when it is not safe* px clear of it (a
 *  tab bar or header pinned to the edge is laid out there on purpose). safeBottom is 0 under a home-indicator band.
 *  where clip* is the box of the nearest ancestors that clip it (a scroll area). A line cut by a scroll area's own edge
 *  inside the frame (under a header, above the tab bar) reads as a list that scrolls on; only the frame's edge counts.
 *  Not on a chat screen: there listEnd is where the list ends above the tab bar, and a line sliced there reads as cut
 *  (the Korean "Report this answer" link, run 51825759034). */
export function cutAtEdges(items, h, { tol = TOL, safeTop = SAFE, safeBottom = SAFE, listEnd = null } = {}) {
  const out = [];
  for (const it of items) {
    // A control's border shows even as a 1 px sliver (run 46478892620: 3 px of the Language chips), so a box has no
    // tolerance; a text line's box carries its own padding.
    const t = it.box ? 0.5 : tol;
    const visTop = Math.max(it.top, it.clipTop ?? -Infinity, 0);
    const visBottom = Math.min(it.bottom, it.clipBottom ?? Infinity, h);
    if (visBottom - visTop <= t) continue; // not on screen
    if ((it.top < -t || (it.scrolls && it.top < safeTop)) && (it.clipTop ?? -Infinity) <= 1) out.push({ edge: 'top', text: it.text, top: Math.round(it.top), bottom: Math.round(it.bottom) });
    else if ((it.bottom > h + t || (it.scrolls && it.bottom > h - safeBottom)) && (it.clipBottom ?? Infinity) >= h - 1) out.push({ edge: 'bottom', text: it.text, top: Math.round(it.top), bottom: Math.round(it.bottom) });
    else if (listEnd !== null && it.scrolls && it.top < listEnd - t && it.bottom > listEnd + t) out.push({ edge: 'tab bar', text: it.text, top: Math.round(it.top), bottom: Math.round(it.bottom) });
  }
  return out;
}

/** A text line's ink, from its box and the font's measures (canvas measureText): the box is the primary font's
 *  ascent + descent around the baseline; the ink is the glyphs' own ascent and descent, which a fallback font can push
 *  past the box (Hangul tops at the box's very top, run 46489133699) or keep well inside it (Noto CJK leaves ~3.7 px of
 *  empty box under the glyphs, run 46494538895). Box tolerances could not fit both; ink does.
 *  m: { fontAscent, inkAscent, inkDescent } in px. */
export function inkOf(top, bottom, m) {
  if (!m || !(m.fontAscent > 0) || !(m.inkAscent + m.inkDescent > 0)) return [top, bottom];
  const base = top + m.fontAscent;
  return [base - m.inkAscent, base + m.inkDescent];
}

/** True when no line is cut at a scroll position s. lines: [top, bottom] in the scroll content's own coordinates;
 *  view: the scroll area's height; topEdge / bottomEdge: whether that side of the scroll area is the frame's edge. */
export function cleanAt(lines, s, view, topEdge, bottomEdge, { tol = TOL, safeTop = SAFE, safeBottom = SAFE, keep = null, whole = null } = {}) {
  // whole: the boxes [top, bottom] that show whole or not at all (the chat's message box and message bubbles).
  if (whole?.some((w) => halfShown(w, s, s + view))) return false;
  // keep: the shot's own line [top, bottom] in the same coordinates; a position that does not show it whole and clear
  // of both edges is no frame for this shot (run 46494538895 framed "the Father of mercies" off the screen).
  if (keep && (keep[0] < s + safeTop || keep[1] > s + view - safeBottom)) return false;
  for (const [a, b, box] of lines) {
    const t = box ? 0.5 : tol;
    if (topEdge && b > s + t && a < s + safeTop) return false;
    if (bottomEdge && a < s + view - t && b > s + view - safeBottom) return false;
  }
  return true;
}

/** One [top, bottom] around every range given (the shot's own line, and what its small line promises); null for none. */
export function spanOf(...ranges) {
  const real = ranges.filter(Boolean);
  return real.length ? [Math.min(...real.map((r) => r[0])), Math.max(...real.map((r) => r[1]))] : null;
}

/** A box that must show whole or not at all (the chat's message box, a message bubble): true when only part of it is
 *  between top and bottom, the edges of the list it scrolls in. A half box reads as cut, unlike a list that scrolls on. */
export function halfShown([a, b], top, bottom, tol = 0.5) {
  return b > top + tol && a < bottom - tol && (a < top - tol || b > bottom + tol);
}

/** A painted card shows its first line of words or none of itself: a chat list ending just under a card's top edge left
 *  an empty dark block over the tab bar (run 51836779536). cards and textLines are [top, bottom]; for each card that
 *  holds words, [its top, its first line's bottom], a stretch the list's end may not fall inside. */
export function headsOf(cards, textLines) {
  return cards.flatMap(([top, bottom]) => {
    const inside = textLines.filter(([a, b]) => a >= top - 1 && b <= bottom + 1);
    return inside.length ? [[top, inside.reduce((first, l) => (l[0] < first[0] ? l : first))[1]]] : [];
  });
}

/** The scroll position nearest the one the shot asked for (s0) at which no line is cut; null when there is none.
 *  opts.listEnd: the bottom edge is a chat list's end above the tab bar, not the frame's edge. 6 px clear of it when
 *  some position allows that; else a whole line may end right at it (a paragraph's line gaps are under 6 px, so a long
 *  answer had no frame at all, run 51829130508). */
export function cleanScroll(lines, s0, max, view, topEdge, bottomEdge, opts = {}) {
  const start = Math.max(0, Math.min(Math.round(s0), Math.floor(max)));
  for (const o of opts.listEnd ? [opts, { ...opts, safeBottom: 0 }] : [opts]) {
    for (let d = 0; d <= Math.max(start, max - start); d++) {
      for (const s of d ? [start - d, start + d] : [start]) if (s >= 0 && s <= max && cleanAt(lines, s, view, topEdge, bottomEdge, o)) return s;
    }
  }
  return null;
}
