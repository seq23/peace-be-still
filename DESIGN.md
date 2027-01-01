# DESIGN.md — Peace Be Still

Peace Be Still's approved brand (18 Nov 2026) pairs a warm daylight page with calm water at night. Use this guide for app screens, web pages and brand assets. The [design skill](#where-to-look) and the Peace Be Still brain's Voice and Settled decisions govern brand choices.

## Tokens

### Colour

The site uses CSS variables and the app uses `usePalette()`. Both follow the device's appearance. The app also switches to night in the small hours. Sources: [site palette](site/public/styles.css#L3-L18), [app palette](app/src/theme/tokens.ts#L1-L11), [app theme selection](app/src/ui/index.tsx#L11-L20).

| Role | Site / app token | Light | Dark |
|---|---|---|---|
| Page | `--surface` / `bg` | `#F4F0E6` | `#0E1A22` |
| Card | `--surface-raised` / `card` | `#FFFDF8` | `#16252F` |
| Hairline | `--line` / `line` | `#DCD5C6` | `#2A3B46` |
| Text | `--ink` / `ink` | `#0E1A22` | `#F4F0E6` |
| Secondary text | `--ink-muted` / `muted` | `#4F5B63` | `#A9B6BC` |
| Still water, for actions and links | `--still-water` / `accent` | `#1D6A64` | `#86CBC1` |
| Filled button text | `--on-still-water` / `on` | `#FFFFFF` | `#0E1A22` |
| Wine, for errors | `--wine` / `wine` | `#A3303A` | `#F28B8B` |

