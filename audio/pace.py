#!/usr/bin/env python3
"""The library fill's daily pace check (owner, 4 Dec 2026: "no later than dec 31").

Every file of the library (fill.plan: Bible, Psalms, the nights and the Kokoro stories; hush_harbor: every
Hush Harbor story) is counted by the fill's own todo() against audio/manifest.jsonl, so "left" can never
drift from what the fill itself would voice next. Then:

  - nothing left          -> `PBS fill: 0 of Y left, done`                                        exit 0
  - files held after every route (no retry left) -> NAMED STOP [FILL_HELD]: only a fix moves them   exit 4
  - work left, fill-cloud.yml not switched on (or its state unread) -> NAMED STOP [FILL_WORKFLOW_OFF] exit 4
  - work left, no manifest row for STALL_HOURS -> NAMED STOP [FILL_STALLED] (a broken chain, red runs) exit 4
  - the measured rates finish after DEADLINE -> NAMED STOP [FILL_BEHIND_PACE]                       exit 4
  - else `PBS fill: X of Y left, on pace for <date>`                                                exit 0
A manifest or plan that cannot be read is NAMED STOP [PACE_UNREAD] (exit 3), never "on pace".

`--sheet <path>` keeps ONE `Pace:` line in the task sheet (replaced each day); `--notice` puts a stop in the
owner's morning Notices (Boss OS `addMorningLines`, once a day per stop). Run daily 05:30 CT by launchd
com.seq.pbs-fill-pace (audio/launchd/install.sh), before the morning email.
"""
from __future__ import annotations

import argparse
import datetime as dt
import math
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import fill as F  # noqa: E402

CT = F.CT
DEADLINE = dt.datetime(2026, 12, 31, 23, 59, tzinfo=CT)
STALL_HOURS = 26          # a working chain writes rows every batch (a box is at most ~5 h); a day quiet is a stall
BATCH_HOURS = (260 + 45) / 60   # the longest box in a batch: a clone story's 260 minutes plus its 45-minute QA reserve
BIBLE_JOBS, STORY_JOBS = 12, 4  # fill-cloud.yml env BJ / SJ
REPO = "seq23/peace-be-still"


def count(items: list, rows: list, stories: list) -> dict:
    """Files in the library, files left (retryable + held for good), by part. Pure."""
    import hush_harbor as H
    k_todo, s_todo = F.todo(items, rows), H.todo(stories, rows)
    k_held, s_held = F.held_files(items, rows), F.held_files(stories, rows, key=H.row_file)
    total = len(items) + len(stories)
    return {"total": total, "kokoro_left": len(k_todo), "story_left": len(s_todo),
            "held": len(k_held) + len(s_held), "left": len(k_todo) + len(s_todo) + len(k_held) + len(s_held)}


def hours_needed(c: dict, now: dt.datetime) -> float:
    """Wall-clock hours at the measured rates: the day window's batch (the smaller one), each batch one
    longest box. Pure."""
    if not c["kokoro_left"] and not c["story_left"]:
        return 0.0
    noon = now.astimezone(CT).replace(hour=12, minute=0)
    _, n_bible, n_story = F.cloud_batch(noon, BIBLE_JOBS, STORY_JOBS, c["kokoro_left"])
    per_batch_kokoro = max(1, n_bible) * F.CLOUD_FILES_PER_JOB
    batches = max(math.ceil(c["kokoro_left"] / per_batch_kokoro), math.ceil(c["story_left"] / max(1, n_story)))
    return batches * BATCH_HOURS


def newest(rows: list) -> dt.datetime | None:
    ts = [r.get("at") for r in rows if r.get("at")]
    return max((dt.datetime.fromisoformat(t) for t in ts), default=None)


def verdict(c: dict, workflow: str, last_row: dt.datetime | None, now: dt.datetime) -> tuple[str, str | None]:
    """(the line, the stop code or None). Pure."""
    head = f"PBS fill: {c['left']} of {c['total']} left"
    if c["left"] == 0:
        return f"{head}, done", None
    if c["held"] and not (c["kokoro_left"] or c["story_left"]):
        return (f"{head}, not on pace: {c['held']} held after every route, nothing will move them without a fix",
                "FILL_HELD")
    if workflow != "active":
        return f"{head}, not on pace: fill-cloud.yml is {workflow or 'unread'}, so nothing is voicing", "FILL_WORKFLOW_OFF"
    if last_row is None or now - last_row > dt.timedelta(hours=STALL_HOURS):
        seen = last_row.astimezone(CT).strftime("%a %d %b %H:%M CT") if last_row else "never"
        return f"{head}, not on pace: no file voiced since {seen} (stalled)", "FILL_STALLED"
    end = now + dt.timedelta(hours=hours_needed(c, now))
    held = f" ({c['held']} held after every route)" if c["held"] else ""
    if end > DEADLINE:
        return f"{head}{held}, behind pace: the measured rates finish {end:%a %d %b %H:%M} CT, after 31 Dec", "FILL_BEHIND_PACE"
    if c["held"]:
        return f"{head}{held}, on pace for {end:%a %d %b} but the held files need a fix", "FILL_HELD"
    return f"{head}, on pace for {end:%a %d %b}", None


