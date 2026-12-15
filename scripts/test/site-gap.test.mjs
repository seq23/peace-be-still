// The Search Loop's pages must reach the live site: its push does not start the Site workflow, so
// the loop workflow starts it when the newest site change has no deploy (scripts/deploy/site-gap.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { needsDeploy } from "../deploy/site-gap.mjs";

const changed = "2026-12-15T08:12:54Z";
const run = (o) => ({ event: "push", status: "completed", conclusion: "success", createdAt: "2026-12-15T08:13:10Z", ...o });

test("no deploy run since the newest site commit: deploy (the 15 Dec case, last Site run 12 Dec)", () => {
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ createdAt: "2026-12-12T16:39:24Z" })] }), true);
});
test("a green or running deploy after the commit: current", () => {
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({})] }), false);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ status: "in_progress", conclusion: null })] }), false);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ event: "workflow_dispatch" })] }), false);
});
test("a failed deploy, or only a pull_request run, is not a deploy", () => {
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ conclusion: "failure" })] }), true);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ event: "pull_request" })] }), true);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ status: "completed", conclusion: "cancelled" })] }), true);
});
test("unsure (no commit date, unreadable runs, empty list, bad run date) deploys, never 'current'", () => {
  assert.equal(needsDeploy({ siteChangedAt: undefined, runs: [run({})] }), true);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: undefined }), true);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [] }), true);
  assert.equal(needsDeploy({ siteChangedAt: changed, runs: [run({ createdAt: "garbage" })] }), true);
});
test("the loop workflow runs the check after the engine and starts Site on 'deploy', never on a PR", () => {
  const y = readFileSync(new URL("../../.github/workflows/search-loop.yml", import.meta.url), "utf8");
  assert.match(y, /needs:\s*search-loop/);
  assert.match(y, /github\.event_name != 'pull_request'/);
  assert.match(y, /node scripts\/deploy\/site-gap\.mjs/);
  assert.match(y, /gh workflow run site\.yml/);
  assert.match(y, /actions:\s*write/);
});
