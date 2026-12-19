// "<rival> promo code" pages (her go 19 Dec 2026, panel ~/Work/tasks/panel-pbs-promo-code-2026-12-19.md).
// The honest answer to a coupon search: we sell no code and never invent one, we say what the rival's own
// App Store listing states (dated, linked), and we say what Peace Be Still gives without a code.
// Rules that hold on every page here (site/test/promo-code.test.mjs pins them):
//  - "free" about our app always sits with its 5-message limit AND the teen limit (the release-gate rule);
//  - the not-affiliated line is on the first screen; no logo, no rival code, no Coupon or discount schema;
//  - never "cheaper per year" against Bible Chat (both sell $39.99 a year);
//  - the 50 is small print, never a headline; no privacy promise beyond the approved paid-plan claim.
import { claimText, facts } from "./parts.mjs";

export const PROMO_READ = "19 Dec 2026";
const BIBLE_CHAT = "https://apps.apple.com/us/app/bible-chat-daily-devotional/id6448849666";
const HALLOW = "https://apps.apple.com/us/app/hallow-prayer-meditation/id1405323394";
const GLORIFY = "https://apps.apple.com/us/app/glorify-devotional-prayer/id1490587079";
const link = (u, t = "App Store listing") => `<a class="src" rel="nofollow noopener" href="${u}">${t}</a>`;

const N = facts().free; // 5, from app/src/gates/index.ts
/** Our free chat, with both limits; the one string every "free" sentence on these pages carries. */
export const FREE_LIMIT = `one chat a day of up to ${N} messages (ages 13 to 17: one AI answer a day)`;
export const FREE_SENTENCE = `The free version is free for good: the whole King James Bible to read, most chapters read aloud, today's story, and ${FREE_LIMIT}.`;
const FREE_AI = "Free chat goes to a free AI service that may keep and use what you type, so leave out names; the app says so before your first free chat.";
const APPLE_CANCEL = ["Apple Support: Cancel a subscription from Apple", "https://support.apple.com/en-us/118428"];
const PLAY_CANCEL = ["Google Play Help: Cancel, pause, or change a subscription", "https://support.google.com/googleplay/answer/7018481"];

