// The days the store pictures are taken on, and what a story picture must show.
// An ordinary Monday, not a feast, so no picture dates itself to Christmas or Easter. That day's story has an approved
// painting on the teen shelf (Hannah) and the plain one (Jesus walks on the water).
export const SHOT_DAY = '2027-01-11';
export const noonOn = (day) => new Date(`${day}T18:00:00Z`); // midday in Chicago, the pictures' time zone
export const SHOT_NOW = noonOn(SHOT_DAY);

// A story picture whose small line promises call and response is taken on a day whose story puts the "Say it with me"
// card right under the painting: Jairus' daughter in Spanish, Nicodemus on the Hush Harbor shelf. Painted, not feasts.
export const CARD_DAY = { es: '2027-01-29', hush: '2027-03-20' };

// In the page: the "Say it with me" card's title and its first line to say back, and the edges of the list they are in.
export const cardOnPage = ([title, youSay]) => {
  const leaf = (is) => [...document.querySelectorAll('div,span')].find((e) => e.childElementCount === 0 && is(e.textContent.trim()));
  const label = leaf((text) => text === title), say = leaf((text) => text.startsWith(youSay.trim()));
  let top = 0, bottom = innerHeight;
  for (let p = label?.parentElement; p; p = p.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
    const r = p.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom);
  }
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; };
  return { label: box(label), say: box(say), top, bottom };
};

// The card's title to its line to say back, in the scrolling list's own coordinates, for framing; null when either is
// missing (cardProblem then fails the run).
export function cardSpan(seen, listTop, scroll) {
  return seen.label && seen.say ? [seen.label.top - listTop + scroll, seen.say.bottom - listTop + scroll] : null;
}

// A line that promises call and response over a screen that shows none fails the run. null = both are on screen.
export function cardProblem(seen) {
  if (!seen.label || !seen.say) return 'no call-and-response card on the story';
  if (seen.label.top < seen.top || seen.say.bottom > seen.bottom) return 'the call and response is off the screen';
  return null;
}

// The preview build asks the staging Worker, which holds one painting and one English Story Short. A person's app asks
// the live one, so those two public reads come from there.
export const liveArt = (url) => url.replace(/^https:\/\/[^/]+/, 'https://peacebestillapp.com');

// Registers both reads. A short list that did not load fails the shot: the app would hide the row without a word.
export async function readLive(ctx, errors) {
  for (const [pattern, lost] of [['**/api/story-art/**', null], ['**/api/story-shorts/manifest.json', 'the live Story Shorts list did not load']]) {
    await ctx.route(pattern, async (r) => {
      const res = await r.fetch({ url: liveArt(r.request().url()), timeout: 60000 }).catch(() => null);
      if (res?.ok()) return r.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': '*' } });
      if (lost) errors.push(lost);
      return r.abort();
    });
  }
}

// In the page: the story's painting as it stands on the screen, or null when there is none.
export const paintingOnPage = () => {
  const img = document.querySelector('[data-testid="story-art"] img');
  if (!img) return null;
  const box = img.getBoundingClientRect();
  return { natural: img.naturalWidth, top: box.top, bottom: box.bottom, screen: innerHeight };
};

// A story picture without its painting is not a picture of the app: it fails the run. null = the painting is there.
export function artProblem(seen) {
  if (!seen) return 'no story painting on the screen';
  if (!(seen.natural > 0)) return 'the story painting did not load';
  const height = seen.bottom - seen.top;
  if (!(height > 100) || Math.min(seen.bottom, seen.screen) - Math.max(seen.top, 0) < height * 0.9) return 'the story painting is off the screen';
  return null;
}
