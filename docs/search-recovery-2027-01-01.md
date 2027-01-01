# Search recovery, 1 Jan 2027: every listed page

The 268 pages in the sitemap before this clean-up, and what happened to each.
Result: 14 merged (301), 10 kept as the page others merged into, 244 left alone.
A merged page is not deleted: its source stays in `data/search-loop/drafts/` and its address answers 301.

## What was measured (Search Console and URL Inspection, read only)

- Impressions: 909 in the 28 days 5 Nov to 2 Dec 2026, 9 in the 28 days 3 to 30 Dec (the home page only). The fall came on 25 Nov.
- Google state of the 268 on 1 Jan 2027: 15 indexed (IDX), 123 crawled and not indexed (CNI), 130 unknown to Google (UNK).
- Sitemap read by Google on 31 Dec with no errors; robots.txt and the http and www redirects are right.
- No mass copying of text: own-text overlap between two pages of one language is 0.32 or less, apart from the
  Hong Kong and Taiwan store pages (two regional versions of one page).
- The pages merged here ask for the same thing another way. That was judged by reading them, not by a word count.

## What is suspected, not proven

A new site published about 280 pages within days. Google crawled many and then declined them, and never fetched the rest.
This clean-up removes weak duplicates and adds links to some pages that lost views. It does not promise that the old numbers return.

## Recheck

Read weekly. Judge on 15 Jan and 29 Jan 2027. No bulk page changes before 29 Jan. New daily question pages stay off
(`search-loop.config.json`); the way back is 60% of sitemap pages indexed in two weekly reads running.
If the in-language pages are still not indexed at the 29 Jan read, marking the weakest of them noindex is the next call.

## Each page

Impressions are 1 Oct to 31 Dec 2026. "Links in" counts listed pages that linked to it before this change.
"Closest page" is the closest own-text match in the same language (0.00 = nothing shared, 1.00 = the same words).

