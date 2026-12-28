// Promo code pages for rivals someone searches by name (panel, 28 Dec 2026): /hallow-promo-code/ first. Each
// page answers "is there a code?" first, puts our price and store button beside it, and states only what the
// rival's own pages said on the day in READ. Change READ only after reading those pages again. No page shares
// sentences with another (test/rival-pages.test.mjs); only these small helpers are shared.
import { facts } from "./parts.mjs";

const F = facts();
export const HALLOW_PAGE = "/hallow-promo-code/";
export const READ = "28 Dec 2026";
const CHAT = `one chat a day of up to ${F.free} messages (ages 13 to 17: one AI answer a day)`;

const out = (href, text) => `<a rel="nofollow noopener" href="${href}">${text}</a>`;
const src = (href, text) => `<a class="src" rel="nofollow noopener" href="${href}">${text}</a>`;
const read = (...links) => ` <span class="muted">(${links.join(", ")}, read ${READ})</span>`;
const sheet = (them, rows) => `<table class="t"><thead><tr><th></th><th>Peace Be Still</th><th>${them}</th></tr></thead><tbody>
${rows.map(([what, ours, theirs]) => `<tr><td>${what}</td><td data-label="Peace Be Still">${ours}</td><td data-label="${them}">${theirs}</td></tr>`).join("\n")}
</tbody></table>`;
const APPLE_CANCEL = "https://support.apple.com/en-us/118428";
const PLAY_CANCEL = "https://support.google.com/googleplay/answer/7018481?hl=en";

// Hallow: the US App Store listing and Hallow's own site and help pages.
const H_LIST = "https://apps.apple.com/us/app/hallow-prayer-meditation/id1405323394";
const H_REDEEM = "https://hallow.com/redeem/";
const H_HELP = "https://help.hallow.com/en/articles/2944484-how-to-redeem-a-gift-card-or-promo-code";
const H_REFER = "https://help.hallow.com/en/articles/4673534-referring-friends-family-to-hallow";
const H_TRIAL = "https://help.hallow.com/en/articles/11401945-where-do-i-redeem-hallow-s-current-trial-offer";
const H_AI = "https://help.hallow.com/en/articles/13601993-hallow-ai-faq";
const H_STUDENTS = "https://hallow.com/students/";
const H_MONTH = "$9.99", H_YEAR = "$69.99";

const hallowRows = [
  ["A year", `<strong>${F.yearly}</strong>`, `${H_YEAR} on its listing. Students are offered 50% off on its website.`],
  ["A month", `<strong>${F.monthly}</strong>`, `${H_MONTH} on its listing`],
  ["Something to fall asleep to", "<strong>Whispered Psalm Nights,</strong> with a sleep timer. Your first is free, then one a week. With a plan, every night.", "Sleep Bible Stories and Night Prayer"],
  ["A journal", "<strong>Free and private.</strong> It stays on your phone, and we never receive it.", "A journal after every prayer"],
  ["Ask a faith question", `<strong>Free:</strong> ${CHAT}.`, "Hallow AI, in beta and being rolled out gradually"],
  ["Plus: the King James Bible", "<strong>The whole of it, free,</strong> with most chapters read aloud.", "A Catholic Bible, with highlights and notes"],
  ["Plus: a Black church voice", "<strong>80 Hush Harbor stories.</strong> Today's is free; a plan opens the past ones.", "Catholic voices such as Jonathan Roumie and Fr. Mike Schmitz"],
];

const HALLOW_OURS = `<p>Without paying anything you can open today's Bible story, read or hear the King James Bible, keep a journal, play one Psalm Night a week and have ${CHAT}.</p>
<p>A plan is ${F.monthly} by the month or ${F.yearly} by the year. It adds a Psalm Night for every evening, every past Hush Harbor story, longer reading plans, downloads for offline, and, for adults, a chat that remembers what you have told it.</p>
<p>There is nothing billed weekly and no free period that rolls into a bill. Leave whenever you like.</p>
<!-- signup:start hallow --><!-- signup:end -->`;

