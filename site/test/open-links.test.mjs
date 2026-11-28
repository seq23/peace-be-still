// /open/<page>: the one link per custom store page (the App Store "Deep link" field, the community posts). Every page
// in store.json answers, never a 404: an iPhone goes to its App Store custom page, an Android phone to its Google Play
// listing (the main listing while it has none), both through /api/go/ (counted, then redirected from store.json only);
// a laptop to the page's site page. A page with no store page yet (the Korean and Chinese pages until 1.0.1) sends
// everyone to its language page. Run through the Worker's fetch, the path a real tap takes.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import worker, { openTarget, goTarget } from "../src/app.js";
import STORE from "../config/store.json" with { type: "json" };

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_1) AppleWebKit/605.1.15 Safari/605.1.15";
const PUB = new URL("../public/", import.meta.url).pathname;
const assets = { fetch: async () => new Response("not found", { status: 404 }) };
const tap = (path, ua) => worker.fetch(new Request(`https://peacebestillapp.com${path}`, { headers: { "User-Agent": ua } }), { ASSETS: assets }, {});
const isPage = (url) => { const u = new URL(url); return u.hostname === "peacebestillapp.com" && existsSync(`${PUB}${u.pathname.slice(1)}index.html`); };

test("every custom store page's /open/ link reaches its own store page on a phone and its site page on a laptop", async () => {
  const live = STORE.custom_pages.filter((c) => c.ppid);
  assert.equal(live.length, 8, "the 8 launch pages (the Korean and Chinese pages get their App Store ids with 1.0.1)");
  for (const c of live) {
    const ios = await tap(`/open/${c.page}`, IPHONE);
    assert.equal(ios.status, 302, `${c.page} iPhone`);
    const iosGo = new URL(ios.headers.get("Location"));
    assert.equal(iosGo.pathname, "/api/go/app-store", c.page);
    assert.equal(iosGo.searchParams.get("ppid"), c.ppid, `${c.page}: its own App Store page`);
    // The second hop lands on the App Store with that page's id, built from store.json only.
    assert.equal(goTarget(iosGo).location, `${STORE.app_store_url}?ppid=${c.ppid}`, c.page);

    const play = await tap(`/open/${c.page}`, ANDROID);
    assert.equal(play.status, 302, `${c.page} Android`);
    const playGo = new URL(play.headers.get("Location"));
    assert.equal(playGo.pathname, "/api/go/google-play", c.page);
    assert.equal(playGo.searchParams.get("listing"), c.play_listing ?? null, c.page);
    // While store.json has no Play URL, /api/go/ answers with the site's get-the-app block, as every store badge does.
    const playWant = !STORE.play_url ? "https://peacebestillapp.com/#get-the-app" : c.play_listing ? `${STORE.play_url}&listing=${c.play_listing}` : STORE.play_url;
    assert.equal(goTarget(playGo).location, playWant, c.page);

    const laptop = await tap(`/open/${c.page}/`, MAC);
    assert.equal(laptop.status, 302, `${c.page} laptop`);
    assert.ok(isPage(laptop.headers.get("Location")), `${c.page}: ${laptop.headers.get("Location")} is a real page`);
  }
});

test("the Korean and Chinese pages: Android to their Play listing, iPhone to the App Store (its default page until App Store Connect gives an id), a laptop to their language page", async () => {
  for (const [page, lang] of [["saebyeok", "/ko/"], ["chinese-bible", "/zh/"]]) {
    const c = STORE.custom_pages.find((x) => x.page === page);
    const android = new URL((await tap(`/open/${page}`, ANDROID)).headers.get("Location"));
    assert.equal(goTarget(android).location, `${STORE.play_url}&listing=${page}`, page);
    const iphone = new URL((await tap(`/open/${page}`, IPHONE)).headers.get("Location"));
    assert.equal(goTarget(iphone).location, c.ppid ? `${STORE.app_store_url}?ppid=${c.ppid}` : STORE.app_store_url, page);
    const laptop = await tap(`/open/${page}`, MAC);
    assert.equal(laptop.headers.get("Location"), `https://peacebestillapp.com${lang}`, page);
    assert.ok(isPage(laptop.headers.get("Location")), page);
  }
});

test("an unknown page is not a link: /open/ never redirects anywhere a request names", async () => {
  for (const path of ["/open/", "/open/not-a-page", "/open/..%2Fapi", "/open/https:%2F%2Fevil.example", "/open/HUSH-HARBOR"]) {
    assert.equal(openTarget(new URL(`https://peacebestillapp.com${path}`), IPHONE), null, path);
    assert.equal((await tap(path, IPHONE)).status, 404, path);
  }
  // A ppid typed into the link is never passed on; a ct is checked again at /api/go/ against our campaigns.
  const forged = await tap("/open/hush-harbor?ppid=evil&ct=evil", IPHONE);
  const go = new URL(forged.headers.get("Location"));
  assert.equal(go.searchParams.get("ppid"), STORE.custom_pages.find((c) => c.page === "hush-harbor").ppid);
  assert.equal(goTarget(go).location, `${STORE.app_store_url}?ppid=${go.searchParams.get("ppid")}`);
});