| Page | Google | Impressions | Links in | Closest page (match) | Decision | Why |
|---|---|---|---|---|---|---|
| / | IDX | 9 | 267 | /mindset/ (0.12) | leave | indexed by Google |
| /about | CNI | 0 | 267 | / (0.05) | leave | home, country, language, help or list page |
| /ai-bible-verse/ | CNI | 2 | 4 | /questions/christian-affirmations/ (0.04) | leave | product page with its own search; no close copy |
| /ai-bible/ | CNI | 1 | 4 | /black-bible-chat/ (0.06) | leave | product page with its own search; no close copy |
| /best-bible-app-for-sleep/ | CNI | 0 | 4 | /questions/is-hallow-only-for-catholics/ (0.07) | leave | product page with its own search; no close copy |
| /bible-app-for-teens/ | CNI | 0 | 4 | /bible-app-for-women/ (0.09) | leave | product page with its own search; no close copy |
| /bible-app-for-women/ | CNI | 0 | 3 | /black-bible-app/ (0.17) | leave | product page with its own search; no close copy |
| /bible-chat-alternative/ | CNI | 4 | 96 | /bible-chat-promo-code/ (0.11) | leave | code or comparison page (28 Dec promo work) |
| /bible-chat-promo-code/ | CNI | 0 | 96 | /free-bible-chat/ (0.16) | leave | code or comparison page (28 Dec promo work) |
| /black-bible-app/ | CNI | 0 | 7 | /black-bible-chat/ (0.19) | leave | product page with its own search; no close copy |
| /black-bible-chat/ | CNI | 3 | 21 | /black-bible-app/ (0.19) | leave | product page with its own search; no close copy |
| /christian-ai/ | IDX | 4 | 6 | /black-bible-chat/ (0.04) | leave | indexed by Google |
| /compare/manifestation-apps/ | CNI | 0 | 80 | /mindset/ (0.07) | leave | code or comparison page (28 Dec promo work) |
| /compare/peace-be-still-vs-bible-chat/ | UNK | 0 | 3 | /bible-chat-promo-code/ (0.08) | leave | code or comparison page (28 Dec promo work) |
| /compare/peace-be-still-vs-bible-shorts/ | UNK | 0 | 4 | /questions/how-to-cancel-bible-shorts-subscription/ (0.12) | leave | code or comparison page (28 Dec promo work) |
| /compare/peace-be-still-vs-stella/ | CNI | 0 | 6 | /questions/is-stella-manifest-app-free/ (0.32) | leave | code or comparison page (28 Dec promo work) |
| /daily-bible-verse-app/ | CNI | 3 | 4 | /ai-bible-verse/ (0.03) | leave | product page with its own search; no close copy |
| /free-bible-chat/ | CNI | 1 | 26 | /bible-chat-promo-code/ (0.16) | keep, strongest page | takes in 1 weaker page |
| /hallow-promo-code/ | UNK | 0 | 5 | /questions/hallow-app-cost/ (0.05) | leave | code or comparison page (28 Dec promo work) |
| /kjv-bible-app/ | CNI | 0 | 5 | / (0.04) | leave | product page with its own search; no close copy |
| /mindset/ | CNI | 0 | 116 | / (0.12) | leave | product page with its own search; no close copy |
| /prayer-points/ | CNI | 0 | 73 | /black-bible-app/ (0.06) | leave | product page with its own search; no close copy |
| /questions/ | CNI | 1 | 151 | /mindset/ (0.03) | leave | its own question; no same-need page found |
| /questions/21-day-fast/ | CNI | 0 | 3 | /questions/night-vigil-prayer-points/ (0.05) | leave | its own question; no same-need page found |
| /questions/369-method/ | UNK | 0 | 9 | /questions/sock-method/ (0.04) | leave | its own question; no same-need page found |
| /questions/abraham-hicks-meditation/ | UNK | 0 | 8 | /questions/abraham-hicks/ (0.11) | leave | its own question; no same-need page found |
| /questions/abraham-hicks/ | UNK | 0 | 8 | /questions/abraham-hicks-meditation/ (0.11) | leave | its own question; no same-need page found |
| /questions/affirmations-for-anxiety/ | CNI | 0 | 3 | /questions/journaling-prompts-for-anxiety/ (0.09) | leave | its own question; no same-need page found |
| /questions/affirmations-for-confidence/ | CNI | 0 | 4 | /questions/positive-affirmations/ (0.05) | leave | its own question; no same-need page found |
| /questions/affirmations-for-self-love/ | CNI | 0 | 4 | /questions/affirmations-for-confidence/ (0.03) | leave | its own question; no same-need page found |
| /questions/affirmations-for-sleep/ | CNI | 0 | 7 | /questions/sleep-stories-for-adults/ (0.05) | leave | its own question; no same-need page found |
| /questions/african-american-bible/ | IDX | 11 | 5 | /questions/black-bible-verses/ (0.03) | keep, strongest page | takes in 1 weaker page |
| /questions/african-american-vernacular-bible/ | UNK | 0 | 1 | /questions/bible-asmr-app/ (0.05) | merge into /questions/african-american-bible/ | same need as the indexed African American Bible page; unknown to Google, no views |
| /questions/bedtime-bible-stories/ | CNI | 0 | 6 | /questions/bible-stories-for-adults/ (0.04) | leave | for parents; "Bible stories for sleep" is for adults |
| /questions/bedtime-prayer/ | IDX | 0 | 7 | /questions/how-to-hold-a-night-vigil-at-home/ (0.03) | leave | indexed by Google |
| /questions/bible-affirmations/ | UNK | 0 | 6 | /questions/faith-declarations/ (0.14) | leave | its own question; no same-need page found |
| /questions/bible-asmr-app/ | UNK | 0 | 2 | /questions/bible-sleep-stories-no-ads/ (0.06) | merge into /questions/bible-asmr/ | same need as the hand-written Bible ASMR page; unknown to Google, no views |
| /questions/bible-asmr/ | CNI | 2 | 4 | /questions/whispered-bible-for-sleep/ (0.06) | keep, strongest page | takes in 1 weaker page |
| /questions/bible-chat-app-customer-service/ | UNK | 0 | 2 | /questions/bible-asmr-app/ (0.04) | merge into /questions/how-to-cancel-bible-chat-subscription/ | the page did not answer a Bible Chat support search; the cancel page covers cancelling and refunds; unknown to Google, no views |
| /questions/bible-chat-app-download/ | UNK | 0 | 1 | /questions/kjv-audio-bible-psalm-91/ (0.06) | merge into /free-bible-chat/ | same need as the free Bible chat page; unknown to Google, no views |
| /questions/bible-sleep-stories-no-ads/ | UNK | 0 | 1 | /questions/bible-stories-for-adults-for-sleep/ (0.07) | merge into /questions/bible-stories-for-sleep/ | same need as the hand-written Bible stories for sleep page; unknown to Google, no views |
| /questions/bible-stories-for-adults-for-sleep/ | UNK | 0 | 2 | /questions/bible-sleep-stories-no-ads/ (0.07) | merge into /questions/bible-stories-for-sleep/ | same need as the hand-written Bible stories for sleep page; unknown to Google, no views |
| /questions/bible-stories-for-adults/ | CNI | 15 | 11 | /questions/bible-stories-for-sleep/ (0.05) | leave | its own question; no same-need page found |
| /questions/bible-stories-for-sleep/ | UNK | 0 | 8 | /questions/when-worry-wont-let-you-sleep/ (0.05) | keep, strongest page | takes in 2 weaker pages |
| /questions/bible-verses-about-manifesting/ | UNK | 0 | 4 | /questions/manifesting-and-the-bible/ (0.09) | leave | its own question; no same-need page found |
| /questions/bible-verses-for-anxiety/ | CNI | 0 | 8 | /questions/bible-verses-for-sleep-and-anxiety/ (0.08) | leave | its own question; no same-need page found |
| /questions/bible-verses-for-grief/ | CNI | 10 | 3 | /questions/prayer-for-caregivers/ (0.04) | leave | its own question; no same-need page found |
| /questions/bible-verses-for-sleep-8-hours/ | UNK | 0 | 1 | /questions/bible-verses-for-sleep/ (0.05) | merge into /questions/bible-verses-for-sleep/ | same need as the indexed verses for sleep page; unknown to Google, no views |
| /questions/bible-verses-for-sleep-and-anxiety/ | CNI | 1 | 8 | /questions/bible-verses-for-anxiety/ (0.08) | leave | its own question; no same-need page found |
| /questions/bible-verses-for-sleep/ | IDX | 5 | 12 | /questions/psalms-for-sleep/ (0.09) | keep, strongest page | takes in 3 weaker pages |
| /questions/bible-verses-for-sleepless-nights/ | UNK | 0 | 4 | /questions/psalm-91-prayer-for-sleep/ (0.04) | merge into /questions/bible-verses-for-sleep/ | same need as the indexed verses for sleep page; this page was unknown to Google and had no views |
| /questions/black-bible-verses/ | IDX | 3 | 5 | /questions/black-history-in-the-bible/ (0.05) | leave | indexed by Google |
| /questions/black-christian/ | IDX | 3 | 5 | /black-bible-app/ (0.04) | leave | indexed by Google |
| /questions/black-history-in-the-bible/ | CNI | 1 | 5 | /questions/black-bible-verses/ (0.05) | leave | its own question; no same-need page found |
| /questions/christian-affirmations/ | UNK | 0 | 6 | /questions/faith-declarations/ (0.14) | leave | its own question; no same-need page found |
| /questions/christian-guided-breathing-with-bible-verses-for-overthinking/ | UNK | 0 | 1 | /questions/bible-chat-app-download/ (0.04) | leave | its own need (breathing for overthinking) |
| /questions/christian-short-films/ | UNK | 0 | 1 | /questions/short-bible-stories/ (0.03) | leave | its own question |
| /questions/crossover-night-prayer-points/ | CNI | 0 | 6 | /questions/watch-night-service/ (0.06) | leave | its own question; no same-need page found |
| /questions/daily-affirmations/ | CNI | 0 | 8 | /questions/how-to-write-affirmations/ (0.04) | leave | its own question; no same-need page found |
| /questions/daily-bible-declarations/ | IDX | 2 | 9 | /questions/bible-affirmations/ (0.08) | leave | indexed by Google |
| /questions/daily-devotional-for-black-woman/ | UNK | 0 | 2 | /questions/psalms-for-sleep-and-comfort/ (0.04) | merge into /questions/free-daily-devotional-for-black-women/ | same search in the singular; unknown to Google, no views |
| /questions/daily-devotional-tips/ | UNK | 0 | 1 | /questions/free-daily-devotional-for-black-women/ (0.05) | leave | how to keep a devotional habit, not a devotional itself |
| /questions/does-the-holy-bible-app-cost-money/ | UNK | 0 | 3 | /questions/is-there-a-bible-app-that-doesnt-require-internet/ (0.05) | leave | its own question (price of another app) |
| /questions/emotional-guidance-scale/ | UNK | 0 | 8 | /questions/focus-wheel/ (0.12) | leave | its own question; no same-need page found |
| /questions/faith-declarations/ | UNK | 0 | 6 | /questions/christian-affirmations/ (0.14) | leave | its own question; no same-need page found |
| /questions/feeling-invisible-bible-verses/ | UNK | 0 | 3 | /questions/when-god-feels-quiet/ (0.05) | leave | its own question; no same-need page found |
| /questions/focus-wheel/ | UNK | 0 | 8 | /questions/emotional-guidance-scale/ (0.12) | leave | its own question; no same-need page found |
| /questions/free-affirmation-app/ | CNI | 0 | 5 | /questions/how-to-cancel-i-am-affirmations-subscription/ (0.02) | leave | its own question; no same-need page found |
| /questions/free-bedtime-scripture-audio-no-credit-card-or-trial/ | UNK | 0 | 1 | /questions/bible-asmr-app/ (0.05) | leave | its own question; no same-need page found |
| /questions/free-daily-devotional-for-black-women/ | UNK | 0 | 2 | /questions/is-there-a-bible-app-that-doesnt-require-internet/ (0.05) | keep, strongest page | takes in 1 weaker page |
| /questions/glorify-app-reviews/ | CNI | 2 | 2 | /questions/hallow-app-review/ (0.10) | leave | its own question; no same-need page found |
| /questions/gratitude-affirmations/ | CNI | 0 | 3 | /questions/gratitude-journal-prompts/ (0.03) | leave | its own question; no same-need page found |
| /questions/gratitude-journal-prompts/ | CNI | 0 | 5 | /questions/gratitude-affirmations/ (0.03) | leave | its own question; no same-need page found |
| /questions/guided-visualization-for-sleep/ | CNI | 0 | 6 | /questions/sleep-stories-for-adults/ (0.06) | leave | its own question; no same-need page found |
| /questions/hallow-app-cost/ | CNI | 46 | 8 | /questions/glorify-app-reviews/ (0.06) | leave | its own question; no same-need page found |
| /questions/hallow-app-review/ | CNI | 9 | 4 | /questions/glorify-app-reviews/ (0.10) | leave | its own question; no same-need page found |
| /questions/haven-bible-chat/ | CNI | 11 | 4 | /questions/is-the-haven-bible-app-free/ (0.10) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-bible-app-subscription/ | CNI | 4 | 14 | /questions/how-to-cancel-haven-subscription/ (0.07) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-bible-chat-subscription/ | CNI | 117 | 22 | /bible-chat-promo-code/ (0.15) | keep, strongest page | takes in 1 weaker page |
| /questions/how-to-cancel-bible-shorts-subscription/ | UNK | 0 | 2 | /questions/how-to-cancel-haven-subscription/ (0.17) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-calm-subscription/ | CNI | 1 | 4 | /questions/how-to-cancel-headspace-subscription/ (0.17) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-haven-subscription/ | CNI | 34 | 4 | /questions/how-to-cancel-bible-shorts-subscription/ (0.17) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-headspace-subscription/ | CNI | 2 | 3 | /questions/how-to-cancel-calm-subscription/ (0.17) | leave | its own question; no same-need page found |
| /questions/how-to-cancel-i-am-affirmations-subscription/ | CNI | 5 | 4 | /questions/how-to-cancel-calm-subscription/ (0.10) | leave | its own question; no same-need page found |
| /questions/how-to-hold-a-night-vigil-at-home/ | CNI | 11 | 4 | /questions/bedtime-prayer/ (0.03) | leave | its own question; no same-need page found |
| /questions/how-to-manifest/ | CNI | 0 | 11 | /questions/scripting-manifestation/ (0.03) | leave | its own question; no same-need page found |
| /questions/how-to-start-reading-the-bible/ | CNI | 0 | 3 | /kjv-bible-app/ (0.04) | leave | its own question; no same-need page found |
| /questions/how-to-write-affirmations/ | CNI | 0 | 5 | /questions/daily-affirmations/ (0.04) | leave | its own question; no same-need page found |
| /questions/hush-harbor/ | UNK | 0 | 3 | /questions/black-bible-verses/ (0.04) | leave | its own question; no same-need page found |
| /questions/i-am-affirmations/ | CNI | 2 | 7 | /questions/how-to-write-affirmations/ (0.03) | leave | its own question; no same-need page found |
| /questions/is-creed-bible-app-free/ | CNI | 56 | 6 | /questions/is-the-haven-bible-app-free/ (0.12) | leave | its own question; no same-need page found |
| /questions/is-duomo-bible-app-free/ | IDX | 6 | 4 | /questions/hallow-app-review/ (0.06) | leave | indexed by Google |
| /questions/is-hallow-only-for-catholics/ | CNI | 12 | 4 | /best-bible-app-for-sleep/ (0.07) | leave | its own question; no same-need page found |
| /questions/is-manifesting-christian/ | UNK | 0 | 4 | /questions/law-of-attraction-in-the-bible/ (0.05) | leave | its own question; no same-need page found |
| /questions/is-my-ai-chat-private/ | CNI | 8 | 5 | /questions/is-this-conversation-private/ (0.03) | leave | privacy answer with its own claim, a different question from "is this conversation private" |
| /questions/is-stella-manifest-app-free/ | UNK | 0 | 3 | /compare/peace-be-still-vs-stella/ (0.32) | leave | its own question; no same-need page found |
| /questions/is-the-haven-bible-app-free/ | CNI | 50 | 9 | /questions/is-creed-bible-app-free/ (0.12) | leave | its own question; no same-need page found |
| /questions/is-there-a-bible-app-that-doesnt-require-internet/ | UNK | 0 | 1 | /questions/does-the-holy-bible-app-cost-money/ (0.05) | leave | its own question (offline) |
| /questions/is-this-conversation-private/ | UNK | 0 | 1 | /mindset/ (0.03) | leave | privacy answer with its own claim, a different question from "is my AI chat private" |
| /questions/journal-prompts-for-self-discovery/ | CNI | 0 | 6 | /questions/manifestation-journal-prompts/ (0.03) | leave | its own question; no same-need page found |
| /questions/journaling-prompts-for-anxiety/ | CNI | 1 | 3 | /questions/affirmations-for-anxiety/ (0.09) | leave | its own question; no same-need page found |
| /questions/kjv-audio-bible-psalm-91/ | UNK | 0 | 1 | /questions/bible-stories-for-adults-for-sleep/ (0.06) | merge into /questions/psalm-91-prayer-for-sleep/ | same psalm, same bedtime listening need as the Psalm 91 page; unknown to Google, no views |
| /questions/ladder-method/ | UNK | 0 | 8 | /questions/o-method-manifestation/ (0.03) | leave | its own question; no same-need page found |
| /questions/law-of-assumption-sleep-meditation/ | CNI | 5 | 10 | /questions/whispered-bible-for-sleep/ (0.03) | leave | its own question; no same-need page found |
| /questions/law-of-attraction-in-the-bible/ | UNK | 0 | 4 | /questions/is-manifesting-christian/ (0.05) | leave | its own question; no same-need page found |
| /questions/lotus-method/ | UNK | 0 | 9 | /questions/sock-method/ (0.08) | leave | its own question; no same-need page found |
| /questions/manifest-a-specific-person/ | UNK | 0 | 9 | /questions/whisper-method/ (0.04) | leave | its own question; no same-need page found |
| /questions/manifestation-app/ | CNI | 0 | 6 | /questions/free-affirmation-app/ (0.02) | leave | its own question; no same-need page found |
| /questions/manifestation-journal-prompts/ | CNI | 0 | 5 | /questions/journal-prompts-for-self-discovery/ (0.03) | leave | its own question; no same-need page found |
| /questions/manifesting-and-the-bible/ | UNK | 0 | 5 | /questions/bible-verses-about-manifesting/ (0.09) | leave | its own question; no same-need page found |
| /questions/mindset-app/ | CNI | 0 | 6 | /questions/free-affirmation-app/ (0.02) | leave | its own question; no same-need page found |
| /questions/morning-affirmations/ | CNI | 0 | 4 | /questions/affirmations-for-confidence/ (0.04) | leave | its own question; no same-need page found |
| /questions/neville-goddard-books/ | UNK | 0 | 5 | /questions/manifest-a-specific-person/ (0.03) | leave | its own question; no same-need page found |
| /questions/neville-goddard-revision/ | UNK | 0 | 8 | /questions/neville-goddard-techniques/ (0.02) | leave | its own question; no same-need page found |
| /questions/neville-goddard-techniques/ | UNK | 0 | 10 | /questions/neville-goddard/ (0.06) | leave | its own question; no same-need page found |
| /questions/neville-goddard/ | UNK | 0 | 5 | /questions/bible-verses-about-manifesting/ (0.07) | leave | its own question; no same-need page found |
| /questions/night-prayer/ | CNI | 4 | 3 | /questions/bible-verses-for-sleep-and-anxiety/ (0.05) | leave | its own question; no same-need page found |
| /questions/night-vigil-prayer-points/ | CNI | 0 | 7 | /questions/prayer-points-for-family/ (0.07) | leave | its own question; no same-need page found |
| /questions/o-method-manifestation/ | UNK | 0 | 4 | /questions/lotus-method/ (0.04) | leave | its own question; no same-need page found |
| /questions/positive-affirmations/ | CNI | 2 | 5 | /questions/affirmations-for-confidence/ (0.05) | leave | its own question; no same-need page found |
| /questions/positive-self-talk/ | CNI | 0 | 7 | /questions/i-am-affirmations/ (0.03) | leave | its own question; no same-need page found |
| /questions/prayer-for-caregivers/ | CNI | 0 | 2 | /questions/bible-verses-for-grief/ (0.04) | leave | its own question; no same-need page found |
| /questions/prayer-for-sleep/ | CNI | 8 | 10 | /questions/psalms-for-sleep/ (0.08) | leave | its own question; no same-need page found |
| /questions/prayer-points-app/ | CNI | 0 | 2 | /prayer-points/ (0.03) | leave | its own question; no same-need page found |
| /questions/prayer-points-for-family/ | CNI | 0 | 7 | /questions/night-vigil-prayer-points/ (0.07) | leave | its own question; no same-need page found |
| /questions/prayer-points-for-journey-mercies/ | CNI | 4 | 4 | /questions/bedtime-prayer/ (0.03) | leave | its own question; no same-need page found |
| /questions/private-journal-app/ | CNI | 0 | 7 | /questions/is-my-ai-chat-private/ (0.02) | leave | its own question; no same-need page found |
| /questions/psalm-23-sleep-meditation/ | UNK | 0 | 1 | /questions/is-there-a-bible-app-that-doesnt-require-internet/ (0.04) | leave | Psalm 23 meditation: its own psalm and its own need |
| /questions/psalm-91-prayer-for-sleep/ | UNK | 0 | 3 | /questions/bible-verses-for-sleepless-nights/ (0.04) | keep, strongest page | takes in 1 weaker page |
| /questions/psalms-for-sleep-and-comfort/ | UNK | 0 | 1 | /questions/what-is-the-bible-verse-for-sleep-prayer/ (0.04) | merge into /questions/psalms-for-sleep/ | same need as the indexed psalms for sleep page; unknown to Google, no views |
| /questions/psalms-for-sleep/ | IDX | 1 | 15 | /questions/bible-verses-for-sleep/ (0.09) | keep, strongest page | takes in 1 weaker page |
| /questions/rampage-of-appreciation/ | UNK | 0 | 8 | /questions/abraham-hicks-meditation/ (0.11) | leave | its own question; no same-need page found |
| /questions/sats-method/ | UNK | 0 | 9 | /questions/o-method-manifestation/ (0.03) | leave | its own question; no same-need page found |
| /questions/scripting-manifestation/ | CNI | 2 | 5 | /questions/how-to-manifest/ (0.03) | leave | its own question; no same-need page found |
| /questions/short-bible-stories/ | UNK | 0 | 5 | /compare/peace-be-still-vs-bible-shorts/ (0.05) | leave | its own question; no same-need page found |
| /questions/sleep-stories-for-adults/ | CNI | 0 | 6 | /questions/guided-visualization-for-sleep/ (0.06) | leave | its own question; no same-need page found |
| /questions/sock-method/ | UNK | 0 | 9 | /questions/lotus-method/ (0.08) | leave | its own question; no same-need page found |
| /questions/was-bathsheba-black-in-the-bible/ | CNI | 16 | 3 | /questions/black-bible-verses/ (0.02) | leave | its own question; no same-need page found |
| /questions/was-jesus-black-in-the-bible/ | CNI | 8 | 3 | /questions/was-samson-black-in-the-bible/ (0.02) | leave | its own question; no same-need page found |
| /questions/was-samson-black-in-the-bible/ | IDX | 21 | 3 | /questions/was-jesus-black-in-the-bible/ (0.02) | leave | indexed by Google |
| /questions/watch-night-service/ | CNI | 10 | 3 | /questions/crossover-night-prayer-points/ (0.06) | leave | its own question; no same-need page found |
| /questions/what-is-the-bible-verse-for-sleep-prayer/ | UNK | 0 | 2 | /questions/psalms-for-sleep-and-comfort/ (0.04) | merge into /questions/bible-verses-for-sleep/ | same need as the indexed verses for sleep page; unknown to Google, no views |
| /questions/what-is-the-law-of-assumption/ | UNK | 0 | 10 | /questions/neville-goddard-techniques/ (0.04) | leave | its own question; no same-need page found |
| /questions/what-tribe-are-black-people-in-the-bible-verse/ | UNK | 0 | 1 | /questions/who-are-black-americans-in-the-bible/ (0.05) | merge into /questions/who-are-black-people-in-the-bible/ | same question as the indexed page; unknown to Google, no views |
| /questions/when-god-feels-quiet/ | UNK | 0 | 3 | /questions/bible-affirmations/ (0.05) | leave | its own question; no same-need page found |
| /questions/when-worry-wont-let-you-sleep/ | UNK | 0 | 3 | /questions/bible-verses-for-anxiety/ (0.08) | leave | its own question; no same-need page found |
| /questions/whisper-method/ | UNK | 0 | 9 | /questions/lotus-method/ (0.04) | leave | its own question; no same-need page found |
| /questions/whispered-bible-for-sleep/ | CNI | 2 | 10 | /questions/bible-asmr/ (0.06) | leave | its own question; no same-need page found |
| /questions/who-are-black-americans-in-the-bible/ | UNK | 0 | 1 | /questions/what-tribe-are-black-people-in-the-bible-verse/ (0.05) | merge into /questions/who-are-black-people-in-the-bible/ | same question as the indexed page; unknown to Google, no views |
| /questions/who-are-black-people-in-the-bible/ | IDX | 1 | 13 | /questions/black-history-in-the-bible/ (0.04) | keep, strongest page | takes in 2 weaker pages |
| /sg/ | UNK | 0 | 2 | - | leave | home, country, language, help or list page |
| /stella-promo-code/ | CNI | 0 | 80 | /questions/is-stella-manifest-app-free/ (0.32) | leave | code or comparison page (28 Dec promo work) |
| /support | CNI | 0 | 190 | /questions/how-to-cancel-bible-shorts-subscription/ (0.01) | leave | home, country, language, help or list page |
| /es/ | IDX | 1 | 208 | /es/mentalidad/ (0.13) | leave | indexed by Google |
| /es/chat-biblico-gratis/ | CNI | 6 | 12 | /es/preguntas/como-cancelar-bible-chat/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/mentalidad/ | CNI | 0 | 31 | /es/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/ | CNI | 0 | 54 | /es/mentalidad/ (0.03) | leave | home, country, language, help or list page |
| /es/preguntas/abraham-hicks-ensenanzas/ | UNK | 0 | 8 | /es/preguntas/meditacion-abraham-hicks/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-biblicas/ | UNK | 0 | 6 | /es/preguntas/declaraciones-de-fe/ (0.15) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-cristianas/ | UNK | 0 | 6 | /es/preguntas/declaraciones-de-fe/ (0.16) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-diarias/ | CNI | 0 | 6 | /es/preguntas/afirmaciones-positivas/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-poderosas/ | CNI | 0 | 4 | /es/preguntas/afirmaciones-positivas/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-positivas/ | CNI | 1 | 6 | /es/preguntas/afirmaciones-poderosas/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/afirmaciones-yo-soy/ | CNI | 1 | 4 | /es/preguntas/afirmaciones-diarias/ (0.02) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/ayuno-de-21-dias/ | CNI | 0 | 3 | /es/preguntas/culto-de-fin-de-ano/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/como-cancelar-bible-chat/ | UNK | 0 | 1 | /es/chat-biblico-gratis/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/como-manifestar/ | CNI | 0 | 10 | /es/mentalidad/ (0.02) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/cuentos-para-dormir-adultos/ | CNI | 0 | 3 | /es/preguntas/meditacion-guiada-para-dormir/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/culto-de-fin-de-ano/ | CNI | 0 | 3 | /es/preguntas/ayuno-de-21-dias/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/declaraciones-de-fe/ | UNK | 0 | 6 | /es/preguntas/afirmaciones-cristianas/ (0.16) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/devocional-diario/ | CNI | 1 | 8 | /es/preguntas/afirmaciones-biblicas/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/diario-de-gratitud/ | CNI | 0 | 4 | /es/preguntas/frases-de-gratitud/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/escala-de-guia-emocional/ | UNK | 0 | 8 | /es/preguntas/rueda-del-enfoque/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/frases-de-gratitud/ | CNI | 0 | 3 | /es/preguntas/diario-de-gratitud/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/historias-de-la-biblia/ | UNK | 0 | 1 | /es/chat-biblico-gratis/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/libros-de-neville-goddard/ | UNK | 0 | 5 | /es/preguntas/neville-goddard/ (0.12) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/manifestar-a-una-persona-especifica/ | UNK | 0 | 9 | /es/preguntas/metodo-del-susurro/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/meditacion-abraham-hicks/ | UNK | 0 | 8 | /es/preguntas/abraham-hicks-ensenanzas/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/meditacion-guiada-para-dormir/ | CNI | 0 | 5 | /es/preguntas/cuentos-para-dormir-adultos/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-369/ | UNK | 0 | 9 | /es/preguntas/metodo-del-susurro/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-de-la-escalera/ | UNK | 0 | 8 | /es/preguntas/metodo-o-manifestacion/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-del-calcetin/ | UNK | 0 | 9 | /es/preguntas/metodo-del-loto/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-del-loto/ | UNK | 0 | 9 | /es/preguntas/metodo-del-calcetin/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-del-susurro/ | UNK | 0 | 9 | /es/preguntas/manifestar-a-una-persona-especifica/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-o-manifestacion/ | UNK | 0 | 4 | /es/preguntas/metodo-del-loto/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/metodo-sats/ | UNK | 0 | 9 | /es/preguntas/metodo-o-manifestacion/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/neville-goddard/ | UNK | 0 | 5 | /es/preguntas/libros-de-neville-goddard/ (0.12) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-de-la-manana-de-hoy/ | CNI | 0 | 4 | /es/preguntas/versiculos-de-fortaleza/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-de-la-manana/ | CNI | 0 | 4 | /es/preguntas/oracion-de-la-manana-de-hoy/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-de-la-noche/ | CNI | 0 | 8 | /es/preguntas/oracion-para-dormir/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-para-dormir-en-paz/ | CNI | 0 | 5 | /es/preguntas/oracion-para-dormir/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-para-dormir/ | CNI | 2 | 6 | /es/preguntas/oracion-de-la-noche/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/oracion-por-la-noche/ | CNI | 0 | 5 | /es/preguntas/oracion-de-la-noche/ (0.01) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/que-es-la-ley-de-la-asuncion/ | UNK | 0 | 10 | /es/preguntas/tecnicas-de-neville-goddard/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/racha-de-apreciacion/ | UNK | 0 | 8 | /es/preguntas/rueda-del-enfoque/ (0.12) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/revision-neville-goddard/ | UNK | 0 | 8 | /es/preguntas/tecnicas-de-neville-goddard/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/rueda-del-enfoque/ | UNK | 0 | 8 | /es/preguntas/escala-de-guia-emocional/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/salmo-4-8/ | CNI | 48 | 5 | /es/preguntas/salmos-para-dormir/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/salmo-91-reina-valera/ | CNI | 2 | 4 | /es/preguntas/salmo-91-salmo-23/ (0.29) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/salmo-91-salmo-23/ | CNI | 0 | 4 | /es/preguntas/salmo-91-reina-valera/ (0.29) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/salmos-para-dormir/ | CNI | 0 | 11 | /es/preguntas/salmo-91-reina-valera/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/tecnicas-de-neville-goddard/ | UNK | 0 | 10 | /es/preguntas/neville-goddard/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/versiculos-de-agradecimiento/ | CNI | 2 | 4 | /es/preguntas/oracion-de-la-manana-de-hoy/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/versiculos-de-fe/ | UNK | 0 | 5 | /es/preguntas/libros-de-neville-goddard/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/versiculos-de-fortaleza/ | CNI | 0 | 7 | /es/preguntas/afirmaciones-biblicas/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/versiculos-para-el-duelo/ | CNI | 0 | 1 | /es/preguntas/versiculos-de-agradecimiento/ (0.03) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/preguntas/versiculos-para-jovenes/ | CNI | 16 | 2 | /es/preguntas/versiculos-de-fortaleza/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /es/soporte | CNI | 0 | 55 | /es/preguntas/como-cancelar-bible-chat/ (0.01) | leave | home, country, language, help or list page |
| /ko/ | IDX | 0 | 113 | /kr/ (0.10) | leave | indexed by Google |
| /ko/questions/369-method/ | UNK | 0 | 9 | /ko/questions/sock-method/ (0.10) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/abraham-hicks-meditation/ | UNK | 0 | 7 | /ko/questions/rampage-of-appreciation/ (0.17) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/abraham-hicks/ | UNK | 0 | 7 | /ko/questions/emotional-guidance-scale/ (0.23) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/bible-affirmations/ | UNK | 0 | 6 | /ko/questions/faith-declarations/ (0.19) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/christian-affirmations/ | UNK | 0 | 5 | /ko/questions/faith-declarations/ (0.20) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/dawn-prayer-bible-verses/ | CNI | 0 | 6 | /ko/questions/new-year-dawn-prayer-6-days/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/dawn-prayer-for-children/ | CNI | 0 | 4 | /ko/questions/new-year-dawn-prayer-6-days/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/emotional-guidance-scale/ | UNK | 0 | 7 | /ko/questions/abraham-hicks/ (0.23) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/faith-declarations/ | UNK | 0 | 5 | /ko/questions/christian-affirmations/ (0.20) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/focus-wheel/ | UNK | 0 | 7 | /ko/questions/rampage-of-appreciation/ (0.18) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/ladder-method/ | UNK | 0 | 7 | /ko/questions/neville-goddard-revision/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/lotus-method/ | UNK | 0 | 8 | /ko/questions/sock-method/ (0.15) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/manifest-a-specific-person/ | UNK | 0 | 8 | /ko/questions/whisper-method/ (0.22) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/neville-goddard-books/ | UNK | 0 | 4 | /ko/questions/neville-goddard/ (0.14) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/neville-goddard-revision/ | UNK | 0 | 7 | /ko/questions/neville-goddard-techniques/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/neville-goddard-techniques/ | UNK | 0 | 9 | /ko/questions/what-is-the-law-of-assumption/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/neville-goddard/ | UNK | 0 | 4 | /ko/questions/neville-goddard-books/ (0.14) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/new-year-dawn-prayer-6-days/ | CNI | 0 | 4 | /ko/questions/dawn-prayer-bible-verses/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/o-method-manifestation/ | UNK | 0 | 3 | /ko/questions/lotus-method/ (0.12) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/rampage-of-appreciation/ | UNK | 0 | 8 | /ko/questions/focus-wheel/ (0.18) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/saebyeok-gido-app/ | CNI | 0 | 2 | /ko/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/saebyeok-gido-at-home/ | CNI | 2 | 6 | /ko/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/saebyeok-gido-time/ | CNI | 5 | 3 | /ko/questions/saebyeok-gido-app/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/sats-method/ | UNK | 0 | 9 | /ko/questions/what-is-the-law-of-assumption/ (0.07) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/sock-method/ | UNK | 0 | 8 | /ko/questions/lotus-method/ (0.15) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/special-dawn-prayer/ | CNI | 3 | 6 | /ko/questions/new-year-dawn-prayer-6-days/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/what-is-the-law-of-assumption/ | UNK | 0 | 9 | /ko/questions/neville-goddard-techniques/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /ko/questions/whisper-method/ | UNK | 0 | 8 | /ko/questions/manifest-a-specific-person/ (0.22) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /kr/ | UNK | 0 | 2 | /ko/ (0.10) | leave | home, country, language, help or list page |
| /hk/ | UNK | 0 | 2 | /tw/ (0.85) | leave | home, country, language, help or list page |
| /tw/ | UNK | 0 | 2 | /hk/ (0.85) | leave | home, country, language, help or list page |
| /zh/ | IDX | 1 | 112 | /zh/questions/morning-prayer-bible-verses/ (0.10) | leave | indexed by Google |
| /zh/questions/369-method/ | UNK | 0 | 11 | /zh/questions/sock-method/ (0.09) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/abraham-hicks-meditation/ | UNK | 0 | 7 | /zh/questions/rampage-of-appreciation/ (0.17) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/abraham-hicks/ | UNK | 0 | 7 | /zh/questions/emotional-guidance-scale/ (0.23) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/bedtime-prayer/ | CNI | 2 | 10 | /zh/questions/prayer-when-you-cannot-sleep/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/bible-affirmations/ | UNK | 0 | 8 | /zh/questions/faith-declarations/ (0.20) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/bible-app-without-ads/ | CNI | 0 | 2 | /zh/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/bible-verses-for-sleepless-nights/ | CNI | 0 | 8 | /zh/questions/prayer-when-you-cannot-sleep/ (0.15) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/christian-affirmations/ | UNK | 0 | 5 | /zh/questions/faith-declarations/ (0.22) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/emotional-guidance-scale/ | UNK | 0 | 7 | /zh/questions/abraham-hicks/ (0.23) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/evening-prayer/ | CNI | 0 | 4 | /zh/questions/prayer-when-you-cannot-sleep/ (0.04) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/faith-declarations/ | UNK | 0 | 5 | /zh/questions/christian-affirmations/ (0.22) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/focus-wheel/ | UNK | 0 | 7 | /zh/questions/rampage-of-appreciation/ (0.19) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/ladder-method/ | UNK | 0 | 7 | /zh/questions/sats-method/ (0.05) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/lotus-method/ | UNK | 0 | 8 | /zh/questions/sock-method/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/manifest-a-specific-person/ | UNK | 0 | 8 | /zh/questions/whisper-method/ (0.20) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/morning-prayer-bible-verses/ | CNI | 0 | 4 | /zh/questions/bible-verses-for-sleepless-nights/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/neville-goddard-books/ | UNK | 0 | 4 | /zh/questions/neville-goddard/ (0.14) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/neville-goddard-revision/ | UNK | 0 | 7 | /zh/questions/neville-goddard-techniques/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/neville-goddard-techniques/ | UNK | 0 | 9 | /zh/questions/what-is-the-law-of-assumption/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/neville-goddard/ | UNK | 0 | 4 | /zh/questions/neville-goddard-books/ (0.14) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/o-method-manifestation/ | UNK | 0 | 3 | /zh/questions/lotus-method/ (0.11) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/prayer-when-you-cannot-sleep/ | CNI | 0 | 3 | /zh/questions/bible-verses-for-sleepless-nights/ (0.15) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/rampage-of-appreciation/ | UNK | 0 | 10 | /zh/questions/focus-wheel/ (0.19) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/sats-method/ | UNK | 0 | 11 | /zh/questions/what-is-the-law-of-assumption/ (0.06) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/sock-method/ | UNK | 0 | 8 | /zh/questions/lotus-method/ (0.13) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/what-is-the-law-of-assumption/ | UNK | 0 | 9 | /zh/questions/neville-goddard-techniques/ (0.08) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
| /zh/questions/whisper-method/ | UNK | 0 | 8 | /zh/questions/manifest-a-specific-person/ (0.20) | leave | its own use; no close copy in its language; a redirect would only remove an answer |
