// Which heading of /questions/ each Search Loop page sits under. A page the engine writes later, and not yet
// named here, is listed under "More questions": it is never left without a link.
export const ENGINE_GROUPS = {
  "Sleep, prayer and Bible verses": [
    "psalm-91-prayer-for-sleep", "psalm-23-sleep-meditation",
    "free-bedtime-scripture-audio-no-credit-card-or-trial", "christian-guided-breathing-with-bible-verses-for-overthinking",
  ],
  "Bible apps": [
    "is-there-a-bible-app-that-doesnt-require-internet", "does-the-holy-bible-app-cost-money",
    "is-this-conversation-private",
  ],
  "Morning": ["free-daily-devotional-for-black-women", "daily-devotional-tips"],
};

// Every group but "Bible apps" (help with an app, not a reading) carries the God's Word label.
export const GENERAL_GROUPS = ["Bible apps"];

// One short line under each link, in place of the page's long search description.
export const ENGINE_NOTES = {
  "psalm-91-prayer-for-sleep": "Psalm 91 as a bedtime prayer.",
  "psalm-23-sleep-meditation": "Psalm 23, slowly, before sleep.",
  "free-bedtime-scripture-audio-no-credit-card-or-trial": "What to check before paying for bedtime audio.",
  "christian-guided-breathing-with-bible-verses-for-overthinking": "Scripture for a mind that will not slow down.",
  "is-there-a-bible-app-that-doesnt-require-internet": "What works without a connection.",
  "does-the-holy-bible-app-cost-money": "What is free and what costs money.",
  "is-this-conversation-private": "Free chat may use what you type. What a paid plan changes, and its daily limit.",
  "free-daily-devotional-for-black-women": "Where to find a daily devotional.",
  "daily-devotional-tips": "How to keep a daily devotional habit.",
};

// The day each index's list of links last changed. A newer page on the list moves the date past it.
export const LIST_CHANGED = { en: "2027-01-01", es: "2026-12-22" };
