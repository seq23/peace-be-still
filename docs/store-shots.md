# Store screenshots: the storyboard (29 Nov 2026)

Her rule: "make as many screenshots as the app store allows for all apps fill it up to max and put our best foot
forward -----always use the POV of an expert marketer". Every caption and screen is defined once, in
`scripts/store-shots/shots.mjs`, and captured by `.github/workflows/store-shots.yml` on GitHub's runners from a web
preview built from the commit the run is on (so a version's pictures are taken before it lands). `app/test/releaseGate.unit.ts` holds the counts (10 per App Store size, 8 per Play listing), the
sizes, the word rules for every headline and sub line, and checks that each chat shot is a real AI answer.

## What the top faith and sleep apps do (read 29 Nov 2026 from their public App Store pages)
- **Bible App (YouVersion):** opens on a full-bleed Psalm 23 with "Start your day with Truth". Shot 2 is "God's Word.
  100% Free." over the home screen. Shot 3 is reviews. Then the reader ("Study the Bible at any time, even offline").
- **Hallow:** big, short headlines of 3 to 5 words, with a seasonal theme across the whole set, a "#1" claim and celebrity
  faces. Reviews in shot 4, and the product screen sits inside a phone under the headline.
- **The pattern we take:** the first 3 sell on their own, each with one benefit headline of up to about 6 words. A
  quieter sub line says what is on the screen. The real screen sits under the caption, a "free" or "why us" shot
  comes early, and the price screen is never the opener.
- **What we skip:** review quotes and "#1" claims (we have neither to quote truthfully), faces (no pictures in the
  app), and seasonal art (it goes stale, and every change to Apple's shots needs a new app version).

## Rules every set follows
- Shots 1 to 3 are the most beautiful real screens: the Psalm Nights player mid-night, Bible chat answering a real
  question (the live free-lane answer, kept in `shots.json`), and the Morning Word declaration.
- One benefit headline and one sub line per shot, in the brand's type (Libre Caslon Text, Figtree; Noto Serif and Sans
  in Korean and Chinese), on linen for light screens and night for sleep screens.
- No price screen and no amount of money in any picture, default or custom, Apple or Play: Apple guideline 2.3.7
  says screenshots carry no prices. A release-gate test reads each shot's on-screen text. "Write your own night"
  (paid, 18+) appears only on the Imagination Nights pages, never on a default page a teen sees.
- Each adult custom product page ends on a screen a free user has, never "unlimited" (`CUSTOM_LAST` in `shots.mjs`).
  Imagination Nights is the exception: it ends on "Write your own night" (paid and 18+, said on the picture). Its
  old price picture is dropped when the draft is arranged: the order is 01, 03, then 02-own-night.
- The "why us" shot says only what the built app does: no ads, no trial, the free part stays free (the listing's own
  promotional text). It names no competitor.
- No message count in any picture ("3 of 5 messages left today"): a replayed answer is shown with no count, "Write
  your own night" is pictured after the screen is opened again (the draft is kept, the count is not), and the capture
  fails on the app's count words in any language (`scripts/store-shots/badScreen.mjs`).
- Korean and Chinese captions say when the audio is in English (the app says so on the Nights screen).
- No empty or near-empty screen. "Made for you" with one row is out.
- No English on a Korean or Chinese screen (only the app's name and "AI"; the capture fails on any other English
  word). The daily story and the night titles are English, so Today and Nights are left out of those sets; Bible
  chapters for a night worry stand in (Psalm 4, Psalm 91, Matthew 6:34) beside the chat, the dawn word and grief.
- No Bible search shot in Korean or Chinese: the search matches whole words only (FTS), so a word inside a longer
  Korean or Chinese word finds nothing. The app's search needs a fix before it is shown there.
- Every picture is taken on one pinned day (`scripts/store-shots/day.mjs`), an ordinary Monday, so none dates itself to a
  feast; a story picture without its painting fails the run. The paintings are read from the live Worker, because the
  staging one the preview names holds only one.

- Own voice (1.1.0) is iPhone only, so the web preview hides it unless asked. For the 1.1.0 recapture, `shots.mjs` seeds `pbs-preview-store` = `apple` for the Apple set only (never a Google Play set), so Morning Word shows the line.
- The web preview's sample nights ("Sample grief night (preview)") are hidden: a phone or store build never lists them.
- The Korean and Chinese community listings' chat screen replays the real answer saved in
  `scripts/store-shots/chat/<language>.json` (checked word for word by the release gate). Every other chat shot
  replays the real answer the live Worker gave that shot in an earlier run (`scripts/store-shots/chat/live.json`,
  keyed by shot id and the exact question). Asking live spent the free daily allowance real people chat on (30 Nov
  2026: free rungs used up, 99 "busy" answers). Only a shot whose question is new or changed asks live (the log says
  `chat asks live`); record its answer after a clean run:
  `node scripts/store-shots/record.mjs <run-id>:<shots.json> ...` (oldest run first; only clean real answers).

## Counts
| Store | Listing | Languages | Shots |
|---|---|---|---|
| App Store | default page | en-US, es-MX, ko, zh-Hans, zh-Hant | 10 each, at 6.9" and 6.5" (iPad: `supportsTablet` is off) |
| App Store | Imagination Nights custom page | en-US | "Write your own night" (slot 2, recaptured) |
| App Store | 새벽기도 and 和合本 custom pages | ko; zh-Hans, zh-Hant | 5 each, the Play listing's screens (captured with the rest) |
| Google Play | main listing | en-US, es-US, ko-KR, zh-CN, zh-TW | 8 phone each + feature graphic |
| Google Play | 10 custom listings (incl. 새벽기도 and 和合本圣经) | 13 listing languages | 8 phone each + feature graphic |

## From the run to store/ (PR #191 review, 30 Nov 2026)
- **Only one green run's bytes go in.** A full run's `proof` job bundles every picture with its sha256
  (`store-shots-store`, `store-shots-proof`); `node scripts/store-shots/take.mjs <run id>` replaces every captured file in
  store/ with that bundle and copies `store/shots-proof.json`. Never copy, re-make or edit a picture by hand.
- **ci.yml `store-proof`** fails when any committed picture or shots.json differs from the proof, and (on a PR touching
  them or the capture) when the run is not green, not on the proof's commit, or the capture changed after it.
- **Clean edges:** every shot is moved to the nearest scroll position where no text line or button is cut by the frame,
  and a cut line fails the run (`scripts/store-shots/frame.mjs`). The Korean and Chinese closing "free" shot is Isaiah 55
  from the chapter's top ("without money and without price"), as is Morning Word's.

## How each store gets them
- **Google Play main listing:** an edit through the Play Developer API (the `play-release.mjs` pattern in keepmyproof,
  `listings/<lang>/phoneScreenshots` and `featureGraphic`; PBS's own staging copy is
  `~/Work/tasks/logs/pbs-101-stage-scripts/stage-play.mjs`). This account sends every saved change to review at once.
- **Google Play custom listings:** Play Console by hand (Play has no API for custom listings), one listing at a time,
  phone shots uploaded one by one in order, then "Send changes for review". AI labels stay as declared on 28 Nov.
- **App Store:** a live version's screenshots cannot change. They go on with the next version in App Store Connect
  (the `stage-asc.mjs` pattern: `appScreenshotSets` for APP_IPHONE_67 and APP_IPHONE_65 per localization).
