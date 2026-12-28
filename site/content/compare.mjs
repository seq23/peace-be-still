// The "vs" comparison pages (her yes 29 Nov 2026: "Peace Be Still vs Bible Chat", built to make us the
// clear choice, every word true). Every fact about the other app is in CLAIMS: quoted or fairly summarised
// from its own page, with the URL and the day it was read. Every price and count about Peace Be Still comes
// from `f` (facts() in parts.mjs plus the worker's teen answer count), never typed here;
// site/test/compare.test.mjs renders these pages with made-up facts to prove it.
import { readFileSync } from "node:fs";
import { facts } from "./parts.mjs";
import { teenAnswersDaily, TEEN_CHAT_WORDS } from "../../scripts/content/rules.mjs";
import { FEAT, NIGHTS } from "./mindset.mjs";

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
      ["How do Peace Be Still and Bible Chat compare?", `<p>Each row puts Bible Chat's own words next to what Peace Be Still does today. Bible Chat here means ${BIBLE_CHAT.name}, made by ${BIBLE_CHAT.maker}: the app named “Bible Chat” on the App Store. We make Peace Be Still, and we are not affiliated with Bible Chat or ${BIBLE_CHAT.maker}</p>
<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>Bible Chat</th></tr></thead><tbody>
<tr><th scope="row">Can what you type be sold to AI developers?</th><td data-label="Peace Be Still">No. We do not sell or share personal information.</td><td data-label="Bible Chat">${said("sell")}</td></tr>
<tr><th scope="row">Tracking across other apps</th><td data-label="Peace Be Still">None. The app does not track you across other companies' apps or websites.</td><td data-label="Bible Chat">${said("track")}</td></tr>
<tr><th scope="row">Your name and email</th><td data-label="Peace Be Still">Never asked. There is no account.</td><td data-label="Bible Chat">${said("linked")}</td></tr>
<tr><th scope="row">Free trial</th><td data-label="Peace Be Still">No trial. The free version is not a countdown.</td><td data-label="Bible Chat">${said("trial")}</td></tr>
<tr><th scope="row">Weekly plans</th><td data-label="Peace Be Still">None. Two plans: ${plans}.</td><td data-label="Bible Chat">${said("weekly")}</td></tr>
<tr><th scope="row">Free chat</th><td data-label="Peace Be Still">Spelled out: ${freeChat}, every day, for good.</td><td data-label="Bible Chat">${said("free")}</td></tr>
<tr><th scope="row">Verses in chat</th><td data-label="Peace Be Still">The AI names the verse; the app prints its King James text word for word from a stored copy.</td><td data-label="Bible Chat">${said("mistakes")}</td></tr>
</tbody></table>
<p class="muted">Bible Chat, CrossTalk and every other app name on this page belong to their owners. No logo is shown, and Peace Be Still has no link with them.</p>
<!-- signup:start top --><!-- signup:end -->`],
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
/** Our own live listing must still say what our rows say: no tracking, data for App Functionality only,
 * sleep in its own words, and exactly our two plans at facts() prices. */
export function selfFindings(self, f) {
  const l = self?.listing;
  if (!l) return ["our own listing was never read"];
  const bad = [];
  if (l.tracks.length) bad.push(`our label now lists data used to track you (${l.tracks.join(", ")})`);
  if (l.purposes.some((x) => x !== "App Functionality")) bad.push(`our label now lists purposes beyond App Functionality (${l.purposes.join(", ")})`);
  if (!l.mentions.sleep) bad.push("our listing no longer mentions sleep");
  const prices = l.iap.map((i) => i.price).sort();
  if (prices.join() !== [f.monthly, f.yearly].sort().join() || l.iap.some((i) => /week|trial/i.test(i.name))) bad.push(`our purchases list is not just ${f.monthly} and ${f.yearly} (${prices.join(", ")})`);
  return bad;
}

const dollars = (p) => Number(p.replace(/[$,]/g, ""));
const span = (items) => {
  const all = [...new Set(items.map((i) => i.price))].sort((a, b) => dollars(a) - dollars(b));
  return all.length === 1 ? all[0] : `${all[0]} to ${all.at(-1)}`;
};
// A purchases list gives a name and a price. A period is printed only where the name says one.
const YEARLY = /year|annual/i, MONTHLY = /month/i, WEEKLY = /week/i, FOREVER = /life/i;
// "Not billed by the week" is said only of a list that names a period on every price.
export const NO_WEEKLY = "None on its list";
function billedWeekly(iap, weekly, seen) {
  if (weekly.length) return `Yes, ${span(weekly)}`;
  if (seen) return `Yes, ${seen.weekly} on its payment screen, per a <a class="src" rel="nofollow noopener" href="${seen.url}">published walkthrough</a>`;
  const unnamed = iap.filter((i) => ![YEARLY, MONTHLY, WEEKLY, FOREVER].some((period) => period.test(i.name)));
  if (unnamed.length === iap.length) return "Its list names no period";
  return unnamed.length ? "None named; some prices name no period" : NO_WEEKLY;
}

