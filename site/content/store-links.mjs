// The store links, in one place, with no file reads: imported by the page builder (parts.mjs) and by the
// Worker (src/app.js), so the tagged listing URL has ONE definition, built only from site/config/store.json.
// A page's badge links to our own /api/go/app-store or /api/go/google-play (goHref); the Worker counts the tap
// (scorecard row pbs-social, social_store_visits_28d) and redirects to the real listing (storeTarget),
// with Apple's pt/ct/mt=8 and Google Play's referrer= tags exactly as the badge used to carry them.

export const GO = { ios: "/api/go/app-store", play: "/api/go/google-play" };

// The country landing pages (site/content/countries.mjs, her ask 29 Nov 2026): each opens its own country's
// store, in the page's language. A storefront key (sf) is "<country>-<page language>"; the App Store link swaps
// the storefront in the listing path (apps.apple.com/kr/...), Google Play adds hl (the store's language) and gl
// (the country). Only these keys exist: an sf typed into a request that is not one of them is dropped.
export const STOREFRONTS = {
  "kr-en": { cc: "kr", hl: "en", gl: "KR" }, "kr-ko": { cc: "kr", hl: "ko", gl: "KR" },
  "tw-en": { cc: "tw", hl: "en", gl: "TW" }, "tw-zh": { cc: "tw", hl: "zh-TW", gl: "TW" },
  "hk-en": { cc: "hk", hl: "en", gl: "HK" }, "hk-zh": { cc: "hk", hl: "zh-HK", gl: "HK" },
  "sg-en": { cc: "sg", hl: "en", gl: "SG" }, "sg-zh": { cc: "sg", hl: "zh-CN", gl: "SG" },
};
const sfOf = (sf) => (Object.hasOwn(STOREFRONTS, sf) ? STOREFRONTS[sf] : null);
/** The listing URL in a storefront: the App Store's country path segment, or Google Play's hl and gl. */
function inStorefront(url, kind, sf) {
  const f = sfOf(sf);
  if (!f) return url;
  if (kind === "ios") return url.replace(/^(https:\/\/apps\.apple\.com\/)[a-z]{2}\//, `$1${f.cc}/`);
  return `${url}${url.includes("?") ? "&" : "?"}hl=${f.hl}&gl=${f.gl}`;
}

/** The tags our Facebook Pages' links carry (?ct= on the page they open). Exact values only: anything else is ignored. */
export const PAGE_TAGS = ["fb-peace-be-still", "fb-hush-harbor", "fb-mi-refugio", "fb-imagination-nights", "fb-saebyeok"];

/** The listing URL with its campaign tags (Apple App Analytics reads pt + ct; Play reads the referrer's utm fields).
 *  A Facebook Page's tag (page) is the campaign when there is one; Play keeps the site page's own campaign as
 *  utm_content (Apple's link has room for one name only). */
export function tagged(url, store, kind, source, page = "") {
  const campaign = page || source;
  if (!campaign) return url;
  const sep = url.includes("?") ? "&" : "?";
  if (kind === "ios") return `${url}${sep}${store.app_store_pt ? `pt=${encodeURIComponent(store.app_store_pt)}&` : ""}ct=${campaign}&mt=8`;
  return `${url}${sep}referrer=${encodeURIComponent(`utm_source=peacebestillapp.com&utm_medium=site&utm_campaign=${campaign}${page && source ? `&utm_content=${source}` : ""}`)}`;
}

const pagePath = (page) => String(page).replace(/^\/+/, "").replace(/(?:^|\/)index\.html$/, (m) => (m.startsWith("/") ? "/" : ""));

/** The App Store custom page (ppid) a page's badge opens. None for a page in store.json app_store_default_pages: that
 *  page opens the normal app page (the reason is in store.json). */
const appStorePpid = (store, page, door) => ((store.app_store_default_pages || []).includes(pagePath(page)) ? undefined : customPage(store, page, door)?.ppid);

/** The custom product page a page opens (store.json custom_pages: an exact path first, then the page's
 *  door, then the longest folder prefix), or null for the default product page. */
export function customPage(store, page = "", door = "neutral") {
  const path = pagePath(page);
  const pages = store.custom_pages || [];
  const exact = pages.find((c) => [...(c.paths || []), ...(c.waiting_on_pr85 || [])].includes(path));
  const byDoor = exact ? null : pages.find((c) => (c.doors || []).includes(door));
  const prefix = exact || byDoor ? null : pages.flatMap((c) => (c.prefixes || []).map((pre) => ({ pre, c }))).filter((x) => path.startsWith(x.pre)).sort((x, y) => y.pre.length - x.pre.length)[0]?.c;
  return exact || byDoor || prefix || null;
}

const withParam = (name) => (url, value) => (value ? `${url}${url.includes("?") ? "&" : "?"}${name}=${value}` : url);
const withPpid = withParam("ppid");
/** Google Play's custom store listing for the page (store.json custom_pages[].play_listing: the listing's unique-URL
 *  parameter, Play Console > Store listings), opened by &listing= on the default listing URL. */
const withListing = withParam("listing");

/** The App Store link for a page (its path under site/public), before the ct= tag; null while the App Store has no URL. */
export function appStoreHref(store, page = "", door = "neutral") {
  if (!store.app_store_url) return null;
  return withPpid(store.app_store_url, appStorePpid(store, page, door));
}

/** The Google Play link for a page, before the referrer tag: its custom store listing when it has one; null while Play has no URL. */
export function playHref(store, page = "", door = "neutral") {
  if (!store.play_url) return null;
  return withListing(store.play_url, customPage(store, page, door)?.play_listing);
}

/** The exact listing a page's badge leads to (what /api/go/ redirects that badge to). */
export function listingHref(kind, store, source = "", page = "", door = "neutral", sf = "") {
  const base = kind === "ios" ? appStoreHref(store, page, door) : playHref(store, page, door);
  return base ? tagged(inStorefront(base, kind, sf), store, kind, source) : null;
}

/** The same-origin href a page's badge carries: /api/go/<store> with the page's campaign and its custom page:
 *  the App Store's custom product page (ppid) or Google Play's custom store listing (listing), HTML-escaped. */
export function goHref(kind, store, source = "", page = "", door = "neutral", sf = "") {
  const q = new URLSearchParams();
  if (source) q.set("ct", source);
  if (sfOf(sf)) q.set("sf", sf);
  const custom = customPage(store, page, door);
  const ppid = kind === "ios" ? appStorePpid(store, page, door) : undefined;
  if (ppid) q.set("ppid", ppid);
  if (kind === "play" && custom?.play_listing) q.set("listing", custom.play_listing);
  const s = q.toString();
  return `${GO[kind]}${s ? `?${s.replace(/&/g, "&amp;")}` : ""}`;
}

/** Where /api/go/<store> sends a person: the store listing built only from store.json, with the campaign
 *  and custom page kept only when they are ours (a ct that is not one of our pages' campaign names in
 *  site/config/campaigns.json, or a ppid or Play listing not in store.json, is dropped: nothing typed into
 *  the request ever reaches the redirect target; an sf that is not a STOREFRONTS key opens the default storefront).
 *  null while that store has no URL. */
export function storeTarget(kind, store, { ct = "", ppid = "", listing = "", sf = "", page = "" } = {}, campaigns = []) {
  const base = kind === "ios" ? store.app_store_url : kind === "play" ? store.play_url : null;
  if (!base) return null;
  const source = ct && campaigns.includes(ct) ? ct : "";
  const known = kind === "ios" && ppid && (store.custom_pages || []).some((c) => c.ppid === ppid) ? ppid : null;
  const play = kind === "play" && listing && (store.custom_pages || []).find((c) => c.play_listing && c.play_listing === listing)?.play_listing;
  return tagged(inStorefront(kind === "ios" ? withPpid(base, known) : withListing(base, play || null), kind, sf), store, kind, source, PAGE_TAGS.includes(page) ? page : "");
}
