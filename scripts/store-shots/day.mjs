// The day every store picture is taken on, and the story paintings on it.
// An ordinary Monday, not a feast, so no picture dates itself to Christmas or Easter. That day's story has an approved
// painting on every shelf a story picture uses: Jesus walks on the water (the plain and Spanish tellings), the washing
// of feet (Hush Harbor) and Hannah (the teen shelf).
export const SHOT_DAY = '2027-01-11';
export const SHOT_NOW = new Date(`${SHOT_DAY}T18:00:00Z`); // noon in Chicago, the pictures' time zone

// The preview build asks the staging Worker for story art, which holds one painting. A person's app asks the live one.
export const liveArt = (url) => url.replace(/^https:\/\/[^/]+/, 'https://peacebestillapp.com');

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
