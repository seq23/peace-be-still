// The three Stella pages (27 Dec 2026): promo code, what it costs, and the side by side. Text and order
// follow the panel's decisions; every Stella fact carries a link and the day it was read. Our prices, limits
// and night count come from facts() and NIGHTS; Stella's in-app prices come from the listing that was read
// into compare-mindset.json. Change READ only after reading the sources again.
import { facts } from "./parts.mjs";
import { NIGHTS } from "./mindset.mjs";
import { MINDSET_DATA } from "./compare.mjs";

const F = facts();
export const STELLA_PROMO = "/stella-promo-code/";
export const STELLA_FREE = "/questions/is-stella-manifest-app-free/";
export const STELLA_VS = "/compare/peace-be-still-vs-stella/";
export const READ = "28 Dec 2026";

const STELLA = MINDSET_DATA.apps.find((a) => a.slug === "stella");
const LISTING = STELLA?.listing;
if (!LISTING?.iap?.length) throw new Error("NAMED STOP [NO_STELLA_LISTING] compare-mindset.json has no read Stella listing");
export const LISTING_URL = LISTING.url;
const PRICES = LISTING.iap.map((i) => Number(i.price.replace("$", ""))).sort((a, b) => a - b);
if (PRICES.some((p) => !Number.isFinite(p))) throw new Error("NAMED STOP [BAD_STELLA_PRICE] a listed price did not read as dollars");
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
const LOW = usd(Math.round(PRICES[0] * 100)), HIGH = usd(Math.round(PRICES.at(-1) * 100));
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const COUNT = WORDS[PRICES.length] ?? String(PRICES.length);
// $6.99 a week is what a published walkthrough of Stella's payment screen shows; the listing does not say how
// long a price lasts, so every sum below is said as "if you pay".
const SEEN = MINDSET_DATA.apps.find((a) => a.slug === "stella")?.paymentScreen;
if (!SEEN) throw new Error("NAMED STOP [NO_STELLA_SCREEN] compare-mindset.json has no payment screen for Stella");
const WEEK_CENTS = Math.round(Number(SEEN.weekly.slice(1)) * 100);
const WEEK = usd(WEEK_CENTS);
const weeks = (n) => usd(WEEK_CENTS * n);

const SITE = "https://downloadstella.com/";
const TERMS = "https://downloadstella.com/terms";
const WALK = SEEN.url;
// The same publisher's recording of the whole sign-up: screen 8 asks for a referral code and has a Skip button.
export const SIGNUP_WALK = "https://screensdesign.com/apps/stella-manifest-anything/";
const PLAY = "https://play.google.com/store/apps/details?id=com.priestess.manifestation";
const APPLE_CANCEL = "https://support.apple.com/en-us/118428";
const APPLE_REFUND = "https://support.apple.com/en-us/118223";
const PLAY_CANCEL = "https://support.google.com/googleplay/answer/7018481?hl=en";
const APPLE_CODES = "https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-subscription-offer-codes/";
const out = (href, text) => `<a rel="nofollow noopener" href="${href}">${text}</a>`;
const listing = (text) => `<a class="src" rel="nofollow noopener" href="${LISTING_URL}">${text}</a>`;
const read = (...links) => ` <span class="muted">(${links.join(", ")}, read ${READ})</span>`;

export const FREE_CHAT = `one chat a day of up to ${F.free} messages (ages 13 to 17: one AI answer a day)`;
const FREE_LIST = `a line to say out loud every morning, a private journal, a whispered night session once a week, and ${FREE_CHAT}`;
const PLANS = `${F.monthly} a month or ${F.yearly} a year`;

// What a visitor gets for nothing and with a plan, on the pages that offer ours.
const OURS = `<p><strong>Free, and it stays free</strong></p>
<ul>
<li><strong>Morning Word · Daily Declarations:</strong> one line to say out loud each morning.</li>
<li><strong>A private journal:</strong> write your scene as if it is true now. We never receive your entries.</li>
<li><strong>Imagination Nights:</strong> a scene whispered on a dark screen, with a sleep timer that fades out. Your first night is free, then one a week.</li>
<li><strong>Mindset chat:</strong> ${FREE_CHAT}. It uses a free AI service that may keep what you type, so the app asks before your first one.</li>
</ul>
<p><strong>With a plan, ${PLANS}</strong></p>
<ul>
<li><strong>A whispered night every night,</strong> from ${NIGHTS} Imagination Nights, instead of one a week.</li>
<li><strong>Write your own night</strong> (adults, in English or Spanish): type what you wish for, get one short moment written as if it has already happened, change any word, and hear it softly repeated as you fall asleep, in your phone's voice or, on iPhone, your own recording.</li>
<li>More topics for your morning line, chat that remembers what you share (up to ${F.paid} messages a day that the AI service does not use to improve its AI), and downloads for offline.</li>
</ul>
<p>Two prices, nothing billed by the week. Cancel any time.</p>
<p>This is a practice for your own mind, not a promise of any result.</p>
<!-- signup:start stella --><!-- signup:end -->`;