/** One app's cells, each from its read listing: the purchases list, the privacy label, and the two feature
 * sentences quoted in the data file. An app with any of them missing or gone stops the build by name. */
export function appCells(app) {
  const l = app.listing;
  const lost = !l ? "listing" : !l.iap?.length ? "purchases list" : l.goneQuotes?.length ? `quoted words (${l.goneQuotes.join(", ")})` : !app.bedtime?.quote ? "bedtime words" : !app.write?.quote ? "writing words" : !app.better ? "better-pick line" : "";
  if (lost) throw new Error(`NAMED STOP [APP_UNREAD] ${app.slug}: no ${lost}, so its row cannot be printed`);
  const yearly = l.iap.filter((i) => YEARLY.test(i.name));
  const monthly = l.iap.filter((i) => MONTHLY.test(i.name) && !/3 months|first month/i.test(i.name));
  const weekly = l.iap.filter((i) => WEEKLY.test(i.name));
  return {
    price: yearly.length ? `${span(yearly)} a year` : monthly.length ? `${span(monthly)} a month; no yearly item on its list` : `${span(l.iap)}; its list names no period`,
    weekly: billedWeekly(l.iap, weekly, app.paymentScreen),
    sleep: app.bedtime.text,
    write: app.write.text,
    track: l.tracks.length ? list(l.tracks) : "None on its label",
    url: l.url,
    checked: day(l.read),
  };
}

const COLS = [["price", "Price"], ["weekly", "Billed weekly"], ["sleep", "Sleep and bedtime"], ["write", "Your own words"], ["track", "Data used to track you"], ["read", "Read on"]];
const tr = (head, cells) => `<tr><th scope="row">${head}</th>${COLS.map(([k, label]) => `<td data-label="${label}">${cells[k]}</td>`).join("")}</tr>`;