def workflow_state(run=subprocess.run) -> str:
    """fill-cloud.yml's state on GitHub ('active', 'disabled_manually', ...); '' when it cannot be read."""
    try:
        r = run(["gh", "api", f"repos/{REPO}/actions/workflows/fill-cloud.yml", "-q", ".state"],
                capture_output=True, text=True, timeout=60)
        return r.stdout.strip() if r.returncode == 0 else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def write_sheet(path: Path, line: str, now: dt.datetime) -> None:
    """One `Pace:` line, replaced each run, right under the STATUS line; written atomically."""
    text = path.read_text() if path.exists() else "STATUS: building\n"
    stamp = f"Pace ({now.astimezone(CT):%a %d %b %H:%M} CT): {line}"
    lines = [x for x in text.splitlines() if not x.startswith("Pace (")]
    lines.insert(1, stamp)
    tmp = path.with_suffix(".tmp")
    tmp.write_text("\n".join(lines) + "\n")
    tmp.replace(path)


def notice(code: str, line: str, now: dt.datetime, run=subprocess.run) -> None:
    """The stop as one line in her morning Notices (Boss OS addMorningLines), keyed per stop per day."""
    key = f"pbs-fill-pace-{code}-{now.astimezone(CT):%Y-%m-%d}"
    text = f"NAMED STOP [{code}] {line}"
    runtime = Path(os.environ.get("BOSS_RUNTIME", Path.home() / ".boss-os/runtime"))
    js = ('const [m, t, k] = process.argv.slice(1); const { addMorningLines } = await import(m); '
          'addMorningLines("notices", { lines: [{ text: t, key: k, links: [] }] });')
    cmd = os.environ.get("PBS_NOTICE_CMD")
    argv = ([cmd, key, text] if cmd else
            ["node", "scripts/vault/vault.mjs", "run", "--", "node", "--input-type=module", "-e", js,
             str(runtime / "src/shared/boss/mail/morning.mjs"), text, key])
    try:
        r = run(argv, cwd=None if cmd else runtime, capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise F.NamedStop("NOTICE_UNWRITTEN", f"the morning notice did not post: {e}", 5)
    if r.returncode != 0:
        raise F.NamedStop("NOTICE_UNWRITTEN", f"the morning notice did not post: {(r.stderr or r.stdout).strip()[-160:]}", 5)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--sheet", type=Path, help="task sheet whose Pace: line this run replaces")
    ap.add_argument("--notice", action="store_true", help="put a stop in the owner's morning Notices")
    a = ap.parse_args(argv)
    now = dt.datetime.now(CT)
    try:
        import hush_harbor as H
        bibles = {lang: F.T.load_bible(lang) for lang in ("en", "es")}
        items = F.plan(bibles, F.content_items(F.REPO))
        stories = H.load_stories()
        rows = F.read_manifest()
        if not items or not stories or not rows:
            raise ValueError(f"{len(items)} plan files, {len(stories)} stories, {len(rows)} manifest rows")
        c = count(items, rows, stories)
    except Exception as e:  # noqa: BLE001 - any unread input is a stop, never "on pace"
        line = f"PBS fill: unknown, the plan or manifest could not be read ({type(e).__name__}: {str(e)[:120]})"
        print(f"NAMED STOP [PACE_UNREAD] {line}", file=sys.stderr)
        if a.sheet:
            write_sheet(a.sheet, line, now)
        if a.notice:
            notice("PACE_UNREAD", line, now)
        return 3
    line, code = verdict(c, workflow_state() if c["left"] else "active", newest(rows), now)
    print(f"OUTPUT {c['left']} of {c['total']} files left ({c['kokoro_left']} Kokoro, {c['story_left']} Hush Harbor, {c['held']} held)")
    print(line)
    if a.sheet:
        write_sheet(a.sheet, line, now)
    if code:
        print(f"NAMED STOP [{code}] {line}", file=sys.stderr)
        if a.notice:
            try:
                notice(code, line, now)
            except F.NamedStop as e:
                print(e, file=sys.stderr)
                return e.exit_code
        return 4
    return 0


if __name__ == "__main__":
    sys.exit(main())
