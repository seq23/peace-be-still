# App Store privacy label and age rating answers

Answered from what the app and its service do (legal/privacy.md). Submit these in App Store Connect as written. If a dependency, a data flow or a retention period changes, this file and legal/privacy.md change in the same pull request.

## Data used to track you

None. Tracking: No for every row below.

## Data collected

| Apple category | Data type | What it is | Purpose | Linked to user | Tracking |
| --- | --- | --- | --- | --- | --- |
| User Content | Other User Content | Chat messages: free chat goes to free AI providers that may keep and use it (asked once, before the first free chat); paid chat goes to a paid AI service that does not train on it (or, if both paid AI providers are unavailable, to Cloudflare Workers AI, which does not retain inputs or outputs after answering and does not train on them), and any message the safety check flags goes to a paid AI service that does not train on it. Also the paid chat memory summary, words written for a made-for-you session, and the hope written for Write your own night (asked for once before the first one is sent; read by the safety model on Cloudflare Workers AI, then sent once to the paid AI service to write the moment, never stored by our service; the moment, saved nights and any voice recording stay on the phone, out of its iCloud or Google backup) | App Functionality | Yes (install id) | No |
| Diagnostics | Crash Data | From an adult's phone only (a child's, a teen's or an unknown age sends nothing): the error's type and position in our code, the app version and which update of it, the phone model, the system version and the time, to our own server; never anything typed or said, and no name, email, age, door or id; deleted after 90 days | App Functionality | No | No |
| Identifiers | Device ID | The anonymous install id, created the first time someone chats | App Functionality | Yes | No |
| Identifiers | User ID | RevenueCat's anonymous app user id | App Functionality | Yes | No |
| Purchases | Purchase History | Subscription receipts read through Apple and RevenueCat | App Functionality | Yes | No |
| Usage Data | Product Interaction | Messages sent per install per day, for the free and paid limits, and short answer-pattern hashes (8 characters, no words), a short encrypted list of the Bible verses recent answers gave, so answers do not repeat, and when chatting began and when the AI reminder was last shown (all deleted within 48 hours) | App Functionality | Yes | No |
| Usage Data | Other Usage Data | Fair-use and safety records with no words: a chat pause and its reason code (deleted when it ends), a paid install's AI cost this month (deleted 30 days after the plan ends), and, for a conversation the safety check flagged, when and how many calm messages followed (deleted after two days) | App Functionality | Yes | No |
| Sensitive Info | Sensitive Info | The door chosen, the chat voice and whether Bible verses are switched on travel with each chat message and can suggest religious belief or race | App Functionality | Yes | No |

## Data not collected

| Apple category | Answer |
| --- | --- |
| Contact Info (name, email, phone, address, other) | Not collected. The app never asks for them. |
| Health & Fitness | Not collected. |
| Financial Info | Not collected. Apple handles payment. |
| Location (precise and coarse) | Not collected. The hashed IP address is used for rate limits, not location. |
| Contacts | Not collected. |
| User Content: Emails or Text Messages, Photos or Videos, Gameplay Content, Customer Support | Not collected. |
| User Content: Audio Data | Not collected. Recordings of your own voice (your own night, your declarations) stay on the phone, out of iCloud backup, and are never sent. |
| Browsing History, Search History | Not collected. Bible searches run on the phone. |
| Usage Data: Advertising Data | Not collected. |
| Diagnostics: Performance Data, Other Diagnostic Data | Not collected. Crash Data is the row above, sent by our own code. There is no crash or analytics SDK, and RevenueCat diagnostics are off. |
| Surroundings, Body | Not collected. |
| Other Data | Not collected. Journal, saved verses, highlights, streak and birth year stay on the phone. |

## Google Play data safety: crash reports

Add this to the form in Play Console (App content, Data safety) before the version that sends the reports. Every other answer stays.

| Question | Answer |
| --- | --- |
| Category and data type | App info and performance: Crash logs. Not Diagnostics, not Other app performance data, no Device or other IDs for this |
| Collected, shared | Collected: yes. Shared: no |
| Processed ephemerally | No (kept 90 days) |
| Required or optional | Required: there is no switch (only an adult's phone ever sends) |
| Purpose | Analytics (Google's own words for it include "to diagnose and fix bugs or crashes") |
| Encrypted in transit | Yes (HTTPS) |

Google's definitions: https://support.google.com/googleplay/android-developer/answer/10787469 . Apple's: https://developer.apple.com/app-store/app-privacy-details/ .

## Age rating questionnaire

| Question | Answer |
| --- | --- |
| Mature or suggestive themes, violence, horror, profanity, sexual content, nudity | None |
| Alcohol, tobacco or drug use | None |
| Gambling, simulated gambling, contests | None |
| Medical or treatment information | None |
| Health or wellness topics | Yes: sleep and rest sessions, with no medical claims |
| Messaging and chat between users | No. The only chat is with AI, which is labeled AI. |
| User-generated content shown publicly | No |
| Advertising | No |
| Unrestricted web access | No |
| Dating and Relationships | No |
| Shared Location | No |
| Parental controls | No. Teens see the same plans as adults; if a parent has turned on Ask to Buy (or Google's purchase approval), each purchase waits for the parent. |
| Age assurance | Yes: a birth-year step right after the door choice, before any reading, story or chat. Under 13 has no chat. |
| Override to higher age rating | 13+ |
