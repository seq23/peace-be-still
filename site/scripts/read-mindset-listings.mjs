// Copied from: seq23/keepmyproof scripts/read-compare-listings.mjs (81daaf7), changed for Peace Be Still's
// Mindset "vs" pages (her ask 29 Nov 2026: comparison pages to manifesting apps).
// Reads each compared app's own US App Store listing (Apple's lookup API for the description, and the
// listing page's own data for its privacy label and In-App Purchases list) and records, in
// site/content/compare-mindset.json, what it says, where, and the day it was read. Our own listing is read
// the same way, so the "we" rows are held to our live label too (site/test/compare-mindset.test.mjs).
// GET only; nothing is posted anywhere.
//   node site/scripts/read-mindset-listings.mjs
// A page that cannot be read keeps its last sourced row and its old read date, and gets
// lastTry { result: "couldn't read" }; the run then ends NAMED STOP [LISTING_UNREAD] (exit 2).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const FILE = new URL("../content/compare-mindset.json", import.meta.url);
const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" };

// What a row may say a listing does not mention: a word test on the app's own text, never a guess at
// meaning. The page words it as "does not mention", never "does not have".
export const MENTIONS = {
  bible: /\b(bibles?|biblical|scriptures?|king james|kjv)\b/i,
  sleep: /\bsleep/i,
};
export const mentions = (text) => Object.fromEntries(Object.entries(MENTIONS).map(([k, re]) => [k, re.test(text)]));

/** The listing page's own data: its privacy label and its In-App Purchases list. Throws when either is not there. */
export function parsePage(html) {
  const raw = html.match(/<script type="application\/json" id="serialized-server-data">([\s\S]*?)<\/script>/)?.[1];
  if (!raw) throw Error("no page data");
  const json = JSON.parse(raw);
  const shelves = json?.data?.[0]?.data?.shelfMapping;
  // The label is in the page data twice: the summary cards (categories) and the detail sheet (purposes).
  const label = {};
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    if (o.$kind === "PrivacyType" && o.identifier) {
      const t = (label[o.identifier] ||= { purposes: new Set(), categories: new Set() });
      for (const c of o.categories || []) if (c.title) t.categories.add(c.title);
      for (const p of o.purposes || []) if (p.title) t.purposes.add(p.title);
    }
    for (const k in o) walk(o[k]);
  })(json);
  if (!Object.keys(label).length) throw Error("no privacy label");
  for (const id of ["DATA_LINKED_TO_YOU", "DATA_NOT_LINKED_TO_YOU"]) if (label[id] && !label[id].purposes.size) throw Error(`no purposes for ${id}`);
  const list = (id, k) => [...(label[id]?.[k] || [])];
  const annotations = (shelves.information?.items || []).filter((x) => x?.$kind === "Annotation");
  const iapRow = annotations.find((x) => x.title === "In-App Purchases");
  if (!iapRow) throw Error("no In-App Purchases line");
  const iap = (iapRow.items || []).filter((x) => x.$kind === "textPair").map((x) => ({ name: x.leadingText, price: x.trailingText }));
  return {
    tracks: list("DATA_USED_TO_TRACK_YOU", "categories"),
    purposes: [...new Set([...list("DATA_LINKED_TO_YOU", "purposes"), ...list("DATA_NOT_LINKED_TO_YOU", "purposes")])],
    notCollected: !!label.DATA_NOT_COLLECTED,
    iap: iapRow.summary === "No" ? [] : iap,
  };
}

async function readListing(row, get) {
  const r = await get(`https://itunes.apple.com/lookup?id=${row.appStoreId}&country=us`);
  const x = r.ok ? (await r.json()).results?.[0] : null;
  if (!x?.description) throw Error("no listing in the lookup API");
  const url = x.trackViewUrl.split("?")[0];
  const page = await get(url);
  if (!page.ok) throw Error(`${url} ${page.status}`);
  // The feature words a comparison cell rests on must still be in the listing (description or version notes).
  const flat = (t) => String(t).replace(/\u2019/g, "'").replace(/\s+/g, " ");
  const text = flat(`${x.description} ${x.releaseNotes ?? ""}`);
  const goneQuotes = ["bedtime", "write"].filter((k) => row[k]?.quote && !text.includes(flat(row[k].quote)));
  // Our own row keeps no seller name (the repo is public).
  return { app: x.trackName.replace(/^[⁠-⁤​-‏]+/, ""), ...(row.slug === "peace-be-still" ? {} : { owner: x.sellerName }), url, ratings: x.userRatingCount, ...parsePage(await page.text()), mentions: mentions(x.description), ...(goneQuotes.length ? { goneQuotes } : {}) };
}

/** Reads every row. A failed read keeps the row's last listing (and its date) and marks lastTry. */
export async function refresh(data, { get = (u) => fetch(u, { headers: UA }), today = new Date().toISOString().slice(0, 10), pause = 1200 } = {}) {
  const failed = [];
  for (const row of [data.self, ...data.apps]) {
    try {
      row.listing = { ...(await readListing(row, get)), read: today };
      row.lastTry = { date: today, result: "read" };
    } catch (e) {
      row.lastTry = { date: today, result: "couldn't read", error: String(e.message).slice(0, 200) };
      failed.push(`${row.slug}: ${e.message}`);
    }
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  return failed;
}

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  const failed = await refresh(data);
  writeFileSync(FILE, `${JSON.stringify(data, null, 1)}\n`);
  if (failed.length) { console.error(`NAMED STOP [LISTING_UNREAD] ${failed.join("; ")} (last sourced rows kept with their old dates)`); process.exit(2); }
  console.log(`OUTPUT read-mindset-listings: ${data.apps.length + 1} listings read`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
