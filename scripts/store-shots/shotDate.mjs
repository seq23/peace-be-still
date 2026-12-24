// The day every store picture shows. The app picks its story and morning word from the phone's date, and on
// 24 and 25 December it tells the birth stories (app/src/content/index.ts FEAST_STORIES), so a run taken that week
// put a Christmas story into pictures that stay in the store all year. The date is fixed: an ordinary Thursday.
export const SHOT_DATE = '2027-01-14';

/** Set one browser context's clock to SHOT_DATE (noon, Chicago). Time still runs from there. */
export async function pinDate(ctx) {
  await ctx.clock.install({ time: new Date(`${SHOT_DATE}T12:00:00-06:00`) });
}
