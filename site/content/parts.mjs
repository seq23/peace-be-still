// Shared page parts: header, footer and the one action (the store call to action; no waitlist).
export const BASE = "https://peacebestillapp.com";

import { readFileSync } from "node:fs";
import { appStoreHref, goHref } from "./store-links.mjs";
import { askLine } from "./ask.mjs";

// THE store call to action (owner 18 Nov 2026: no waitlist). Every page renders it through this one
// function, between <!-- cta:start --> and <!-- cta:end -->. Per store, from site/config/store.json:
// null -> "coming soon" text (never a date, never "available now"); a URL -> that store's official
// badge (Apple and Google marketing artwork, unaltered) linking to our own /api/go/app-store or /api/go/google-play,
// which counts the tap (scorecard row pbs-social) and redirects to the tagged listing (src/app.js).
export function storeConfig() {
  return JSON.parse(readFileSync(new URL("../config/store.json", import.meta.url), "utf8"));
}
/** The Organization's sameAs: entity.json's profiles plus each live store listing from store.json
 *  (the one place the listing URLs are written), so a store going live joins sameAs with no second copy.
 *  Read by every page's JSON-LD and by scripts/entity-watch.mjs. */
export function orgSameAs(store = storeConfig()) {
  const entity = JSON.parse(readFileSync(new URL("../../entity.json", import.meta.url), "utf8"));
  return [...new Set([...(entity.sameAs || []), store.app_store_url, store.play_url].filter(Boolean))];
}
// THE launch state in words. Every sentence on the site that says where the app can be had is a
// {{stores.<form>}} token, filled at build time by fillStores() from store.json, so `npm run store:set`
// (which rebuilds every page) is the only switch: no copy hunt when a store goes live. Forms:
// tag (after "Peace Be Still, …," or "a phone app …"), short (the brief version), line (a sentence),
// out (the answer to "Is Peace Be Still out yet?"), heroB/heroS (the home hero note), ld (JSON-LD),
// title (the English home <title> ending), eyebrow (the home hero's small name line).
// No form ever names a date (repo rule: no launch date). Plain text only: tokens also land in JSON-LD.
export const storeState = (store = storeConfig()) => (store.app_store_url && store.play_url ? "both" : store.app_store_url ? "ios" : store.play_url ? "play" : "soon");
const STORE_WORDS = {
  en: {
    soon: { tag: "coming soon to the App Store and Google Play", short: "coming soon", line: "Coming soon to the App Store and Google Play.", out: "Not yet. It is coming soon to the App Store and Google Play. There is no waitlist and no launch date to wait for.", heroB: "Coming soon to the App Store and Google Play", heroS: "No date yet. When the app is live, this page will link straight to it.", ld: "Coming soon; not yet in any app store.", title: ", Coming Soon", eyebrow: "coming soon" },
    ios: { tag: "now on the App Store and coming soon to Google Play", short: "now on the App Store", line: "Now on the App Store for iPhone. Coming soon to Google Play.", out: "Yes. It is on the App Store for iPhone: tap the App Store button on this page, or search “Peace Be Still” in the App Store. It is coming soon to Google Play. There is no waitlist.", heroB: "Now on the App Store for iPhone", heroS: "Coming soon to Google Play.", ld: "On the App Store for iPhone; coming soon to Google Play.", title: " for iPhone", eyebrow: "on the App Store" },
    play: { tag: "now on Google Play and coming soon to the App Store", short: "now on Google Play", line: "Now on Google Play for Android. Coming soon to the App Store.", out: "Yes. It is on Google Play for Android: tap the Google Play button on this page, or search “Peace Be Still” in Google Play. It is coming soon to the App Store. There is no waitlist.", heroB: "Now on Google Play for Android", heroS: "Coming soon to the App Store.", ld: "On Google Play for Android; coming soon to the App Store.", title: " for Android", eyebrow: "on Google Play" },
    both: { tag: "on the App Store and Google Play", short: "on the App Store and Google Play", line: "On the App Store and Google Play.", out: "Yes. It is on the App Store and Google Play: tap a store button on this page, or search “Peace Be Still”. There is no waitlist.", heroB: "On the App Store and Google Play", heroS: "For iPhone and Android.", ld: "On the App Store and Google Play.", title: " for iPhone and Android", eyebrow: "on the App Store and Google Play" },
  },
  es: {
    soon: { tag: "que llega muy pronto al App Store y a Google Play", short: "que llega muy pronto", line: "Llega muy pronto al App Store y a Google Play.", out: "Todavía no. Peace Be Still llega muy pronto al App Store y a Google Play. Todavía no hay fecha. Cuando la app esté disponible, esta página llevará directo a ella.", heroB: "Muy pronto en el App Store y Google Play", heroS: "Todavía no hay fecha. Cuando la app esté disponible, esta página llevará directo a ella.", ld: "Muy pronto; todavía no está en ninguna tienda de apps.", eyebrow: "muy pronto" },
    ios: { tag: "que ya está en el App Store y llega muy pronto a Google Play", short: "que ya está en el App Store", line: "Ya está en el App Store para iPhone. Llega muy pronto a Google Play.", out: "Sí. Ya está en el App Store para iPhone: toca el botón del App Store en esta página o busca “Peace Be Still” en el App Store. Llega muy pronto a Google Play. No hay lista de espera.", heroB: "Ya está en el App Store para iPhone", heroS: "Llega muy pronto a Google Play.", ld: "En el App Store para iPhone; muy pronto en Google Play.", eyebrow: "en el App Store" },
    play: { tag: "que ya está en Google Play y llega muy pronto al App Store", short: "que ya está en Google Play", line: "Ya está en Google Play para Android. Llega muy pronto al App Store.", out: "Sí. Ya está en Google Play para Android: toca el botón de Google Play en esta página o busca “Peace Be Still” en Google Play. Llega muy pronto al App Store. No hay lista de espera.", heroB: "Ya está en Google Play para Android", heroS: "Llega muy pronto al App Store.", ld: "En Google Play para Android; muy pronto en el App Store.", eyebrow: "en Google Play" },
    both: { tag: "que ya está en el App Store y en Google Play", short: "que ya está en el App Store y en Google Play", line: "Ya está en el App Store y en Google Play.", out: "Sí. Ya está en el App Store y en Google Play: toca un botón de tienda en esta página o busca “Peace Be Still”. No hay lista de espera.", heroB: "Ya está en el App Store y en Google Play", heroS: "Para iPhone y Android.", ld: "En el App Store y en Google Play.", eyebrow: "en el App Store y Google Play" },
  },
  ko: {
    soon: { line: "곧 App Store에 나와요", out: "아직이에요. 곧 나와요. 앱이 올라가면 이 페이지 아래 버튼이 바로 App Store로 연결돼요.", intro: "아직 App Store에 나오기 전이에요. 앱이 나오면 바로 아래 기능을 쓰실 수 있어요.", heroB: "곧 App Store와 Google Play에 나와요", heroS: "아직 날짜는 없어요. 앱이 나오면 이 페이지가 바로 연결해 드려요." },
    ios: { line: "지금 App Store에 있어요", out: "네. 지금 iPhone용 App Store에 있어요. 이 페이지 아래 App Store 버튼을 누르시거나 App Store에서 “Peace Be Still”을 검색해 주세요. Google Play에는 곧 나와요.", intro: "지금 iPhone용 App Store에서 받으실 수 있어요. 앱에는 아래 기능이 있어요.", heroB: "지금 iPhone용 App Store에 있어요", heroS: "Google Play에는 곧 나와요." },
    play: { line: "지금 Google Play에 있어요", out: "아직이에요. 지금은 Android용 Google Play에 있고, App Store에는 곧 나와요.", intro: "지금 Android용 Google Play에서 받으실 수 있어요. 앱에는 아래 기능이 있어요.", heroB: "지금 Android용 Google Play에 있어요", heroS: "App Store에는 곧 나와요." },
    both: { line: "App Store와 Google Play에 있어요", out: "네. App Store와 Google Play에 있어요. 이 페이지 아래 버튼을 누르시거나 “Peace Be Still”을 검색해 주세요.", intro: "App Store와 Google Play에서 받으실 수 있어요. 앱에는 아래 기능이 있어요.", heroB: "App Store와 Google Play에 있어요", heroS: "iPhone과 Android 모두 무료로 받을 수 있어요." },
  },
  "zh-Hans": {
    soon: { line: "即将上架 App Store", out: "还不能。快了。上架以后，页面下方的按钮会直接链接到 App Store。", intro: "应用还没有在 App Store 上架。上架以后，可以用的是下面这些：", heroB: "即将上架 App Store 和 Google Play", heroS: "还没有日期。上架以后，这一页会直接链接过去。" },
    ios: { line: "已在 App Store 上架", out: "可以。应用已在 iPhone 的 App Store 上架：点页面下方的 App Store 按钮，或在 App Store 搜索“Peace Be Still”。Google Play 版即将推出。", intro: "应用已在 iPhone 的 App Store 上架，可以用的是下面这些：", heroB: "已在 iPhone 的 App Store 上架", heroS: "Google Play 版即将推出。" },
    play: { line: "已在 Google Play 上架", out: "还不能。现在可以在 Android 的 Google Play 下载，App Store 版即将推出。", intro: "应用已在 Android 的 Google Play 上架，可以用的是下面这些：", heroB: "已在 Android 的 Google Play 上架", heroS: "App Store 版即将推出。" },
    both: { line: "已在 App Store 和 Google Play 上架", out: "可以。应用已在 App Store 和 Google Play 上架：点页面下方的按钮，或搜索“Peace Be Still”。", intro: "应用已在 App Store 和 Google Play 上架，可以用的是下面这些：", heroB: "已在 App Store 和 Google Play 上架", heroS: "iPhone 和 Android 都可以免费下载。" },
  },
  // Traditional Chinese (the Taiwan and Hong Kong pages, 29 Nov 2026): the same words in Traditional script.
  "zh-Hant": {
    soon: { line: "即將在 App Store 上架", out: "還不行，快了。上架以後，頁面下方的按鈕會直接連到 App Store。", intro: "還沒有在 App Store 上架。上架以後，可以用的是下面這些：", heroB: "即將在 App Store 和 Google Play 上架", heroS: "還沒有日期。上架以後，這一頁會直接連過去。" },
    ios: { line: "已在 App Store 上架", out: "可以。已在 iPhone 的 App Store 上架：點這一頁的 App Store 按鈕，或在 App Store 搜尋「Peace Be Still」。Google Play 版即將推出。", intro: "已在 iPhone 的 App Store 上架，可以用的是下面這些：", heroB: "已在 iPhone 的 App Store 上架", heroS: "Google Play 版即將推出。" },
    play: { line: "已在 Google Play 上架", out: "可以。已在 Android 的 Google Play 上架，App Store 版即將推出。", intro: "已在 Android 的 Google Play 上架，可以用的是下面這些：", heroB: "已在 Android 的 Google Play 上架", heroS: "App Store 版即將推出。" },
    both: { line: "已在 App Store 和 Google Play 上架", out: "可以。已在 App Store 和 Google Play 上架：點這一頁的按鈕，或搜尋「Peace Be Still」。", intro: "已在 App Store 和 Google Play 上架，可以用的是下面這些：", heroB: "已在 App Store 和 Google Play 上架", heroS: "iPhone 和 Android 都可以免費下載。" },
  },
};
/** The launch-state words for one language and store state (see STORE_WORDS). */
export function storeWords(lang, store = storeConfig()) {
  return STORE_WORDS[STORE_WORDS[lang] ? lang : "en"][storeState(store)];
}
/** Fills every {{stores.<form>}} token in a built page or file. A token with no words for that language
 *  is a named stop, never left on a page. */