const CANCEL = `<ol>
<li>Open <strong>Settings</strong> on your iPhone and tap your name.</li>
<li>Tap <strong>Subscriptions</strong>, then Stella.</li>
<li>Tap <strong>Cancel Subscription</strong>. If there is no cancel button, it is already cancelled.</li>
</ol>
<p>Deleting the app does not cancel a subscription. ${out(TERMS, "Stella's terms")} say cancelling takes effect at the end of the time you have paid for.</p>
<p>To ask for money back on an App Store charge, sign in at <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a> and choose <strong>Request a refund</strong>. Stella's own terms say purchases are non-refundable, but on an App Store charge Apple reviews the request; it says to allow 24 to 48 hours for an update. If you pay through Google Play, cancel under <strong>Payments &amp; subscriptions</strong> in Google Play.</p>`;

const SRC_STELLA = [
  ["Stella - Manifest Anything, US App Store listing", LISTING_URL],
  ["Stella's website", SITE, "nofollow"],
  ["Stella's terms", TERMS, "nofollow"],
  ["Walkthrough of Stella's payment screen, Screens Design", WALK, "nofollow"],
];
const SRC_CANCEL = [
  ["Apple: cancel a subscription", APPLE_CANCEL],
  ["Apple: request a refund", APPLE_REFUND],
  ["Google Play: cancel a subscription", PLAY_CANCEL],
];

const NAMES = "Stella or Perl Productions LLC";
const D = {
  published: "2026-12-28", updated: "2026-12-28", publishedText: READ, updatedText: READ,
  lang: "en", door: "mindset", group: "Mindset: apps, privacy and cancelling",
  nearTop: true, sourcesTitle: "Where these facts come from", sourcesNote: `All read on ${READ}.`,
  notAffiliated: NAMES,
  appPage: `Free version that stays free: a daily line, a private journal, a whispered night once a week and ${FREE_CHAT}.`,
};
const UNAFFILIATED = `Peace Be Still is not affiliated with ${NAMES}.`;
const START = `<p class="muted">Free to download. No card, no trial, no ads. We make Peace Be Still.</p>`;

const cell = (name, html) => `<td data-label="${name}">${html}</td>`;
const row = (what, ours, theirs) => `<tr><td>${what}</td>${cell("Peace Be Still", ours)}${cell("Stella", theirs)}</tr>`;
const onListing = read(listing("App Store listing"));
// Her ask, 28 Dec 2026: show that we offer what Stella offers, plus more, for less. Each Stella cell says only
// what its own listing or website says; ours is described exactly (one short moment), and "When Stella is the better choice" names its full stories.
const featureRows = (src = "") => [
  row("Hear your dream life as if it is already true", `<strong>Yes.</strong> ${NIGHTS} whispered Imagination Nights. First one free, then one a week.`, `Yes${src}`),
  row("Affirmations", "<strong>Yes, free,</strong> every morning.", `Yes, made for you${src}`),
  row("Made from what you want", "<strong>Yes, with a plan (adults).</strong> Type your wish, get one short moment written as if it has happened. Hear it in your phone's voice or, on iPhone, your own.", `Yes, full stories${src}`),
  row("Listen offline", "<strong>Yes, with a plan.</strong>", `Yes${src}`),
  row("Plus: made for falling asleep", "<strong>Yes, free.</strong> Dark screen, and a timer that fades the sound out.", `Not mentioned${src}`),
  row("Plus: a chat to talk it through", `<strong>Yes, free:</strong> ${FREE_CHAT}.`, `Not mentioned${src}`),
];
const YEAR_ROW = row("A year of paying", `<strong>${F.yearly}</strong>`, `${weeks(52)} if you pay ${WEEK} a week for 52 weeks (the price shown in a published walkthrough). Its listing also shows prices up to ${HIGH} with no period stated, so a longer plan could cost less: check its payment screen.${read(out(WALK, "walkthrough"), listing("listing"))}`);
const table = (rows) => `<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>Stella</th></tr></thead><tbody>
${rows.join("\n")}
</tbody></table>`;

