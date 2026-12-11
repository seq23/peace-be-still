# Private night chat: model lanes, and the retention trial (January spec)

Status: SPEC, docs only (11 Dec 2026). No code changes in this PR. The earlier January spec was not in this repo, so this file is the January spec for the chat split; if a longer one lives elsewhere, this section replaces its "which model sees what" part. Nothing here is a sales claim: the Peace Be Still subscription is not yet proven for sale.

Companion docs: `docs/cost/zero-paid-llm.md` (spend and caps), `worker/src/providers.mjs` (the rung list and the `trains` flag), `legal/privacy.md` (what the user is told; owned by the disclosure PR, not edited here).

## Private vs hosted

Rule in one line: **what a user types at night (a prayer, a vent, a chat turn, a note) is handled on the device or by an open-weight model on infrastructure we control and that never trains. A hosted model sees only text that is not theirs: public scripture, our own scripts, metadata.**

### Lanes

| Lane | Where it runs | Used for | Text that crosses |
|---|---|---|---|
| A. On-device | Small open-weight model in the app (phone-class, quantised), later when the device gate allows (`docs/device-gate.md`) | Night chat on capable phones; the safety first pass; session summary for memory | None. Nothing leaves the phone. |
| B. Private open-weight | Open-weight model on our own Cloudflare account (Workers AI today: no training, no input or output kept past the request, no AI Gateway logging in the path), or an open-weight model on a zero-retention US host with data collection denied | Night chat when the phone cannot run lane A; the safety read on every message; the answer check; paid memory summary | The user's message and the recent turns, over TLS, to a model we pay for or host. Nothing stored beyond the existing 1,000-character paid memory. |
| C. Hosted, non-private | Free and paid hosted models (Gemini, OpenRouter free, DeepSeek via OpenRouter zero-retention, the content gate, Search Loop) | Content generation from public scripture, Made for you drafting from a subscriber's chosen theme only, verse reads, question pages, store metadata, translations of our own copy | Public text and our own prompts only. Never a chat turn, never free-typed prayer text. |

### What changes from today (CONFIRMED, from the code)

- Today the free chat ladder is `providers.mjs`: `workers-ai`, then `gemini-free` (`trains: true`), then `openrouter-free` (`trains: true`) (`worker/src/index.ts` `rungs`, `lane = 'free'`). An adult's free night chat can therefore reach a route that may keep and train on it. Teens are already limited to rungs that never train (`teenProviders`, `offGoogle`).
- Target: **night chat for everyone, any lane, any age, uses lanes A and B only.** `gemini-free` and `openrouter-free` leave the chat ladder (they stay in lane C for non-private jobs). The paid lane's Gemini billed-key backup (`paidBackupRung`) and the crisis lane's Gemini rung (`crisisRung`) are replaced by lane B models, so no chat text goes to Google at all; that also removes the need to keep the EEA, UK and Swiss exclusion that exists only because of Gemini free (`excludedTerritories`), to be re-decided by her when the code lands.
- Cost note: lane B on Workers AI is already metered under `WORKERS_AI_ANSWER_CALLS_DAILY` and the $9 worst case ruling. Taking the free Gemini and OpenRouter rungs off the chat ladder means more chat load lands on that cap. The cap, and what the user is told when it is used up, is her decision before the code ships (see Open questions).

### Fail closed

1. A route enters the chat ladder only if `providers.mjs` marks it `trains: false` and `legal/privacy.md` names it. A new or unknown route defaults to `trains: true` and cannot be a chat rung.
2. If every lane A and B rung is out, busy or unkeyed, the user gets the existing "resting, try again in a minute" reply. **There is no fallback to lane C, ever.** A missing key is a named stop, never a swap to another key or route.
3. The risk read, the answer draft, the answer check and the memory summary are all chat text, so all four use lane A or B. The check that two of them use a different model than the answer does not change this.
4. Lane C prompts are built from a fixed allowlist of inputs (scripture reference and text, our scripts, theme names). A function that builds a lane C prompt takes no chat or prayer argument, so there is nothing to leak by mistake.
5. Logs hold counters and named stop codes, never message text (as `logCode` does today).

### Crisis handoff

- The deterministic floor runs first, on the device and again in the Worker, before any model. A message the floor is sure about gets the fixed crisis reply and region's lines, and its words are never sent to any model (as today: "Messages that mention self-harm or abuse are never sent to an AI provider").
- The model risk read runs on lane A, or lane B if the phone cannot. No read means no answer.
- A conversation flagged as risk stays on the crisis lane, which is a lane B model (the stronger private open-weight model), never lane C and never Gemini. Earlier crisis words are replaced by a note before the history reaches any model (`withoutCrisisWords`).
- Crisis replies and lines are fixed text, not generated. The model never writes the crisis words.
- Memory is not saved for a crisis conversation (`markCrisis`), and stays out of lane C.