// On a phone the table header is hidden and each cell names its own column (styles.css, td[data-label]),
// so a cell without a name reads as a bare "No trial" / "No". The first cell of a row is the row's name.
// A header's words: only the runs of text between its tags, so no "<" can ever reach the attribute.
const headerText = (inner) => [...inner.matchAll(/(?:^|>)([^<>]*)/g)].map((m) => m[1]).join("").trim().replace(/"/g, "&quot;");
export function labelTables(html) {
  return html.replace(/<table class="t[^"]*"[^>]*>[\s\S]*?<\/table>/g, (table) => {
    const head = /<thead>([\s\S]*?)<\/thead>/.exec(table);
    if (!head) return table;
    const cols = [...head[1].matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/g)].map((m) => headerText(m[1]));
    return table.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/g, (row) => {
      let i = -1;
      return row.replace(/<(td|th)\b([^>]*)>/g, (tag, name, attrs) => {
        i += 1;
        return name === "td" && i > 0 && cols[i] && !/data-(label|app)=/.test(attrs) ? `<td data-label="${cols[i]}"${attrs}>` : tag;
      });
    });
  });
}

export function fillStores(text, lang, store = storeConfig()) {
  const w = storeWords(lang, store);
  return String(text).replace(/\{\{stores\.(\w+)\}\}/g, (m, form) => {
    if (typeof w[form] !== "string") throw new Error(`NAMED STOP [NO_STORE_WORDS] ${m} has no ${lang} words`);
    return w[form];
  });
}
// The search snippet (Search Readiness b1/b2): a <title> of 30 to 65 characters and one meta description
// of 120 to 160, counted in characters (code points), in every store state, since the home and index lines
// carry a {{stores.*}} token whose words change length when a store goes live. The four states, for tests
// and the build to fill a page's words with; the URLs only need to be present.
export const SNIPPET = { title: [30, 65], description: [120, 160] };
export const STORE_STATES = { soon: { app_store_url: null, play_url: null }, ios: { app_store_url: "https://apps.apple.com/x", play_url: null }, play: { app_store_url: null, play_url: "https://play.google.com/x" }, both: { app_store_url: "https://apps.apple.com/x", play_url: "https://play.google.com/x" } };
export function snippetFindings(name, title, description) {
  const out = [];
  for (const [k, s] of [["title", title], ["description", description]]) {
    const n = [...String(s ?? "")].length, [lo, hi] = SNIPPET[k];
    if (n < lo || n > hi) out.push(`${name}: ${k} is ${n} characters (${lo}-${hi}): ${s}`);
  }
  return out;
}
// The two question indexes' snippet words (built by site/scripts/build-seed-pages.mjs).
export const INDEX_WORDS = {
  en: { title: "Bible, sleep and app questions · Peace Be Still", description: "Plain answers on whispered scripture, Psalms for sleep and Bible apps, from Peace Be Still, a phone app {{stores.tag}}." },
  es: { title: "Preguntas sobre la Biblia y el sueño · Peace Be Still", description: "Respuestas sobre Salmos para dormir, la Biblia en español para dormir y la app Peace Be Still, {{stores.tag}}." },
};
// Her ruling 21 Nov 2026: privacy leads. The approved claim, read from the app's own strings so the site
// can never say more than the app (app/src/i18n; "never used to train AI", not "not kept": see
// app/app/paid/index.tsx for the source on Google's paid-tier logging).
const appStrings = (lang) => JSON.parse(readFileSync(new URL(`../../app/src/i18n/${lang}.json`, import.meta.url), "utf8"));
// The chat and price numbers every page says, read from the app's own settings (app/src/gates for the
// daily message counts, app/src/config/products.json for the prices), so no page types a number.
export function facts() {
  const gates = readFileSync(new URL("../../app/src/gates/index.ts", import.meta.url), "utf8");
  const num = (name) => Number(gates.match(new RegExp(`${name} = (\\d+);`))[1]);
  const products = JSON.parse(readFileSync(new URL("../../app/src/config/products.json", import.meta.url), "utf8")).products;
  return { free: num("FREE_CHAT_MESSAGES"), paid: num("PAID_CHAT_MESSAGES"), monthly: `$${products.monthly.usPrice}`, yearly: `$${products.yearly.usPrice}` };
}
// The price beside the first store buttons (24 Dec 2026): on the home pages and the four search pages whose
// buttons were only at the foot, she reads what it costs before she taps.
export function priceLine(lang) {
  const { monthly, yearly } = facts();
  return lang === "es"
    ? `<p class="muted store-price">Gratis para empezar. El plan de pago cuesta ${monthly} al mes o ${yearly} al año en EE. UU., sin prueba.</p>`
    : `<p class="muted store-price">Free to start. A paid plan is ${monthly} a month or ${yearly} a year in the US, with no trial.</p>`;
}
// kind "bible": the God's Word claim ("unlimited Bible chat"); kind "any": the same claim with no faith
// words (the app's Mindset headline), for Mindset pages and the two-door home pages.
export function privacyClaim(lang, kind = "bible") {
  if (lang !== "en" && lang !== "es") return null; // no approved Korean wording yet
  const s = appStrings(lang);
  // Her yes 21 Nov 2026: on the site the claim always says it is the paid plan's ("With a paid plan: ...").
  const headline = s[kind === "any" ? "paid.chatHeadlineMindset" : "paid.chatHeadline"];
  const head = `${PLAN_PREFIX[lang]}: ${headline.replace(/^./, (ch) => ch.toLowerCase())}`;
  return { head, promise: s["paid.noTraining"], small: s["paid.fairUse"].replace("%{count}", facts().paid) };
}
const PLAN_PREFIX = { en: "With a paid plan", es: "Con un plan de pago" };
/** Which claim a page carries: Mindset pages and the two-door home pages say it with no faith words. */
const BOTH_DOORS = new Set(["index.html", "es/index.html"]);
// The country landing pages (/kr/, /tw/, /hk/, /sg/ and their /en/ twins) carry both doors, as the home pages do.
export const COUNTRY_PAGE = /^(?:kr|tw|hk|sg)\/(?:en\/)?(?:index\.html)?$/;
export function claimKind(page = "", door = "neutral") {
  const p = String(page).replace(/^\/+/, "");
  return door === "mindset" || BOTH_DOORS.has(p) || COUNTRY_PAGE.test(p) ? "any" : "bible";
}
/** The claim as the page lead (home hero, the Bible chat pages, the Mindset hub). */
export function claimHtml(lang, kind = "bible") {
  const c = privacyClaim(lang, kind);
  return c ? `<p class="claim">${claimBody(c)}</p>` : "";
}
/** The claim as plain words, for answers and tables written in content files (never typed out by hand). */
export function claimText(lang, kind = "bible") {
  const c = privacyClaim(lang, kind);
  return `${c.head}. ${c.small} ${c.promise}`;
}
const claimBody = (c) => `<b>${c.head}.</b> <small>${c.small}</small> ${c.promise}`;
/** The same claim in the store CTA box, beside the buttons. */
export function ctaClaimHtml(lang, kind = "bible") {
  const c = privacyClaim(lang, kind);
  return c ? `\n    <p class="cta-privacy">${claimBody(c)}</p>` : "";
}
// Which page sent a buyer: the page's path as a campaign name on each store link (Apple App Analytics
// reads ct, with pt = her provider token from App Store Connect once store.json has it; Google Play
// reads the referrer's utm fields).
/** The top ask's campaign name: a prefix, so it is counted apart from the end block's. Apple's campaign token is
 *  40 bytes (StoreKit AdCampaignIdentifier / campaignToken docs), so a long page path keeps its start and a short
 *  hash of the whole path (two long paths never share a name). */