const promo = {
  ...D, path: STELLA_PROMO,
  title: "Stella Manifestation App Promo, Discount or Referral Code?",
  plainTitle: true,
  description: "We looked for a Stella manifest app promo, discount or referral code and found none. See where a real one works, how to stop a charge, and a $39.99 year.",
  h1: `Stella manifest app promo code? We found none. Our whole year is ${F.yearly}`,
  indexLabel: "Stella app promo code or discount code?",
  indexNote: `What a search turned up on ${READ}, and what to do instead.`,
  definition: `We looked on ${READ} and found no public promo, discount or referral code for the Stella manifest app. If you pay ${WEEK} a week for it, six weeks comes to ${weeks(6)}; a whole year of Peace Be Still is ${F.yearly}.`,
  smallPrint: `We don't sell Stella codes. ${UNAFFILIATED}`,
  heroNote: START,
  sections: [
    [`Like Stella? Affirmations, dream-life sessions and offline listening, plus more, for ${F.yearly} a year`, `${table([row("A year of paying", `<strong>${F.yearly}</strong>`, `${weeks(52)} at ${WEEK} a week. A longer plan could cost less.`), ...featureRows()])}
<p class="muted fine">"Not mentioned" means Stella's App Store page, update notes included, does not mention it. Stella's other answers come from that page too (${listing("listing")}, read ${READ}). The ${WEEK} a week is from a ${out(WALK, "published walkthrough")} of its payment screen. The listing also shows prices up to ${HIGH} without saying how long they last.</p>
<p><a href="${STELLA_VS}">See the full side by side</a></p>
<!-- signup:start stellaplus --><!-- signup:end -->`],
    ["Is there a Stella promo code right now?", `<p>Not one we could find. On ${READ} we read ${listing("Stella's US App Store listing")}, ${out(SITE, "its website")} and ${out(TERMS, "its terms")}, and searched the web for a promo, discount and referral code. None of them showed one. The codes that do come up belong to other businesses called Stella, such as clothing shops, and are not for this app.</p>
<p><strong>Referral code:</strong> Stella's sign-up does ask for one. A ${out(SIGNUP_WALK, "published walkthrough of its sign-up")} shows an early screen with a box for a referral code and a Skip button. We found no public code to type there.${read(out(SIGNUP_WALK, "walkthrough"))}</p>
<p>A code can still reach you privately. A referral code goes in that sign-up box. An App Store code, for example one emailed by the app's own team, goes here:</p>
<ol>
<li>On your iPhone, open the App Store and tap your picture.</li>
<li>Tap <strong>Redeem Gift Card or Code</strong>.</li>
<li>Type the code. A real one shows you the offer before you agree to it.</li>
</ol>
<p>Only an app's own maker can create an App Store code for it. If a site asks for your Apple password or a payment to show you a code, close it.</p>`],
    ["What does Stella cost without a code?", `<p>Stella is free to download. Its ${listing("US App Store listing")} shows ${COUNT} in-app prices, all named Stella Unlimited, from ${LOW} to ${HIGH}, and does not say how long each one lasts. A ${out(WALK, "published walkthrough of its payment screen")} shows ${WEEK} a week.${read(listing("listing"), out(WALK, "walkthrough"))}</p>
<p>${out(SITE, "Its website")} offers a free 7-day trial, while ${out(TERMS, "its terms")} describe 3 days. Read the length on the payment screen before you confirm.</p>
<p><a href="${STELLA_FREE}">Is the Stella manifest app free? Every price we found</a></p>`],
    ["Already charged? How to stop the next one", CANCEL],
    [`What you get here for nothing, and for ${F.yearly}`, OURS],
    ["When Stella is the better choice", `<ul>
<li>You want a new story made for you, with your name and the people you love in it, read by a narrator you pick. That is what Stella is built around.${read(out(SITE, "its website"))}</li>
<li>You are happy with it and only wanted a lower price. Look for a longer plan on its payment screen before you renew.</li>
</ul>
<p><a href="${STELLA_VS}">Peace Be Still vs Stella, side by side</a></p>`],
  ],
  faq: [
    ["Is there a Stella discount code?", `We found no Stella discount code on ${READ}. We looked for both a discount code and a promo code, and neither one is on its App Store listing, its website or its terms.`],
    ["Does Stella have a referral code?", `Its sign-up has a box for one, with a Skip button, as a published walkthrough shows. We found no public code to type there on ${READ}, and its App Store listing, website and terms do not mention one.`],
    ["Does Stella have a student discount?", "We found none on its App Store listing, its website or its terms."],
    ["Is there a Peace Be Still promo code?", `No, and you don't need one. The free version stays free, and a plan has just two US prices: ${PLANS}.`],
    ["Can I use both apps?", "Yes. Keep Stella for its stories and use the free side of Peace Be Still for a morning line and a weekly whispered night."],
  ],
  sources: [...SRC_STELLA, ["Walkthrough of Stella's sign-up, Screens Design", SIGNUP_WALK, "nofollow"], ...SRC_CANCEL, ["Apple: how subscription codes work", APPLE_CODES]],
  related: [STELLA_FREE, STELLA_VS],
};

