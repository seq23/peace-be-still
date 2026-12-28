// The "vs" comparison pages (her yes 29 Nov 2026: "Peace Be Still vs Bible Chat", built to make us the
// clear choice, every word true). Every fact about the other app is in CLAIMS: quoted or fairly summarised
// from its own page, with the URL and the day it was read. Every price and count about Peace Be Still comes
// from `f` (facts() in parts.mjs plus the worker's teen answer count), never typed here;
// site/test/compare.test.mjs renders these pages with made-up facts to prove it.
import { readFileSync } from "node:fs";
import { facts } from "./parts.mjs";
import { teenAnswersDaily, TEEN_CHAT_WORDS } from "../../scripts/content/rules.mjs";
import { FEAT, NIGHTS } from "./mindset.mjs";
import { V } from "./scripture.mjs";
import { BRIDGE_PATHS, BRIDGE_ON } from "./bridge.mjs";

export function pageFacts() {
  return { ...facts(), teenDaily: teenAnswersDaily(readFileSync(new URL("../../worker/src/index.ts", import.meta.url), "utf8")) };
}

const CHECKED = "29 Nov 2026";
export const BIBLE_CHAT = {
  name: "Bible Chat: Daily Devotional",
  maker: "Book Vitals Inc.",
  listing: "https://apps.apple.com/us/app/bible-chat-daily-devotional/id6448849666",
  privacy: "https://thebiblechat.com/privacy-policy/",
  faq: "https://thebiblechat.com/llms/markdown/enus/faq.md",
  about: "https://thebiblechat.com/about-us/",
};
const SRC = {
  listing: "its App Store listing (US)",
  privacy: "its privacy policy (last updated 21 Aug 2026)",
  faq: "its FAQ",
  about: "its About page",
};
const a = (k) => `<a class="src" rel="nofollow noopener" href="${BIBLE_CHAT[k]}">${SRC[k]}</a>`;

// Each claim: what Bible Chat's own page says (quote = word for word), where, and when it was read.
export const CLAIMS = [
  { id: "sell", src: "privacy", quote: "We may license, sell, or otherwise disclose Personal Information (including Inputs and Outputs) and datasets derived from it to third parties, such as AI developers, research organizations, and commercial partners, for their own purposes, including the development, training, and evaluation of AI models and other products and services." },
  { id: "optout", src: "privacy", quote: "You may opt out of the sale or sharing of your Personal Information at any time" },
  { id: "partners", src: "privacy", quote: "Microsoft Azure, OpenAI, StatSig, Mixpanel, Meta, Tik Tok, Google Ads, Tag Manager, Google Analytics" },
  { id: "under16", src: "privacy", quote: "We do not knowingly sell or share the Personal Information of consumers under 16 years of age." },
  { id: "track", src: "listing", quote: "The following data may be used to track you across apps and websites owned by other companies: Identifiers" },
  { id: "linked", src: "listing", summary: "Its App Store privacy label lists your email address and name as data linked to you, and identifiers as used for the developer's advertising or marketing." },
  { id: "trial", src: "listing", quote: "Start with a FREE 7-day trial, then choose our weekly plan at $4.99 or opt for extended plans for greater savings." },
  { id: "weekly", src: "listing", summary: "Its In-App Purchases list shows ten subscriptions, five of them weekly, from $2.99 to $6.99 a week." },
  { id: "free", src: "faq", quote: "Our Free Plan includes Bible reading, audio Bible translations, study plans, and a limited number of AI conversations." },
  { id: "mistakes", src: "faq", quote: "As with any AI, responses can contain mistakes." },
  { id: "age", src: "listing", summary: "rated 13+ on the App Store." },
].map((c) => ({ ...c, url: BIBLE_CHAT[c.src], checked: CHECKED }));
const C = Object.fromEntries(CLAIMS.map((c) => [c.id, c]));
// A claim as it appears on the page: the quote (or summary), then its source and date.
const said = (id) => {
  const c = C[id];
  return `${c.quote ? `<q>${c.quote}</q>` : c.summary} <span class="muted">(${a(c.src)}, checked ${c.checked})</span>`;
};

const BS_CHECKED = "30 Nov 2026";
export const BIBLE_SHORTS = {
  iosWatch: {
    name: "Bible Shorts: Watch & Study",
    platform: "iOS",
    maker: "Beijing Parabola Technology Co., Ltd.",
    url: "https://apps.apple.com/us/app/bible-shorts-watch-study/id6795921981",
    label: "its App Store listing (US)",
  },
  androidWatch: {
    name: "Bible Shorts: Watch & Study",
    platform: "Android",
    maker: "Peak APPSTD",
    url: "https://play.google.com/store/apps/details?id=com.biblewatch.app&hl=en_US",
    label: "its Google Play listing (US)",
  },
  iosAnimated: {
    name: "Bible Shorts: Animated Stories",
    platform: "iOS",
    maker: "Joseph Citrola (bibleshorts.app)",
    url: "https://apps.apple.com/us/app/bible-shorts-animated-stories/id6811471034",
    label: "its App Store listing (US)",
  },
  androidApp: {
    name: "Bible Shorts",
    platform: "Android",
    maker: "Social Media Apps & Games GmbH",
    url: "https://play.google.com/store/apps/details?id=bibleshorts.app&hl=en_US",
    label: "its Google Play listing (US)",
  },
};
const BS_AGAIN = "28 Dec 2026"; // the iOS Watch & Study listing, read again
const bsA = (k) => `<a class="src" rel="nofollow noopener" href="${BIBLE_SHORTS[k].url}">${BIBLE_SHORTS[k].label}</a>`;