export const topSource = (source) => {
  if (!source) return "";
  const name = `top-${source}`;
  if (name.length <= 40) return name;
  let h = 0;
  for (const ch of source) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `${name.slice(0, 33)}-${h.toString(36).padStart(6, "0").slice(-6)}`;
};
export function sourceOf(relPath) {
  const p = String(relPath).replace(/^\/+/, "").replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, "").replace(/\/+$/, "");
  return (p || "home").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
}
const CTA = {
  en: {
    soonH: "Look for Peace Be Still in the App Store and Google Play",
    liveH: "Get Peace Be Still",
    p: "Free to download, with a free version that stays free. No ads, no trial.",
    iosSoon: "App Store: coming soon",
    playSoon: "Google Play: coming soon",
    iosAlt: "Download on the App Store",
    playAlt: "Get it on Google Play",
  },
  es: {
    soonH: "Busca Peace Be Still en el App Store y Google Play",
    liveH: "Descarga Peace Be Still",
    p: "Gratis para descargar, con un camino gratis que siempre es gratis. Sin anuncios, sin prueba.",
    iosSoon: "App Store: muy pronto",
    playSoon: "Google Play: muy pronto",
    iosAlt: "Descárgalo en el App Store",
    playAlt: "Disponible en Google Play",
  },
  // Korean pages: since 1.0.1 (App Store and Google Play, 29 Nov 2026) the screens follow the phone's language,
  // and the CTA says so where people decide to download.
  ko: {
    soonH: "App Store와 Google Play에서 Peace Be Still을 찾아 주세요",
    liveH: "Peace Be Still 받기",
    p: "무료로 내려받을 수 있고, 무료로 쓰는 부분은 계속 무료예요. 광고도, 자동 결제로 넘어가는 무료 체험도 없어요. App Store와 Google Play의 최신 버전은 휴대폰 언어가 한국어이면 화면도 한국어로 나와요.",
    iosSoon: "곧 App Store에 나와요",
    playSoon: "곧 Google Play에 나와요",
    iosAlt: "App Store에서 다운로드",
    playAlt: "Google Play에서 받기",
  },
  // Chinese pages (Simplified, 22 Nov 2026): the same honest line as the Korean CTA.
  "zh-Hans": {
    soonH: "请在 App Store 和 Google Play 搜索 Peace Be Still",
    liveH: "下载 Peace Be Still",
    p: "免费下载，免费的部分一直免费。没有广告，也没有到期自动扣费的免费试用。App Store 和 Google Play 上的最新版本，手机语言设为中文时，界面也是中文。",
    iosSoon: "即将上架 App Store",
    playSoon: "即将上架 Google Play",
    iosAlt: "在 App Store 下载",
    playAlt: "在 Google Play 下载",
  },
  // Traditional Chinese (the Taiwan and Hong Kong pages, 29 Nov 2026).
  "zh-Hant": {
    soonH: "請在 App Store 和 Google Play 搜尋 Peace Be Still",
    liveH: "下載 Peace Be Still",
    p: "免費下載，免費的部分一直免費。沒有廣告，也沒有到期自動扣款的免費試用。App Store 和 Google Play 上的最新版本，手機語言設為中文時，介面也是中文。",
    iosSoon: "即將在 App Store 上架",
    playSoon: "即將在 Google Play 上架",
    iosAlt: "從 App Store 下載",
    playAlt: "在 Google Play 下載",
  },
};
// The page languages the site renders: English, Spanish and (landing + question pages only) Korean and
// Simplified Chinese.
export const LANGS = ["en", "es", "ko", "zh-Hans"];
// Every language a page can be written in: LANGS plus Traditional Chinese, which only the Taiwan and Hong Kong
// landing pages use so far (site/content/countries.mjs; no Traditional question pages yet).
export const PAGE_LANGS = [...LANGS, "zh-Hant"];
// Apple's official "Download on the App Store" badge in the page's language (Apple Marketing Tools,
// unaltered black badges: US-UK English, es-MX, zh-Hans (zh-cn), zh-Hant (zh-tw, the same artwork as zh-hk) and ko-KR).
// [file, width at 40 px tall] (each badge's own viewBox; the localized artwork is not all the same width).
const APP_STORE_BADGE = { en: ["/brand/stores/app-store-en.svg", 120], es: ["/brand/stores/app-store-es.svg", 120], ko: ["/brand/stores/app-store-ko.svg", 130], "zh-Hans": ["/brand/stores/app-store-zh-hans.svg", 109], "zh-Hant": ["/brand/stores/app-store-zh-hant.svg", 109] };
// A region-tagged page (the country pages: "ko-KR", "zh-Hant-TW", "en-SG") takes its language's words.
export const langOf = (html) => {
  const l = (String(html).match(/<html lang="([\w-]+)"/) || [])[1] || "";
  return PAGE_LANGS.find((x) => l === x || l.startsWith(`${x}-`)) || "en";
};
// The store links themselves (listing URL, tags, custom product pages, the /api/go/ redirect) live in
// store-links.mjs, shared with the Worker. appStoreHref is re-exported for the existing callers.
export { appStoreHref };