export const PROMO_PAGES = [
  {
    published: "2026-12-19", updated: "2026-12-19", publishedText: PROMO_READ, updatedText: PROMO_READ,
    lang: "en", door: "neutral", group: "Bible apps compared", path: "/bible-chat-promo-code/",
    title: "Bible Chat promo code: what we found · Peace Be Still",
    description: `No public Bible Chat promo code on its App Store listing (read ${PROMO_READ}). Its 7-day trial, its prices, and what Peace Be Still gives without a code.`,
    h1: "Bible Chat promo code?",
    indexLabel: "Bible Chat promo code?",
    indexNote: "No public code found; its trial and prices, dated; and what Peace Be Still gives without a code.",
    definition: `We don't sell Bible Chat (Book Vitals Inc.), and we found no public promo code for it. Here's how to pay less for it, and a free Bible app with no trial: Peace Be Still's free version has ${FREE_LIMIT}.`,
    heroNote: `<p><strong>Free version: no trial, no code needed.</strong> The whole King James Bible to read, most chapters read aloud, today's story and ${FREE_LIMIT}.</p>\n  <p class="muted not-affiliated">Peace Be Still is not affiliated with Bible Chat or Book Vitals Inc. Names are used only to identify the apps.</p>`,
    freeOffer: FREE_SENTENCE,
    quick: `Bible Chat's own offer is a free 7-day trial, then $4.99 a week; its In-App Purchases list also shows monthly and yearly plans, the lowest yearly one at $39.99 (${link(BIBLE_CHAT)}, read ${PROMO_READ}). We found no promo code on it. Peace Be Still's free version needs no code and has no trial: ${FREE_LIMIT}.`,
    bestFor: "anyone who searched “bible chat promo code” hoping to pay less for a Bible chat app.",
    sections: [
      ["Is there a Bible Chat promo code?", `<p>We found none. The Bible Chat: Daily Devotional App Store description (United States, read ${PROMO_READ}) mentions no promo, redeem or discount code. The only offer it states is: “Start with a FREE 7-day trial, then choose our weekly plan at $4.99 or opt for extended plans for greater savings”.</p>
<p>We do not list codes. We have none to give and we never make one up. If Bible Chat offers a code somewhere we cannot see, it will be in Bible Chat's own app or on its own site.</p>`],
      ["How can I pay less for Bible Chat?", `<ul>
<li><strong>Use its free 7-day trial, then decide.</strong> Per the listing, the trial comes first and the weekly plan follows. A free trial usually becomes a paid plan unless you cancel at least 24 hours before it ends, so set a reminder the day you start.</li>
<li><strong>Compare the plans before you tap.</strong> The In-App Purchases list shows weekly plans from $2.99 to $6.99, monthly plans at $4.99 and $12.99, and yearly plans at $39.99 and $59.99. A weekly plan at $4.99 comes to about $259 a year; the $39.99 yearly plan is the lowest yearly cost on the list.</li>
<li><strong>Cancel what you stop using.</strong> Deleting the app does not cancel it: <a href="/bible-chat-cancel-subscription/">the iPhone and Android steps are here</a>.</li>
</ul>
<p class="muted">From Bible Chat's ${link(BIBLE_CHAT)}, United States, read ${PROMO_READ}. Prices change; check the listing before you pay.</p>`],
      ["What does Peace Be Still give without a code?", `<p>${FREE_SENTENCE}</p>
<p>There is no trial and no code to find, so there is nothing to cancel and nothing that starts charging by surprise. ${FREE_AI}</p>`],
      ["What if I want more chat?", `<p>The paid plan is $7.99 a month or $39.99 a year, with no weekly plan and no trial; the price is shown before you tap, and you can cancel from a link on the paid screen. ${claimText("en")}</p>
<p>Bible Chat sells a $39.99 yearly plan too, so Peace Be Still is not the lower price per year. What differs is that Peace Be Still has no trial and no weekly plan, and its free version, ${FREE_LIMIT}, needs no code.</p>`],
    ],
    faq: [
      ["Is there a Bible Chat promo code?", `We found none. Bible Chat's App Store description (United States, read ${PROMO_READ}) mentions no code; the offer it states is a free 7-day trial, then a weekly plan at $4.99.`],
      ["Does Bible Chat have a free trial?", `Yes. Its App Store description says “Start with a FREE 7-day trial, then choose our weekly plan at $4.99” (read ${PROMO_READ}). Cancel at least 24 hours before it ends if you do not want the plan.`],
      ["How much is Bible Chat a year?", `Its In-App Purchases list shows yearly plans at $39.99 and $59.99, and weekly plans from $2.99 to $6.99 (read ${PROMO_READ}). A $4.99 weekly plan comes to about $259 a year. Peace Be Still's yearly plan is $39.99 too.`],
      ["Is there a free Bible chat with no trial?", "Peace Be Still, {{stores.short}}, has a free version with no trial and no code: " + FREE_LIMIT + "."],
      ["Does Peace Be Still have a promo code?", "No. We sell no discount code. The free version needs none (" + FREE_LIMIT + "), and the paid plan is $7.99 a month or $39.99 a year at the price shown before you tap."],
      ["Is Peace Be Still part of Bible Chat?", "No. Peace Be Still is not affiliated with Bible Chat, Book Vitals Inc. or any app named on this page."],
    ],
    sources: [[`Bible Chat: Daily Devotional: App Store listing (US), read ${PROMO_READ}`, BIBLE_CHAT], APPLE_CANCEL, PLAY_CANCEL],
    notAffiliated: "Bible Chat (Book Vitals Inc.)",
    relatedTitle: "Keep reading",
    related: ["/compare/peace-be-still-vs-bible-chat/", "/black-bible-chat/", "/bible-chat-alternative/", "/bible-chat-cancel-subscription/"],
  },
];

// A short section for a rival's cost page: its listing (dated), no code found, and what we give. Appended to
// the live /questions/ pages (blitz-apps.mjs), so no new URL until a measured volume of 30 a month asks for one.
export const HALLOW_PROMO = ["Hallow promo code?", `<p>We found no promo or redeem code in Hallow's App Store description (United States, read ${PROMO_READ}), and we have none to give you. The description states $9.99 a month or $69.99 a year, and says its daily prayers (including the rosary) and the 9-day Intro Prayer Challenge are free. If Hallow runs a seasonal offer outside its listing, we cannot see it: check Hallow's own app before you pay.</p>
<p>For comparison, Peace Be Still's yearly plan is $39.99, which is $30.00 less than Hallow's listed $69.99; it is a different kind of app, a King James Bible and Bible chat, not a Catholic guided-prayer library. Its free version needs no code and has no trial: ${FREE_LIMIT}.</p>
<p class="muted">From Hallow's ${link(HALLOW)}, read ${PROMO_READ}. Prices change; check the listing.</p>`];

export const GLORIFY_PROMO = ["Glorify promo code?", `<p>We found no promo or redeem code in Glorify's App Store description (United States, read ${PROMO_READ}), and we have none to give you. Its In-App Purchases list shows Glorify Plus monthly at $6.99 and $9.99 and annual at $41.99 and $69.99, and an item named “Glorify Monthly Intro Offer” at $9.99; the listing does not say what the intro offer is, so read the price on Glorify's own subscribe screen before you pay.</p>
<p>For comparison, Peace Be Still's yearly plan is $39.99 against Glorify's lowest listed annual $41.99, and its monthly plan is $7.99 against Glorify's lowest listed monthly $6.99. Its free version needs no code and has no trial: ${FREE_LIMIT}.</p>
<p class="muted">From Glorify's ${link(GLORIFY)}, read ${PROMO_READ}. Prices change; check the listing.</p>`];