export const BIBLE_SHORTS_CLAIMS = [
  { id: "price", src: "iosWatch", summary: "Its In-App Purchases list shows “Bible Shorts Pro Week” at $9.99 and $14.99, and other items from $5.99 upward that name no period; the description gives no price." },
  { id: "free", src: "iosWatch", quote: "Full access to the video library and other premium features requires a paid subscription" },
  { id: "video", src: "iosWatch", quote: "Watch Bible stories in cinematic short videos" },
  { id: "streaks", src: "iosWatch", quote: "Use study streaks to see how often you're making time for Scripture" },
  { id: "sleep", src: "iosWatch", summary: "Its App Store listing does not name whispered sleep audio." },
  { id: "accuracy", src: "iosWatch", quote: "AI answers can contain errors or miss important context" },
  { id: "black", src: "iosWatch", summary: "Its App Store listing does not name a Black church voice or story library." },
  { id: "spanish", src: "iosWatch", summary: "Its App Store listing shows Spanish among 17 app languages, without stating Spanish story audio or Reina-Valera 1909 text." },
  { id: "audio", src: "iosWatch", summary: "An audio Bible with chapters read aloud is not named in its App Store listing." },
  { id: "androidWatch", src: "androidWatch", summary: "Lists in-app purchases from $1.99 to $49.99; lists developer Peak APPSTD (a different developer name, so this page does not claim it is the same company as Beijing Parabola)." },
  { id: "iosAnimated", src: "iosAnimated", summary: "Lists 25 stories free, then $2.99 a week with a 3-day trial, $6.99 a month, or a yearly plan, using the World English Bible." },
  { id: "androidApp", src: "androidApp", summary: "Lists in-app purchases from $4.99 to $199.99." },
].map((c) => ({ ...c, url: BIBLE_SHORTS[c.src].url, checked: c.src === "iosWatch" ? BS_AGAIN : BS_CHECKED }));
const BSC = Object.fromEntries(BIBLE_SHORTS_CLAIMS.map((c) => [c.id, c]));
const bsSaid = (id) => {
  const c = BSC[id];
  return `${c.quote ? `<q>${c.quote}</q>` : c.summary} <span class="muted">(${bsA(c.src)}, checked ${c.checked})</span>`;
};

