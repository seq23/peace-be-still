// The claims the privacy policy and the app contradict (PR 256 review): the check catches each one that was
// live, lets the true sentence through, and every built page passes it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { facts } from "../content/parts.mjs";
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

// Follow-up to PR 256: the same claims said other ways. "We keep your Bible chat and personal reflections
// private." sat in a meta description and no check saw it.
test("the variants are caught", () => {
  for (const [line, why] of [
    ["We keep your Bible chat and personal reflections private.", "50 a day"],
    ["Your chats are private.", "50 a day"],
    ["With a paid plan, your chat is private.", "50 a day"],
    ["Your conversations with the Bible AI always remain completely confidential.", "50 a day"],
    ["No, your conversations are strictly between you and the app.", "50 a day"],
    ["It is always confidential.", "50 a day"],
    ["Tus conversaciones son privadas.", "50 a day"],
    ["Todo lo que escribes es totalmente confidencial.", "50 a day"],
    ["We never use your chats to train AI.", "not used for training"],
    ["We don't train our models on your messages.", "not used for training"],
    ["Nunca usamos tus chats para entrenar.", "not used for training"],
    ["It offers the whole King James Bible to read and to hear.", "can be heard"],
    ["The app includes the entire KJV Bible to read or hear.", "can be heard"],
    ["Hear every chapter of the King James Bible.", "can be heard"],
    ["Every chapter is read aloud.", "can be heard"],
    ["Puedes escuchar toda la Biblia.", "can be heard"],
    ["Toda la Biblia para leer y escuchar.", "can be heard"],
  ]) {
    const found = claimFindings("questions/x/index.html", `<meta name="description" content="${line}">`);
    assert.equal(found.length, 1, `${line} -> ${found.join("; ") || "nothing"}`);
    assert.ok(found[0].includes(why), found[0]);
  }
});

test("true lines near the variants pass", () => {
  for (const line of [
    "Paid chat is private for your first 50 messages each day.",
    "Free chat is not private.",
    "Your chats aren't private on the free version.",
    "Your first chat on an iPhone is private.",
    "Is paid chat private?",
    "Are your conversations always private?",
    "What paid chat keeps private",
    "Your private chats are never used to train AI.",
    "It is a private chat that remembers what you share.",
    "Keep a private journal by your bed.",
    "Guarda un diario privado.",
    "El chat gratis no es privado.",
    "Nearly every chapter is read aloud.",
    "Not every chapter is read aloud.",
    "You get the whole King James Bible to read, and most chapters read aloud.",
    "Read the whole King James Bible, or listen to most chapters.",
    "It is a conversation between you and the Lord.",
    "You can read the whole King James Bible or listen to most chapters read aloud.",
    "You can read the whole King James Bible and listen to most chapters read aloud.",
    "An AI chat is private only if the company does not train on it.",
    "Whether an AI chat is private depends on its settings.",
  ]) assert.deepEqual(claimFindings("questions/x/index.html", `<p>${line}</p>`), [], line);
});

// A draft is what a page is rebuilt from, so a claim left in one comes back at the next refresh.
test("no search-loop draft holds one of these claims", () => {
  const dir = new URL("../../data/search-loop/drafts/", import.meta.url);
  const drafts = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(drafts.length > 20, `only ${drafts.length} drafts read`);
  assert.deepEqual(drafts.flatMap((f) => claimFindings(`questions/${f.slice(0, -5)}/index.html`, JSON.stringify(JSON.parse(readFileSync(new URL(f, dir), "utf8"))))), []);
});

// The engine checks every new page's sentences, by meaning, against these facts before it publishes.
test("the engine's product facts say what the privacy policy says, with the app's own message counts", () => {
  const { facts: known, lacks } = JSON.parse(readFileSync(new URL("../../search-loop.config.json", import.meta.url), "utf8")).product;
  const all = known.join("\n");
  const { free, paid } = facts();
  assert.ok(all.includes(`Paid chat is private for the first ${paid} messages each day`));
  assert.ok(all.includes(`one chat a day of up to ${free} messages`));
  assert.ok(all.includes("Free chat is not private"));
  assert.ok(!all.includes("completely private") && lacks.some((l) => l.includes("Free chat is not private")));
  assert.ok(!lacks.some((l) => /not on Google Play/i.test(l)), "it is on Google Play");
});