// The badges (or "coming soon" lines), one per store, shared by the CTA box and the home hero.
// liveOnly (the home hero): only the stores that are live; the hero note already names the other.
function storeListHtml(t, lang, store, source, page, door, liveOnly = false, sf = "") {
  const [badge, bw] = APP_STORE_BADGE[lang] || APP_STORE_BADGE.en;
  const ios = store.app_store_url
    ? `<a class="store-badge" href="${goHref("ios", store, source, page, door, sf)}"><img src="${badge}" alt="${t.iosAlt}" width="${bw}" height="40"></a>`
    : liveOnly ? "" : `<span class="store-soon">${t.iosSoon}</span>`;
  const play = store.play_url
    ? `<a class="store-badge" href="${goHref("play", store, source, page, door, sf)}"><img src="/brand/stores/google-play-${lang === "es" ? "es" : "en"}.png" alt="${t.playAlt}" width="135" height="52"></a>`
    : liveOnly ? "" : `<span class="store-soon">${t.playSoon}</span>`;
  return `<ul class="stores">
${[ios, play].filter(Boolean).map((x) => `      <li>${x}</li>`).join("\n")}
    </ul>`;
}
// sf: the page's storefront (store-links.mjs STOREFRONTS; the country pages), so its badges open that country's store.
export function storeCtaHtml(lang, store = storeConfig(), source = "", page = "", door = "neutral", sf = "") {
  const t = CTA[PAGE_LANGS.includes(lang) ? lang : "en"];
  const h = store.app_store_url || store.play_url ? t.liveH : t.soonH;
  const line = store.app_store_url || store.play_url ? askLine(lang, page, door) : null;
  return `<!-- cta:start --><section class="wrap" id="get-the-app" aria-labelledby="cta-h">
  <div class="card cta-card">
    <h2 id="cta-h">${h}</h2>${line ? `
    <p><strong>${line}</strong></p>` : ""}
    <p>${t.p}</p>${ctaClaimHtml(lang, claimKind(page, door))}
    ${storeListHtml(t, lang, store, source, page, door, false, sf)}
  </div>
</section><!-- cta:end -->`;
}
// The two sentences that go with every unlimited claim (her ruling 24 Nov 2026), in the app's own words.
const paidSmallPrint = (lang) => { const c = privacyClaim(lang); return `${c.promise} ${c.small}`; };
// The strong sign-up blocks of the cancel, promo code and free Bible chat pages (panel 22 Dec 2026), top,
// middle and end. Like the store CTA, only apply-cta.mjs writes them, between their markers, so their badges
// and counts follow store.json and the app. With no store live there is nothing to sell: the block is empty.
const SIGNUP = {
  en: {
    age: "Ages 13 to 17: one AI answer a day.",
    top: () => ({ h: "Done paying by the week? Chat free tonight.", p: `Up to ${facts().free} free messages every day. No trial, no weekly plan, no card to start. The chat is in the iPhone and Android app, not on this website.`, b: "Get the free chat app" }),
    // The Stella pages (content/stella.mjs): a Mindset block, with no faith words and no other app's price.
    stellaplus: () => ({ h: "Try it tonight, free.", p: "Download Peace Be Still and hear your first Imagination Night. No card, no trial to cancel." }),
    stella: () => ({ h: "Start tonight, free.", p: "A line to say out loud each morning, a private journal and one whispered night a week. Nothing billed by the week, and no card to start." }),
    // The other promo code pages (content/rival-promo.mjs): the card under the table and the one after ours.
    hallowplus: () => ({ h: "Start free tonight.", p: `A private journal, today&rsquo;s Bible story, the whole King James Bible and up to ${facts().free} chat messages a day. No card.` }),
    hallow: () => ({ h: "Try it before the next renewal date.", p: "Get Peace Be Still on your phone and see whether it is enough for you. Nothing to type in and nothing to remember to cancel." }),
    nocode: () => ({ h: "No code. No trial. Just start.", p: `Up to ${facts().free} free messages every day. No trial, no weekly plan, no card to start. The chat is in the iPhone and Android app, not on this website.`, b: "Get the free chat app" }),
    middle: () => ({ h: "Hear the Bible in a Black church voice.", p: "Your first three Hush Harbor videos are free. So are today&rsquo;s story and the whole King James Bible.", b: "Get the app to watch free" }),
    end: () => ({ h: "Keep your $4.99 this week.", p: `Start free and stay free. Want unlimited Bible chat? ${facts().monthly} a month or ${facts().yearly} a year, price shown before you tap.`, small: paidSmallPrint("en"), b: "Get Peace Be Still free" }),
  },
  // The Spanish cancel draft: store badges only (the /open/ page it would point to is the English one).
  es: {
    age: "De 13 a 17 a\u00f1os: una respuesta de la IA al d\u00eda.",
    top: () => ({ h: "\u00bfYa basta de pagar por semana? Chatea gratis esta noche.", p: `Hasta ${facts().free} mensajes gratis cada d\u00eda (de 13 a 17 a\u00f1os: una respuesta de la IA al d\u00eda). Sin prueba, sin plan semanal, sin tarjeta para empezar.` }),
    middle: () => ({ h: "Escucha la Biblia en espa\u00f1ol.", p: "La historia de hoy y la Biblia completa son gratis." }),
    end: () => ({ h: "Qu\u00e9date con tus $4.99 esta semana.", p: `Empieza gratis y sigue gratis. \u00bfQuieres chat b\u00edblico sin l\u00edmite? ${facts().monthly} al mes o ${facts().yearly} al a\u00f1o, con el precio a la vista antes de tocar.`, small: paidSmallPrint("es") }),
  },
};
export function signupHtml(kind, lang, store = storeConfig(), source = "", page = "", door = "neutral") {
  const l = lang === "es" ? "es" : "en", make = SIGNUP[l][kind];
  if (!make) throw new Error(`unknown sign-up block "${kind}" on ${page || "a page"}`);
  if (!store.app_store_url && !store.play_url) return `<!-- signup:start ${kind} --><!-- signup:end -->`;
  const c = make(), id = `signup-${kind}`;
  return `<!-- signup:start ${kind} --><aside class="card cta-card signup" id="${id}" aria-labelledby="${id}-h">
<h2 id="${id}-h">${c.h}</h2>
<p>${c.p}</p>${c.small ? `\n<p class="fine">${c.small}</p>` : ""}
${c.b ? `<p><a class="btn" href="/open/hush-harbor?ct=${source}">${c.b}</a></p>\n` : ""}${storeListHtml(CTA[l], l, store, source, page, door)}
<p class="fine">${SIGNUP[l].age}</p>
</aside><!-- signup:end -->`;
}
/** The home hero note (between <!-- hero-cta:start --> and <!-- hero-cta:end -->): before launch, the
 *  "coming soon" note; once a store is live, the same note with that store's badge, so the download sits
 *  above the fold. */
