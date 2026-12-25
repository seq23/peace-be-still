// The wish book stamps a page with Date.now, taken when the app's modules load; Today reads clock.now, which a test
// sets to an hour of its own. Run between 00:00 and 04:00, the two fell on different days (the day starts at 4). This
// is imported first, so the book takes this Date.now, and a wish test points it at the screen's clock.
const real = Date.now.bind(Date);
export const oneClock: { at?: () => number } = {};
Date.now = () => (oneClock.at ? oneClock.at() : real());
/** The machine's own time, whatever a test has pointed Date.now at. */
export const machineNow = real;
