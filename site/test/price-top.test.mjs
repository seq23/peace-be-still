// She reads the price before she taps a store button (24 Dec 2026): on both home pages and the four search
// pages whose buttons were only at the foot, one button pair sits above the first section, price beside it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { facts } from "../content/parts.mjs";

const PAGES = ["/", "/es/", "/black-bible-chat/", "/christian-ai/", "/bible-chat-alternative/", "/daily-bible-verse-app/"];

test("one store button pair with the price sits above the first section", () => {
  const { monthly, yearly } = facts();
  for (const path of PAGES) {
    const page = readFileSync(new URL(`../public${path}index.html`, import.meta.url), "utf8");
    const top = page.slice(page.indexOf("<main"), page.indexOf("<h2", page.indexOf("<main")));
    assert.equal((top.match(/<ul class="stores">/g) || []).length, 1, `${path}: one button pair above the first section`);
    const badges = [...top.matchAll(/class="store-badge"/g)];
    assert.equal(badges.length, 2, `${path}: both store badges`);
    const price = top.match(/<p class="muted store-price">([^<]*)<\/p>/);
    assert.ok(price, `${path}: no price line above the first section`);
    assert.ok(price[1].includes(monthly) && price[1].includes(yearly), `${path}: ${price[1]}`);
    assert.ok(top.indexOf(price[0]) > badges[1].index, `${path}: the price line follows the buttons`);
  }
});