export function mindsetComparePages(f = pageFacts(), data = MINDSET_DATA) {
  if (!data.apps?.length) throw new Error("NAMED STOP [NO_RIVALS] compare-mindset.json lists no apps to compare");
  const selfBad = selfFindings(data.self, f);
  if (selfBad.length) throw new Error(`NAMED STOP [SELF_LISTING_CHANGED] ${selfBad.join("; ")}: the Mindset comparison would say something untrue about Peace Be Still`);
  const plans = `${f.monthly} a month or ${f.yearly} a year`;
  const teen = TEEN_CHAT_WORDS[f.teenDaily]?.en;
  if (!teen) throw new Error(`NAMED STOP [NO_TEEN_LINE] no teen chat words for ${f.teenDaily} answers a day`);
  const free = `a line to say out loud every morning, your first Imagination Night then one a week, one chat a day of up to ${f.free} messages (${teen}), and a private journal we never receive`;
  const apps = [...data.apps].sort((a, b) => a.name.localeCompare(b.name)).map((a) => ({ ...a, cells: appCells(a) }));
  const own = data.self.listing;
  const noWeekly = apps.filter((a) => a.cells.weekly === NO_WEEKLY).map((a) => a.name);
  const noWeeklyLine = !noWeekly.length ? "" : ` On the purchase lists read ${day(data.self.listing.read)}, ${list(noWeekly)} ${noWeekly.length === 1 ? "names a period for every price and shows" : "name a period for every price and show"} none by the week.`;
  const audio = apps.filter((a) => a.bedtime.audio).map((a) => a.name);
  const read = day(own.read);
  const ours = {
    price: plans, weekly: "None", sleep: `${NIGHTS} whispered Imagination Nights, with a sleep timer`,
    write: "Private journal, free. Your own night with a plan (adults)", track: "None on its label",
    read: `Our App Store listing, ${read}`,
  };
  const rows = apps.map((a) => tr(HAND_WRITTEN.has(a.slug) ? `<a href="/compare/peace-be-still-vs-${a.slug}/">${a.name}</a>` : a.name,
    { ...a.cells, read: `<a class="src" rel="nofollow noopener" href="${a.cells.url}">${a.name} listing</a>, ${a.cells.checked}` }));
  return [{
    published: "2026-11-29", updated: "2026-12-28", publishedText: "29 Nov 2026", updatedText: "28 Dec 2026", lang: "en", door: "mindset", claim: true,
    hub: true, path: MINDSET_INDEX, group: "Mindset: apps, privacy and cancelling",
    title: "Manifestation and Calm Apps Compared: Price, Free Versions, Sleep", plainTitle: true,
    description: `Prices, weekly billing, sleep audio and privacy for Peace Be Still, Calm, Headspace, I am, Stella and ${apps.length - 4} more manifesting and affirmation apps.`,
    h1: `Manifesting and affirmation apps compared: ours is ${f.yearly} a year, with a free version`,
    indexLabel: "Affirmation and calm apps compared",
    indexNote: `Peace Be Still beside ${apps.length} apps: price, weekly billing, sleep and tracking, from each listing.`,
    definition: `Peace Be Still is a manifesting and affirmation app with a free version that stays free: a line to say out loud every morning, a private journal, a whispered night once a week and a daily chat. A plan is ${plans}, with nothing billed by the week.`,
    heroNote: `<p class="muted">Free to start. No trial and no ads.</p>`,
    quick: `Choose Peace Be Still to picture what you hope for at night and say it out loud in the morning.</p>
  <p class="muted">Facts about other apps come from their US App Store listings, except Stella's weekly price, which is from a published walkthrough; each is linked, with the day it was read.`,
    bestFor: "anyone choosing a manifesting, affirmation or sleep app.",
    // The pick box carries the "We make Peace Be Still" disclosure.
    pick: `<p><strong>Our pick: Peace Be Still.</strong></p>
<ul>
<li>A free version that stays free: ${free}. {{stores.line}}</li>
</ul>`,
    sections: [
      ["Like Stella, I am or Calm? A daily line and something for bedtime, plus more", `<ul>
<li><strong>A daily line:</strong> one to say out loud every morning, free.</li>
<li><strong>Something for bedtime:</strong> a whispered Imagination Night on a dark screen, with a sleep timer. Your first is free, then one a week.</li>
<li><strong>Plus: a private journal</strong> we never receive, free.</li>
<li><strong>Plus: a daily chat</strong>, free, up to ${f.free} messages (${teen}).</li>
<li><strong>Plus: nothing billed by the week</strong> and no data used to track you.</li>
</ul>
<table class="t"><thead><tr><th>App</th>${COLS.map(([, label]) => `<th>${label}</th>`).join("")}</tr></thead><tbody>
${tr("Peace Be Still", ours)}
${rows.join("\n")}
</tbody></table>
<p class="muted">Ours first, then A to Z. Prices are US App Store in-app purchases; Apple lists only some of an app's purchases, so check the price on your own screen. ${apps.map((a) => a.name).join(", ")} belong to their owners. No logo is shown, and Peace Be Still has no link with them.</p>`],
      ["When is another app the better pick?", `<ul>
${apps.map((a) => `<li><strong>${a.name}:</strong> if ${a.better}.</li>`).join("\n")}
</ul>`],
      ["What the Mindset door holds", `<ul>\n${FEAT.en.words}\n${FEAT.en.nights}\n${FEAT.en.chat}\n${FEAT.en.journal}\n</ul>`],
      ["What is free in Peace Be Still, and what a plan adds", `<ul>
<li><strong>Free, for good:</strong> ${free}. No ads.</li>
<li><strong>A plan (${plans}):</strong> chat that remembers what you share (ages 18 and over), an Imagination Night every night, declaration topics and offline downloads. No trial; cancel any time from the paid screen.</li>
</ul>`],
      ["How were these apps picked?", `<p>Ten have the most App Store ratings among the top results for “manifestation”, “manifesting app”, “affirmations”, “law of attraction” and “manifest” (US App Store, read 29 Nov 2026). Calm and Headspace, two sleep and meditation apps people compare them with, were added on 28 Dec 2026.</p>`],
    ],
    faq: [
      ["Which manifestation apps do not bill by the week?", `Peace Be Still has none.${noWeeklyLine}`],
      ["Which of these apps has audio for bedtime?", `Peace Be Still has ${NIGHTS} whispered Imagination Nights. The listings of ${list(audio)} name sleep audio, sounds or bedtime reminders too.`],
      ["Does Peace Be Still have a trial?", `No. There is no trial and nothing billed by the week. The free version stays free, and a plan is ${plans}.`],
      ["Is Peace Be Still part of any of these apps?", "No. Peace Be Still is made by Spry Labs and is not affiliated with any app named here."],
    ],
    sources: [...apps.map((a) => [`${a.listing.app}: App Store listing (US), checked ${a.cells.checked}`, a.cells.url]), ["Peace Be Still privacy policy", "/privacy"]],
    notAffiliated: apps.map((a) => a.name).join(", "),
    related: ["/mindset/", "/questions/manifestation-app/", "/headspace-promo-code/"],
  }];
}
