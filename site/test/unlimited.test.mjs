// Every place that sells "unlimited" paid chat says beside it how many messages the no-training AI service
// answers a day (24 Dec 2026). "Beside" is the same block of copy: the claim lead, its small print or the
// next sentence. A rival's own "Unlimited" purchase names are not our claim and are not matched.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { facts } from "../content/parts.mjs";

const PUB = new URL("../public/", import.meta.url).pathname;
const OURS = /unlimited (?:Bible |AI )?chat|chat (?:b[ií]blico )?(?:ilimitado|sin l[ií]mites?)|무제한 ?(?:성경 )?(?:채팅|대화)|(?:无限|無限)(?:制)?(?:次)?(?:圣经|聖經)?(?:聊天|对话|對話)/gi;
const SENTENCE = new RegExp(`Up to ${facts().paid} messages a day that the AI service does not use to improve its AI|Hasta ${facts().paid} mensajes al día que el servicio de IA no usa para mejorar su IA`);
const AFTER = 450, BEFORE = 250;
const words = (html) => html.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<(?!meta)[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");
export const bareUnlimited = (html) => {
  const text = words(html);
  return [...text.matchAll(OURS)].map((m) => text.slice(Math.max(0, m.index - BEFORE), m.index + AFTER)).filter((near) => !SENTENCE.test(near));
};
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(html|txt)$/.test(n) ? [p] : []; });

test("the check catches a bare unlimited claim and passes one with its sentence", () => {
  assert.equal(bareUnlimited("<p>A paid plan adds unlimited Bible chat.</p>").length, 1);
  assert.equal(bareUnlimited("<p>Con un plan de pago: chat bíblico ilimitado.</p>").length, 1);
  assert.equal(bareUnlimited(`<b>With a paid plan: unlimited chat.</b> <small>Up to ${facts().paid} messages a day that the AI service does not use to improve its AI.</small>`).length, 0);
  assert.equal(bareUnlimited("<td>“Unlimited” purchases from $4.99</td>").length, 0, "a rival's purchase name");
});

test("no page sells unlimited chat without the daily sentence beside it", () => {
  let mentions = 0;
  const bare = [];
  for (const f of walk(PUB)) {
    const html = readFileSync(f, "utf8");
    mentions += [...words(html).matchAll(OURS)].length;
    for (const near of bareUnlimited(html)) bare.push(`${f.slice(PUB.length)}: ${near.slice(BEFORE - 60, BEFORE + 80)}`);
  }
  assert.ok(mentions > 50, `only ${mentions} unlimited-chat mentions read`);
  assert.deepEqual(bare, []);
});
