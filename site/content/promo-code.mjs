// "<rival> promo code" pages (her go 19 Dec 2026, panel ~/Work/tasks/panel-pbs-promo-code-2026-12-19.md).
// The honest answer to a coupon search: we sell no code and never invent one, we say what the rival's own
// App Store listing states (dated, linked), and we say what Peace Be Still gives without a code.
// Rules that hold on every page here (site/test/promo-code.test.mjs pins them):
//  - "free" about our app always sits with its 5-message limit AND the teen limit (the release-gate rule);
//  - the not-affiliated line is on the first screen; no logo, no rival code, no Coupon or discount schema;
//  - never "cheaper per year" against Bible Chat (both sell $39.99 a year);
//  - the 50 is small print, never a headline; no privacy promise beyond the approved paid-plan claim.
import { claimText, facts } from "./parts.mjs";
import { BC_READ, CANCEL_PATH, HAGAR, PRICE_LINE, SHOTS, VIDEO, VIDEO_H, legal, signup, videoBlock } from "./bible-chat.mjs";

export const PROMO_READ = "19 Dec 2026";
// Hallow, Haven and Creed listings read again for the sections that name them.
export const RIVAL_READ = "23 Dec 2026";
const BIBLE_CHAT = "https://apps.apple.com/us/app/bible-chat-daily-devotional/id6448849666";
const HALLOW = "https://apps.apple.com/us/app/hallow-prayer-meditation/id1405323394";
const GLORIFY = "https://apps.apple.com/us/app/glorify-devotional-prayer/id1490587079";
const HAVEN = "https://apps.apple.com/us/app/haven-bible-chat/id6503387382";
const CREED = "https://apps.apple.com/us/app/creed-bible-chat-companion/id6747326744";
// The comparison table and the referral answer: Bible Chat's listing, FAQ and privacy policy read again.
export const TABLE_READ = "28 Dec 2026";
const BC_FAQ = "https://thebiblechat.com/llms/markdown/enus/faq.md";
const BC_PRIVACY = "https://thebiblechat.com/privacy-policy/";
const link = (u, t = "App Store listing") => `<a class="src" rel="nofollow noopener" href="${u}">${t}</a>`;

const N = facts().free; // 5, from app/src/gates/index.ts
/** Our free chat, with both limits; the one string every "free" sentence on these pages carries. */
export const FREE_LIMIT = `one chat a day of up to ${N} messages (ages 13 to 17: one AI answer a day)`;
export const FREE_SENTENCE = `The free version is free for good: the whole King James Bible to read, most chapters read aloud, today's story, and ${FREE_LIMIT}.`;
const FREE_AI = "Free chat goes to a free AI service that may keep and use what you type, so leave out names; the app says so before your first free chat.";
const APPLE_CANCEL = ["Apple Support: Cancel a subscription from Apple", "https://support.apple.com/en-us/118428"];
const PLAY_CANCEL = ["Google Play Help: Cancel, pause, or change a subscription", "https://support.google.com/googleplay/answer/7018481"];

// The first line under each rival heading (legal floor: we sell no code, we are not them).
const notOurs = (rival, teen = "") => `<p>We don't sell ${rival} codes. Peace Be Still is not affiliated with ${rival}.${teen}</p>`;
const HALLOW_H2 = "Hallow promo code? Peace Be Still is $30 less a year.";
const startFree = (rival) => `${rival} promo code? Start with a free chat of up to ${N} messages a day here.`;
const TEENS = " Ages 13 to 17: one AI answer a day."; // right after a heading that states the free count
const RIVAL_SECTIONS = [
  [HALLOW_H2, `${notOurs("Hallow")}
<p>Hallow: $69.99 a year. Peace Be Still: $39.99 a year. Hallow also has a free version. So does Peace Be Still ({{stores.short}}): ${FREE_LIMIT}. Prices read ${RIVAL_READ} (${link(HALLOW)}).</p>
<p><a href="/hallow-promo-code/">Have a Hallow code? Where it goes, plus the student and referral offers</a></p>
<p><a href="/questions/hallow-app-cost/">Hallow's monthly and yearly prices, and what it gives free</a></p>`],
  [startFree("Haven"), `${notOurs("Haven", TEENS)}
<p>The App Store description for Haven - Bible Chat (E12 Holdings LLC) says “Access to Haven requires a paid subscription” (${link(HAVEN)}, United States, read ${RIVAL_READ}). In Peace Be Still ({{stores.short}}) you get ${FREE_LIMIT}, with no trial and no code.</p>
<p><a href="/questions/is-the-haven-bible-app-free/">Is the Haven Bible app free? The prices on its listing</a></p>`],
  [startFree("Creed"), `${notOurs("Creed", TEENS)}
<p>Creed has free use too: its App Store description says free users get limited access to AI chat and voice, and does not say how many messages (${link(CREED)}, United States, read ${RIVAL_READ}). In Peace Be Still ({{stores.short}}) the number is stated: ${FREE_LIMIT}, with no trial and no code.</p>
<p><a href="/questions/is-creed-bible-app-free/">Is Creed free? The prices on its listing</a></p>`],
];

