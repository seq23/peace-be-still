// The Search Loop pushes new pages to main with the workflow's own token, and GitHub does not start
// other workflows for such a push, so the Site workflow never deployed them: pages sat on main but
// 404 live (peace-be-still, 15 Dec 2026: 3 pages published that morning, 2 more since 11 Dec).
// The loop workflow now asks this script after every run whether the newest site change has a
// deploy; if not, it starts the Site workflow. Unsure (a failed read) means "deploy": a deploy of
// reviewed main is harmless, a page that never ships is not.
import { execFileSync } from "node:child_process";

const DEPLOYING = new Set(["push", "workflow_dispatch", "schedule"]); // never pull_request: a PR run does not deploy

// siteChangedAt: ISO time of the newest commit on main touching site/. runs: Site workflow runs
// ({event, status, conclusion, createdAt}). True when no deploying run started after that commit
// is finished green or still going.
export function needsDeploy({ siteChangedAt, runs }) {
  const since = Date.parse(siteChangedAt);
  if (!Number.isFinite(since) || !Array.isArray(runs)) return true;
  return !runs.some((r) => {
    if (!DEPLOYING.has(r?.event)) return false;
    const at = Date.parse(r.createdAt);
    if (!Number.isFinite(at) || at < since - 60_000) return false; // a minute of clock slack
    return r.conclusion === "success" || ["queued", "in_progress", "waiting", "pending"].includes(r.status);
  });
}

function gh(args) {
  return JSON.parse(execFileSync("gh", args, { encoding: "utf8", timeout: 60_000 }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const repo = process.env.GITHUB_REPOSITORY;
  let verdict;
  try {
    const commits = gh(["api", `repos/${repo}/commits?sha=main&path=site&per_page=1`]);
    const runs = gh(["run", "list", "-R", repo, "--workflow", "site.yml", "--limit", "30", "--json", "event,status,conclusion,createdAt"]);
    verdict = needsDeploy({ siteChangedAt: commits[0]?.commit?.committer?.date, runs });
  } catch (e) {
    console.error(`SITE_GAP_UNSURE: could not read commits or runs (${String(e.message).split("\n")[0]}); deploying`);
    verdict = true;
  }
  console.log(verdict ? "deploy" : "current");
}