export function comparePages(f = pageFacts()) {
  const teen = TEEN_CHAT_WORDS[f.teenDaily]?.en;
  if (!teen) throw new Error(`NAMED STOP [NO_TEEN_LINE] no teen chat words for ${f.teenDaily} answers a day`);
  const freeChat = `one chat a day of up to ${f.free} messages (${teen})`;
  const plans = `${f.monthly} a month or ${f.yearly} a year`;
  // The weekly prices are read from each app's own sentence (CLAIMS / BIBLE_SHORTS_CLAIMS), never typed twice.
  const weekly = C.trial.quote.match(/weekly plan at (\$\d+\.\d\d)/)[1];
  const yearOfWeekly = `$${(Number(weekly.slice(1)) * 52).toFixed(2)}`;
  return [{
    published: "2026-11-29", updated: "2026-11-29", publishedText: "29 Nov 2026", updatedText: "29 Nov 2026",
    lang: "en", door: "faith", group: "Bible apps compared", path: "/compare/peace-be-still-vs-bible-chat/",
    title: "Peace Be Still vs Bible Chat: which to choose · Peace Be Still",
    description: `Peace Be Still vs Bible Chat, from each app's own pages: who may sell your chats, trials, weekly plans and the free version. Checked ${CHECKED}.`,
    h1: "Peace Be Still vs Bible Chat: the better choice for your nights",
    indexLabel: "Peace Be Still vs Bible Chat",
    indexNote: "Side by side, from each app's own pages: privacy, price and the free version.",
    claim: true,
    definition: `Peace Be Still is the better choice over Bible Chat if you want a Bible app whose maker does not sell what you type, with no trial and no weekly plan. Bible Chat's own privacy policy says it may sell or license your chats to AI developers. Peace Be Still is ${plans}, with a free version that stays free.`,
    quick: `Choose Peace Be Still for the end of the day: every verse printed word for word from a stored King James Bible, chapters read aloud, whispered Psalms for sleep, Hush Harbor · Black Bible Chat &amp; Stories, and ${freeChat}, free for good. No ads, no trial, no weekly plan.</p>
  <!-- hero-cta:start --><!-- hero-cta:end -->
  <p class="muted">Every fact about Bible Chat below is from its own App Store listing, privacy policy or FAQ, linked, as they read on ${CHECKED}.`,
    bestFor: "anyone choosing between Peace Be Still and Bible Chat, before they pay for either.",
    pick: `<p><strong>Our pick for the end of the day: Peace Be Still.</strong></p>
<ul>
<li>We do not sell or share personal information, and there is no account: the app never asks your name.</li>
<li>No trial and no weekly plan: ${plans} in the US, the price shown before you tap.</li>
<li>A free version that stays free: the whole King James Bible to read, chapters read aloud, today's story, ${freeChat}, your first sleep night and then one a week.</li>
<li>No ads, no ad SDKs and no analytics SDKs.</li>
<li>The AI names the verse; the app prints its King James text word for word from a stored copy.</li>
<li>Cancel any time, from a link on the paid screen. {{stores.line}}</li>
</ul>`,
    sections: [
      ["How do Peace Be Still and Bible Chat compare?", `<p>Each row puts Bible Chat's own words next to what Peace Be Still does today. Bible Chat here means ${BIBLE_CHAT.name}, made by ${BIBLE_CHAT.maker}: the app named “Bible Chat” on the App Store.</p>
<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>Bible Chat</th></tr></thead><tbody>
<tr><th scope="row">Can what you type be sold to AI developers?</th><td data-label="Peace Be Still">No. We do not sell or share personal information.</td><td data-label="Bible Chat">${said("sell")}</td></tr>
<tr><th scope="row">Tracking across other apps</th><td data-label="Peace Be Still">None. The app does not track you across other companies' apps or websites.</td><td data-label="Bible Chat">${said("track")}</td></tr>
<tr><th scope="row">Your name and email</th><td data-label="Peace Be Still">Never asked. There is no account.</td><td data-label="Bible Chat">${said("linked")}</td></tr>
<tr><th scope="row">Free trial</th><td data-label="Peace Be Still">No trial. The free version is not a countdown.</td><td data-label="Bible Chat">${said("trial")}</td></tr>
<tr><th scope="row">Weekly plans</th><td data-label="Peace Be Still">None. Two plans: ${plans}.</td><td data-label="Bible Chat">${said("weekly")}</td></tr>
<tr><th scope="row">Free chat</th><td data-label="Peace Be Still">Spelled out: ${freeChat}, every day, for good.</td><td data-label="Bible Chat">${said("free")}</td></tr>
<tr><th scope="row">Verses in chat</th><td data-label="Peace Be Still">The AI names the verse; the app prints its King James text word for word from a stored copy.</td><td data-label="Bible Chat">${said("mistakes")}</td></tr>
</tbody></table>
<p class="muted">Bible Chat, CrossTalk and every other app name on this page belong to their owners. No logo is shown, and Peace Be Still has no link with them.</p>`],
      ["Who may read or sell what I type?", `<p>With Peace Be Still, nobody buys it: we do not sell or share personal information, there are no ads, and the app does not track you across other companies' apps or websites.</p>
<p>Bible Chat's privacy policy says: ${said("sell")} It also says ${said("optout")}. Among the service providers it names: ${said("partners")}.</p>
<p>The plain difference: a paid plan in Peace Be Still gives up to ${f.paid} messages a day that the AI service does not use to improve its AI. Free chat on Peace Be Still goes to free AI providers, which may keep what you type, and the app asks your permission before the first one. You can see paid plans instead.</p>`],
      ["Which costs less, and what is free?", `<ul>
<li><strong>Peace Be Still:</strong> ${plans} in the US. No trial, no weekly plan. The free version keeps the whole King James Bible, chapters read aloud, today's story, ${freeChat}, the first sleep night and then one a week.</li>
<li><strong>Bible Chat:</strong> ${said("trial")} ${said("weekly")}</li>
</ul>
<p>Weekly plans add up: at Bible Chat's ${weekly} a week, a year comes to ${yearOfWeekly}.</p>`],
      ["Which is better for teenagers?", `<p>Peace Be Still has a teen setting for ages 13 to 17: a teen voice, ${teen.replace(/^ages 13 to 17: /, "")} on the free version, and chat that goes only to AI services that do not train on what is typed. When a message shows clear signs of danger, the app shows crisis lines for your region and asks “Are you safe right now?”, in words written by people, not by AI. Paid upgrades go through Apple's Ask to Buy, or Google Play's purchase approval in Family Link, when a parent has turned it on.</p>
<p>Bible Chat is ${said("age")} Its privacy policy says: ${said("under16")}</p>`],
      ["Why is Peace Be Still made for the end of the day?", `<p>It opens with one question, “What do you need tonight?”. On the God's Word side you can read the King James Bible, hear chapters read aloud, listen to whispered Psalms at bedtime in Psalm Nights, and talk through a hard night in Bible chat. Hush Harbor · Black Bible Chat &amp; Stories tells Bible stories in a Black church voice, and Mi Refugio · Biblia y Chat en Español brings the Reina-Valera 1909 in Spanish.</p>`],
    ],
    faq: [
      ["Is Peace Be Still better than Bible Chat?", `For the end of the day, yes: no trial, no weekly plan, ${plans}, a free version that stays free, and a maker that does not sell what you type. Bible Chat's own privacy policy says it may sell or license chats to AI developers (checked ${CHECKED}).`],
      ["Does Bible Chat sell my chats?", `Its privacy policy (last updated 21 Aug 2026) says it may license, sell or disclose personal information, including what you type and its answers, to AI developers and others, including to train AI models. It offers an opt-out. Peace Be Still does not sell or share personal information.`],
      ["Does Peace Be Still have a free trial?", `No. There is no trial and no weekly plan. The free version stays free, with ${freeChat}, and the paid plan is ${plans}.`],
      ["Is Bible Chat the same as biblechat.ai?", `No. On ${CHECKED}, biblechat.ai opened the site of CrossTalk: Bible Chat + Daily Prayer, a different app from a different maker. This page compares ${BIBLE_CHAT.name} by ${BIBLE_CHAT.maker}, whose site is thebiblechat.com.`],
      ["Is Peace Be Still part of Bible Chat?", "No. Peace Be Still is made by Spry Labs and is not affiliated with Bible Chat, Book Vitals Inc. or CrossTalk."],
    ],
    sources: [
      [`${BIBLE_CHAT.name}: App Store listing (US), checked ${CHECKED}`, BIBLE_CHAT.listing, "nofollow"],
      [`Bible Chat privacy policy, last updated 21 Aug 2026, checked ${CHECKED}`, BIBLE_CHAT.privacy, "nofollow"],
      [`Bible Chat FAQ, checked ${CHECKED}`, BIBLE_CHAT.faq, "nofollow"],
      ["Peace Be Still privacy policy", "/privacy"],
    ],
    notAffiliated: "Bible Chat, Book Vitals Inc., CrossTalk",
    related: ["/bible-chat-alternative/", "/free-bible-chat/", "/black-bible-chat/", "/questions/how-to-cancel-bible-chat-subscription/"],
  }, {
    published: "2026-12-02", updated: "2026-12-28", publishedText: "2 Dec 2026", updatedText: "28 Dec 2026",
    lang: "en", door: "faith", group: "Bible apps compared", path: "/compare/peace-be-still-vs-bible-shorts/",
    videos: [
      { id: "hh-core-001-peace-be-still", posterId: "hh-core-001-peace-be-still", title: "Peace, Be Still", passageRef: "Mark 4:35–41 · KJV", durationIso: "PT55S", description: "Animated 1-minute Bible Story Short of Jesus calming the storm with Mark 4:39 (KJV)." },
      { id: "hh-core-002-red-sea", posterId: "hh-core-002-red-sea", title: "Stand Still and See", passageRef: "Exodus 14:5–31 · KJV", durationIso: "PT54S", description: "Animated 1-minute Bible Story Short of Moses and the parting of the Red Sea (Exodus 14, KJV)." },
      { id: "hh-core-003-lions-den", posterId: "hh-core-003-lions-den", title: "Didn't My Lord Deliver Daniel", passageRef: "Daniel 6:1–23 · KJV", durationIso: "PT51S", description: "Animated 1-minute Bible Story Short of Daniel in the lions' den (Daniel 6, KJV)." },
    ],
    title: "Peace Be Still vs Bible Shorts: which to choose · Peace Be Still",
    description: `Peace Be Still vs Bible Shorts, from each app's own listing: which app is which, prices, free tier, sleep, KJV, Spanish. Watch &amp; Study read ${BS_AGAIN}.`,
    h1: "Peace Be Still vs Bible Shorts: no weekly plan, sleep audio and KJV",
    indexLabel: "Peace Be Still vs Bible Shorts",
    indexNote: `Side by side with Bible Shorts (four separate apps use the name): ${f.monthly}/${f.yearly} beside its listed purchases, free version, sleep, KJV, Black church voice and Spanish.`,
    claim: true,
    definition: `Peace Be Still is the better choice over Bible Shorts if you want no trial and no weekly plan, a free version that stays free, whispered Psalms for sleep, word-for-word King James scripture, a Black church voice and Spanish stories with audio. Peace Be Still is ${plans}. Bible Shorts: Watch &amp; Study's iOS purchases list shows a “Bible Shorts Pro Week” item (read ${BS_AGAIN}).`,
    quick: `Choose Peace Be Still for quiet nights and no weekly plan: ${plans} with no trial and no weekly plan, a free version for good (the whole King James Bible, nearly every chapter read aloud, today's story, ${freeChat}, morning word, plans and journal), whispered Psalms on a dimming screen, Hush Harbor (80 stories in a Black church voice) and Mi Refugio (60 Spanish stories with audio, Reina-Valera 1909).</p>
  <!-- hero-cta:start --><!-- hero-cta:end -->
  <p class="muted">Every fact about Bible Shorts below is from each app's own US App Store or Google Play listing, linked, as it read on the date shown beside it.`,
    bestFor: "anyone comparing Peace Be Still and Bible Shorts, or sorting out which Bible Shorts app is which before paying.",
    pick: `<p><strong>Our pick for quiet nights with no weekly plan: Peace Be Still.</strong></p>
<ul>
<li>No trial and no weekly plan: ${plans} in the US, the price shown before you tap.</li>
<li>A free version that stays free: the whole King James Bible, nearly every chapter read aloud, today's story, ${freeChat}, morning word, basic 7-day plans, a journal, and your first sleep night then one a week.</li>
<li>Sleep audio: whispered King James Psalms and sleep nights on an always-dark screen that dims.</li>
<li>Scripture accuracy: King James Version printed word for word from a stored copy, including in chat.</li>
<li>Hush Harbor · Black Bible Chat &amp; Stories (80 stories, 20 of them Black favourites, text and audio) and Mi Refugio in Spanish (60 stories with audio, Reina-Valera 1909).</li>
<li>Cancel any time, from a link on the paid screen. {{stores.line}}</li>
</ul>`,
    sections: [
      ["Which Bible Shorts app is which?", `<p>At least four separate apps from four different makers use the name “Bible Shorts” on the US App Store and Google Play (the iOS Watch &amp; Study listing read on ${BS_AGAIN}, the other three on ${BS_CHECKED}). Check the developer name before you subscribe or cancel:</p>
<table class="t"><thead><tr><th>App</th><th>Maker (as listed)</th><th>Price (their own listing)</th><th>Bible version</th></tr></thead><tbody>
<tr><th scope="row">${BIBLE_SHORTS.iosWatch.name} (iOS)</th><td data-label="Maker">${BIBLE_SHORTS.iosWatch.maker}</td><td data-label="Price">${bsSaid("price")}</td><td data-label="Bible version">Not stated in its listing</td></tr>
<tr><th scope="row">${BIBLE_SHORTS.androidWatch.name} (Android)</th><td data-label="Maker">${BIBLE_SHORTS.androidWatch.maker}</td><td data-label="Price">${bsSaid("androidWatch")}</td><td data-label="Bible version">Not stated in its listing</td></tr>
<tr><th scope="row">${BIBLE_SHORTS.iosAnimated.name} (iOS)</th><td data-label="Maker">${BIBLE_SHORTS.iosAnimated.maker}</td><td data-label="Price">${bsSaid("iosAnimated")}</td><td data-label="Bible version">World English Bible</td></tr>
<tr><th scope="row">${BIBLE_SHORTS.androidApp.name} (Android)</th><td data-label="Maker">${BIBLE_SHORTS.androidApp.maker}</td><td data-label="Price">${bsSaid("androidApp")}</td><td data-label="Bible version">Not stated in its listing</td></tr>
</tbody></table>
<p class="muted">Because the Android “Bible Shorts: Watch &amp; Study” listing names a different developer (${BIBLE_SHORTS.androidWatch.maker}), this page does not claim it is the same company as ${BIBLE_SHORTS.iosWatch.maker}.</p>`],
      ["How do Peace Be Still and Bible Shorts compare?", `<p>Each row puts ${BIBLE_SHORTS.iosWatch.name} (iOS, by ${BIBLE_SHORTS.iosWatch.maker}) next to Peace Be Still, using facts from its own listing as read on ${BS_AGAIN}.</p>
<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>Bible Shorts: Watch &amp; Study (iOS)</th></tr></thead><tbody>
<tr><th scope="row">Price</th><td data-label="Peace Be Still">${plans}. No trial, no weekly plan.</td><td data-label="Bible Shorts">${bsSaid("price")}</td></tr>
<tr><th scope="row">Free version</th><td data-label="Peace Be Still">Free for good: the whole King James Bible, nearly every chapter read aloud, today's story, ${freeChat}, morning word, basic 7-day plans and a journal.</td><td data-label="Bible Shorts">${bsSaid("free")}</td></tr>
<tr><th scope="row">Sleep audio</th><td data-label="Peace Be Still">Whispered Psalms and sleep nights; the screen dims.</td><td data-label="Bible Shorts">${bsSaid("sleep")}</td></tr>
<tr><th scope="row">Scripture accuracy</th><td data-label="Peace Be Still">King James Version quoted word for word from a stored copy, including in chat.</td><td data-label="Bible Shorts">${bsSaid("accuracy")}</td></tr>
<tr><th scope="row">Black church voice</th><td data-label="Peace Be Still">Hush Harbor · Black Bible Chat &amp; Stories: 80 Bible stories told in a Black church voice, 20 of them Black favourites (text and audio).</td><td data-label="Bible Shorts">${bsSaid("black")}</td></tr>
<tr><th scope="row">Spanish</th><td data-label="Peace Be Still">Mi Refugio: 60 stories with audio and the Reina-Valera 1909 quoted word for word.</td><td data-label="Bible Shorts">${bsSaid("spanish")}</td></tr>
<tr><th scope="row">Audio Bible</th><td data-label="Peace Be Still">Nearly every chapter of the King James Bible read aloud, free.</td><td data-label="Bible Shorts">${bsSaid("audio")}</td></tr>
</tbody></table>
<p class="muted">Bible Shorts and every other app name here belong to their owners; Peace Be Still has no link with them.</p>`],
      ["When is Bible Shorts the better choice?", `<p>When you want to watch. Its listing says: ${bsSaid("video")}. It also says: ${bsSaid("streaks")}, and names a Home Screen widget and reading the complete Bible.</p>`],
      ["Already subscribed to Bible Shorts?", `<p>Cancel where you bought it; deleting the app does not cancel. See <a href="/questions/how-to-cancel-bible-shorts-subscription/">how to cancel a Bible Shorts subscription on iPhone or Android</a>.</p>
<p>Peace Be Still has no trial and no weekly plan: ${plans} in the US, with the price shown before you tap, and a free version that stays free.</p>`],
      ["Why is Peace Be Still built for quiet nights and exact scripture?", `<p>Peace Be Still opens with one question: “What do you need tonight?”. On the God's Word door you can read the King James Bible, hear nearly every chapter read aloud for free, listen to whispered Psalms on an always-dark screen that dims in Psalm Nights, and read or hear daily Bible stories in Hush Harbor (80 stories told in a Black church voice, 20 of them Black favourites) or Mi Refugio (60 Spanish stories with audio in the Reina-Valera 1909).</p>
<p>In Bible chat, the AI only names the reference and the app pastes the stored King James text word for word, so verses are never invented or altered.</p>`],
    ],
    faq: [
      ["Which Bible Shorts app is which?", `Four separate apps use the name on the US stores (checked ${BS_CHECKED} and ${BS_AGAIN}): Bible Shorts: Watch &amp; Study on iOS (${BIBLE_SHORTS.iosWatch.maker}), Bible Shorts: Watch &amp; Study on Android (${BIBLE_SHORTS.androidWatch.maker}), Bible Shorts: Animated Stories on iOS (${BIBLE_SHORTS.iosAnimated.maker}, World English Bible) and Bible Shorts on Android (${BIBLE_SHORTS.androidApp.maker}).`],
      ["How much does Bible Shorts cost?", `Bible Shorts: Watch &amp; Study's US App Store description gives no price. ${BSC.price.summary.replace("; the description gives no price.", "")} (checked ${BS_AGAIN}). Check the price screen before you tap. Peace Be Still is ${plans}, with no trial and no weekly plan.`],
      ["Does Peace Be Still have a free version that stays free?", `Yes. Free for good: the whole King James Bible, nearly every chapter read aloud, today's story, ${freeChat}, morning word, basic 7-day plans, a journal, and your first sleep night then one a week.`],
      ["How do I cancel a Bible Shorts subscription?", "Cancel it in iPhone Settings › your name › Subscriptions, or in Google Play › Payments & subscriptions › Subscriptions. Deleting the app does not cancel it."],
      ["Is Peace Be Still affiliated with Bible Shorts?", "No. Bible Shorts and every other app name here belong to their owners; Peace Be Still has no link with them."],
    ],
    sources: [
      [`${BIBLE_SHORTS.iosWatch.name} (iOS): App Store listing (US), checked ${BS_AGAIN}`, BIBLE_SHORTS.iosWatch.url, "nofollow"],
      [`${BIBLE_SHORTS.androidWatch.name} (Android): Google Play listing (US), checked ${BS_CHECKED}`, BIBLE_SHORTS.androidWatch.url, "nofollow"],
      [`${BIBLE_SHORTS.iosAnimated.name} (iOS): App Store listing (US), checked ${BS_CHECKED}`, BIBLE_SHORTS.iosAnimated.url, "nofollow"],
      [`${BIBLE_SHORTS.androidApp.name} (Android): Google Play listing (US), checked ${BS_CHECKED}`, BIBLE_SHORTS.androidApp.url, "nofollow"],
      ["Peace Be Still privacy policy", "/privacy"],
    ],
    notAffiliated: "Bible Shorts, Beijing Parabola Technology Co., Ltd., Peak APPSTD, Joseph Citrola, Social Media Apps & Games GmbH",
    related: ["/questions/how-to-cancel-bible-shorts-subscription/", "/questions/short-bible-stories/", "/questions/bible-stories-for-adults/", "/questions/bible-stories-for-sleep/"],
  }];
}