export function storeHeroHtml(lang, store = storeConfig(), source = "", page = "", door = "neutral", sf = "") {
  const t = CTA[PAGE_LANGS.includes(lang) ? lang : "en"], w = storeWords(lang, store);
  const live = Boolean(store.app_store_url || store.play_url);
  // A topic page says what this reader gets; a home or hub page says where the app is (content/ask.mjs).
  // The top ask carries its own campaign name (topSource), so it is counted apart from the end block.
  const line = live ? askLine(lang, page, door) : null;
  return `<!-- hero-cta:start --><div class="soon${live ? " live" : ""}" role="note">
        <img src="/brand/pbs-mark-dark.svg" alt="" aria-hidden="true" width="44" height="44">
        <p><b>${line || w.heroB}</b><span>${line ? w.heroB : w.heroS}</span></p>${live ? `
        ${storeListHtml(t, lang, store, topSource(source), page, door, true, sf)}` : ""}
      </div><!-- hero-cta:end -->`;
}

// The landing-only languages (a landing page and its question pages, no app screens yet): the words of
// their header and footer. Their footers link the Korean or Simplified Chinese privacy policy (built from
// legal/ko, legal/zh; asked for 24 Dec 2026) and the English terms, about and help pages, marked as English.
const LOCAL = {
  ko: { home: "/ko/", skip: "본문으로 건너뛰기", brand: "Peace Be Still, 한국어 첫 페이지", foot: (d) => `Peace Be Still · Spry Labs가 만든 앱 · ${d} 업데이트`, nav: "바닥글", homeName: "새벽기도",
    legal: [["/about", "소개 (영문)"], ["/ko/privacy/", "개인정보 처리방침", "ko"], ["/terms", "이용약관 (영문)"], ["/support", "도움말 (영문)"]] },
  "zh-Hans": { home: "/zh/", skip: "跳到正文", brand: "Peace Be Still 中文首页", foot: (d) => `Peace Be Still · Spry Labs 出品的应用 · ${d}更新`, nav: "页脚", homeName: "中文首页",
    legal: [["/about", "关于我们（英文）"], ["/zh/privacy/", "隐私政策", "zh-Hans"], ["/terms", "使用条款（英文）"], ["/support", "帮助（英文）"]] },
  // No Traditional landing of its own yet: the brand goes to the two-door home and the footer has no home link.
  "zh-Hant": { home: null, skip: "跳到正文", brand: "Peace Be Still", foot: (d) => `Peace Be Still · Spry Labs 出品的應用程式 · ${d}更新`, nav: "頁尾",
    legal: [["/about", "關於我們（英文）"], ["/zh/privacy/", "隱私權政策（簡體中文）", "zh-Hans"], ["/terms", "使用條款（英文）"], ["/support", "說明（英文）"]] },
};
export const isLocal = (lang) => Boolean(LOCAL[lang]);

