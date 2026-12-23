// The claims the privacy policy and the app contradict (PR 256 review): the check catches each one that was
// live, lets the true sentence through, and every built page passes it.
import test from "node:test";
import assert from "node:assert/strict";
import { claimFindings, check, readAll } from "../scripts/check-site.mjs";

test("each claim that was live is caught, on the page, in its meta and in its JSON-LD", () => {
  for (const [html, why] of [
    ["<p>Your spiritual questions stay entirely anonymous and private.</p>", "anonymous"],
    ["<p>Tus preguntas son anónimas.</p>", "anonymous"],
    ["<p>Your conversations with the AI Bible chat are not used to train external models.</p>", "not used for training"],
    ["<p>Your chat history is not used to train public AI models.</p>", "not used for training"],
    ['<meta name="description" content="A calm chat; with a paid plan it is private.">', "50 a day"],
    ['<script type="application/ld+json">{"text":"The paid chat is private.","x":"50"}</script>', "50 a day"],
    ["<p>Un chat tranquilo, privado con un plan de pago.</p>", "50 a day"],
    ["<p>You can <a>read and hear</a> the whole King James Bible offline.</p>", "can be heard"],
    ["<p>Yes, you can listen to the whole King James Bible.</p>", "can be heard"],
  ]) {
    const found = claimFindings("questions/x/index.html", html);
    assert.equal(found.length, 1, `${html} -> ${found.join("; ") || "nothing"}`);
    assert.ok(found[0].includes(why === "not used for training" ? "not used for training" : why === "50 a day" ? "50 a day limit" : why), found[0]);
  }
});

test("the true sentences pass, and the legal pages are the source", () => {
  for (const html of [
    "<p>Free chat is not private: the providers may keep what you type and learn from it.</p>",
    "<p>With a paid plan your first 50 chat messages each day are private and never used to train AI.</p>",
    "<p>Your private chats are never used to train AI.</p>",
    "<p>Read the whole King James Bible free, and hear most chapters.</p>",
  ]) assert.deepEqual(claimFindings("index.html", html), [], html);
  assert.deepEqual(claimFindings("privacy.html", "<p>anonymous</p>"), []);
});

test("check() runs the claim check, on llms-full.txt page by page too, and the built site passes", () => {
  const found = check([["llms-full.txt", "# All\n\n<!-- page: https://peacebestillapp.com/a/ door=neutral -->\nChats are anonymous.\n"]], { app_store_url: null, play_url: null });
  assert.ok(found.some((f) => f.startsWith("llms-full.txt https://peacebestillapp.com/a/: says something is anonymous")), found.join("; "));
  const files = readAll();
  assert.ok(files.length > 200);
  assert.deepEqual(files.flatMap(([n, t]) => claimFindings(n, t)), []);
});
