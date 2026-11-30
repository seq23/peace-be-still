# Google Play custom store listings (Peace Be Still)

One file per listing, one per App Store custom product page (store/custom/<page>.md). Each is entered by hand in
Play Console > Grow users > Store presence > Store listings > Create custom store listing (Play has no API for
custom listings), audience "Users who visit via a unique URL" with the URL parameter on the `URL parameter:` line,
no country targeting. Contact details, privacy policy and category are shared with the main listing.

- `<page>.md`: the listing text per Play language (`## en-US`, `## es-US`, `## ko-KR`, `## zh-CN`, `## zh-TW`); the first section is
  the default slot (en-US). A listing in one language (Mi Refugio, 새벽기도, 和合本圣经) carries that language in en-US too.
- `<page>/<lang>/phone/NN-key.png`: phone screenshots, 1080x1920, no alpha, in order.
- `<page>/<lang>/feature-graphic.png`: 1024x500, no alpha.
- `icon-512.png`: the app icon at 512x512 with alpha (the same on every listing).
- `shots.json`: every screen's text on screen, from the run that made the pictures.

Made by `.github/workflows/store-shots.yml` (scripts/store-shots/shots.mjs) on GitHub's runners and copied here only by
`node scripts/store-shots/take.mjs <run id>`, exactly that green run's files (`store/shots-proof.json`; ci.yml `store-proof`).
A re-shoot is a full run, never a few files swapped by hand.

The Korean (saebyeok) and Chinese (chinese-bible) listings go live with 1.0.1, the build with those screens: saved as
drafts in Play Console (Managed publishing on) and published the day 1.0.1 is live on Google Play. app/test/releaseGate.unit.ts checks the text, the pictures and the record.
The site links each listing from the same pages as its App Store page (site/config/store.json `play_listing`).