// door "mindset" on a Korean or Chinese page: the brand goes to the two-door home, never the faith landing.
// alt ([href, hreflang, label]): the language link, when the page's twin is not the default one (the country pages).
export function headerHtml(lang, altPath, door = "neutral", alt = null) {
  const loc = LOCAL[lang];
  const altLink = alt && `<a class="lang" href="${alt[0]}" hreflang="${alt[1]}" lang="${alt[1]}">${alt[2]}&nbsp;›</a>`;
  if (loc) return `<a class="skip" href="#main">${loc.skip}</a>
<header class="wrap site-head">
  <a class="brand" href="${door === "mindset" || !loc.home ? "/" : loc.home}" aria-label="${door === "mindset" || !loc.home ? "Peace Be Still" : loc.brand}">
    <picture>
      <source srcset="/brand/pbs-wordmark-dark.svg" media="(prefers-color-scheme: dark)">
      <img src="/brand/pbs-wordmark-light.svg" alt="Peace Be Still" width="225" height="36">
    </picture>
  </a>
  ${altLink || `<a class="lang" href="${altPath || "/"}" hreflang="en" lang="en">English ›</a>`}
</header>`;
  const es = lang === "es";
  const altEs = altPath || (es ? "/" : "/es/");
  return `<a class="skip" href="#main">${es ? "Ir al contenido" : "Skip to the page"}</a>
<header class="wrap site-head">
  <a class="brand" href="${es ? "/es/" : "/"}" aria-label="${es ? "Peace Be Still, inicio" : "Peace Be Still, home"}">
    <picture>
      <source srcset="/brand/pbs-wordmark-dark.svg" media="(prefers-color-scheme: dark)">
      <img src="/brand/pbs-wordmark-light.svg" alt="Peace Be Still" width="225" height="36">
    </picture>
  </a>
  ${altLink || `<a class="lang" href="${altEs}" hreflang="${es ? "en" : "es"}" lang="${es ? "en" : "es"}">${es ? "English ›" : "Español ›"}</a>`}
</header>`;
}