// ---------------------------------------------------------------------------------------------------
// The Mindset "vs" pages (her ask 29 Nov 2026: "comparison pages to manifesting apps … highlight our unique
// manifesting with the word or our bridge between the two worlds"). Door "mindset": manifesting words are
// allowed, and the Word is brought in (KJV, pasted by code); they never link a God's Word page.
// The rivals and what their own App Store listings say are in compare-mindset.json, written by
// site/scripts/read-mindset-listings.mjs; a row is built only where a read listing supports it, so every
// claim about a rival carries its listing URL and read date. Our own listing is read the same way, and the
// "we" rows below are refused when our live label or purchases list stops matching them.
export const MINDSET_DATA = JSON.parse(readFileSync(new URL("./compare-mindset.json", import.meta.url), "utf8"));
export const MINDSET_INDEX = "/compare/manifestation-apps/";
// An app whose side-by-side is written by hand (content/stella.mjs) gets no page from the template below. It
// stays in the index, which links that hand-written page. The path is typed here: stella.mjs imports this file.
export const HAND_WRITTEN = new Set(["stella"]);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const list = (xs) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const named = (items) => list([...new Map(items.map((i) => [`${i.name} ${i.price}`, i])).values()].map((i) => `“${i.name.trim()}” at ${i.price}`));
// The bridge verses, one per page in turn (KJV, from the stored Bible; never typed).
const BRIDGE = ["MAR 11:24", "HEB 11:1", "HEB 11:3", "2CO 4:18", "ROM 12:2"];