// Side by side: every one of Bible Chat's cells has its source and the day.
const theirs = (words, url, name) => `${words} <span class="muted">(${link(url, name)}, read ${TABLE_READ})</span>`;
const bcRows = () => {
  const { monthly, yearly } = facts();
  return [
    ["A year", `<strong>${yearly}</strong>. A month is ${monthly}.`, theirs("Yearly plans at $39.99 and $59.99.", BIBLE_CHAT, "listing")],
    ["Billed by the week", "No. There is no weekly plan.", theirs("Weekly plans from $2.99 to $6.99.", BIBLE_CHAT, "listing")],
    ["Free trial", "None to cancel. The free version stays free.", theirs("7 days, then weekly at $4.99 or an extended plan.", BIBLE_CHAT, "listing")],
    ["AI Bible chat", `Yes. Free: ${FREE_LIMIT}.`, theirs("Yes. Its free plan has a limited number of AI conversations.", BC_FAQ, "FAQ")],
    ["Bible to read and hear", "The whole King James Bible free, most chapters read aloud.", theirs("Bible reading and audio translations on its free plan.", BC_FAQ, "FAQ")],
    ["Bible stories", "A new story to open, free, every day.", theirs("Bible stories, some made for kids.", BIBLE_CHAT, "listing")],
    ["Plus: a Black church voice", "Hush Harbor, with its first three videos free.", theirs("Its App Store description does not mention one.", BIBLE_CHAT, "listing")],
    ["Plus: what you type", "We do not sell or share personal information.", theirs("Its policy says it may license or sell what you type and its answers, AI developers included.", BC_PRIVACY, "privacy policy")],
  ];
};
const bcTable = () => `<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>Bible Chat</th></tr></thead><tbody>
${bcRows().map(([what, ours, them]) => `<tr><th scope="row">${what}</th><td data-label="Peace Be Still">${ours}</td><td data-label="Bible Chat">${them}</td></tr>`).join("\n")}
</tbody></table>`;