// Every price on the listing, under the name it is listed by, lowest first.
const NAMED = [...new Set(LISTING.iap.map((i) => i.name))].map((name) =>
  `${name}: ${LISTING.iap.filter((i) => i.name === name).map((i) => i.price).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).join(", ")}`).join("; ");
const FREE_ROW = row("What you can use without paying", `A daily line, a journal, your first night then one a week, and ${FREE_CHAT}. It stays free.`, `Its website offers a free 7-day trial. Its App Store listing does not say what stays free.${read(out(SITE, "website"), listing("listing"))}`);
const PRICE_ROWS = [
  YEAR_ROW,
  row("Every price listed", PLANS, `${COUNT.replace(/^./, (c) => c.toUpperCase())} in-app prices. ${NAMED}. The listing does not say how long any of them lasts.${onListing}`),
  FREE_ROW,
];

const free = {
  ...D, path: STELLA_FREE,
  title: "Is the Stella Manifest App Free? What It Costs in 2026",
  plainTitle: true,
  description: `Stella is free to download and its website offers a 7-day trial. Every price on its US App Store listing, what ${WEEK} a week adds up to, and how to cancel.`,
  h1: "Is the Stella manifest app free? To download, yes. Here is every App Store price",
  indexLabel: "Is the Stella app free?",
  indexNote: "Every price on its US App Store listing, and how to cancel.",
  definition: `Stella is free to download, and its website offers a free 7-day trial; its App Store listing does not say what stays free after that. The listing shows ${COUNT} in-app prices from ${LOW} to ${HIGH} (read ${READ}).`,
  smallPrint: UNAFFILIATED,
  heroNote: START,
  sections: [
    ["What can you use without paying?", `<p>Stella is free to download, and ${out(SITE, "its website")} offers a free 7-day trial. Its ${listing("US App Store listing")} says some features need a paid subscription, and does not say which features, if any, stay free after a trial. We did not open an account to check.${read(listing("listing"), out(SITE, "website"))}</p>`],
    [`Every price on Stella's US listing, beside our ${F.yearly} a year`, `${table(PRICE_ROWS)}
<!-- signup:start stellaplus --><!-- signup:end -->`],
    [`What ${WEEK} a week adds up to`, `<p>A ${out(WALK, "published walkthrough of Stella's payment screen")} shows ${WEEK} a week.${read(out(WALK, "walkthrough"))} If you pay that:</p>
<ul>
<li>4 weeks: ${weeks(4)}</li>
<li>6 weeks: ${weeks(6)}</li>
<li>52 weeks: ${weeks(52)}</li>
</ul>`],
    ["How long is the trial?", `<p>${out(SITE, "Stella's website")} offers a free 7-day trial. ${out(TERMS, "Its terms")} describe 3 days. Check the length and the price on the payment screen before you confirm.${read(out(SITE, "website"), out(TERMS, "terms"))}</p>`],
    ["What reviewers say about paying", `<p>Several recent App Store reviewers say they reached a payment screen before they could use the app.${read(listing("reviews on the US listing"))}</p>`],
    ["How to cancel", CANCEL],
    ["A free version that stays free", OURS],
  ],
  faq: [
    ["How much is Stella a month?", `Its App Store listing names no monthly plan. It shows ${COUNT} in-app prices, all named Stella Unlimited, from ${LOW} to ${HIGH}, without saying how long each lasts (read ${READ}).`],
    ["Can I use Stella without a subscription?", "Its App Store listing says some features need a paid subscription. It does not say what you can use without one."],
    ["Is Stella on Android?", `Yes. ${out(SITE, "Stella's website")} links to <a class="src" rel="nofollow noopener" href="${PLAY}">its Google Play page</a>.`],
    ["Is Peace Be Still free?", `Yes, there is a free version that stays free: ${FREE_LIST}. A plan is ${PLANS}.`],
  ],
  sources: [...SRC_STELLA, ["Stella on Google Play", PLAY], ...SRC_CANCEL],
  related: [STELLA_PROMO, STELLA_VS],
};