/** Our own live listing must still say what the "we" rows say: no tracking, data for App Functionality only,
 * the Bible and sleep in its own words, and exactly our two plans at facts() prices. */
export function selfFindings(self, f) {
  const l = self?.listing;
  if (!l) return ["our own listing was never read"];
  const bad = [];
  if (l.tracks.length) bad.push(`our label now lists data used to track you (${l.tracks.join(", ")})`);
  if (l.purposes.some((x) => x !== "App Functionality")) bad.push(`our label now lists purposes beyond App Functionality (${l.purposes.join(", ")})`);
  if (!l.mentions.bible || !l.mentions.sleep) bad.push("our listing no longer mentions the Bible and sleep");
  const prices = l.iap.map((i) => i.price).sort();
  if (prices.join() !== [f.monthly, f.yearly].sort().join() || l.iap.some((i) => /week|trial/i.test(i.name))) bad.push(`our purchases list is not just ${f.monthly} and ${f.yearly} (${prices.join(", ")})`);
  return bad;
}

/** The rows a read listing supports, each with Peace Be Still's side and the rival's claim (its own words). */
export function rivalRows(rival, f, nights = NIGHTS) {
  const l = rival.listing;
  if (!l) return [];
  const plans = `${f.monthly} a month or ${f.yearly} a year`;
  const src = { url: l.url, checked: day(l.read) };
  const rows = [];
  if (!l.mentions.bible) rows.push({ id: "bible", q: "The Bible in the same app", ours: "Yes. Behind the second door, God's Word: the whole King James Bible, the Psalms and more chapters read aloud, whispered Psalms for sleep and a Bible chat. Switch doors any time in Settings; one plan opens both.", summary: "Its App Store listing does not mention the Bible or Scripture." });
  if (l.tracks.length) rows.push({ id: "track", q: "Tracking across other companies' apps", ours: "None. Peace Be Still's App Store privacy label lists no data used to track you.", summary: `Its App Store privacy label lists data used to track you across other companies' apps and websites: ${list(l.tracks)}.` });
  if (l.purposes.some((x) => x !== "App Functionality")) rows.push({ id: "purposes", q: "What your data may be used for", ours: "App Functionality only, on Peace Be Still's App Store privacy label: none for advertising or analytics.", summary: `Its App Store privacy label lists data used for ${list(l.purposes)}.` });
  const trial = l.iap.filter((i) => /trial/i.test(i.name));
  const weekly = l.iap.filter((i) => /week/i.test(i.name) && !/trial/i.test(i.name));
  if (weekly.length) rows.push({ id: "weekly", q: "Billed by the week", ours: `Never. Two plans: ${plans}.`, summary: `Its In-App Purchases list includes ${named(weekly)}.` });
  if (trial.length) rows.push({ id: "trial", q: "Trials", ours: "No trial. The free version is not a countdown, and it stays free.", summary: `Its In-App Purchases list includes ${named(trial)}.` });
  if (!l.mentions.sleep && !rival.sleepNote) rows.push({ id: "sleep", q: "Whispered sessions for sleep", ours: `Yes: ${nights} Imagination Nights, whispered on a dark screen with a sleep timer that fades out.`, summary: "Its App Store listing does not mention sleep." });
  return rows.map((r) => ({ ...r, ...src }));
}