export const PROMO_PAGES = [
  {
    published: "2026-12-19", updated: "2026-12-28", publishedText: PROMO_READ, updatedText: TABLE_READ,
    lang: "en", door: "neutral", group: "Bible apps compared", path: "/bible-chat-promo-code/",
    title: "Bible Chat Promo Code or Discount Code? Start Free Instead", plainTitle: true,
    description: `We looked for a public Bible Chat promo code on ${BC_READ} and found none. Skip the code: get up to ${N} free Bible chat messages a day, no trial, no card.`,
    h1: "Bible Chat promo code or discount code? We found none. Start free instead",
    indexLabel: "Bible Chat promo code or discount code?",
    indexNote: "No public code found; no trial and no weekly plan here. Bible Chat's own prices, dated.",
    definition: `<strong>We looked on ${BC_READ} and found no public Bible Chat promo code. You don't need one to chat free here: up to ${N} messages every day, no trial.</strong> Ages 13 to 17: one AI answer a day.`,
    smallPrint: "We make Peace Be Still. We don't sell Bible Chat codes, and we are not affiliated with Bible Chat or Book Vitals Inc.; names only identify the apps.",
    videos: [VIDEO],
    freeOffer: FREE_SENTENCE,
    sections: [
      [`Like Bible Chat? AI Bible chat and daily stories, plus more, at ${facts().yearly} a year`, `${bcTable()}
${signup("nocode")}
${SHOTS.chat(true)}`],
      ["Is there a Bible Chat discount code?", `<p>We found none. The Bible Chat: Daily Devotional App Store description (United States, read ${BC_READ}) mentions no discount or promo code. The only offer it states is: “Start with a FREE 7-day trial, then choose our weekly plan at $4.99 or opt for extended plans for greater savings”.</p>
<p>We do not list codes. We have none to give and we never make one up.</p>`],
      ["Coupon, redeem and referral codes", `<p>The same listing mentions no coupon and no redeem code. If Bible Chat offers one somewhere we cannot see, it will be in Bible Chat's own app or on its own site. A page that promises you a working code for it is guessing.</p>
<p>Looking for a Bible Chat referral code? We found none. Its ${link(BC_FAQ, "FAQ")} says you can invite friends from Profile with a “Share with friends” button, and it mentions no code there (read ${TABLE_READ}).</p>`],
      [VIDEO_H, videoBlock()],
      [null, `<section class="qa">${signup("middle")}
${SHOTS.story()}
</section>`],
      ["The cheapest way to pay for Bible Chat", `<p>Of the plans Bible Chat lists, the $39.99 yearly plan costs the least over a year. Its weekly plans run from $2.99 to $6.99 and its monthly plans from $4.99 to $19.99; its other yearly plan is $59.99 (${link(BIBLE_CHAT)}, United States, read ${BC_READ}). Which price you are offered can differ, and prices change, so check the listing before you pay.</p>
${PRICE_LINE}
<p>Bible Chat sells a $39.99 yearly plan too, so Peace Be Still is not the lower price per year. What differs is that Peace Be Still has no trial and no weekly plan, and its free version, ${FREE_LIMIT}, needs no code.</p>
<p>A free trial usually becomes a paid plan unless you cancel at least 24 hours before it ends. Deleting the app does not cancel it: <a href="${CANCEL_PATH}">the iPhone and Android steps are here</a>.</p>`],
      ["What does Peace Be Still give without a code?", `<p>${FREE_SENTENCE}</p>
<p>There is no trial and no code to find, so there is nothing to cancel and nothing that starts charging by surprise. Free chat is shared, so on a very busy day it can run out until tomorrow. ${FREE_AI}</p>
${HAGAR()}`],
      ["What if I want more chat?", `<p>The paid plan is $7.99 a month or $39.99 a year, with no weekly plan and no trial; the price is shown before you tap, and you can cancel from a link on the paid screen. ${claimText("en")}</p>`],
      ...RIVAL_SECTIONS,
      [null, `${signup("end")}
${legal()}`],
    ],
    faq: [
      ["Is there a Bible Chat promo code or discount code?", `We found none. Bible Chat's App Store description (United States, read ${BC_READ}) mentions no code; the offer it states is a free 7-day trial, then a weekly plan at $4.99 or extended plans.`],
      ["Does Bible Chat have a referral code?", `We found none. Its FAQ (read ${TABLE_READ}) says you can invite friends from Profile with a “Share with friends” button, and it mentions no code there.`],
      ["Does Bible Chat have a free trial?", `Yes. Its App Store description says “Start with a FREE 7-day trial, then choose our weekly plan at $4.99 or opt for extended plans for greater savings” (read ${BC_READ}). Cancel at least 24 hours before it ends if you do not want the plan.`],
      ["How much is Bible Chat a year?", `Its In-App Purchases list shows yearly plans at $39.99 and $59.99, and weekly plans from $2.99 to $6.99 (read ${BC_READ}). A $4.99 weekly plan comes to about $259 a year. Peace Be Still's yearly plan is $39.99 too.`],
      ["Is there a free Bible chat with no trial?", "Peace Be Still, {{stores.short}}, has a free version with no trial and no code: " + FREE_LIMIT + "."],
      ["Does Peace Be Still have a promo code?", "No. We sell no discount code. The free version needs none (" + FREE_LIMIT + "), and the paid plan is $7.99 a month or $39.99 a year at the price shown before you tap."],
      ["Is Peace Be Still part of Bible Chat?", "No. Peace Be Still is not affiliated with Bible Chat, Book Vitals Inc. or any app named on this page."],
    ],
    sources: [[`Bible Chat: Daily Devotional: App Store listing (US), read ${BC_READ}`, BIBLE_CHAT],
      [`Hallow: Prayer & Meditation: App Store listing (US), read ${RIVAL_READ}`, HALLOW],
      [`Haven - Bible Chat: App Store listing (US), read ${RIVAL_READ}`, HAVEN],
      [`Creed: Bible Chat & Companion: App Store listing (US), read ${RIVAL_READ}`, CREED],
      [`Bible Chat: FAQ, read ${TABLE_READ}`, BC_FAQ],
      [`Bible Chat: privacy policy, read ${TABLE_READ}`, BC_PRIVACY],
      APPLE_CANCEL, PLAY_CANCEL],
    notAffiliated: "Bible Chat (Book Vitals Inc.)",
    relatedTitle: "What should you read next?",
    related: [CANCEL_PATH, "/free-bible-chat/", "/black-bible-chat/", "/compare/peace-be-still-vs-bible-chat/", "/bible-chat-alternative/"],
  },
];

