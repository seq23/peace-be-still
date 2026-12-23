# The device gate (Simulator)

Peace Be Still's real iPhone app, built from the PR's commit, runs on an iOS Simulator on a free GitHub macOS runner
(public repo), and a robot (AXe) taps through every journey a person uses. Workflow: `.github/workflows/device-gate.yml`
(when the app changes (once on a finished pull request, started by `land`, which will not merge without a green result on that exact commit (by hand: `gh workflow run device-gate.yml --ref <branch>`), and on a merge to main, when the change touches the workflow's `paths`: the build paths, the gate's own folder and the workflow file; a push to a pull request starts no test and only cancels the older commit's unfinished one), by hand before each store build, or a push to a `device-gate/mutate*` branch; never on a timer (her ruling 10 Dec 2026: no daily rerun of unchanged code)). The build paths hold every file the app's build reads (its imports, the Bible's book list, the Worker's crisis replies, and the content folder and audio manifest the library step builds from); `scripts/device-gate/test/build-paths.test.ts` walks the imports and fails when one is outside them. Harness: `scripts/device-gate/` (copied from keepmyproof `@ 50a866b`, each copied file says so at its top).

## Two builds of one commit

| Build | What it is | Used by |
|---|---|---|
| store | Release for the Simulator, no RevenueCat key at all: the free lane of what ships, with RevenueCat's crash-on-a-test-key guard compiled in | first-open-morning-word, settings, korean, chinese, chat-free-limit, chat-crisis-teen, nights-audio |
| gate | the same app sources with RevenueCat's Test Store key (repo secret `REVENUECAT_TEST_STORE_KEY`, through app.config.ts's `REVENUECAT_PBS_TEST_STORE` path) and RevenueCat's pod compiled with its `BYPASS_SIMULATED_STORE_RELEASE_CHECK` flag; purchases go through RevenueCat's Test Store dialog (Test valid purchase / Test failed purchase / Cancel) | purchase-buy-unlocks, purchase-failed-cancel-stay-free, member-never-sees-buy, purchase-restore, own-night-record-delete, teen-no-own-night |

Both builds turn over-the-air updates off (`EXUpdatesEnabled false`), so the bundle tested is this commit's. The
workflow refuses a store app that carries the test key, any `test_` key or lacks RevenueCat's release guard, and a
gate app without the key or with the guard still in. The apps are cached and passed between jobs only encrypted
(the test key is the passphrase), and evidence files are scrubbed of the key before upload, so the public repo's
artifacts never hand out a key that can make test purchases.

What the gate build does not prove: the features the chat server unlocks from RevenueCat, such as paid private chat
and Made for you, and Apple's sandbox. A Test Store purchase is recorded by RevenueCat's server (under the Test Store
app, store `test_store`), and the chat server's paid check is being changed to refuse it as paid on production (PR
#175, not landed when this was written), so the gate never unlocks those features and never proves them. The first
real sandbox purchase is still Apple's reviewer's.

## The checks (`scripts/device-gate/checks.ts`)

Every check starts from a clean app state (the app deleted, its build installed; the gate build's test store reset)
and onboards like a person: the door, a birth year, a journey. Words are read from the app's own copy
(`app/src/i18n/<lang>.json`), never typed into a check.

| Check | Journey (tap-through file) | What a person must see at the end |
|---|---|---|
| first-open-morning-word | first-open, today | five tabs; Today's declaration with a book chapter:verse reference; the declaration page |
| settings | settings | plan, chat memory, door, birth year and all five languages; Español sticks across a relaunch |
| korean | tap-through-ko.json | Korean door and tabs, 새벽기도 offered, the Nights note that the audio is English |
| chinese | tap-through-zh.json | Chinese door and tabs, the Nights note that the audio is English |
| chat-free-limit | today's free chat (live server, TEST messages, free lane) | 5 answers; the 5th in full, then the upgrade offer, "Come back tomorrow for 5 more free", "0 of 5" |
| chat-crisis-teen | teen chat (live server, teen lane: card and hotline, no model) | the crisis card with its 988 line and the safety question; no upgrade offer |
| nights-audio | nights | a whispered Psalm Night ("Psalm 23: …", never the KJV reading "Psalm 1" on the same shelf) plays and its time advances at least 4 s in 8 s |
| purchase-buy-unlocks | nights-used, paywall | the week's second night locked; Join, the Test Store's valid purchase; the same night then has Play |
| purchase-failed-cancel-stay-free | paywall | a failed purchase shows "We couldn't complete the purchase", a cancelled one brings Join back; the night stays locked, also after a relaunch |
| member-never-sees-buy | paid-member | "Your paid access is active." and no Join button, after buying and after a relaunch |
| purchase-restore | paywall | Restore with nothing bought says so; after buying, Restore checks and answers paid (the Test Store restores the same install's customer only; a restore after a reinstall is Apple's receipt and is not tested here) |
| own-night-record-delete | tap-through-own-night.json | written, recorded in her own voice, saved (the .m4a is on the phone), kept across a relaunch; Delete empties the list and removes the file, also after a relaunch |
| teen-no-own-night | own-night-teen | a paid teen never sees or is sold Write your own night (price screen, Today, Nights, its link) |

Results are `pass`, `fail` or `not-run`. A tap is made only where it reaches its target (`ui.ts` `clear()`). A target
that cannot be made clear, a Simulator that does not answer, a resting live chat service are `not-run`, never a pass.
A `not-run` that blames the phone's network (the app's own "could not reach" or "could not complete" note) stands
only when that try's `device.log` holds a network error from the app itself; with none, the try is a `fail`
(`gate.ts` `heldToLog`). Every try first proves the phone reaches the Worker, RevenueCat and the audio host from inside the Simulator
(`netprobe.swift`, run with `simctl spawn`, so the phone's own DNS, TLS and trust service answer, as the app's do: gate
run 46259503516 met a ~3 minute trustd stall the runner's own network never saw); it waits up to 5 minutes for them (the stall lasted ~3.3),
and a network that never answers is a `not-run` with what the probe saw, with no check step run on it. A probe that
does not build or run on the phone stops the gate red (`NAMED STOP [GATE_NO_NETPROBE]`). An AXe action that hangs
(killed at 60 s) is made once more; a second hang is the try's `not-run`.
An end state a person should see and does not is a `fail`. Every bug in one go (her rule, 28 Nov 2026): where a check makes several independent expectations on one screen, each miss is kept and the check goes on, then fails once with every miss in its why (`checks.ts` `miss()`/`look()`, `gate.ts` `settle()`); it stops at once only when the next step cannot run (the wrong screen, the app gone). A failure is tried again on a clean state: failing twice is
a SUSPECTED APP BUG (`gate.ts` `decide()`). A pass needs its minimum number of steps and a screen video. Every try keeps
`screen.mp4`, `final.png`, `final-tree.json` and `device.log` under `evidence/<check>/try-<n>/` in the group's artifact.

## Mutation proof

`scripts/device-gate/mutations/<check>.patch` breaks the app for one check (header: `# check:`, `# build:`,
`# breaks:`). A manual run with `mutate=<name|all>`, or a push to a `device-gate/mutate*` branch, builds one broken
app per patch and passes only when each broken app makes its check fail. A patch that no longer applies stops the run
(`GATE_MUTATION_STALE`). `scripts/device-gate/test/harness.test.ts` (ci.yml `device-gate-harness`) fails when a check
has no mutation.

## Store builds

`ios-store-build.yml` first runs `scripts/store-gate.sh` on Linux. It refuses, naming the files, when any file in the gate's
`paths` differs from the last commit on main whose `gate / merge` was green, and when it cannot read that answer. To clear a
refusal: `gh workflow run device-gate.yml --ref main`, wait for green, start the store build again. It covers iOS only.