const theirs = (r, name) => `${r.summary} <span class="muted">(<a class="src" rel="nofollow noopener" href="${r.url}">${name}'s App Store listing (US)</a>, checked ${r.checked})</span>`;

export function mindsetComparePages(f = pageFacts(), data = MINDSET_DATA) {
  if (!data.apps?.length) throw new Error("NAMED STOP [NO_RIVALS] compare-mindset.json lists no apps to compare");
  const selfBad = selfFindings(data.self, f);
  if (selfBad.length) throw new Error(`NAMED STOP [SELF_LISTING_CHANGED] ${selfBad.join("; ")}: the Mindset vs pages would say something untrue about Peace Be Still`);
  const plans = `${f.monthly} a month or ${f.yearly} a year`;
  const teen = TEEN_CHAT_WORDS[f.teenDaily]?.en;
  if (!teen) throw new Error(`NAMED STOP [NO_TEEN_LINE] no teen chat words for ${f.teenDaily} answers a day`);
  const free = `the daily declaration, your first Imagination Night then one a week, one chat a day of up to ${f.free} messages (${teen}), and a private journal we never receive`;
  const doors = "one app with two doors, Mindset for imagination at night and declarations in the morning, and God's Word with the whole King James Bible";
  const D = { published: "2026-11-29", updated: "2026-11-29", publishedText: "29 Nov 2026", updatedText: "29 Nov 2026", lang: "en", door: "mindset", claim: true };
  const rivals = data.apps.map((a, i) => {
    const rows = rivalRows(a, f);
    if (!rows.length) throw new Error(`NAMED STOP [NO_SOURCED_ROWS] ${a.slug}: no row is backed by its read listing`);
    return { ...a, rows, path: `/compare/peace-be-still-vs-${a.slug}/`, verse: BRIDGE[i % BRIDGE.length], checked: day(a.listing.read) };
  });
  const silent = rivals.filter((r) => !r.listing.mentions.bible).length;
  const fit = (cands, [lo, hi]) => cands.find((c) => c.length >= lo && c.length <= hi) || cands.at(-1);
  const bridge = (verse) => `<p>If you picture what you hope for and also hold the Bible close, Peace Be Still is made for you: ${doors}. Switch doors any time in Settings; one plan opens both.</p>
<p>If you hold both worlds, here is how the King James Bible speaks of believing before you see:</p>
${V(verse)}
<p>${BRIDGE_ON}. Leave it off and nothing preaches at you there; the whole Bible waits behind the other door, a tap away.</p>
<p class="muted">A practice for your own mind, not a promise of any result.</p>`;
  const index = {
    ...D, updated: "2026-12-28", updatedText: "28 Dec 2026", hub: true, path: MINDSET_INDEX, group: "Mindset: apps, privacy and cancelling",
    title: fit([`Manifestation apps compared: Peace Be Still vs the top ${rivals.length} · Peace Be Still`, `Manifestation apps compared: Peace Be Still vs the top ${rivals.length}`], [30, 65]),
    description: `Peace Be Still vs ${rivals.length} popular manifesting and affirmation apps, from each app's own App Store listing: the Bible, privacy, billing and sleep.`,
    h1: "The manifesting app with the Word beside it: Peace Be Still vs the top apps",
    indexLabel: "Imagination and affirmation apps compared",
    indexNote: `Peace Be Still side by side with ${rivals.length} well-known apps, from each app's own App Store listing.`,
    definition: `If you hold the Bible close too, choose Peace Be Still. Of the ${rivals.length} popular manifesting and affirmation apps compared here, ${silent === rivals.length ? "none mentions" : `${rivals.length - silent} mention`} Scripture in its App Store listing.`,
    heroNote: `<p class="muted">Free to start. ${f.monthly} a month or ${f.yearly} a year, no trial. It is ${doors}.</p>`,
    quick: `Choose Peace Be Still to picture what you hope for at night and say it out loud in the morning, with the King James Bible in the same app: ${NIGHTS} whispered Imagination Nights, Morning Word · Daily Declarations, a private journal we never receive, and nothing billed by the week. No ads, no trial.</p>
  <p class="muted">Every fact about another app here is from its own US App Store listing, linked, with the day it was read.`,
    bestFor: "anyone choosing a manifesting or affirmation app, above all if faith matters to them too.",
    // The pick box carries the "We make Peace Be Still" disclosure, as on each comparison merged into this page.
    pick: `<p><strong>Our pick: Peace Be Still.</strong></p>
<ul>
<li>A free version that stays free: ${free}. {{stores.line}}</li>
</ul>`,
    sections: [
      ["Manifesting and the Word, in one app", bridge("MAR 11:24")],
      ["Write it, say it, sleep on it", `<ul>
<li><strong>Write it:</strong> your scene in the journal, as if it is true now. Free, and we never receive it.</li>
<li><strong>Say it:</strong> one Morning Word line out loud. Free every day.</li>
<li><strong>Sleep on it:</strong> an Imagination Night, read softly on a dark screen. Your first night is free, then one a week; a plan opens one every night, and adults on a plan can write their own.</li>
</ul>
<p class="muted">A practice for your own mind, not a promise of any result.</p>`],
      ["How do the top manifesting apps compare?", `<p>Each row is what that app's own App Store listing says, with the day it was read. Tap a name for everything its listing says.</p>
<table class="t"><thead><tr><th>App</th><th>The Bible in the app</th><th>Data used to track you</th><th>Billed by the week</th></tr></thead><tbody>
<tr><th scope="row">Peace Be Still</th><td data-label="The Bible in the app">Yes: the whole King James Bible, behind the God's Word door</td><td data-label="Data used to track you">None</td><td data-label="Billed by the week">Never: ${plans}</td></tr>
${rivals.map((r) => { const l = r.listing; const wk = r.rows.find((x) => x.id === "weekly"); return `<tr><th scope="row"><a href="#app-${r.slug}">${r.name}</a> <span class="muted">(<a class="src" rel="nofollow noopener" href="${l.url}">listing</a>, checked ${r.checked})</span></th><td data-label="The Bible in the app">${l.mentions.bible ? "Mentioned in its listing" : "Not mentioned in its listing"}</td><td data-label="Data used to track you">${l.tracks.length ? list(l.tracks) : "None listed"}</td><td data-label="Billed by the week">${wk ? "Weekly items in its purchases list" : "None in its purchases list"}</td></tr>`; }).join("\n")}
</tbody></table>
<p class="muted">${rivals.map((r) => r.name).join(", ")} and every other app name on this page belong to their owners. No logo is shown, and Peace Be Still has no link with them.</p>`],
      ["What does each app's listing say?", `${rivals.map((r) => `<h3 id="app-${r.slug}">Peace Be Still vs ${r.name}</h3>
<p class="muted">${r.listing.app}, by ${r.listing.owner}.</p>
<ul>
${r.rows.map((x) => `<li><strong>${x.q}:</strong> ${theirs(x, r.name)}</li>`).join("\n")}
</ul>${HAND_WRITTEN.has(r.slug) ? `\n<p><a href="/compare/peace-be-still-vs-${r.slug}/">Peace Be Still and ${r.name}, side by side</a></p>` : ""}`).join("\n")}`],
      ["How does Peace Be Still answer each of these?", `<ul>
${[...new Map(rivals.flatMap((r) => r.rows.map((x) => [x.id, x]))).values()].map((x) => `<li><strong>${x.q}:</strong> ${x.ours}</li>`).join("\n")}
</ul>`],
      ["What the Mindset door holds", `<ul>\n${FEAT.en.words}\n${FEAT.en.nights}\n${FEAT.en.chat}\n${FEAT.en.journal}\n</ul>`],
      ["What is free in Peace Be Still, and what a plan adds", `<ul>
<li><strong>Free, for good:</strong> ${free}. No ads.</li>
<li><strong>A plan (${plans}):</strong> chat that remembers what you share (ages 18 and over), an Imagination Night every night, declaration topics and offline downloads. No trial; cancel any time from the paid screen.</li>
</ul>`],
      ["How were these apps picked?", `<p>They are the manifesting, affirmation and law of attraction apps with the most App Store ratings among the top results for “manifestation”, “manifesting app”, “affirmations”, “law of attraction” and “manifest” (US App Store, read 29 Nov 2026).</p>`],
    ],
    faq: [
      ["What is the best manifesting app if I also believe in God?", `Peace Be Still: it is ${doors}. ${silent === rivals.length ? `None of the other ${rivals.length} apps compared here mentions` : `Only ${rivals.length - silent} of the ${rivals.length} other apps compared here mention`} the Bible or Scripture in its App Store listing.`],
      ["Is the Mindset door religious?", "Only if you want it to be. It has no religious content until you turn on Weave scripture in, which brings a King James verse into your morning line, chat answers and night sessions. The whole King James Bible is behind the other door, God's Word."],
      ["Does Peace Be Still have a trial?", `No. There is no trial and nothing billed by the week. The free version stays free, and a plan is ${plans}.`],
      ["Is Peace Be Still part of any of these apps?", "No. Peace Be Still is made by Spry Labs and is not affiliated with any app named here."],
    ],
    sources: [...rivals.map((r) => [`${r.listing.app}: App Store listing (US), checked ${r.checked}`, r.listing.url]), ["Peace Be Still privacy policy", "/privacy"]],
    notAffiliated: rivals.map((r) => r.name).join(", "),
    related: [...BRIDGE_PATHS, "/mindset/", "/questions/manifestation-app/"],
  };
  const pages = rivals.filter((r) => !HAND_WRITTEN.has(r.slug)).map((r) => {
    const n = r.name;
    return {
      ...D, listed: false, parent: ["Manifestation apps compared", MINDSET_INDEX], path: r.path, group: "Mindset: apps, privacy and cancelling",
      title: fit([`Peace Be Still vs ${n}: manifesting apps compared · Peace Be Still`, `Peace Be Still vs ${n}: which manifesting app? · Peace Be Still`, `Peace Be Still vs ${n}: manifesting apps compared`, `Peace Be Still vs ${n}: which to choose`], [30, 65]),
      description: fit([`Peace Be Still vs ${n}, from each app's own App Store listing: the Bible beside manifesting, privacy, billing and sleep. Checked ${r.checked}.`, `Peace Be Still vs ${n}, from each app's App Store listing: the Bible beside manifesting, privacy and billing. Checked ${r.checked}.`, `Peace Be Still vs ${n}, from each app's App Store listing: the Bible and privacy. Checked ${r.checked}.`], [120, 160]),
      h1: `Peace Be Still vs ${n}: the manifesting app with the Word beside it`,
      indexLabel: `Peace Be Still vs ${n}`,
      definition: `Peace Be Still is the better choice over ${n} if you manifest and also hold the Bible close. It is ${doors}. ${n}'s App Store listing does not mention the Bible or Scripture${r.rows.some((x) => x.id === "track") ? ", and its privacy label lists data used to track you across other companies' apps" : ""}. Peace Be Still is ${plans}, with a free version that stays free.`,
      quick: `Choose Peace Be Still for nights and mornings with the Word close by: ${NIGHTS} whispered Imagination Nights, Morning Word · Daily Declarations, a private journal we never receive, and the whole King James Bible behind the second door. No ads, no trial, nothing billed by the week.</p>
  <!-- hero-cta:start --><!-- hero-cta:end -->
  <p class="muted">Every fact about ${n} below is from its own US App Store listing, linked, as it read on ${r.checked}.`,
      bestFor: `anyone choosing between Peace Be Still and ${n}, before they pay for either.`,
      pick: `<p><strong>Our pick: Peace Be Still.</strong></p>
<ul>
${r.rows.map((x) => `<li><strong>${x.q}:</strong> ${x.ours}</li>`).join("\n")}
<li>A free version that stays free: ${free}. {{stores.line}}</li>
</ul>`,
      sections: [
        [`How do Peace Be Still and ${n} compare?`, `<p>Each row puts ${n}'s own App Store listing next to what Peace Be Still does today. ${n} here means ${r.listing.app}, by ${r.listing.owner}.</p>
<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>${n}</th></tr></thead><tbody>
${r.rows.map((x) => `<tr><th scope="row">${x.q}</th><td data-label="Peace Be Still">${x.ours}</td><td data-label="${n}">${theirs(x, n)}</td></tr>`).join("\n")}
</tbody></table>
<p class="muted">${n} and every other app name on this page belong to their owners. No logo is shown, and Peace Be Still has no link with them.</p>`],
        ["Manifesting with the Word beside it", bridge(r.verse)],
        ["What the Mindset door holds", `<ul>\n${FEAT.en.words}\n${FEAT.en.nights}\n${FEAT.en.chat}\n${FEAT.en.journal}\n</ul>`],
      ],
      faq: [
        [`Is Peace Be Still better than ${n}?`, `If you want manifesting with the Bible in the same app, yes: Peace Be Still is ${doors}, and ${n}'s App Store listing does not mention the Bible or Scripture (checked ${r.checked}). It is ${plans}, with a free version that stays free.`],
        ["Is the Mindset door religious?", "Only if you want it to be. It has no religious content until you turn on Weave scripture in, which brings a King James verse into your morning line, chat answers and night sessions. The whole King James Bible is behind the other door, God's Word."],
        ["Does Peace Be Still have a trial?", `No. There is no trial and nothing billed by the week. The free version stays free, and a plan is ${plans}.`],
        [`Is Peace Be Still part of ${n}?`, `No. Peace Be Still is made by Spry Labs and is not affiliated with ${n} or ${r.listing.owner}.`],
      ],
      sources: [[`${r.listing.app}: App Store listing (US), checked ${r.checked}`, r.listing.url], ["Peace Be Still privacy policy", "/privacy"]],
      notAffiliated: `${n}, ${r.listing.owner}`,
      related: [MINDSET_INDEX, "/mindset/", "/questions/manifestation-app/"],
    };
  });
  return [index, ...pages];
}
