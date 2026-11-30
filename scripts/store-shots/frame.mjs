// Clean edges for a store shot (PR #191 review, 30 Nov 2026: a Bible line sliced at the top of the Korean and Chinese
// closing shots, a stray "Not now" cut in half, a "Save this night" button cut at the bottom). Pure functions, so
// scripts/test/store-shots-frame.test.mjs proves them without a browser; shots.mjs feeds them what the page measured.
//
// A "line" is one rendered line of text, or one button-sized control (72 px or less tall), as [top, bottom] in px.
// A line is cut when more than TOL px of it is past the frame's edge AND more than TOL px of it is still inside: a
// sliver of 3 px or less is the line box's own padding, never a glyph.
export const TOL = 3;
export const BUTTON_MAX = 72;

/** Lines cut by the frame's top (y = 0) or bottom (y = h) edge. Each item: { top, bottom, clipTop, clipBottom, text },
 *  where clip* is the box of the nearest ancestors that clip it (a scroll area). A line cut by a scroll area's own edge
 *  inside the frame (under a header, above the tab bar) reads as a list that scrolls on; only the frame's edge counts. */
export function cutAtEdges(items, h, tol = TOL) {
  const out = [];
  for (const it of items) {
    const visTop = Math.max(it.top, it.clipTop ?? -Infinity, 0);
    const visBottom = Math.min(it.bottom, it.clipBottom ?? Infinity, h);
    if (visBottom - visTop <= tol) continue; // not on screen (or a sliver no one can read)
    if (it.top < -tol && (it.clipTop ?? -Infinity) <= 1) out.push({ edge: 'top', text: it.text, top: Math.round(it.top), bottom: Math.round(it.bottom) });
    else if (it.bottom > h + tol && (it.clipBottom ?? Infinity) >= h - 1) out.push({ edge: 'bottom', text: it.text, top: Math.round(it.top), bottom: Math.round(it.bottom) });
  }
  return out;
}

/** True when no line is cut at a scroll position s. lines: [top, bottom] in the scroll content's own coordinates;
 *  view: the scroll area's height; topEdge / bottomEdge: whether that side of the scroll area is the frame's edge. */
export function cleanAt(lines, s, view, topEdge, bottomEdge, tol = TOL) {
  for (const [a, b] of lines) {
    if (topEdge && a < s - tol && b > s + tol) return false;
    if (bottomEdge && a < s + view - tol && b > s + view + tol) return false;
  }
  return true;
}

/** The scroll position nearest the one the shot asked for (s0) at which no line is cut; null when there is none. */
export function cleanScroll(lines, s0, max, view, topEdge, bottomEdge, tol = TOL) {
  const start = Math.max(0, Math.min(Math.round(s0), Math.floor(max)));
  for (let d = 0; d <= Math.max(start, max - start); d++) {
    for (const s of d ? [start - d, start + d] : [start]) if (s >= 0 && s <= max && cleanAt(lines, s, view, topEdge, bottomEdge, tol)) return s;
  }
  return null;
}
