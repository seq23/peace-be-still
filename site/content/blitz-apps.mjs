// App pages: other apps' names + a modifier (nominative use only; facts only from each app's own US
// App Store listing, linked, "checked 18 Nov 2026"; no logos; the not-affiliated line), and the
// "best ... app" landing pages. Owner 18 Nov 2026: Peace Be Still is our pick, with provable facts and
// the disclosure line; no ratings, user counts or testimonials for Peace Be Still (it is new; none are quoted).
import { D, V, Q, F, bg, CHECKED } from "./blitz-common.mjs";
import { claimText, facts, priceLine } from "./parts.mjs";
import { HALLOW_PROMO, GLORIFY_PROMO } from "./promo-code.mjs";
const D1219 = { updated: "2026-12-19", updatedText: "19 Dec 2026" };
// Hallow, Creed and Haven listings read again 23 Dec 2026: the pages whose titles carry a price say that date.
const RE_READ = "23 Dec 2026";
const D1223 = { updated: "2026-12-23", updatedText: RE_READ };
// Creed and Haven listings read again on 24 Dec 2026 for their price lists and features.
const READ_24 = "24 Dec 2026";
const D1224 = { updated: "2026-12-24", updatedText: READ_24 };
const READ_25 = "25 December 2026";
const D1225 = { published: "2026-12-25", updated: "2026-12-25", publishedText: "25 Dec 2026", updatedText: "25 Dec 2026" };

// Listings, help pages and student pages read again 28 Dec 2026 (copies kept off the repo).
const READ_28 = "28 Dec 2026";
const D1228 = { updated: "2026-12-28", updatedText: READ_28 };

const G = "Bible apps compared";
const L = {
  hallow: "https://apps.apple.com/us/app/hallow-prayer-meditation/id1405323394",
  glorify: "https://apps.apple.com/us/app/glorify-devotional-prayer/id1490587079",
  duomo: "https://apps.apple.com/us/app/duomo-daily-prayer-bible/id6736357076",
  creed: "https://apps.apple.com/us/app/creed-bible-chat-companion/id6747326744",
  haven: "https://apps.apple.com/us/app/haven-bible-chat/id6503387382",
  haven2: "https://apps.apple.com/us/app/haven-bible-chat/id6547854713",
  pbs: "https://apps.apple.com/us/app/peace-be-still/id6837331126",
  abide: "https://apps.apple.com/us/app/abide-bible-prayer-meditation/id726031617",
  abideSite: "https://abide.com/",
  dwell: "https://apps.apple.com/us/app/dwell-audio-bible/id1343917374",
  dwellSite: "https://dwellapp.io/",
  youversion: "https://apps.apple.com/us/app/bible/id282935706",
  youversionPrivacy: "https://www.bible.com/privacy",
  pray: "https://apps.apple.com/us/app/pray-com-bible-daily-prayer/id1161035371",
  praySite: "https://www.pray.com/",
  lectio: "https://apps.apple.com/us/app/lectio-365-daily-bible-prayer/id1483974820",
  youtube: "https://support.google.com/youtube/answer/6308116",
  hallowTrial: "https://help.hallow.com/en/articles/11401945-where-do-i-redeem-hallow-s-current-trial-offer",
  hallowStudents: "https://hallow.com/students/",
  havenSite: "https://havenbibleapp.com/",
  creedSite: "https://usecreed.com/",
};
const src = (k, name, on = CHECKED) => [`${name}: App Store listing (US), checked ${on}`, L[k]];
const a = (k, text = "App Store listing") => `<a class="src" rel="nofollow noopener" href="${L[k]}">${text}</a>`;
const rd = (k, name) => [`${name}: App Store listing (US), read ${READ_25}`, L[k]];
const APPLE_CANCEL = ["Apple Support: Cancel a subscription from Apple", "https://support.apple.com/en-us/118428"];
const PLAY_CANCEL = ["Google Play Help: Cancel, pause, or change a subscription", "https://support.google.com/googleplay/answer/7018481"];
// Prices and the free message count come from the app's own config (facts()), never typed here.
// Each page writes its own sales block and its own row, so no two rival pages read the same.
const P = facts();
const PICK = (lead, body) => `<p><strong>${lead}</strong></p>\n${body}`;
const pbsRow = (free) => `<tr><td>Peace Be Still</td><td>${P.monthly} a month or ${P.yearly} a year</td><td>No trial</td><td>${free}</td><td>This site</td></tr>`;
const HEAD = `<table class="t"><thead><tr><th>App</th><th>Prices listed</th><th>Trial</th><th>What is free</th><th>Source</th></tr></thead><tbody>`;
const CANCEL_STEPS = `<ol>
<li>iPhone: Settings › your name › Subscriptions › the app › Cancel Subscription.</li>
<li>Android: Google Play › profile icon › Payments &amp; subscriptions › Subscriptions › the app › Cancel subscription.</li>
<li>Deleting the app does not cancel it. See <a href="/questions/how-to-cancel-bible-chat-subscription/">the full steps and refunds</a>, or <a href="/questions/how-to-cancel-bible-app-subscription/">cancel steps for seven Bible and prayer apps</a>.</li>
</ol>`;
// 21 Nov 2026 refresh: what recent App Store reviewers report, with the method (gripe-leverage.md).
// Reviewers' words are claims, never our findings; counts only with the window and the method.
const D21 = { updated: "2026-11-21", updatedText: "21 Nov 2026" };
const READ = "21 Nov 2026";
const METHOD = "Method: Apple's public review feed, the 500 most recent US reviews, read 21 Nov 2026; a review counts toward a theme when its words mention it. These are reviewers' reports, not findings about the app.";
const HALLOW_REVIEWS = ["What App Store reviewers report (Nov 2026)", `<p>Among Hallow's 500 most recent US App Store reviews (24 Mar to 18 Nov 2026), 370 gave 4 or 5 stars and 103 gave 1 or 2. About half of those 103 (51) mention cancelling, refunds or being charged, most often a charge after a trial, or after the reviewer believed they had cancelled. Some low ratings object to paying for prayer at all.</p>
<p>Hallow's own help page says to cancel where you subscribed (Apple, Google Play, Amazon or Hallow.com) and shows how to check which in the app: <a href="/questions/how-to-cancel-bible-app-subscription/">the steps are here</a>.</p>
<p class="muted">${METHOD}</p>`];

