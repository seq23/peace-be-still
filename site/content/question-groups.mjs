// Which heading of /questions/ each Search Loop page sits under. A page the engine writes later, and not yet
// named here, is listed under "More questions": it is never left without a link.
export const ENGINE_GROUPS = {
  "Sleep, prayer and Bible verses": [
    "bible-verses-for-sleepless-nights", "bible-verses-for-sleep-8-hours", "psalms-for-sleep-and-comfort",
    "psalm-91-prayer-for-sleep", "psalm-23-sleep-meditation", "kjv-audio-bible-psalm-91",
    "bedtime-prayer-for-adults", "what-is-the-bible-verse-for-sleep-prayer", "prayer-for-sleep-and-healing-abide-8-hr",
    "free-bedtime-scripture-audio-no-credit-card-or-trial", "christian-guided-breathing-with-bible-verses-for-overthinking",
  ],
  "Bible apps": [
    "is-there-a-bible-app-that-doesnt-require-internet", "does-the-holy-bible-app-cost-money",
    "bible-chat-app-customer-service", "bible-chat-app-download", "bible-asmr-app", "is-this-conversation-private",
  ],
  "Bible stories": ["bible-stories-for-adults-for-sleep", "bible-sleep-stories-no-ads"],
  "Morning": ["daily-devotional-for-black-woman", "free-daily-devotional-for-black-women", "daily-devotional-tips"],
  "Black Christians and the Bible": [
    "african-american-vernacular-bible", "who-are-black-americans-in-the-bible",
    "what-tribe-are-black-people-in-the-bible-verse",
  ],
};

// Every group but "Bible apps" (help with an app, not a reading) carries the God's Word label.
export const GENERAL_GROUPS = ["Bible apps"];

// One short line under each link, in place of the page's long search description.
export const ENGINE_NOTES = {
  "bible-verses-for-sleepless-nights": "King James verses for a night without sleep.",
  "bible-verses-for-sleep-8-hours": "Verses to read before a long night.",
  "psalms-for-sleep-and-comfort": "King James Psalms for bedtime.",
  "psalm-91-prayer-for-sleep": "Psalm 91 as a bedtime prayer.",
  "psalm-23-sleep-meditation": "Psalm 23, slowly, before sleep.",
  "kjv-audio-bible-psalm-91": "Hearing Psalm 91 in the King James Version.",
  "bedtime-prayer-for-adults": "A quiet prayer to end the day.",
  "what-is-the-bible-verse-for-sleep-prayer": "A verse to pray before sleep.",
  "prayer-for-sleep-and-healing-abide-8-hr": "Scripture and prayer at the end of the day.",
  "free-bedtime-scripture-audio-no-credit-card-or-trial": "What to check before paying for bedtime audio.",
  "christian-guided-breathing-with-bible-verses-for-overthinking": "Scripture for a mind that will not slow down.",
  "is-there-a-bible-app-that-doesnt-require-internet": "What works without a connection.",
  "does-the-holy-bible-app-cost-money": "What is free and what costs money.",
  "bible-chat-app-customer-service": "Where to get help.",
  "bible-chat-app-download": "What to look for in a Bible chat app.",
  "bible-asmr-app": "Whispered scripture at bedtime.",
  "is-this-conversation-private": "Free chat may use what you type. What a paid plan changes, and its daily limit.",
  "bible-stories-for-adults-for-sleep": "Bible stories to hear at night.",
  "bible-sleep-stories-no-ads": "Bible sleep stories without ads.",
  "daily-devotional-for-black-woman": "A verse and a prayer for the day.",
  "free-daily-devotional-for-black-women": "Where to find a daily devotional.",
  "daily-devotional-tips": "How to keep a daily devotional habit.",
  "african-american-vernacular-bible": "Scripture told in a Black church voice.",
  "who-are-black-americans-in-the-bible": "African people named in scripture.",
  "what-tribe-are-black-people-in-the-bible-verse": "What the text says about African peoples.",
};

// The day each index's list of links last changed. A newer page on the list moves the date past it.
export const LIST_CHANGED = { en: "2026-12-23", es: "2026-12-22" };
