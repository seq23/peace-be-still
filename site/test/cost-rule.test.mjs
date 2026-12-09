// The cost rule (Search Readiness i10): the rule lives where the next agent works, and code reads it.
// CLAUDE.md says "nothing paid" and points at docs/cost/zero-paid-llm.md; the search-loop engine's
// routing file holds max_cost_usd 0 and no paid fallback, and lists no models (the one model plan,
// boss-os chains.json, read by search-loop's free reader, picks them); the website itself calls no model.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const repo = new URL("../../", import.meta.url).pathname;
const read = (p) => readFileSync(join(repo, p), "utf8");
const DOC = "docs/cost/zero-paid-llm.md";

test("CLAUDE.md says nothing paid and links the cost doc, which exists", () => {
  const claude = read("CLAUDE.md");
  assert.match(claude, /nothing paid/i);
  assert.ok(claude.includes(DOC), `CLAUDE.md does not link ${DOC}`);
  assert.ok(existsSync(join(repo, DOC)), `${DOC} is missing`);
  assert.match(read(DOC), /search-loop drafting are \$0/);
});

test("search-loop drafting keeps the $0 policy and no model list of its own (the model plan is the one list)", () => {
  const cfg = JSON.parse(read("search-loop.config.json"));
  const routing = JSON.parse(read(cfg.llm.routing_file));
  assert.equal(routing.owner_policy.doc, DOC);
  assert.equal(routing.policy.max_cost_usd, 0);
  assert.equal(routing.policy.fallback_to_paid, false);
  for (const k of ["free_models", "models"]) assert.ok(!(k in routing), `${cfg.llm.routing_file} lists ${k}: models come only from boss-os chains.json`);
  assert.ok(existsSync(join(repo, "model-plan.allow.json")), "model-plan.allow.json is missing (model-call-check's allowlist)");
});

test("the website calls no model: no model API host in the worker or the built pages", () => {
  const MODEL_HOSTS = /openrouter\.ai\/api|generativelanguage\.googleapis\.com|api\.openai\.com|api\.anthropic\.com|api\.deepseek\.com/;
  const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(js|mjs|html)$/.test(p) ? [p] : []; });
  const hits = [...walk(join(repo, "site/src")), ...walk(join(repo, "site/public"))].filter((f) => MODEL_HOSTS.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits.map((f) => f.slice(repo.length)), []);
});