- **Night surfaces** use the dark palette in either mode. Use `--night` and its companion variables on web, and the `night` object in the app. Play and progress use `--night-glow` / `night.glow` (`#86CBC1`). See [site media styles](site/public/styles.css#L64-L98) and [NowPlaying](app/src/screens/listen/NowPlaying.tsx#L309-L344).
- **Dawn** (`#E0A33E`, `--dawn` / `dawn`) marks God's Word artwork and verse references on night. Mindset uses still water. The approved skill keeps dawn on night surfaces. The [current homepage](site/public/styles.css#L223-L228) also uses it as the decorative top border of the God's Word card in both modes.

### Type

| Role | Face | Sizes in use |
|---|---|---|
| Titles, scripture and spoken lines | Libre Caslon Text. App regular and italic, web regular, bold and italic. | App headings 30 / 21 / 17 pt. Site home headings 34–52 / 25–32 / 20 px. |
| Body and controls | Figtree. App 400 and 600, web 400–700. | App body and primary control 16 pt. Site body and primary control 17 px. |
| Small uppercase labels, times and prices | Spline Sans Mono 500 | Labels 12 pt on app and 12 px on web. |

See [app font tokens](app/src/theme/tokens.ts#L13-L20), [app typography](app/src/ui/index.tsx#L171-L183), [web font faces](site/public/fonts/fonts.css), and [web typography](site/public/styles.css#L20-L51). Preserve the [web's Korean and Simplified Chinese fallbacks and wrapping](site/public/styles.css#L210-L219) and the [app's CJK label and wrapping rules](app/src/ui/index.tsx#L32-L64).

### Spacing and radius

| | App | Site |
|---|---|---|
| Page rhythm | `Screen` uses 20 pt gutters, a 14 pt content gap and a 520 pt maximum width. | `.wrap` uses at least 20 px gutters and a 1080 px maximum width. Standard sections use 56 px vertical padding. |
| Cards | 18 pt radius, 16 pt padding, 8 pt gap. | 20 px radius, 22 px padding, 10 px gap. Journey tiles have an 18 px radius and verse panels have a 16 px radius. |
| Actions | `PillButton` is at least 52 pt high with a 999 pt radius. `TextLink` is at least 44 pt high. | `.btn` is at least 52 px high with a 999 px radius. Door links are at least 44 px high. |

See [app primitives](app/src/ui/index.tsx#L102-L119), [app layout styles](app/src/ui/index.tsx#L171-L183), and the [site stylesheet](site/public/styles.css).

## Components in use

- **Logo and mark.** Use the wave over a flat line on a rounded tile. The light tile has a night wave and still-water line. The dark app icon has a linen wave and dawn line. The dark in-app Mindset mark uses a still-water line. Reuse [app `Mark` and `Logo`](app/src/ui/index.tsx#L145-L168) and the [web brand assets](site/public/brand/).
- **Buttons and links.** Use one filled still-water pill per screen when there's a primary action. Lead with a verb and use the trailing › in the app. Use `TextLink` for secondary actions. The site uses dedicated store cards and badges from [shared page parts](site/content/parts.mjs#L221-L259).
- **Doors and journeys.** Give both home door cards equal weight. The site uses `.doors`, `.card` and `.jr` in the [home template](site/content/home.mjs). The app pairs the raised, bordered [`Card`](app/src/ui/index.tsx#L67-L78) with [`DoorArt` and `JourneyArt`](app/src/ui/art.tsx).
- **Scripture.** Reuse [`ScriptureText`](app/src/ui/scripture.tsx) in the app and the [shared scripture renderer](site/content/scripture.mjs) on web. Site verse panels and bands pair linen scripture with dawn references on night.
- **Sleep player.** Psalm Nights and Imagination Nights stay on night in either mode, with a round still-water play control, muted times and a dimming screen. See [NowPlaying](app/src/screens/listen/NowPlaying.tsx) and the site's `.phone.night` previews in the [home template](site/content/home.mjs).

## Voice

Write warmly, plainly and without pressure. On the faith door, use a Black church voice for Hush Harbor and let Scripture speak for itself.

## Do / don't

**Do**

- Use the existing tokens, primitives and logo files. Check light and dark, keeping sleep playback on night.
- Keep God's Word and Mindset journeys separate. The shared home can name both plainly. Keep manifestation language on the Mindset side or in the shared home copy that introduces it.
- **Link pictures (Sequoia, 1 Jan 2027).** Three Bible pictures carry paintings today: Hush Harbor (a Black family; English pages about Hush Harbor or for Black readers), standard English (the lamp painting), and Spanish, which is Mi Refugio (the same painting, Spanish words, one file for every Spanish Bible page). Korean and Chinese pictures get art later from a separate panel. The page lists are in [link-pictures.mjs](site/content/link-pictures.mjs).
- Quote Scripture word for word with book, chapter and verse. Use KJV in English, Reina-Valera 1909 in Spanish, 개역한글 (1961) in Korean and the 1919 和合本 in Simplified Chinese on the site.
- Write “Hush Harbor · Black Bible Chat & Stories” on first mention and “Morning Word · Daily Declarations” for that journey. Use “Bible stories told in a Black church voice” when describing Hush Harbor stories.

**Don't**

- Use dawn for text on linen or for Mindset. Keep wine for real errors.
- Add moons, starfields, sparkles, crystals, lotus, purple, flames or embers. Keep crosses, doves and praying hands out of the icon.
- Claim illustrated stories, promise outcomes or health benefits, add launch dates or trial and urgency language, guilt people over streaks, or speak as Jesus or God. Follow the naming rules in [CLAUDE.md](CLAUDE.md).

## Where to look

- Approved brand and voice live in `~/.claude/skills/design-every-tongue/SKILL.md` and `~/Brains/peace-be-still.md` under Voice and Settled decisions.
- The [design system](https://claude.ai/artifact/WMt8Wqj8TNvNKEJ1P9PHT4) holds the approved logo files and [the app mock-ups](https://claude.ai/artifact/MwE1ZH9G9xEq199DHQCuFM) show the brand in use.
- Compare the [live homepage](https://peacebestillapp.com/) and [live stylesheet](https://peacebestillapp.com/styles.css) with [site styles](site/public/styles.css) and [app tokens](app/src/theme/tokens.ts).