### Data crossing, by feature

| Feature | Lane | Crosses |
|---|---|---|
| Night chat reply | A, else B | Chat turns (A: none; B: to our open-weight route) |
| Risk read and answer check | A, else B | Same turns |
| Paid memory summary (1,000 chars max) | A, else B | Same turns; stored in D1 as today, deleted 30 days after the plan ends |
| Made for you (subscriber's overnight session) | B for anything in the subscriber's own words; C only for a theme-only brief | Own-words notes never reach C. A theme name or scripture reference may. |
| Morning Word, Watch Night series, Hush Harbor scripts, verse reads | C | Public scripture and our scripts |
| Question pages, Threads and Instagram posts, store metadata | C | Public text |

### Verify (for the code PR that follows)

- A test builds the free, paid, crisis and teen ladders and fails if any rung has `trains` not false or is `google` (meaning: the route's terms, not its id string).
- A test fails if any lane C prompt builder accepts a chat or prayer input.
- A test that removes every lane A and B rung asserts the "resting" reply and no network call to any other route.
- Release check: `legal/privacy.md` names every chat route and says night chat is never sent to a model that trains on it. The disclosure PR owns that copy.

### Open questions (her decisions, not made here)

1. Daily cap and wording when lane B is used up, now that free Gemini and OpenRouter no longer catch the overflow.
2. Which open-weight models for lane B (quality and tone, judged on real night-chat samples) and whether on-device lane A ships in January or after.
3. Whether to drop the EEA, UK and Swiss exclusion once no chat text goes to Google.

## Retention trial

Source: wondelai/skills `improve-retention` (Fogg behavior model, MIT) and `hooked-ux` (Hook model, MIT), both read in full from `SKILL.md` plus `hooked-ux/references/ethical-boundaries.md`. Not installed. The guardrails both skills give apply first: a prompt must pass "would I appreciate this right now"; a fear motive is fair only for a loss that is real and the user's own; do not build triggers that fire on vulnerable emotional states (grief, depression), and the user here is often praying at night in one. So: no guilt, no invented loss, no variable-reward slot machine on anything near a vulnerable moment, and every prompt can be turned off in one tap. Measurement uses on-device or aggregate counts only, never chat text.

### A. Streaks, done gently

1. **A "nights kept" count with a rest built in.** Show nights kept this month, not a daily streak that resets to zero. A missed night never shows a broken-chain message; one skipped night is free, and a quiet "welcome back" line replaces any loss. Measure: day-7 and day-30 return rate of users who see it vs the current app; also uninstall and notification-off rates must not rise.
2. **Starter Step.** After the first completed night, a single tap "same time tomorrow?" anchors to the user's own bedtime (anchor, tiny behavior, celebration with a short closing blessing). Measure: share who set an anchor on night 1, and day-1 return among them.
3. **A private-only celebration.** After a night is finished, a warm closing line; no confetti, no public ranking, nothing to compare. Measure: night-2 start rate after a celebrated night vs a night closed without it.

### B. Watch Night series

1. **Event-based prompt, not a timer.** Notify only when the next Watch Night part is ready ("Part 3 is ready") at the user's chosen hour, at most once per series part. Measure: opens within 24 hours of the prompt, and the opt-out rate per prompt sent (a rising opt-out means cut volume).
2. **Series progress as investment, not pressure.** A small "where you left off" bookmark and the user's chosen favourite verse saved to the next part. Measure: series completion rate and the share who start a second series.
3. **Free first part, then the rest.** The first part plays with no account step; ask for anything (notifications, account) only after the reward. Measure: part-1 to part-2 conversion, and the drop-off at each added step. No sales or conversion claim is made here; this tests engagement only.

### C. Morning Word

1. **Morning anchor to the evening.** At the end of the night session the user may choose "give me a Word when I wake", tied to the alarm or a time they pick. One prompt a day, only if they opted in. Measure: opt-in rate, and morning open rate within 2 hours.
2. **Variable verse, not variable pressure.** The reward varies in content (which public-scripture passage and short reflection), never in whether it is withheld. Same passage-per-day for everyone is allowed if it tests better. Measure: next-morning open rate for varied vs fixed content.
3. **Internal-trigger check at day 30.** If users still need the reminder after about 30 days, no internal trigger formed: test dropping the reminder for users with 20+ opens, and watch whether they still open. Measure: the share who open unprompted (the Hooked 5% habit test), and the retention of that group vs those who keep the reminder.

### How the trial runs

Each idea is a flag on a small random slice, with a holdout. Primary metric is day-7 and day-30 return; guardrail metrics are notification opt-outs, uninstalls and support complaints. Stop any idea that raises opt-outs. No result here is a claim about subscriptions or revenue until it is measured.