// A page's "updated" date (ISO "2026-11-21", or the old "18 Nov 2026" text) as each language writes it.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function updatedText(updated, lang) {
  let y, m, d;
  const iso = String(updated).match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
  else { const t = String(updated).match(/^(\d{1,2}) (\w{3}) (\d{4})$/); if (!t || !MONTHS.includes(t[2])) throw new Error(`NAMED STOP [BAD_UPDATED_DATE] ${updated}`); [y, m, d] = [+t[3], MONTHS.indexOf(t[2]) + 1, +t[1]]; }
  if (lang === "ko") return `${y}년 ${m}월 ${d}일`;
  if (lang === "zh-Hans" || lang === "zh-Hant") return `${y}年${m}月${d}日`;
  const txt = `${d} ${MONTHS[m - 1]} ${y}`;
  return lang === "es" ? txt.replace(/ (\w{3}) /, (x, mo) => ` ${{ Jan: "ene", Apr: "abr", Aug: "ago", Dec: "dic" }[mo] ?? mo.toLowerCase()} `) : txt;
}

// updated: the page's own updated date (default: the static pages' 18 Nov 2026).
// door "mindset": the two faith landing links are left out; door "faith": the Mindset hub link is left
// out (the doors never link each other). Every other page links the Mindset hub.
// Legal safety text (disclose-sweep, 11 Dec 2026, Constance): every page's footer says chat is AI and not a professional,
// with the US crisis line. The Mindset door never names a pastor. Pinned word for word in site/test/footer-care.test.mjs.
export const CARE_LINE = {
  en: { faith: "Chat answers are AI, not a pastor, therapist or doctor. In a crisis in the US, call or text 988.", mindset: "Chat answers are AI, not a therapist or doctor. In a crisis in the US, call or text 988." },
  es: { faith: "Las respuestas del chat son de IA, no de un pastor, terapeuta o médico. En una crisis en EE. UU., llama o escribe al 988.", mindset: "Las respuestas del chat son de IA, no de un terapeuta o médico. En una crisis en EE. UU., llama o escribe al 988." },
  ko: { faith: "채팅 답은 AI가 써요. 목사님이나 치료사, 의사가 아니에요. 미국에서 위기 상황이면 988에 전화하거나 문자하세요.", mindset: "채팅 답은 AI가 써요. 치료사나 의사가 아니에요. 미국에서 위기 상황이면 988에 전화하거나 문자하세요." },
  "zh-Hans": { faith: "聊天回答由 AI 撰写，不是牧师、心理治疗师或医生。在美国如遇危机，请拨打或发短信至 988。", mindset: "聊天回答由 AI 撰写，不是心理治疗师或医生。在美国如遇危机，请拨打或发短信至 988。" },
  "zh-Hant": { faith: "聊天回答由 AI 撰寫，不是牧師、心理治療師或醫生。在美國如遇危機，請撥打或發簡訊至 988。", mindset: "聊天回答由 AI 撰寫，不是心理治療師或醫生。在美國如遇危機，請撥打或發簡訊至 988。" },
};
export function careLineHtml(lang, door = "neutral") {
  const set = CARE_LINE[lang] || CARE_LINE.en;
  return `    <p class="care">${set[door === "mindset" ? "mindset" : "faith"]}</p>
`;
}

