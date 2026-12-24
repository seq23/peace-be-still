// Both stores on the help pages (an Android subscriber must find her own steps), and a player picture on the home
// pages whose bar, times and "min" line agree with the app's real recording.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), "utf8");
const part = (html, id) => html.split(new RegExp(`(?=<h2 id=)`)).find((s) => s.startsWith(`<h2 id="${id}"`)) || "";

for (const [page, ids] of [["support.html", ["cancel", "refunds", "restore"]], ["es/soporte.html", ["cancelar", "reembolsos", "restaurar"]]]) {
  test(`${page}: cancel, refund and restore each serve Apple and Google Play, with the official links`, () => {
    const [cancel, refund, restore] = ids.map((id) => part(read(page), id));
    for (const [name, s] of Object.entries({ cancel, refund, restore })) {
      assert.match(s, /Apple/, `${name}: no Apple steps`);
      assert.match(s, /Google Play/, `${name}: no Google Play steps`);
    }
    assert.match(cancel, /href="https:\/\/support\.apple\.com\/[a-z-]+\/118428"/);
    assert.match(cancel, /href="https:\/\/support\.google\.com\/googleplay\/answer\/7018481/);
    assert.match(refund, /href="https:\/\/reportaproblem\.apple\.com"/);
    assert.match(refund, /href="https:\/\/support\.google\.com\/googleplay\/answer\/15574897/);
  });
}

const manifest = readFileSync(new URL("../../audio/manifest.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const lengthOf = (lang, id) => manifest.filter((r) => r.lang === lang && r.status === "passed" && r.ref?.endsWith(`#${id}`)).at(-1)?.seconds;
const secs = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };

for (const [page, lang] of [["index.html", "en"], ["es/index.html", "es"]]) {
  test(`${page}: each player picture shows its recording's real length, and the bar and the "min" line agree with it`, () => {
    const phones = [...read(page).matchAll(/<p class="sub center">([^<]*)<\/p>(?:(?!class="phone)[\s\S])*?<div class="bar"[^>]*><i(?: style="width:(\d+)%")?><\/i><\/div>\s*<div class="times"><span>([\d:]+)<\/span><span>([\d:]+)<\/span>/g)];
    assert.equal(phones.length, 2, "the God's Word and the Mindset player");
    for (const [i, id] of ["pn-01-psalm-23", "in-11-waking-up"].entries()) {
      const [, sub, width, at, total] = phones[i], real = lengthOf(lang, id);
      assert.ok(real > 0, `${lang} ${id}: no recording in audio/manifest.jsonl`);
      assert.equal(secs(total), Math.floor(real), `${id}: shows ${total}, the recording is ${real} s`);
      assert.ok(Math.abs(Number(width) - (secs(at) / secs(total)) * 100) <= 1, `${id}: bar at ${width}%, times say ${at} of ${total}`);
      const min = sub.match(/(\d+) min/)?.[1];
      if (min) assert.equal(Number(min), Math.round(real / 60), `${id}: "${sub}" but the recording is ${real} s`);
    }
  });
}