const PURPOSES = LISTING.purposes.length < 2 ? LISTING.purposes.join("") : `${LISTING.purposes.slice(0, -1).join(", ")} and ${LISTING.purposes.at(-1)}`;
if (!PURPOSES) throw new Error("NAMED STOP [NO_STELLA_PURPOSES] the read listing has no data purposes");
const TABLE_ROWS = [
  FREE_ROW,
  // The one place for a new row: "Audio written for you" goes here, the day it is switched on (then change the
  // matching FAQ answer too). Nothing on the page hints at it until then.
  row("Prices", PLANS, `${COUNT.replace(/^./, (c) => c.toUpperCase())} in-app prices from ${LOW} to ${HIGH}; the listing does not say how long each lasts.${onListing}`),
  row("Whispered sessions for sleep", `${NIGHTS} Imagination Nights, on a dark screen, with a sleep timer that fades out`, `Its App Store listing does not mention sleep.${onListing}`),
  row("What your data is used for (App Store label)", "App Functionality only", `${PURPOSES}.${onListing}`),
];
if (LISTING.mentions.sleep) throw new Error("NAMED STOP [STELLA_MENTIONS_SLEEP] the listing now mentions sleep; rewrite that row");

const versus = {
  ...D, path: STELLA_VS,
  title: "Apps Like Stella: a Manifesting App With a Free Version",
  plainTitle: true,
  description: "An app like Stella with a free version that stays free: a daily line, a private journal and a weekly whispered night. Side by side, and when Stella is better.",
  h1: "Looking for an app like Stella? Peace Be Still has a free version that stays free",
  indexLabel: "Peace Be Still and Stella compared",
  indexNote: "Side by side, and when Stella is the better choice.",
  definition: `Peace Be Still is a manifesting app like Stella for people who want a free version that stays free: a daily line to say out loud, a private journal, a whispered night once a week and a daily chat. Choose Stella if you want a new story with your own name in it, read by a narrator you pick.`,
  smallPrint: UNAFFILIATED,
  heroNote: START,
  sections: [
    [`Like Stella? Affirmations, dream-life sessions and offline listening, plus more, for ${F.yearly} a year`, `${table([YEAR_ROW, ...featureRows(onListing)])}
<p class="muted fine">"Not mentioned" means Stella's App Store page, update notes included, does not mention it (${listing("listing")}, read ${READ}).</p>
<!-- signup:start stellaplus --><!-- signup:end -->`],
    ["Prices, free use and privacy, side by side", table(TABLE_ROWS)],
    ["What a night sounds like", `<p>An Imagination Night is a scene whispered to you on a dark screen. Press play, put the phone down, and the sleep timer fades it out. There are ${NIGHTS} of them.</p>
<p>Stella is built around a new story with your name in it, read by a narrator you pick.${read(out(SITE, "its website"))}</p>`],
    ["What is free, what a plan adds", OURS],
    ["Write your own night", `<p>Adults on a plan can type what they wish for and get one short moment written as if it has already happened, in English or Spanish. Change any word, then hear it softly repeated as you fall asleep, in your phone's voice or, on iPhone, your own recording. It is one short moment, not a full story.</p>`],
    ["When Stella is the better choice", `<ul>
<li>You want a new story made for you, with your name and the people you love in it, read by a narrator you pick. That is what Stella is built around.${read(out(SITE, "its website"))}</li>
<li>You are happy with it and only wanted a lower price. Look for a longer plan on its payment screen before you renew.</li>
</ul>`],
    ["How we compared", `<p>We make Peace Be Still, so weigh our pick accordingly. We read Stella's ${listing("US App Store listing")}, ${out(SITE, "its website")} and ${out(TERMS, "terms")}, and a ${out(WALK, "published walkthrough of its payment screen")} on ${READ}. We did not open a Stella account or buy anything. Our side comes from our app and our own store listing.</p>`],
  ],
  faq: [
    ["Is there a free app like Stella?", `Yes. Peace Be Still has a free version that stays free: ${FREE_LIST}.`],
    ["Does Peace Be Still make personalised stories?", "No. Adults on a plan can write one short moment of their own."],
    ["Which costs less over a year?", `It depends on the Stella plan you pick. The Peace Be Still year plan is ${F.yearly}. If you pay ${WEEK} a week for Stella, 52 weeks comes to ${weeks(52)}. Its listing also shows prices up to ${HIGH} without saying how long each lasts, so a longer plan could cost less: check its payment screen.`],
    ["Is Peace Be Still part of Stella?", `No. Peace Be Still is made by Spry Labs and has no link with ${NAMES}.`],
  ],
  sources: SRC_STELLA,
  related: [STELLA_PROMO, STELLA_FREE, "/mindset/", "/questions/manifestation-app/"],
};

export const STELLA_PAGES = [promo, free, versus];