// noMindset: a neutral page that is about the Bible chat only, so it carries no link to the Mindset door.
// Our pages about other apps, linked from the footer of every English page of the same door: Search Console showed
// "Referring page: none detected" for the promo pages (28 Dec 2026), so Google had only the sitemap to go on.
// rivals = false: the crisis, privacy, terms and disclaimer pages and the country pages sell nothing, so they carry none.
const RIVAL_LINKS = [
  ["faith", "/bible-chat-promo-code/", "Bible Chat promo code"],
  ["faith", "/bible-chat-alternative/", "Bible Chat alternative"],
  ["mindset", "/stella-promo-code/", "Stella promo code"],
  ["mindset", "/compare/manifestation-apps/", "Affirmation apps compared"],
];
const rivalLinks = (door) => RIVAL_LINKS.filter(([d]) => door === "neutral" || d === door)
  .map(([, href, name]) => `      <a href="${href}">${name}</a>\n`).join("");

export function footerHtml(lang, updated = "18 Nov 2026", door = "neutral", noMindset = false, rivals = true) {
  const loc = LOCAL[lang];
  if (loc) return `<footer class="site-foot">
  <div class="wrap">
    <span>${loc.foot(updatedText(updated, lang))}</span>
    <nav aria-label="${loc.nav}">
${door === "mindset" || !loc.home ? "" : `      <a href="${loc.home}">${loc.homeName}</a>
`}${loc.legal.map(([h, n, l = "en"]) => `      <a href="${h}" hreflang="${l}">${n}</a>`).join("\n")}
      <a href="/" hreflang="en" lang="en">English</a>
    </nav>
${careLineHtml(lang, door)}  </div>
</footer>`;
  const es = lang === "es";
  const upd = es ? ` · Actualizado el ${updatedText(updated, "es")}` : ` · Updated ${updatedText(updated, "en")}`;
  return es
    ? `<footer class="site-foot">
  <div class="wrap">
    <span>Peace Be Still · una app de Spry Labs${upd}</span>
    <nav aria-label="Pie de página">
      <a href="/es/preguntas/">Preguntas</a>
${door === "faith" || noMindset ? "" : `      <a href="/es/mentalidad/">Mentalidad</a>
`}      <a href="/about">Acerca de</a>
      <a href="/es/privacidad">Privacidad</a>
      <a href="/es/terminos">Términos</a>
      <a href="/es/aviso">Aviso</a>
      <a href="/es/crisis">Protocolo de crisis</a>
      <a href="/es/soporte">Ayuda</a>
${door === "mindset" ? "" : `      <a href="/ko/" hreflang="ko" lang="ko">한국어</a>
      <a href="/zh/" hreflang="zh-Hans" lang="zh-Hans">中文</a>
`}      <a href="/" hreflang="en" lang="en">English</a>
    </nav>
${careLineHtml(lang, door)}  </div>
</footer>`
    : `<footer class="site-foot">
  <div class="wrap">
    <span>Peace Be Still · a Spry Labs app${upd}</span>
    <nav aria-label="Footer">
      <a href="/questions/">Questions</a>
${door === "faith" ? "" : `      <a href="/mindset/">Mindset</a>
`}      <a href="/about">About</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="/disclaimer">Disclaimer</a>
      <a href="/crisis">Crisis protocol</a>
      <a href="/support">Support</a>
${door === "mindset" ? "" : `      <a href="/prayer-points/">Prayer points &amp; vigils</a>
      <a href="/ko/" hreflang="ko" lang="ko">한국어 · 새벽기도</a>
      <a href="/zh/" hreflang="zh-Hans" lang="zh-Hans">中文 · 睡前祷告</a>
`}${rivals ? rivalLinks(door) : ""}      <a href="/es/" hreflang="es" lang="es">Español</a>
    </nav>
${careLineHtml(lang, door)}  </div>
</footer>`;
}