export const APPS = [
  {
    ...D, ...D1228, lang: "en", door: "neutral", group: G, path: "/questions/hallow-app-cost/",
    title: "Hallow Cost: $69.99 a Year or $9.99 a Month", plainTitle: true,
    description: "How much Hallow costs on the US App Store: $9.99 a month or $69.99 a year per its listing, what is free, and lower-cost options. Checked 28 Dec 2026.",
    h1: "How much does Hallow cost, and is any of it free?",
    indexLabel: "Hallow app cost",
    indexNote: "$9.99 a month or $69.99 a year per the listing, and what is free.",
    definition: "Hallow costs $9.99 a month or $69.99 a year in the United States, according to the subscription terms in its own App Store description (checked 28 Dec 2026). Hallow's daily prayers, including the rosary, and its 9-day Intro Prayer Challenge are free.",
    quick: "Hallow: $9.99 a month or $69.99 a year (listing, US). Over a year, monthly billing comes to $119.88, so the yearly plan saves $49.89. For comparison, Peace Be Still ({{stores.short}}) is $7.99 a month or $39.99 a year, with no trial and a free version that stays free.",
    bestFor: "people deciding whether to pay for Hallow, and anyone wanting a lower yearly price.",
    pick: PICK(`${P.yearly} a year against Hallow's listed $69.99: our pick is Peace Be Still.`,
      `<p>That is $30 kept every year against the listed yearly price, or ${P.monthly} a month against Hallow's $9.99. No trial, so no trial charge to watch for. Students may pay less at Hallow: its <a rel="nofollow noopener" href="${L.hallowStudents}">student page</a> offers a 50% discount, about $35 on the $69.99 yearly price, below our ${P.yearly} (read ${READ_28}). For everyone else, ours is the lower yearly price, with a daily chat and the whole King James Bible free. {{stores.line}}</p>
<p><a href="/free-bible-chat/">See what you get free tonight</a></p>`),
    sections: [
      ["What Hallow's listing says it costs", `${HEAD}
<tr><td>Hallow: Prayer &amp; Meditation (Hallow, Inc.)</td><td>$9.99 a month or $69.99 a year (description)</td><td>Offers vary, mostly for first-time subscribers (${a("hallowTrial", "Hallow help")}, read ${READ_28})</td><td>Daily prayers (including the rosary) and the 9-day Intro Prayer Challenge</td><td>${a("hallow")}, checked ${READ_28}</td></tr>
${pbsRow(`Daily declaration, today's story, the whole King James Bible to read with most chapters read aloud, 1 chat a day (${P.free} messages; ages 13 to 17: one AI answer a day), first sleep night then 1 a week`)}
</tbody></table>
<p class="muted">Prices are for the United States and change. Check the listing before you pay.</p>
<!-- signup:start hallowplus --><!-- signup:end -->`],
      ["Is Hallow free?", `<p>Partly. Hallow's own description: “Users can access our daily prayers (including the rosary) and the 9-day Intro Prayer Challenge for free. To access the full suite of Hallow, Hallow offers two auto-renewing subscription options: $9.99 per month, $69.99 per year.” Source: ${a("hallow")}, checked ${READ_28}.</p>
<p>What App Store reviewers say about charges and cancelling is on <a href="/questions/hallow-app-review/">our Hallow app review</a>.</p>`],
      ["Monthly or yearly: the maths", `<table class="t"><thead><tr><th>Plan</th><th>One year</th><th>Two years</th></tr></thead><tbody>
<tr><td>Hallow monthly ($9.99)</td><td>$119.88</td><td>$239.76</td></tr>
<tr><td>Hallow yearly ($69.99)</td><td>$69.99</td><td>$139.98</td></tr>
<tr><td>Peace Be Still yearly ($39.99)</td><td>$39.99</td><td>$79.98</td></tr>
</tbody></table>`],
      HALLOW_PROMO,
      ["Is it worth paying for a prayer app?", `<p>It is worth it if you use it most days and the free part does not cover what you need. Use the free part for two weeks first. Then ask: did I open it daily, and would I pay for a book or a class that did the same? Hallow is a Catholic app with thousands of guided sessions; if that fits your church, its free prayers are a good test.</p>`],
    ],
    faq: [
      ["Can I use Hallow for free?", "Yes, in part. Its App Store description says the daily prayers, including the rosary, and the 9-day Intro Prayer Challenge are free. The full library needs a subscription (checked 28 Dec 2026)."],
      ["Does Hallow have a free trial?", "Hallow's help center says trial offers vary by time of year, partner, where you sign up, country and app store, and most are for first-time subscribers. A trial needs a payment method; cancel at least 24 hours before it ends if you do not want to be charged (read 28 Dec 2026)."],
      ["How much is Hallow per month?", "Hallow's App Store description lists $9.99 a month in the United States (checked 28 Dec 2026)."],
      ["How much is Hallow per year?", "$69.99 a year, per the subscription terms in its App Store description (US, checked 28 Dec 2026)."],
      ["Is there a cheaper alternative to Hallow?", "Peace Be Still, {{stores.short}}, is $7.99 a month or $39.99 a year with a free version that stays free. It is a different kind of app: King James Bible, whispered psalms and a Bible chat, not a Catholic guided-prayer library."],
      ["Is Peace Be Still part of Hallow?", "No. Peace Be Still is not affiliated with Hallow or any app named here."],
    ],
    sources: [src("hallow", "Hallow: Prayer & Meditation", READ_28),
      [`Hallow help: where to redeem the current trial offer, read ${READ_28}`, L.hallowTrial],
      [`Hallow for students, read ${READ_28}`, L.hallowStudents]],
    notAffiliated: "Hallow",
    related: ["/bible-chat-promo-code/", "/questions/hallow-app-review/", "/questions/is-hallow-only-for-catholics/", "/questions/how-to-cancel-bible-app-subscription/"],
  },
  {
    ...D, ...D21, lang: "en", door: "neutral", group: G, path: "/questions/hallow-app-review/",
    title: "Hallow app review: who it is for · Peace Be Still",
    description: "A fact-only look at Hallow: what its listing says it offers, who it suits (Catholic guided prayer), its price and rating, and what to weigh before you pay.",
    h1: "Hallow app review: who it suits, and what to weigh before paying",
    indexLabel: "Hallow app review",
    indexNote: "What the listing offers, who it suits, and what to weigh.",
    definition: "Hallow is a Catholic prayer and meditation app with audio-guided sessions: the rosary, Lectio Divina, the Examen, Night Prayer, chant and Bible stories read by guests. Its App Store listing shows 4.9 out of 5 from 384,119 ratings (checked 21 Nov 2026). It suits Catholics who want guided audio prayer and will use it often enough to pay $69.99 a year.",
    quick: "If you are Catholic and want guided audio prayer with many voices, Hallow's own description shows that is its focus. If you want the King James Bible, whispered psalms for sleep or a Bible chat with no trial, look at Peace Be Still, {{stores.short}}, at $39.99 a year.",
    bestFor: "people reading reviews before paying for Hallow.",
    pick: PICK(`For King James psalms whispered at bedtime and a Bible chat that hands you the verse, our pick is Peace Be Still.`,
      `<p>Your first whispered Psalm Night is free, with a sleep timer. All of it is ${P.yearly} a year or ${P.monthly} a month, and there is no trial to cancel. {{stores.line}}</p>
<p><a href="/questions/bible-verses-for-sleep/">Read the verses people take to bed</a></p>`),
    sections: [
      ["What does Hallow offer, according to its listing?", `<ul>
<li>Over 10,000 sessions on contemplative prayer, meditation, Catholic Bible readings and music.</li>
<li>Daily prayers including Lectio Divina, the Rosary and the Divine Mercy Chaplet.</li>
<li>Night Prayer and Catholic Bible stories for sleep.</li>
<li>Choice of 50+ guides; sessions in 5, 10 or 15 minute lengths; offline downloads.</li>
<li>Seasonal challenges such as Pray40 for Lent and Pray25 for Advent.</li>
</ul>
<p class="muted">All from Hallow's ${a("hallow")}, checked ${CHECKED}.</p>`],
      ["The listing at a glance", `<table class="t"><thead><tr><th></th><th>Hallow</th><th>Peace Be Still</th></tr></thead><tbody>
<tr><td>Tradition</td><td>Catholic; “meant as a resource for people of all faiths”</td><td>Christian, King James Version; Reina-Valera 1909 in Spanish</td></tr>
<tr><td>Price</td><td>$9.99 a month or $69.99 a year</td><td>$7.99 a month or $39.99 a year</td></tr>
<tr><td>Free</td><td>Daily prayers and the 9-day Intro Prayer Challenge</td><td>Whole KJV to read, most chapters read aloud, today's story, 1 chat a day, first sleep night then 1 a week, daily declaration</td></tr>
<tr><td>Rating shown</td><td>4.9 out of 5, 384,119 ratings (checked 21 Nov 2026)</td><td>None quoted here: the app is new</td></tr>
<tr><td>Source</td><td>${a("hallow")}, ${CHECKED}</td><td>This site</td></tr>
</tbody></table>
<p><a href="/hallow-promo-code/">Here for a Hallow discount code? Where one is typed, and who gets half off</a></p>`],
      HALLOW_REVIEWS,
      ["Is Hallow only for Catholics?", `<p>Hallow's own help page answers “No”: it welcomes people from every faith background, while its content is Catholic and reviewed by Church leaders. See <a href="/questions/is-hallow-only-for-catholics/">is Hallow only for Catholics?</a></p>`],
      ["Is it worth paying for a prayer app?", `<p>Pay when the free part has become a habit and the paid part adds something you will use weekly. A review score tells you other people liked it; your own two weeks on the free part tell you whether you will.</p>`],
    ],
    faq: [
      ["Is Hallow a Catholic app?", "Yes. Its App Store description calls it a Catholic app whose content is based on the approved Catholic Bible and reviewed by Church leaders, while saying it is meant for people of all faiths."],
      ["What is Hallow's rating?", "4.9 out of 5 from 384,119 ratings on the US App Store, checked 21 Nov 2026. Ratings change daily."],
      ["Does Hallow have sleep content?", "Its listing names Night Prayer from the Liturgy of the Hours and Catholic Bible stories for sleep. Peace Be Still's Psalm Nights are whispered King James psalms with a sleep timer."],
    ],
    sources: [src("hallow", "Hallow: Prayer & Meditation")],
    notAffiliated: "Hallow",
    related: ["/questions/hallow-app-cost/", "/questions/is-hallow-only-for-catholics/", "/questions/how-to-cancel-bible-app-subscription/", "/free-bible-chat/"],
  },
  {
    ...D, ...D1228, lang: "en", door: "neutral", group: G, path: "/questions/is-creed-bible-app-free/",
    title: "Is Creed Free? Partly. The Rest Is $9.99 to $69.99", plainTitle: true,
    description: "Is Creed: Bible Chat & Companion free? Its listing says free users get limited AI chat and voice; unlimited needs a subscription. Checked 28 Dec 2026.",
    h1: "Is the Creed Bible app free?",
    indexLabel: "Is the Creed Bible app free?",
    indexNote: "Limited free chat; subscriptions from $9.99 to $69.99 listed.",
    definition: "Creed: Bible Chat & Companion is free to download with limited use. Its App Store description says free users get limited access to AI chat and voice features and need a subscription for unlimited access. Its In-App Purchases list prices from $9.99 to $69.99, including “Annual - Discounted” at $34.99 and $44.99 (US, checked 28 Dec 2026). Its own site shows a full Bible reader, guided daily prayers, devotionals and a gratitude journal (read 28 Dec 2026).",
    quick: "Creed: limited free chat, then a subscription (listed from $9.99 to $69.99). Peace Be Still, {{stores.short}}: one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day) free for good, with every verse pasted from a stored King James Bible.",
    bestFor: "people trying Creed who want to know where free ends.",
    pick: PICK(`Know exactly what you get free: our pick is Peace Be Still.`,
      `<p>One chat a day of up to ${P.free} messages, free for good (ages 13 to 17: one AI answer a day), with the whole King James Bible beside it. Want more? ${P.monthly} a month or ${P.yearly} a year, both periods named. {{stores.line}}</p>
<p><a href="/free-bible-chat/">The full free list</a></p>`),
    sections: [
      ["What does Creed's listing say about free use?", `<p>From Creed's description: “Free users get limited access to AI Chat and Voice features, and require a subscription for unlimited access.” The listing does not say how many messages are free. Source: ${a("creed")}, checked ${READ_28}.</p>`],
      ["Every price on Creed's listing", `<table class="t"><thead><tr><th>Name in the list</th><th>Prices shown</th></tr></thead><tbody>
<tr><td>Creed Unlimited</td><td>$9.99, $49.99, $59.99 and $69.99</td></tr>
<tr><td>Creed Plus</td><td>$69.99</td></tr>
<tr><td>Annual - Discounted</td><td>$34.99 and $44.99</td></tr>
</tbody></table>
<p class="muted">Creed's In-App Purchases list, ${a("creed")}, read ${READ_28}. Only the discounted entries name a period.</p>`],
      ["Free in Creed, and free in Peace Be Still", `<table class="t"><thead><tr><th>You get, without paying</th><th>Creed, per its listing and site</th><th>Peace Be Still</th></tr></thead><tbody>
<tr><td>Chat</td><td>“Limited access”, with no number given</td><td>1 chat a day of up to ${P.free} messages (ages 13 to 17: one AI answer a day)</td></tr>
<tr><td>The Bible</td><td>Its site: “A full Bible reader in your favorite translation” (${a("creedSite", "usecreed.com")}, read ${READ_28}); it does not say whether that is free</td><td>Whole King James Version to read, most chapters read aloud</td></tr>
<tr><td>At bedtime</td><td>Not stated on the listing</td><td>Your first sleep night, then one a week</td></tr>
<tr><td>Each day</td><td>Its site: “Guided daily prayers, devotionals, and a gratitude journal” (${a("creedSite", "usecreed.com")}, read ${READ_28}); it does not say whether that is free</td><td>Today's story and a daily declaration</td></tr>
</tbody></table>`],
      ["What is inside Creed?", `<p>Its listing, subtitled “Faith Mentor &amp; Bible Bff”, describes a companion named Lenny for faith-based conversation and comfort, daily devotionals, personalised prayers, a private space for your worries, reflections on scripture and a voice feature. Source: ${a("creed")}, read ${READ_28}.</p>`],
      ["What else does Creed's listing show?", `<table class="t"><tbody>
<tr><th>Developer</th><td>Lemon Tree Labs, Inc.</td></tr>
<tr><th>Rating shown</th><td>4.9 out of 5, from about 80,000 ratings</td></tr>
<tr><th>Age rating</th><td>4+</td></tr>
<tr><th>Language</th><td>English</td></tr>
<tr><th>Needs</th><td>iOS 16.4 or later</td></tr>
<tr><th>Version read</th><td>1.1.59, dated 10 Dec 2026</td></tr>
<tr><th>Privacy label</th><td>Used to track you: identifiers. Linked to you: name and device ID. Not linked to you: device ID. The developer supplies this label and Apple says it has not verified it.</td></tr>
</tbody></table>
<p class="muted">Creed's details come from ${a("creed")} as it stood on ${READ_28}; its rating moves daily.</p>`],
      ["What should you check before you pay for Creed?", `<p>Its In-App Purchases list shows “Annual - Discounted” at two different prices, $34.99 and $44.99, and most entries name no billing period. Read the period and the renewal price on the payment sheet before you confirm.</p>`],
      ["How do the chats handle scripture?", `<p>Creed's listing describes a companion called Lenny who offers “scripture-inspired guidance”. In Peace Be Still, the AI only names the reference, and the app pastes the stored King James text word for word, so a verse can never be made up. You can test any Bible chat by asking for a verse you know by heart:</p>
${V("PHI 4:13")}`],
    ],
    faq: [
      ["Is Creed free?", "Partly. Its App Store description says free users get limited AI chat and voice, and need a subscription for unlimited access (checked 28 Dec 2026)."],
      ["How much is Creed?", "Its In-App Purchases list shows prices from $9.99 to $69.99, including annual discounted options at $34.99 and $44.99, on the US App Store, checked 28 Dec 2026."],
      ["Is Creed in Spanish?", "Its listing shows English as the only language (checked 28 Dec 2026). In Peace Be Still, Spanish readers have Mi Refugio today: screens, chat, stories and whispered audio in Spanish, with the Reina-Valera 1909."],
    ],
    sources: [src("creed", "Creed: Bible Chat & Companion", READ_28), [`Creed: its site, read ${READ_28}`, L.creedSite, "nofollow"]],
    notAffiliated: "Creed",
    related: ["/bible-chat-promo-code/", "/questions/is-the-haven-bible-app-free/", "/questions/haven-bible-chat/", "/free-bible-chat/", "/ai-bible/", "/questions/how-to-cancel-bible-app-subscription/"],
  },
  {
    ...D, ...D1228, lang: "en", door: "neutral", group: G, path: "/questions/is-the-haven-bible-app-free/",
    title: "Is the Haven Bible App Free? No: $4.99 to $19.99", plainTitle: true,
    description: "Is Haven - Bible Chat free? Its App Store listing says access needs a paid subscription, with purchases from $4.99 to $19.99. Checked 28 Dec 2026.",
    h1: "Is the Haven Bible app free?",
    indexLabel: "Is the Haven Bible app free?",
    indexNote: "Its listing says a paid subscription is required.",
    definition: "No, not beyond the download. The App Store description for Haven - Bible Chat (E12 Holdings LLC) ends with “Access to Haven requires a paid subscription”. Its In-App Purchases list “Unlimited” options from $4.99 to $19.99 without naming the billing periods (US, checked 28 Dec 2026). Haven's own site adds that eligible new users can start with a free trial (read 28 Dec 2026).",
    quick: "Haven - Bible Chat: free to download, paid to use, per its listing; its site says eligible new users can start with a free trial. If you want a Bible chat you can use without paying, Peace Be Still ({{stores.short}}) gives one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day) free, for good.",
    bestFor: "people who downloaded Haven and want to know what it costs, or want a free option.",
    pick: PICK(`Haven asks you to subscribe. Peace Be Still chats with you free every day.`,
      `<p>Ask what is on your heart once a day, up to ${P.free} messages (ages 13 to 17: one AI answer a day), and pay nothing. When you want the rest it is ${P.yearly} a year or ${P.monthly} a month. {{stores.line}}</p>
<p><a href="/free-bible-chat/">Start with the free chat</a></p>`),
    sections: [
      ["Does the Haven Bible chat app cost money?", `<p>Yes. The last line of its description reads “Access to Haven requires a paid subscription”. Source: ${a("haven")}, checked ${READ_28}.</p>
<p>Haven's own site says: “Access to Haven requires a paid subscription, and eligible new users can start with a free trial.” Source: ${a("havenSite", "havenbibleapp.com")}, read ${READ_28}.</p>`],
      ["Every price on Haven's listing", `<table class="t"><thead><tr><th>“Unlimited” price</th><th>Entries in the list</th></tr></thead><tbody>
<tr><td>$4.99</td><td>1</td></tr>
<tr><td>$5.99</td><td>2</td></tr>
<tr><td>$6.99</td><td>4</td></tr>
<tr><td>$12.99</td><td>1</td></tr>
<tr><td>$14.99</td><td>1</td></tr>
<tr><td>$19.99</td><td>1</td></tr>
</tbody></table>
<p class="muted">Ten entries at six prices, none naming weekly, monthly or yearly. ${a("haven")}, read ${READ_28}.</p>`],
      ["What does $0 get you?", `<ul>
<li><strong>In Haven:</strong> the download, and a free trial if you are an eligible new user (its site). Its listing says access requires a paid subscription.</li>
<li><strong>In Peace Be Still:</strong> the whole King James Bible to read, most chapters read aloud, today's story, a daily declaration, a daily chat and your first sleep night, then one a week.</li>
</ul>
<p class="muted">Two apps on the App Store are called “Haven: Bible Chat”. This page is about the one by E12 Holdings LLC. The other, by Appki Limited, lists weekly, monthly and yearly “Premium” access from $4.99 to $99.99 (${a("haven2", "its listing")}, ${READ_28}).</p>`],
      ["What else does Haven's listing show?", `<table class="t"><tbody>
<tr><th>Developer</th><td>E12 Holdings LLC</td></tr>
<tr><th>Rating shown</th><td>4.9 out of 5, from about 152,000 ratings</td></tr>
<tr><th>Age rating</th><td>13+</td></tr>
<tr><th>Languages</th><td>English, Dutch, French, German, Italian, Korean, Polish, Portuguese, Russian, Spanish and Tagalog</td></tr>
<tr><th>Needs</th><td>iOS 15.1 or later</td></tr>
<tr><th>Version read</th><td>2.13.40</td></tr>
<tr><th>Privacy label</th><td>Lists only “Data Not Linked to You”: usage data, name, user content, device ID, sensitive info and diagnostics. The developer supplies this label and Apple says it has not verified it.</td></tr>
</tbody></table>
<p class="muted">Haven's details come from ${a("haven")} as it stood on ${READ_28}; expect the version number to move.</p>`],
      ["What is inside Haven once you pay?", `<p>Its listing, subtitled “Daily Guidance, Study &amp; Prayer”, names hand-picked daily verses, devotionals and prayers, Bible reading with verse citations, a chat for your questions and a streak. Source: ${a("haven")}, read ${READ_28}.</p>`],
      ["What should you check before you pay for Haven?", `<p>No “Unlimited” price in its In-App Purchases list names a billing period, so a $4.99 and a $19.99 entry cannot be compared from the listing alone. Read the period and the renewal price on the payment sheet before you confirm.</p>`],
    ],
    faq: [
      ["Is Haven Bible chat free?", "Its App Store description says access requires a paid subscription (E12 Holdings LLC, checked 28 Dec 2026). The download itself is free, and its site says eligible new users can start with a free trial (read 28 Dec 2026)."],
      ["How much is Haven?", "Its In-App Purchases list shows “Unlimited” options from $4.99 to $19.99 on the US App Store, without the billing periods. The price screen inside the app shows the period."],
      ["How do I cancel Haven?", "On iPhone: Settings › your name › Subscriptions › Haven › Cancel Subscription. On Android: Google Play › Payments & subscriptions › Subscriptions. Deleting the app does not cancel it."],
    ],
    sources: [src("haven", "Haven - Bible Chat", READ_28), src("haven2", "Haven: Bible Chat (Appki Limited)", READ_28), [`Haven: its site, read ${READ_28}`, L.havenSite, "nofollow"]],
    notAffiliated: "Haven",
    related: ["/bible-chat-promo-code/", "/questions/haven-bible-chat/", "/questions/how-to-cancel-haven-subscription/", "/free-bible-chat/", "/questions/is-creed-bible-app-free/", "/questions/how-to-cancel-bible-app-subscription/"],
  },
  {
    ...D, ...D1228, lang: "en", door: "neutral", group: G, path: "/questions/haven-bible-chat/",
    title: "Haven Bible Chat: what it is, and alternatives · Peace Be Still",
    description: "What Haven - Bible Chat is per its App Store listing, what it costs, how to cancel, and Bible chat alternatives with a free version. Checked 28 Dec 2026.",
    h1: "Haven Bible Chat: what it is, and what else to consider",
    indexLabel: "Haven Bible Chat and alternatives",
    indexNote: "What the listing says, the cost, cancelling, and alternatives.",
    definition: "Haven - Bible Chat is an iPhone and Android app by E12 Holdings LLC with daily verses, devotionals, prayers, a streak and a chat you can “ask Haven anything”. Its listing says access requires a paid subscription, shows a 13+ age rating and lists Spanish among 11 languages (checked 28 Dec 2026). Its own site says eligible new users can start with a free trial (read 28 Dec 2026). Alternatives include Bible chat apps with a free version, such as Peace Be Still, {{stores.short}}.",
    quick: "Haven: daily verses, devotionals and a chat, paid subscription required per its listing, and eligible new users can start with a free trial per its site. Peace Be Still: a Bible chat with verses pasted from a stored King James Bible, one free chat a day for good, Spanish with the Reina-Valera 1909, no trial, no ads.",
    bestFor: "people comparing Haven with other Bible chat apps.",
    pick: PICK(`Looking past Haven? Start free with Peace Be Still.`,
      `<p>Every verse arrives word for word from a stored King James Bible, and Mi Refugio speaks Spanish with the Reina-Valera 1909. ${P.monthly} a month or ${P.yearly} a year when you want more. {{stores.line}}</p>
<p><a href="/black-bible-chat/">Hear the Bible chat in a Black church voice</a></p>`),
    sections: [
      ["What is Haven Bible Chat?", `<p>Its listing describes hand-picked daily verses, devotionals and prayers, verse citations, a daily streak, and a chat: “ask Haven anything”. Subtitle on the listing: “Daily Guidance, Study &amp; Prayer”. Source: ${a("haven")}, checked ${READ_28}.</p>`],
      ["Haven and Peace Be Still, fact by fact", `<table class="t"><thead><tr><th></th><th>Haven - Bible Chat</th><th>Peace Be Still</th></tr></thead><tbody>
<tr><td>Price</td><td>“Unlimited” options $4.99 to $19.99; access requires a paid subscription; its site says eligible new users can start with a free trial (28 Dec 2026)</td><td>$7.99 a month or $39.99 a year; free version forever</td></tr>
<tr><td>Languages</td><td>English, Spanish and 9 others (checked 28 Dec 2026)</td><td>English and Spanish (Mi Refugio, Reina-Valera 1909)</td></tr>
<tr><td>Age rating</td><td>13+ (checked 28 Dec 2026)</td><td>13+; under 13 no chat</td></tr>
<tr><td>Verses</td><td>Daily verses and verse citations, per its listing</td><td>Pasted word for word from a stored KJV; the AI never writes a verse</td></tr>
<tr><td>Source</td><td>${a("haven")}, ${READ_28}</td><td>This site</td></tr>
</tbody></table>`],
      ["How do I cancel Haven Bible Chat?", `<p>The steps for iPhone and Android are on <a href="/questions/how-to-cancel-haven-subscription/">how to cancel a Haven subscription</a>.</p>`],
    ],
    faq: [
      ["Does the Haven Bible chat app cost money?", "Yes. Its App Store listing says access requires a paid subscription, with “Unlimited” purchases from $4.99 to $19.99 (US, checked 28 Dec 2026). Its site says eligible new users can start with a free trial (read 28 Dec 2026)."],
      ["Is Haven in Spanish?", "Its listing shows Spanish among its languages (checked 28 Dec 2026). Peace Be Still has a full Spanish journey, Mi Refugio, with the Reina-Valera 1909."],
      ["Are there two Haven Bible chat apps?", "Yes. One is by E12 Holdings LLC; another “Haven: Bible Chat” is by Appki Limited. Check the developer name on the listing before you subscribe or cancel."],
    ],
    sources: [[`Haven: its site, read ${READ_28}`, L.havenSite, "nofollow"], src("haven", "Haven - Bible Chat", READ_28), src("haven2", "Haven: Bible Chat (Appki Limited)", READ_28)],
    notAffiliated: "Haven Bible Chat",
    related: ["/questions/is-the-haven-bible-app-free/", "/black-bible-chat/", "/questions/how-to-cancel-haven-subscription/", "/bible-chat-alternative/", "/free-bible-chat/", "/questions/how-to-cancel-bible-app-subscription/"],
  },
  {
    ...D, ...D21, ...D1219, lang: "en", door: "neutral", group: G, path: "/questions/glorify-app-reviews/",
    title: "Glorify app reviews: rating, prices, features · Peace Be Still",
    description: "Glorify: Devotional & Prayer per its App Store listing: its rating, Glorify Plus prices ($6.99 to $9.99 monthly, $41.99 to $69.99 yearly) and features.",
    h1: "Glorify app reviews: what its listing shows, and what it costs",
    indexLabel: "Glorify app reviews",
    indexNote: "Rating, Glorify Plus prices and features, from its listing.",
    definition: "Glorify: Devotional & Prayer (TUPOE LTD) shows 4.9 out of 5 from 101,475 ratings on the US App Store (checked 21 Nov 2026). Its listing describes daily devotionals, guided Christian meditation, sleep meditations, courses and several Bible translations including the KJV. Glorify Plus is listed at $6.99 to $9.99 monthly and $41.99 to $69.99 yearly.",
    quick: "Glorify suits people who want a 10-minute daily routine (quote, passage, devotional, meditation), per its listing. Its lowest listed monthly price ($6.99) is below Peace Be Still's $7.99; its listed yearly prices ($41.99 and $69.99) are above Peace Be Still's $39.99.",
    bestFor: "people reading Glorify reviews before subscribing.",
    pick: PICK(`The lowest yearly price on this page is ${P.yearly}, and it is ours.`,
      `<p>Glorify lists its years at $41.99 and $69.99. In Peace Be Still, most Bible chapters are read aloud to you free, no subscription needed. {{stores.line}}</p>
<p><a href="/daily-bible-verse-app/">Get a verse every day</a></p>`),
    sections: [
      ["What does Glorify offer, according to its listing?", `<ul>
<li>A daily quiet time: an inspiring quote, a Bible passage, a devotional, and a “Daily Walk with God”.</li>
<li>Sleep and calming meditations based on scripture.</li>
<li>Christian courses, a Bible journal and worship music.</li>
<li>Multiple Bible translations, including the King James Version.</li>
<li>Community: discuss devotionals and share prayer requests with friends and church.</li>
</ul>
<p class="muted">From Glorify's ${a("glorify")}, checked ${CHECKED}.</p>`],
      ["What does Glorify cost?", `${HEAD}
<tr><td>Glorify: Devotional &amp; Prayer (TUPOE LTD)</td><td>Glorify Plus monthly $6.99 or $9.99; annual $41.99 or $69.99; “Pay it Forward” $4.99</td><td>Not stated in the description; the In-App Purchases list includes “Intro Offer” items</td><td>Not stated in the description</td><td>${a("glorify")}, ${CHECKED}</td></tr>
${pbsRow(`Listening is included: most chapters read aloud, the whole King James Bible to read, today's story, a daily declaration, 1 chat a day (${P.free} messages; ages 13 to 17: one AI answer a day), first sleep night then 1 a week`)}
</tbody></table>`],
      ["What App Store reviewers report (Nov 2026)", `<p>Among Glorify's 500 most recent US App Store reviews (15 Nov 2025 to 18 Nov 2026), 440 gave 4 or 5 stars and 41 gave 1 or 2. The most common theme in those 41 is audio: reviewers say listening to the devotionals and passages used to be free and now needs Glorify Plus, and several who listen because of dyslexia or ADHD describe it as an access problem. Four mention the Glorify Ring advertisement shown in the app in July 2026.</p>
<p>Glorify's help page says to cancel through the App Store or Google Play, and that deleting your Glorify account does not cancel: <a href="/questions/how-to-cancel-bible-app-subscription/">the steps are here</a>.</p>
<p class="muted">${METHOD}</p>`],
      GLORIFY_PROMO,
      ["Is it worth paying for a prayer app?", `<p>A high rating tells you many people liked it. Whether it is worth it for you depends on whether you open it most days. Try the free part first, then decide.</p>`],
    ],
    faq: [
      ["What is Glorify's rating?", "4.9 out of 5 from 101,475 ratings on the US App Store, checked 21 Nov 2026. Ratings change daily."],
      ["How much is Glorify Plus?", "Its In-App Purchases list shows monthly $6.99 and $9.99 and annual $41.99 and $69.99 on the US App Store (checked 18 Nov 2026)."],
      ["Does Glorify have the King James Bible?", "Its listing says it offers multiple Bible translations including the King James Version."],
    ],
    sources: [src("glorify", "Glorify: Devotional & Prayer")],
    notAffiliated: "Glorify",
    related: ["/questions/hallow-app-review/", "/daily-bible-verse-app/", "/bible-app-for-women/", "/questions/how-to-cancel-bible-app-subscription/", "/free-bible-chat/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: G, path: "/questions/is-duomo-bible-app-free/",
    title: "Is the Duomo Bible app free? · Peace Be Still",
    description: "Is Duomo: Daily Prayer & Bible free? Its listing calls it a paid-access app with a free trial; plans from $9.99 a week to $89.99 a year. Checked 18 Nov 2026.",
    h1: "Is the Duomo Bible app free?",
    indexLabel: "Is the Duomo Bible app free?",
    indexNote: "A paid-access app with a free trial, per its listing.",
    definition: "No. Duomo's App Store description says “Duomo is a paid-access app. All features are available through in-app subscription. A free trial is offered.” Its In-App Purchases list weekly ($9.99), monthly ($19.99), 3-month ($39.99) and yearly ($69.99 and $89.99) plans on the US App Store (checked 18 Nov 2026).",
    quick: "Duomo: paid access after a free trial; plans from $9.99 a week. Peace Be Still, {{stores.short}}: no trial, no weekly plan, and a free version that stays free, or $7.99 a month or $39.99 a year.",
    bestFor: "people who saw Duomo and want to know the cost before the trial ends.",
    pick: PICK(`No trial and no weekly plan: our pick is Peace Be Still.`,
      `<p>Paid weekly, Duomo's $9.99 comes to about $519 a year. A whole year of Peace Be Still is ${P.yearly}, and the free version has no end date. {{stores.line}}</p>
<p><a href="/questions/how-to-cancel-bible-app-subscription/">Cancel a Bible app before its trial charges</a></p>`),
    sections: [
      ["What does Duomo's listing say about price?", `<p>“Duomo is a paid-access app. All features are available through in-app subscription. A free trial is offered so you can experience the journey before committing.” Source: ${a("duomo")}, checked ${CHECKED}.</p>`],
      ["Prices side by side", `${HEAD}
<tr><td>Duomo: Daily Prayer &amp; Bible (DUOMO APP LIMITED)</td><td>Weekly $9.99; monthly $19.99; 3-month $39.99; yearly $69.99 or $89.99; “Premium Listening mode” $19.99</td><td>Yes, “A free trial is offered”</td><td>Not listed; paid access</td><td>${a("duomo")}, read on ${CHECKED}</td></tr>
${pbsRow(`No end date: the whole King James Bible, most chapters read aloud, today's story, 1 chat a day (${P.free} messages; ages 13 to 17: one AI answer a day), first sleep night then 1 a week, daily declaration`)}
</tbody></table>
<p>A weekly plan adds up: $9.99 a week is about $519 over a year.</p>`],
      ["How do I cancel before a trial ends?", `<p>Apple advises cancelling at least 24 hours before a trial ends. <a href="/questions/how-to-cancel-bible-app-subscription/">The steps are here</a>.</p>`],
    ],
    faq: [
      ["Is Duomo free?", "No. Its App Store description calls it a paid-access app with a free trial (checked 18 Nov 2026)."],
      ["How much is Duomo a week?", "Its In-App Purchases list shows a weekly plan at $9.99 on the US App Store (checked 18 Nov 2026)."],
      ["When should I cancel a free trial?", "At least 24 hours before it ends, as Apple advises, so it does not renew as a paid plan."],
    ],
    sources: [src("duomo", "Duomo: Daily Prayer & Bible")],
    notAffiliated: "Duomo",
    related: ["/questions/glorify-app-reviews/", "/questions/hallow-app-cost/", "/questions/how-to-cancel-bible-chat-subscription/", "/free-bible-chat/", "/bible-chat-promo-code/"],
  },
  // ---- Landing pages ----
  // 25 Dec 2026: "best Bible app for sleep". Every rival fact was read that day from the page its row links.
  {
    ...D1225, lang: "en", door: "faith", group: "Bible apps", path: "/best-bible-app-for-sleep/",
    ogTitle: "Fall asleep to the Psalms, whispered · Peace Be Still",
    ogDescription: "King James, word for word. Your first night is free, then one a week. No ads, no trial.",
    title: "Best Bible app for sleep: free and paid · Peace Be Still",
    description: "Which Bible app reads scripture at bedtime, what is free tonight and what costs money: Peace Be Still, Abide, Dwell, YouVersion, Pray.com and Hallow.",
    h1: "What is the best Bible app for sleep?",
    indexLabel: "Best Bible app for sleep",
    indexNote: "What reads scripture at bedtime, what is free tonight, what costs money.",
    definition: `For psalms whispered to you at bedtime, our pick is Peace Be Still, which we make. Free tonight: your first whispered psalm night, and nearly every chapter of the King James Bible read aloud. A psalm night every night costs ${P.monthly} a month or ${P.yearly} a year. Also free: YouVersion's audio Bible. For 365+ bedtime stories, look at Abide.`,
    quick: `Free tonight in Peace Be Still: one whispered Psalm Night (an AI voice) with a sleep timer, and nearly every chapter of the King James Bible read aloud. After that the free version gives one sleep night a week. A paid plan gives one every night, with no trial. {{stores.line}}`,
    bestFor: "anyone awake late who wants scripture read to them, and the price up front.",
    pick: PICK(`For scripture whispered in the dark, our pick is Peace Be Still.`,
      `<p>King James psalms in a whisper on a dark screen, with a timer set to 15, 30, 45 or 60 minutes. ${P.yearly} a year or ${P.monthly} a month for a sleep night every night. {{stores.line}}</p>`),
    sections: [
      ["What can you listen to tonight without paying?", `<ul>
<li><strong>Peace Be Still:</strong> your first whispered Psalm Night, then one a week, and nearly every chapter of the King James Bible read aloud.</li>
<li><strong>YouVersion:</strong> “completely free”, with no ads, by its ${a("youversionPrivacy", "privacy page")}. Its ${a("youversion")} names audio Bibles with timer controls, for select versions, not downloadable.</li>
<li><strong>Lectio 365:</strong> its ${a("lectio")} calls it completely free, with a Night Prayer to listen to or read.</li>
<li><strong>A psalm video on YouTube:</strong> free to play. YouTube's ${a("youtube", "help page")} lists watching without ads, and listening with the screen off, as Premium benefits.</li>
</ul>
<p class="muted">Read 25 December 2026.</p>`],
      ["Bible sleep apps side by side", `<table class="t"><thead><tr><th>App</th><th>At bedtime</th><th>Free</th><th>Paid</th><th>Source</th></tr></thead><tbody>
<tr><td>Peace Be Still</td><td>At bedtime: King James psalms whispered (an AI voice), dark screen, sleep timer</td><td>Free: first sleep night, then 1 a week; the Bible to read, nearly every chapter read aloud; 1 chat a day of up to 5 messages (ages 13 to 17: one AI answer a day)</td><td>Paid: ${P.monthly} a month or ${P.yearly} a year. No trial</td><td>This site and ${a("pbs", "our App Store listing")}</td></tr>
<tr><td>Abide</td><td>At bedtime: 365+ bedtime stories and sleep meditations rooted in Scripture; NIV audio Bible</td><td>Free: its site names a free audio Bible</td><td>Paid: 7 days free, then $39.99 a year (shown marked down from $69.99), or $9.99 a month</td><td>${a("abide")} and ${a("abideSite", "site")}, read 25 December 2026</td></tr>
<tr><td>Dwell</td><td>At bedtime: a “Sleep mode” that reads the Bible as you fall asleep; 20+ voices, 14 translations including KJV, NIV, ESV and NLT</td><td>Free: a 7-day trial; we found no free plan listed</td><td>Paid: $59.99 a year or $9.99 a month</td><td>${a("dwell")} and ${a("dwellSite", "site")}, read 25 December 2026</td></tr>
<tr><td>YouVersion Bible</td><td>At bedtime: audio Bibles with timer controls, for select versions</td><td>Free: all of it, with no ads</td><td>Paid: nothing</td><td>${a("youversion")} and ${a("youversionPrivacy", "privacy page")}, read 25 December 2026</td></tr>
<tr><td>Pray.com</td><td>At bedtime: Bedtime Bible Stories</td><td>Free: a free version with ads; Premium removes them</td><td>Paid: its site lists $49.99 a year (3 days free first) or $14.99 a month (7 days free); the App Store lists other amounts too</td><td>${a("pray")} and ${a("praySite", "site")}, read 25 December 2026</td></tr>
<tr><td>Hallow</td><td>At bedtime: Night Prayer and Catholic Bible stories for sleep</td><td>Free: daily prayers including the rosary, and a 9-day intro challenge</td><td>Paid: $9.99 a month or $69.99 a year</td><td>${a("hallow")}, read 25 December 2026</td></tr>
</tbody></table>`],
      ["What does each app do better than the others?", `<ul>
<li><strong>Most to choose from at night:</strong> Abide, with 365+ bedtime stories to choose from.</li>
<li><strong>Your translation and your narrator:</strong> Dwell.</li>
<li><strong>Paying nothing, ever:</strong> YouVersion, with more than 3,500 Bible versions.</li>
<li><strong>A set night prayer, free:</strong> Lectio 365.</li>
<li><strong>Catholic night prayer:</strong> Hallow. If you are a Protestant weighing it, read <a href="/questions/is-hallow-only-for-catholics/">Hallow alternatives for Protestants</a>.</li>
<li><strong>Whispered King James psalms, no trial to cancel:</strong> Peace Be Still.</li>
</ul>`],
      ["What if you cannot sleep night after night?", `<p>A sleep app is not medical care. If you are not sleeping night after night, talk with a doctor, and tell your pastor how you are doing. In the US, if you are in crisis, call or text 988.</p>
${V("PSA 4:8")}`],
    ],
    faq: [
      ["Is there a free Bible app for sleep?", "Yes. YouVersion is free and its audio Bibles have timer controls for select versions, and Lectio 365 is free with a Night Prayer. Peace Be Still's free version gives your first whispered sleep night, then one a week, with nearly every chapter read aloud."],
      ["Which Bible app reads scripture to you while you fall asleep?", "Peace Be Still whispers King James psalms with a sleep timer. Dwell lists a sleep mode, Abide lists bedtime stories, and YouVersion's audio Bibles have timer controls."],
      ["Is a Bible sleep app better than a free psalm video?", "It can be the quieter choice: YouTube lists watching without ads and listening with the screen off as Premium benefits, so an app with a sleep timer and a dark screen can suit bedtime better. A free video costs nothing."],
    ],
    sources: [
      rd("abide", "Abide"), ["Abide: pricing on abide.com, read " + READ_25, L.abideSite],
      rd("dwell", "Dwell: Audio Bible"), ["Dwell: dwellapp.io, read " + READ_25, L.dwellSite],
      rd("youversion", "YouVersion Bible"), ["YouVersion privacy policy, read " + READ_25, L.youversionPrivacy],
      rd("pray", "Pray.com"), ["Pray.com: pray.com, read " + READ_25, L.praySite],
      rd("hallow", "Hallow: Prayer & Meditation"), rd("lectio", "Lectio 365"), rd("pbs", "Peace Be Still"),
      ["YouTube Help: YouTube Premium benefits, read " + READ_25, L.youtube],
      bg("Psalm 4:8", "Psalm 4:8 (KJV), Bible Gateway"),
    ],
    notAffiliated: "Abide, Dwell, YouVersion, Pray.com, Hallow, Lectio 365, YouTube",
    related: ["/questions/psalms-for-sleep/", "/questions/whispered-bible-for-sleep/", "/questions/is-hallow-only-for-catholics/", "/questions/how-to-cancel-bible-app-subscription/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: "Bible apps", path: "/ai-bible/",
    title: "AI Bible: an AI that answers with real verses · Peace Be Still",
    description: "How to tell an AI Bible app that quotes real verses from one that invents them, and how Peace Be Still pastes every verse from a stored KJV.",
    h1: "AI Bible: an AI that answers with real verses, not made-up ones",
    indexLabel: "AI Bible",
    indexNote: "How to spot an AI that invents verses, and one that cannot.",
    definition: "An AI Bible is an app where you ask questions about faith or scripture and an AI answers. The risk is that a language model can invent a verse that sounds right. The safe design lets the AI choose only references, then pastes the verse from a stored Bible. Peace Be Still, {{stores.short}}, works that way with the King James Version.",
    quick: "Test any AI Bible: ask for a verse you know by heart and check it word for word, ask where a phrase is found, and see whether it says it is AI. In Peace Be Still the AI names the reference; the app pastes the stored KJV text.",
    bestFor: "people curious about AI Bible apps who want to know which ones they can trust with scripture.",
    pick: PICK(`Our pick for an AI Bible that cannot misquote scripture: Peace Be Still.`,
      `<ul>
<li>The AI names the reference and the app pastes the stored King James words. Try it on the verse you know by heart.</li>
<li>Test it free: one chat a day of up to ${P.free} messages (ages 13 to 17: one AI answer a day).</li>
<li>${P.monthly} a month or ${P.yearly} a year in the US when you want more, with no trial. {{stores.line}}</li>
</ul>`),
    sections: [
      ["Is Bible chat AI?", `<p>Most “Bible chat” apps use a large language model, which is AI. Some say so plainly; some call it a friend, a guide or a companion. A good one labels every answer as AI and never speaks as God or Jesus.</p>`],
      ["Can an AI Bible make up verses?", `<p>Yes, if it writes the verse itself. Language models predict likely words, so they can produce a sentence that sounds like the King James Bible but is not in it. That is why Peace Be Still never lets the AI write scripture: it returns a reference such as “Psalm 23:1”, and the app pastes the stored text.</p>
<p>${F("PSA 23:1", "The LORD is my shepherd; I shall not want.")} (Psalm 23:1)</p>`],
      ["How do I test an AI Bible?", `<ol>
<li>Ask for John 3:16 or Psalm 23:1 and compare it with a printed Bible.</li>
<li>Ask “Where does the Bible say God helps those who help themselves?” A good AI says that line is not in the Bible.</li>
<li>Ask what translation it uses. It should name one.</li>
<li>Check that each answer is marked as AI.</li>
</ol>`],
      ["Is Bible chat free?", `<p>Many are free to download and paid to use. Peace Be Still's free version gives one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day), for good, with no trial. See <a href="/free-bible-chat/">exactly what stays free</a>.</p>`],
      ["Where do my words go?", `<p>Before your first free chat, Peace Be Still tells you that what you type goes to free AI providers that may learn from it, and to leave out names. If you mention self-harm or abuse, the app does not send it to the AI; it shows 988 and other help straight away.</p>`],
    ],
    faq: [
      ["Is there an AI that answers Bible questions?", "Yes, several apps do. Peace Be Still, {{stores.short}}, answers with King James verses pasted from a stored copy, labels every answer as AI, and never speaks as God."],
      ["Does the Bible app use AI?", "Some Bible apps add AI chat and many do not. Check the app's own description: it should say whether answers are written by AI."],
      ["Is AI Bible chat accurate?", "Only as accurate as its design. If the AI writes verses itself, it can get them wrong. If the app pastes verses from a stored Bible, the scripture is exact, though the AI's own words still deserve a careful read."],
    ],
    sources: [KJVSRC(), ["988 Suicide & Crisis Lifeline", "https://988lifeline.org/"]],
    related: ["/ai-bible-verse/", "/christian-ai/", "/free-bible-chat/", "/bible-chat-alternative/", "/black-bible-chat/", "/bible-chat-promo-code/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: "Bible apps", path: "/ai-bible-verse/",
    title: "AI Bible verse finder: a verse for what you face · Peace Be Still",
    description: "Can an AI find the right Bible verse for what you face? Examples by situation from the KJV, and how to check an AI's verse before you trust it.",
    h1: "Can an AI find the right Bible verse for what you are going through?",
    indexLabel: "AI Bible verse finder",
    indexNote: "Verses by situation, and how to check an AI's pick.",
    definition: "Yes, an AI can suggest Bible verses that fit what you describe, such as grief, a new job or fear before surgery, faster than a topic index. The risk is a misquoted verse. Use an AI that names the reference and shows the stored text, then read the verse in its chapter before you lean on it.",
    quick: "Describe what you are facing in one or two sentences, without names. Take the reference the AI gives, read the whole paragraph around it, and keep the one verse that speaks. Peace Be Still pastes every verse from a stored King James Bible.",
    bestFor: "people who want a verse for a real moment and want to be sure it is quoted right.",
    pick: PICK(`Our pick for finding a verse you can trust: Peace Be Still.`,
      `<ul>
<li>Ask where a line comes from and read the reference with the exact King James text under it.</li>
<li>Open the chapter around it: the whole Bible is free to read, and most chapters are read aloud.</li>
<li>One free chat every day, up to ${P.free} messages (ages 13 to 17: one AI answer a day). More is ${P.yearly} a year or ${P.monthly} a month. {{stores.line}}</li>
</ul>`),
    sections: [
      ["Verses an AI might offer, by situation", `<table class="t"><thead><tr><th>You say</th><th>A verse that fits (KJV)</th></tr></thead><tbody>
<tr><td>“I lost my mother last month.”</td><td>${Q("PSA 34:18")} (Psalm 34:18)</td></tr>
<tr><td>“I start a new job Monday and I'm nervous.”</td><td>${Q("JOS 1:9")} (Joshua 1:9)</td></tr>
<tr><td>“Money is tight this month.”</td><td>${Q("PHI 4:19")} (Philippians 4:19)</td></tr>
<tr><td>“I'm so tired.”</td><td>${Q("MAT 11:28")} (Matthew 11:28)</td></tr>
<tr><td>“I said something I regret.”</td><td>${Q("1JO 1:9")} (1 John 1:9)</td></tr>
</tbody></table>`],
      ["Is AI Bible chat accurate?", `<p>The scripture is exact only if the app pastes it from a stored Bible. The choice of verse is the AI's judgement, so read it in context. A verse about Israel's exile, for example, is a promise to a nation in a particular moment; it can still comfort you, but read the chapter.</p>`],
      ["How to check a verse an AI gives you", `<ol>
<li>Look up the reference in a printed Bible or a site such as Bible Gateway.</li>
<li>Read five verses before and after it.</li>
<li>Ask: who is speaking, and to whom?</li>
<li>Keep the verse if it still fits.</li>
</ol>`],
      ["Where do Black people come from in the Bible?", `<p>A common search people type alongside verse finders. Genesis 10:6 lists Cush, Mizraim (Egypt) and Phut among the sons of Ham, African lands. See <a href="/questions/who-are-black-people-in-the-bible/">who are Black people in the Bible</a> for what the text does and does not say.</p>`],
      ["How Peace Be Still does it", `<p>In Peace Be Still, {{stores.short}}, you tell the chat what is going on, and it answers with a verse card: the reference, and the King James text pasted from the stored copy. Free version: one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day). Every answer is labelled as AI.</p>`],
    ],
    faq: [
      ["Can AI give me a Bible verse for my situation?", "Yes. Describe the situation and ask for one verse with its reference. Then read the verse in its chapter; the AI chooses, but you decide whether it fits."],
      ["Is it okay to use AI to find Bible verses?", "Many Christians use concordances, topic indexes and search tools; an AI is another kind of index. Treat its picks as suggestions, and keep reading scripture itself."],
      ["Should I tell an AI Bible app personal details?", "Share the situation, not names or details that identify anyone. Peace Be Still tells you before your first free chat that what you type goes to free AI providers that may learn from it."],
    ],
    sources: [bg("Psalm 34:18", "Psalm 34:18 (KJV), Bible Gateway"), bg("Joshua 1:9", "Joshua 1:9 (KJV), Bible Gateway")],
    related: ["/ai-bible/", "/christian-ai/", "/questions/bible-verses-for-anxiety/", "/free-bible-chat/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: "Bible apps", path: "/christian-ai/",
    heroNote: priceLine("en"),
    title: "Christian AI: how to tell one you can trust · Peace Be Still",
    description: "What makes a Christian AI trustworthy: exact scripture, labelled as AI, never speaking as God, crisis help and honest data use. A checklist and our pick.",
    h1: "Christian AI: six things that make one trustworthy",
    indexLabel: "Christian AI",
    indexNote: "A six-point checklist for any Christian AI app.",
    definition: "A Christian AI is an AI chat built to talk about faith, prayer and scripture from a Christian point of view. One you can trust quotes scripture exactly from a named translation, says it is AI, never speaks as God or Jesus, sends crisis messages to real help, tells you where your words go, and promises no outcomes.",
    quick: "Check six things: exact verses, an AI label on every answer, no speaking as God, crisis words routed to 988, a plain note about where your words go, and no promises of money or healing. Peace Be Still, {{stores.short}}, was built around all six.",
    bestFor: "Christians weighing an AI chat app, and pastors asked about them.",
    pick: PICK(`Our pick for a Christian AI that stays with scripture: Peace Be Still.`,
      `<ul>
<li>Scripture stays scripture: verses come from a stored King James Bible, or the Reina-Valera 1909 in Spanish.</li>
<li>Hush Harbor answers in a Black church voice, and Mi Refugio speaks Spanish.</li>
<li>No ads and no trial: a free version you can keep, then ${P.monthly} a month or ${P.yearly} a year in the US. {{stores.line}}</li>
</ul>`),
    sections: [
      ["How do I know if a Christian AI is trustworthy?", `<ol>
<li><strong>Exact scripture.</strong> Verses come from a stored Bible, with book, chapter and verse; the AI never writes them.</li>
<li><strong>Labelled as AI.</strong> Every answer says it is AI. It is not a pastor or a person.</li>
<li><strong>Never speaks as God or Jesus.</strong> It can point to what Jesus said; it never says “I am” in his name.</li>
<li><strong>Crisis help first.</strong> Words about self-harm or abuse get the 988 Lifeline and real help, not an AI reply.</li>
<li><strong>Honest about data.</strong> It tells you where your words go before you type.</li>
<li><strong>No outcome promises.</strong> No money, healing or results for prayers or payments.</li>
</ol>`],
      ["What are good Christian apps?", `<p>It depends on what you need. A reading app for the Bible itself; a guided prayer app if you like audio prayer; a sleep app for whispered scripture; a chat if you want to talk things through. Peace Be Still combines the King James Bible, Psalm Nights for sleep and a Bible chat in one app, with a free version.</p>`],
      ["What scripture says about testing what you hear", `<p>The early church was told to test teaching, not swallow it whole. That applies to an AI as much as to a person.</p>
${V("1JO 4:1")}
${V("ACT 17:11")}`],
      ["How Peace Be Still handles the six", `<ul>
<li>The AI names references; the app pastes the King James text (Reina-Valera 1909 in Spanish).</li>
<li>Every answer is labelled as AI.</li>
<li>It never speaks as God or Jesus.</li>
<li>Crisis words get a fixed reply with 988 and are not sent to the AI.</li>
<li>Before the first chat: what you type goes to free AI providers that may learn from it; leave out names.</li>
<li>No promises of outcomes, ever.</li>
</ul>`],
    ],
    faq: [
      ["Is it okay for Christians to use AI?", "Many Christians use AI as a tool, like a concordance or a search engine. Test what it says against scripture (Acts 17:11), keep praying and reading the Bible itself, and stay in your church."],
      ["Can a Christian AI replace a pastor?", "No. An AI can point you to scripture and help you put words to a prayer. It cannot know you, visit you, or carry pastoral responsibility. A good one says so."],
      ["Is Peace Be Still's chat a Christian AI?", "Yes: a Bible chat that answers with King James verses pasted word for word, labelled as AI, in a plain voice, a Black church voice (Hush Harbor), a teen voice (Young Faith) or Spanish (Mi Refugio)."],
    ],
    sources: [bg("1 John 4:1", "1 John 4:1 (KJV), Bible Gateway"), bg("Acts 17:11", "Acts 17:11 (KJV), Bible Gateway"), ["988 Suicide & Crisis Lifeline", "https://988lifeline.org/"]],
    related: ["/ai-bible/", "/ai-bible-verse/", "/bible-app-for-teens/", "/black-bible-chat/", "/bible-chat-promo-code/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: "Bible apps", path: "/bible-app-for-women/",
    title: "Bible app for women: what to look for · Peace Be Still",
    description: "A Bible app made with women in mind: the women of scripture in its stories, a morning word, whispered psalms at night, the whole KJV free, no ads.",
    h1: "A Bible app for women: what to look for, and our pick",
    indexLabel: "Bible app for women",
    indexNote: "Stories of the women of scripture, morning and night, no trial.",
    definition: "A Bible app for women is a Bible app whose stories, devotionals and voice speak to women's lives: the women of scripture told in full, a morning word to start the day, and something quiet at night. Look for exact scripture, the Bible read aloud, no ads and no trial. Our pick is Peace Be Still, {{stores.short}}.",
    quick: "Check four things: exact verses from a named translation, scripture read aloud free, stories that include the women of scripture, and honest pricing with no trial. Peace Be Still has all four, plus Hush Harbor in a Black church voice and Mi Refugio in Spanish.",
    bestFor: "women choosing a Bible app, and anyone buying one as a gift.",
    pick: PICK(`Our pick for a Bible app for women: Peace Be Still, for your morning and your night.`,
      `<ul>
<li>Morning: a daily declaration to say out loud. Night: whispered psalms, your first sleep night free and then one a week.</li>
<li>The women of scripture in its stories, Hannah to Mary Magdalene.</li>
<li>No ads, ever. ${P.yearly} a year is about 11 cents a day, or pay ${P.monthly} a month. {{stores.line}}</li>
</ul>`),
    sections: [
      ["What should a Bible app for women have?", `<ul>
<li><strong>The women of scripture, told in full.</strong> Hannah, Ruth, Esther, Abigail, Deborah, Hagar, the Shunammite woman, Mary Magdalene.</li>
<li><strong>A morning and a night.</strong> One verse to say out loud before the day starts; whispered psalms when it ends.</li>
<li><strong>The Bible read aloud,</strong> for the commute, the kitchen, the drive.</li>
<li><strong>No ads, no trial,</strong> and a price you can see before you tap.</li>
</ul>`],
      ["Women of the Bible in Peace Be Still's stories", `<table class="t"><thead><tr><th>Story</th><th>Passage</th></tr></thead><tbody>
<tr><td>Hannah's prayer</td><td>1 Samuel 1:9-20</td></tr>
<tr><td>Ruth and Naomi</td><td>Ruth 1:1-22</td></tr>
<tr><td>Esther, for such a time as this</td><td>Esther 4:1-17</td></tr>
<tr><td>Deborah under the palm tree</td><td>Judges 4:4-16</td></tr>
<tr><td>Abigail rides to meet David</td><td>1 Samuel 25:14-35</td></tr>
<tr><td>The woman who touched his hem</td><td>Mark 5:25-34</td></tr>
<tr><td>Hagar and the God who sees (Hush Harbor)</td><td>Genesis 16:1-13</td></tr>
<tr><td>The Shunammite woman: it is well (Hush Harbor)</td><td>2 Kings 4:8-37</td></tr>
</tbody></table>
${V("EST 4:14")}`],
      ["Is there a free Bible app with no ads?", `<p>Peace Be Still has no ads, free or paid, ever. Its free version holds the whole King James Bible to read, and most chapters read aloud, today's story, one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day), your first sleep night then one a week, and a daily declaration.</p>`],
      ["Which Bible app reads the Bible aloud?", `<p>Peace Be Still reads most chapters of the King James Bible aloud in the free version, and of the Reina-Valera 1909 in Spanish. Psalm Nights whisper a psalm at bedtime with a sleep timer.</p>`],
      ["Is there a Bible app with no free trial or weekly plan?", `<p>Yes: Peace Be Still has neither. $7.99 a month or $39.99 a year, cancel any time from the paid screen, and your price never rises while you stay.</p>`],
      ["Can you use a Bible chat app for free?", `<p>In Peace Be Still, yes: one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day), for good. A paid plan adds unlimited Bible chat and a chat that remembers what you are carrying (ages 18 and over). ${claimText("en")}</p>`],
    ],
    faq: [
      ["What is the best Bible app for women?", "Our pick is Peace Be Still, {{stores.short}}: the women of scripture in its stories, a morning declaration and whispered psalms at night, the whole KJV free to read, with most chapters read aloud, no ads and no trial. We make it, so weigh that."],
      ["Is there a Bible app for Black women?", "Peace Be Still's Hush Harbor · Black Bible Chat & Stories has a chat in a Black church voice and Bible stories told in a Black church voice, including Hagar and the Shunammite woman."],
      ["Is there a Bible app for women in Spanish?", "Yes. Mi Refugio · Biblia y Chat en Español is the Spanish journey in Peace Be Still today: stories and whispered audio in Spanish, with the Reina-Valera 1909."],
    ],
    sources: [bg("Esther 4:14", "Esther 4:14 (KJV), Bible Gateway"), bg("1 Samuel 1:9-20", "1 Samuel 1:9-20 (KJV), Bible Gateway")],
    related: ["/black-bible-app/", "/questions/daily-bible-declarations/", "/questions/psalms-for-sleep/", "/free-bible-chat/"],
  },
  {
    ...D, lang: "en", door: "neutral", group: "Bible apps", path: "/bible-app-for-teens/",
    title: "Bible app for teens: what parents should check · Peace Be Still",
    description: "A parent's checklist for a teen's Bible app: plain answers, exact verses, short stories, no ads, no chat under 13, and purchase approval a parent can switch on.",
    h1: "A Bible app for teens: what parents should check first",
    indexLabel: "Bible app for teens",
    indexNote: "A parent's checklist, and Young Faith for ages 13 to 17.",
    definition: "A good Bible app for a teenager gives plain answers to real questions, quotes scripture exactly, keeps stories short, has no ads, and lets parents approve purchases. Peace Be Still, {{stores.short}}, has Young Faith · Bible for Teens for ages 13 to 17, with no chat at all under 13. When a parent turns on Apple's Ask to Buy or Google Play's purchase approval in Family Link, each purchase waits for their yes.",
    quick: "Check: an age gate (no AI chat under 13), exact verses, no ads, purchases that need your approval, and a clear note about where typed words go. Young Faith has a short story, a declaration and plain answers, every verse from the King James Bible.",
    bestFor: "parents and youth pastors choosing a Bible app for 13 to 17 year olds.",
    pick: PICK(`Our pick for a teen Bible app: Peace Be Still's Young Faith, for ages 13 to 17.`,
      `<ul>
<li>Young Faith gives stories, the whole King James Bible and one AI answer a day, free.</li>
<li>Under 13 there is no chat at all.</li>
<li>No ads. Parents, the paid plan is ${P.monthly} a month or ${P.yearly} a year in the US. {{stores.line}}</li>
</ul>`),
    storeTop: "quick", // the store buttons near the top, after the quick answer
    sections: [
      ["What should parents check in a teen Bible app?", `<ol>
<li><strong>Age rules.</strong> Does it ask for a birth year? Is chat off for under-13s?</li>
<li><strong>Exact scripture.</strong> Verses from a named translation, not written by an AI.</li>
<li><strong>Ads.</strong> None is best.</li>
<li><strong>Purchases.</strong> Can a teen buy without you? If you turn on Apple's Ask to Buy or Google Play's purchase approval in Family Link, each purchase waits for your yes.</li>
<li><strong>Crisis help.</strong> Does the app show real help, such as 988, if a teen types something worrying?</li>
</ol>`],
      ["What is Young Faith · Bible for Teens?", `<p>A journey inside Peace Be Still for ages 13 to 17: a short Bible story, a declaration, and plain answers to real questions in a teen voice, every verse from the King James Bible. When a parent turns on Apple's Ask to Buy or Google Play's purchase approval in Family Link, each purchase waits for their yes. Under 13, the app has no chat at all.</p>
${V("1TI 4:12")}`],
      ["Is there a free Bible app with no ads?", `<p>Peace Be Still has no ads. Its free version includes the whole King James Bible to read, and most chapters read aloud, today's story, one chat a day of up to 5 messages (ages 13 to 17: one AI answer a day), and a daily declaration.</p>`],
      ["Which Bible app reads the Bible aloud?", `<p>Peace Be Still reads most chapters of the King James Bible aloud in the free version, which helps teens who would rather listen than read.</p>`],
      ["Is there a Bible app with no free trial or weekly plan?", `<p>Peace Be Still has neither: $7.99 a month or $39.99 a year. When a parent turns on Apple's Ask to Buy or Google Play's purchase approval in Family Link, each purchase waits for their yes.</p>`],
    ],
    faq: [
      ["What is the best Bible app for teens?", "Our pick is Peace Be Still's Young Faith, for ages 13 to 17: short stories, plain answers, exact KJV verses, no ads, and purchases that wait for a parent's yes when Ask to Buy or Family Link purchase approval is on. We make it, so weigh our pick accordingly."],
      ["Is AI Bible chat safe for teens?", "It depends on the design. Look for an age gate, an AI label on every answer, crisis words routed to 988, and a plain note about where typed words go. Peace Be Still has no chat under 13."],
      ["What Bible verse is good for teenagers?", `1 Timothy 4:12 is a favourite: ${Q("1TI 4:12")}`],
    ],
    sources: [["Apple Support: Use Ask to Buy", "https://support.apple.com/en-us/105055"], bg("1 Timothy 4:12", "1 Timothy 4:12 (KJV), Bible Gateway")],
    related: ["/christian-ai/", "/questions/bedtime-bible-stories/", "/questions/daily-bible-declarations/", "/free-bible-chat/"],
  },
];
function KJVSRC() { return ["King James Version, eBible.org", "https://ebible.org/find/details.php?id=eng-kjv"]; }