const hallow = {
  published: "2026-12-28", updated: "2026-12-28", publishedText: READ, updatedText: READ,
  lang: "en", door: "faith", group: "Bible apps compared", path: HALLOW_PAGE,
  title: "Hallow Promo Code or Discount Code: Where Real Ones Work",
  plainTitle: true,
  description: `Real Hallow promo codes are redeemed at hallow.com/redeem and students get 50% off. No code to hand? A year of Peace Be Still is ${F.yearly}.`,
  h1: `Hallow promo code or discount? Where real ones work, and a ${F.yearly} year without one`,
  indexLabel: "Hallow promo code or discount code?",
  indexNote: "Where Hallow takes a code, who gets half off, and a lower yearly price that needs none.",
  definition: `Yes, Hallow takes promo codes, on its own website at hallow.com/redeem. On ${READ} its site also offered students 50% off. We found no code to copy on Hallow's own pages. Peace Be Still needs no code: a year is ${F.yearly}, against ${H_YEAR} listed for Hallow.`,
  smallPrint: "We don't sell Hallow codes. Peace Be Still is not affiliated with Hallow, Inc.",
  heroNote: `<p class="muted">Our own app: free to download, no ads, and no card asked for the free version.</p>`,
  nearTop: true,
  sourcesTitle: "Where these facts come from",
  sourcesNote: `Read on ${READ}. Hallow can change its prices and offers, so check the screen before you pay.`,
  notAffiliated: "Hallow or Hallow, Inc.",
  appPage: `Free version that stays free: today's Bible story, the King James Bible, a private journal, a Psalm Night once a week and ${CHAT}.`,
  sections: [
    [`Like Hallow? Psalms for sleep, Bible stories, a private journal and faith questions answered, plus more, for ${F.yearly} a year`, `${sheet("Hallow", hallowRows)}
<p class="muted fine">Hallow's column comes from its ${src(H_LIST, "US App Store listing")} and update notes, its ${src(H_STUDENTS, "students page")} and its ${src(H_AI, "Hallow AI help page")}, read ${READ}. Its AI is offered in the English app.</p>
<p><a href="/questions/hallow-app-cost/">What does the Hallow app cost?</a></p>
<!-- signup:start hallowplus --><!-- signup:end -->`],
    ["Is there a Hallow promo code or discount code?", `<p>Codes exist, and they go in one place: ${out(H_REDEEM, "hallow.com/redeem")}, or the link in an email you were sent.${read(out(H_HELP, "Hallow's help page"))}</p>
<ol>
<li>Already have a Hallow account? Sign in on Hallow's website first, so the code lands on the right one.</li>
<li>If a plan or trial is running, cancel it first. A code does not cancel it for you.</li>
<li>Type the code, then read the price and the next charge before you finish.</li>
</ol>
<p><strong>Which plan it works on:</strong> Hallow says codes entered there apply to the yearly plan for one person, not to the monthly or family plans.</p>
<p><strong>Student discount:</strong> Hallow's ${out(H_STUDENTS, "students page")} offers 50% off.</p>
<p><strong>Referral code:</strong> every Hallow user has one to share. It counts when a new friend signs up through the link on Hallow's website rather than in the app store.${read(out(H_REFER, "referral help page"))}</p>
<p><strong>Trial offers:</strong> Hallow says most are for first-time subscribers, ask for a payment method, and turn into a paid plan unless you cancel at least 24 hours before they end.${read(out(H_TRIAL, "trial help page"))}</p>
<p>A page that wants your Hallow password or your card before it will show you a code is not Hallow. Close it.</p>`],
    ["What Hallow costs if you have no code", `<p>Hallow is free to download. Its listing shows ${H_MONTH} a month and ${H_YEAR} a year, and says the daily prayers, the rosary included, and a 9-day Intro Prayer Challenge are free.${read(src(H_LIST, "App Store listing"))}</p>`],
    ["Renewal just charged? Stop the next one", `<p>Deleting the app leaves the subscription running. Cancel it with whoever bills you:</p>
<ul>
<li><strong>Apple:</strong> in Settings, tap your name, then Subscriptions, then Hallow.${read(out(APPLE_CANCEL, "Apple's help"))}</li>
<li><strong>Google Play:</strong> in the Play Store, tap your picture, then Payments and subscriptions.${read(out(PLAY_CANCEL, "Google's help"))}</li>
<li><strong>Hallow's website:</strong> sign in there. Your subscription details say who bills you.${read(out(H_HELP, "Hallow's help"))}</li>
</ul>`],
    [`Peace Be Still: what is free, and what ${F.yearly} adds`, HALLOW_OURS],
    ["When Hallow is the better choice", `<ul>
<li>You are Catholic and want the rosary, Lectio Divina and guided prayer in your own tradition. Hallow is built for that, and we are not.</li>
<li>You want a very large library. Its listing counts over 10,000 sessions.</li>
<li>You are a student. With half off, Hallow can cost less than we do.</li>
</ul>`],
  ],
  faq: [
    ["Is there a Hallow discount code?", `Hallow redeems codes at hallow.com/redeem. We found none to copy on its own pages; its website offers students 50% off.`],
    ["Does Hallow have a referral code?", "Yes, each user has a personal one. A new friend signs up through the link on Hallow's website, not in the app store."],
    ["Is there a Hallow student discount?", `Yes. On ${READ} Hallow's students page offered 50% off.`],
    ["Can I type a Hallow code inside the app?", "Hallow's help page sends you to hallow.com/redeem, or to the link in your email."],
    ["Is there a Peace Be Still promo code?", `No, and you do not need one. A year is ${F.yearly}, a month is ${F.monthly}, and the free version includes ${CHAT}.`],
  ],
  sources: [
    ["Hallow, US App Store listing", H_LIST, "nofollow"],
    ["Hallow: redeem a code", H_REDEEM, "nofollow"],
    ["Hallow help: how to redeem a gift card or promo code", H_HELP, "nofollow"],
    ["Hallow help: referring friends and family", H_REFER, "nofollow"],
    ["Hallow help: trial offers", H_TRIAL, "nofollow"],
    ["Hallow help: Hallow AI questions", H_AI, "nofollow"],
    ["Hallow for students", H_STUDENTS, "nofollow"],
    ["Apple: cancel a subscription", APPLE_CANCEL],
    ["Google Play: cancel a subscription", PLAY_CANCEL],
  ],
  related: [],
};

export const RIVAL_PROMO_PAGES = [hallow];
