// The "vs" comparison pages (her yes 29 Nov 2026: "Peace Be Still vs Bible Chat", built to make us the
// clear choice, every word true). Every fact about the other app is in CLAIMS: quoted or fairly summarised
// from its own page, with the URL and the day it was read. Every price and count about Peace Be Still comes
// from `f` (facts() in parts.mjs plus the worker's teen answer count), never typed here;
// site/test/compare.test.mjs renders these pages with made-up facts to prove it.
import { readFileSync } from "node:fs";
import { facts } from "./parts.mjs";
import { teenAnswersDaily, TEEN_CHAT_WORDS } from "../../scripts/content/rules.mjs";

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

export function comparePages(f = pageFacts()) {
  const teen = TEEN_CHAT_WORDS[f.teenDaily]?.en;
  if (!teen) throw new Error(`NAMED STOP [NO_TEEN_LINE] no teen chat words for ${f.teenDaily} answers a day`);
  const freeChat = `one chat a day of up to ${f.free} messages (${teen})`;
  const plans = `${f.monthly} a month or ${f.yearly} a year`;
  // The weekly price is read from Bible Chat's own sentence (CLAIMS), never typed twice.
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
<p>The plain difference: on a paid plan, your private chats in Peace Be Still are never used to train AI. Free chat on Peace Be Still goes to free AI providers, which may keep what you type, and the app asks your permission before the first one. You can make chat private instead.</p>`],
      ["Which costs less, and what is free?", `<ul>
<li><strong>Peace Be Still:</strong> ${plans} in the US. No trial, no weekly plan. The free version keeps the whole King James Bible, chapters read aloud, today's story, ${freeChat}, the first sleep night and then one a week.</li>
<li><strong>Bible Chat:</strong> ${said("trial")} ${said("weekly")}</li>
</ul>
<p>Weekly plans add up: at Bible Chat's ${weekly} a week, a year comes to ${yearOfWeekly}.</p>`],
      ["Which is better for teenagers?", `<p>Peace Be Still has a teen lane for ages 13 to 17: a teen voice, ${teen.replace(/^ages 13 to 17: /, "")} on the free version, and chat that goes only to AI services that do not train on what is typed. When a message shows clear signs of danger, the app shows crisis lines for your region and asks “Are you safe right now?”, in words written by people, not by AI. Paid upgrades go through Apple's Ask to Buy, or Google Play's purchase approval in Family Link, when a parent has turned it on.</p>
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
    related: ["/bible-chat-alternative/", "/free-bible-chat/", "/black-bible-chat/", "/bible-chat-cancel-subscription/"],
  }];
}