// A short section for a rival's cost page: its listing (dated), no code found, and what we give. Appended to
// the live /questions/ pages (blitz-apps.mjs), so no new URL until a measured volume of 30 a month asks for one.
export const HALLOW_READ = "28 Dec 2026";
export const HALLOW_URLS = {
  listing: HALLOW,
  redeem: "https://hallow.com/redeem/",
  redeemHelp: "https://help.hallow.com/en/articles/2944484-how-to-redeem-a-gift-card-or-promo-code",
  students: "https://hallow.com/students/",
  referral: "https://help.hallow.com/en/articles/4673534-referring-friends-family-to-hallow",
  trial: "https://help.hallow.com/en/articles/11401945-where-do-i-redeem-hallow-s-current-trial-offer",
};
export const HALLOW_PROMO = [HALLOW_H2, `<p><strong>Hallow does take codes.</strong> You redeem one at ${link(HALLOW_URLS.redeem, "hallow.com/redeem")}. A promo code redeemed there applies to the yearly individual plan, and an active subscription or trial has to be cancelled first (${link(HALLOW_URLS.redeemHelp, "Hallow help")}, read ${HALLOW_READ}).</p>
<p>Students are offered a 50% discount (${link(HALLOW_URLS.students, "Hallow for students")}), about $35 on the $69.99 yearly price, which is below our $39.99. A friend's referral link gives a new subscriber a free trial when they sign up on Hallow's website, not in the app store (${link(HALLOW_URLS.referral, "Hallow help")}). We did not find a public code to copy on Hallow's redeem, help or student pages, or in its ${link(HALLOW, "App Store listing")} (all read ${HALLOW_READ}).</p>
<p><strong>No code? Peace Be Still's free version stays free, with no trial to cancel</strong> (${FREE_LIMIT}). It is a King James Bible and Bible chat, not a Catholic guided-prayer library.</p>
<p>Hallow's App Store description (United States, read ${HALLOW_READ}) states $9.99 a month or $69.99 a year, and says its daily prayers (including the rosary) and the 9-day Intro Prayer Challenge are free. Peace Be Still's yearly plan is $39.99, which is $30.00 less than Hallow's listed $69.99.</p>
<p class="muted fine">We don't sell Hallow codes. Its prices here are from its own listing (${link(HALLOW, "App Store listing")}). Peace Be Still is not affiliated with Hallow. Prices change; check the listing.</p>
<p><a href="/hallow-promo-code/">Everything on Hallow promo codes: where to type one and which plan it fits</a></p>`];

export const GLORIFY_PROMO = ["Glorify promo code?", `<p><strong>Skip the code: Peace Be Still's free version stays free, with no trial to cancel</strong> (${FREE_LIMIT}).</p>
<p>Glorify's In-App Purchases list (United States, read ${PROMO_READ}) shows Glorify Plus monthly at $6.99 and $9.99 and annual at $41.99 and $69.99, and an item named “Glorify Monthly Intro Offer” at $9.99; the listing does not say what the intro offer is, so read the price on Glorify's own subscribe screen before you pay. Peace Be Still's yearly plan is $39.99 against Glorify's lowest listed annual $41.99, and its monthly plan is $7.99 against Glorify's lowest listed monthly $6.99.</p>
<p class="muted fine">We don't sell Glorify codes and found none in its listing (${link(GLORIFY)}). Peace Be Still is not affiliated with Glorify. Prices change; check the listing.</p>`];
