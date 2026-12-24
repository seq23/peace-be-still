# Review notes, 1.0.3

Two parts: the App Store Connect "Notes" field (App Review Information, at most 4,000 characters; app/test/releaseGate.unit.ts
counts it) and Google Play's "App access" instructions. Every step is reachable in the 1.0.3 build. The Play review code
is never written here (public repo): it is the vault's PBS_PLAY_REVIEW_CODE, pasted into Play Console by hand.

## App Store notes

No accounts or sign-in, so no demo account.

HOW TO REACH EACH PART
1. On "What do you need tonight?" tap "With God's Word". Enter birth year 1990, pick any start, continue. The app opens on Today.
2. Chat tab: before the first free chat, a screen says the free AI service may keep what is typed, and offers "Continue with free chat" or "See paid plans". Nothing is sent without that tap.
3. Bible tab: the whole Bible, free. KJV; Reina-Valera 1909 (Spanish); 개역한글 1961 (Korean); Chinese Union Version 1919 (Chinese).
4. Nights tab: Psalm Nights and other whispered audio (English and Spanish). The first night is free, then one a week.
5. Today: "For when…" lists nine moments, e.g. "For when you've lost someone": verses, quiet words, "Talk it through" (fills the Bible chat box; nothing is sent) and, where it fits, the region's crisis line. From midnight to 5 AM, Nights and Today show one "Go back to sleep" button (Psalm 4, free).

PAID FEATURES
6. More > Settings > "Get unlimited Bible chat" opens the price screen. Buy Monthly ($7.99) or Yearly ($39.99) with a sandbox Apple ID. Restore Purchases, Terms, Privacy and Manage are there.
7. Paid chat: up to 50 messages a day on a paid AI service that does not use them to improve its AI, then the app asks before free chat. No one-chat-a-day limit.
8. Made for you: Nights > Made for you. Write a short note, tap "Make my session". The audio is made overnight.
9. Today: every past story, longer reading plans, declaration topics, and "Story Shorts" after the first three. Unpaid, each opens the price screen or a "See plans" card.

WRITE YOUR OWN NIGHT (paid, 18 and over, English and Spanish)
10. Tap Home at the top of any tab to change the door. Tap "With meditation & creating your reality", enter birth year 1990, pick any start.
11. Nights tab > "Write your own night" (marked Paid plan). Its screen explains it; "See plans" opens the price screen. Buy with the sandbox Apple ID.
12. Type a hope (for example "a quiet morning in a new apartment"), tap "Write my moment". The first time, a screen names every service that reads it (Cloudflare Workers AI safety model, then DeepSeek V4.1 Flash via OpenRouter, Google Gemini as fallback; none trains on it); tap "Agree and write my moment". Change any word, then "Start the night" with the phone voice, or record your own voice (kept on the phone, not in iCloud backup).
13. Under 18, or on a Korean or Chinese phone, it is never shown.

KOREAN AND CHINESE
14. iPhone Settings > General > Language & Region (or More > Settings > Language in the app): 한국어, 简体中文 or 繁體中文. Screens, Bible and chat change; audio and stories stay English, and the app says so.
15. 새벽기도 (Korean only): with Korean set, choose "With God's Word", birth year 1990, then 새벽기도 in the list. Today shows day 1 of 40: a 개역한글 verse, a prayer, a reminder time and a KakaoTalk card.

AI CONTENT (1.2, 5.1.2)
- Every answer is labelled AI; the app says it is not a pastor or counselor. Each has "Report this answer".
- Scripture in answers is inserted word for word from the app's own Bibles; a made-up reference is dropped.

CRISIS SAFETY
- A message with clear self-harm or suicide wording gets a fixed reply with the crisis line for the phone's region and never reaches an AI model. Other safety messages are read first by a safety model on Cloudflare Workers AI; a high reading gets the same card and line (adults also get two or three sentences from the paid crisis model; teens get fixed words only). Lines: US 988 with Call and Text, Mexico, Spain, Korea, Taiwan, Hong Kong, mainland China.

AGE
- Birth year first. Under 13: no chat, no made-for-you. 13 to 17: Young Faith; free chat gives one AI answer a day (the 5-message count is 18 and over); teens see the same plans as adults, and if a parent has turned on Ask to Buy (or Google's purchase approval), each purchase waits for the parent.

PURCHASES
- Auto-renewable subscriptions only (StoreKit). No trial, no introductory offer.

DATA
- No ads, no tracking. Paid chat memory and made-for-you sessions can be deleted in Settings. Privacy: https://peacebestillapp.com/privacy

## Google Play: App access

The paid plan has no account. To review it without buying:
1. Tap "With God's Word" (or "With meditation & creating your reality" for Write your own night), enter birth year 1990, pick any start.
2. More > Settings > A paid plan. Under the plans, tap "Have a review code?".
3. Type the 10-digit code: PBS_PLAY_REVIEW_CODE (vault; pasted here in Play Console, never in this file). The paid plan opens for 7 days on that device.
Then follow steps 7 to 15 above (Write your own night, Korean and Chinese and 새벽기도 work the same on Android; recording your own voice is iPhone only, so Android reads the moment in the phone's voice).
