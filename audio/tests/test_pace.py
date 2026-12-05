"""The fill's daily pace check (audio/pace.py): never "on pace" on an off workflow, a stall, held files,
an unread manifest or a finish after 31 Dec."""
import datetime as dt
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

AUDIO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AUDIO))
sys.path.insert(0, str(AUDIO / "lib"))
import pace as P  # noqa: E402

CT = P.CT
NOW = dt.datetime(2026, 12, 5, 5, 30, tzinfo=CT)
FRESH = NOW - dt.timedelta(hours=3)


def c(kokoro=0, story=0, held=0, total=2706):
    return {"total": total, "kokoro_left": kokoro, "story_left": story, "held": held, "left": kokoro + story + held}


class Verdict(unittest.TestCase):
    def test_done(self):
        self.assertEqual(P.verdict(c(), "disabled_manually", None, NOW), ("PBS fill: 0 of 2706 left, done", None))

    def test_on_pace(self):
        line, code = P.verdict(c(story=11), "active", FRESH, NOW)
        self.assertIsNone(code)
        self.assertEqual(line, "PBS fill: 11 of 2706 left, on pace for Sat 05 Dec")

    def test_workflow_off_or_unread_is_a_stop(self):
        for state in ("disabled_manually", "disabled_inactivity", ""):
            line, code = P.verdict(c(story=11), state, FRESH, NOW)
            self.assertEqual(code, "FILL_WORKFLOW_OFF", state)
            self.assertNotIn("on pace for", line)

    def test_stall_boundary(self):
        just = NOW - dt.timedelta(hours=P.STALL_HOURS)
        self.assertIsNone(P.verdict(c(story=1), "active", just, NOW)[1])
        late = just - dt.timedelta(minutes=1)
        self.assertEqual(P.verdict(c(story=1), "active", late, NOW)[1], "FILL_STALLED")
        self.assertEqual(P.verdict(c(story=1), "active", None, NOW)[1], "FILL_STALLED")

    def test_held_with_nothing_retryable(self):
        line, code = P.verdict(c(held=3), "active", FRESH, NOW)
        self.assertEqual(code, "FILL_HELD")
        self.assertIn("3 held", line)
        self.assertIn("nothing will move them without a fix", line)
        self.assertNotIn("on pace for", line)

    def test_held_beside_work_still_stops(self):
        self.assertEqual(P.verdict(c(story=2, held=1), "active", FRESH, NOW)[1], "FILL_HELD")

    def test_behind_pace_and_the_last_day(self):
        # 2000 Bible chapters at the day batch (6 shards x 40) = 9 batches ~ 46 h: fine on 29 Dec, late on 31 Dec.
        early = dt.datetime(2026, 12, 29, 6, 0, tzinfo=CT)
        self.assertIsNone(P.verdict(c(kokoro=2000), "active", early - dt.timedelta(hours=1), early)[1])
        late = dt.datetime(2026, 12, 31, 6, 0, tzinfo=CT)
        line, code = P.verdict(c(kokoro=2000), "active", late - dt.timedelta(hours=1), late)
        self.assertEqual(code, "FILL_BEHIND_PACE")
        self.assertIn("after 31 Dec", line)

    def test_hours_needed(self):
        self.assertEqual(P.hours_needed(c(), NOW), 0)
        self.assertAlmostEqual(P.hours_needed(c(story=10), NOW), P.BATCH_HOURS)      # one day batch: 10 story slots
        self.assertAlmostEqual(P.hours_needed(c(story=11), NOW), 2 * P.BATCH_HOURS)


class Count(unittest.TestCase):
    def test_counts_held_and_retryable_apart(self):
        items = [{"file": f"en/bible/x-{n}.m4a", "ref": f"r{n}", "kind": "bible", "lang": "en", "priority": 2}
                 for n in range(3)]
        rows = [{"file": "en/bible/x-0.m4a", "ref": "r0", "status": "passed", "at": "2026-12-01T00:00:00-06:00"}]
        with mock.patch.object(P.F, "held_files", side_effect=[["en/bible/x-2.m4a"], []]), \
             mock.patch.object(P.F, "todo", return_value=[items[1]]), \
             mock.patch("hush_harbor.todo", return_value=[]):
            got = P.count(items, rows, [{"id": "s"}])
        self.assertEqual(got, {"total": 4, "kokoro_left": 1, "story_left": 0, "held": 1, "left": 2})

    def test_newest(self):
        rows = [{"at": "2026-11-27T21:05:59-06:00"}, {"at": "2026-11-28T01:00:00-06:00"}, {}]
        self.assertEqual(P.newest(rows), dt.datetime(2026, 11, 28, 1, 0, tzinfo=dt.timezone(dt.timedelta(hours=-6))))
        self.assertIsNone(P.newest([{}]))


class Outage(unittest.TestCase):
    def test_workflow_state_unread_is_empty(self):
        fail = mock.Mock(return_value=subprocess.CompletedProcess([], 1, "", "HTTP 401"))
        self.assertEqual(P.workflow_state(run=fail), "")
        boom = mock.Mock(side_effect=OSError("no gh"))
        self.assertEqual(P.workflow_state(run=boom), "")
        ok = mock.Mock(return_value=subprocess.CompletedProcess([], 0, "active\n", ""))
        self.assertEqual(P.workflow_state(run=ok), "active")

    def test_notice_failure_is_a_named_stop(self):
        bad = mock.Mock(return_value=subprocess.CompletedProcess([], 1, "", "vault locked"))
        with self.assertRaises(P.F.NamedStop) as e:
            P.notice("FILL_STALLED", "x", NOW, run=bad)
        self.assertEqual(e.exception.code, "NOTICE_UNWRITTEN")

    def test_notice_key_is_per_stop_per_day(self):
        ok = mock.Mock(return_value=subprocess.CompletedProcess([], 0, "", ""))
        with mock.patch.dict("os.environ", {"PBS_NOTICE_CMD": "/bin/true"}):
            P.notice("FILL_STALLED", "line", NOW, run=ok)
        argv = ok.call_args[0][0]
        self.assertEqual(argv[1:], ["pbs-fill-pace-FILL_STALLED-2026-12-05", "NAMED STOP [FILL_STALLED] line"])

    def test_unread_manifest_is_a_stop_never_on_pace(self):
        with tempfile.TemporaryDirectory() as d:
            sheet = Path(d) / "s.md"
            sheet.write_text("STATUS: building\nGoal: g\n")
            with mock.patch.object(P.F, "read_manifest", return_value=[]):
                self.assertEqual(P.main(["--sheet", str(sheet)]), 3)
            text = sheet.read_text()
        self.assertIn("PBS fill: unknown", text)
        self.assertNotIn("on pace", text)

    def test_stop_exits_nonzero_and_posts_notice(self):
        posted = []
        with mock.patch.object(P, "count", return_value=c(story=11)), \
             mock.patch.object(P, "workflow_state", return_value="disabled_manually"), \
             mock.patch.object(P, "notice", side_effect=lambda code, line, now: posted.append(code)):
            self.assertEqual(P.main(["--notice"]), 4)
        self.assertEqual(posted, ["FILL_WORKFLOW_OFF"])


class Sheet(unittest.TestCase):
    def test_one_pace_line_under_status(self):
        with tempfile.TemporaryDirectory() as d:
            sheet = Path(d) / "s.md"
            sheet.write_text("STATUS: building\nGoal: g\nDone:\n")
            P.write_sheet(sheet, "PBS fill: 11 of 2706 left, on pace for Sat 05 Dec", NOW)
            P.write_sheet(sheet, "PBS fill: 0 of 2706 left, done", NOW)
            lines = sheet.read_text().splitlines()
        self.assertEqual(lines[0], "STATUS: building")
        self.assertEqual(lines[1], "Pace (Sat 05 Dec 05:30 CT): PBS fill: 0 of 2706 left, done")
        self.assertEqual(sum(x.startswith("Pace (") for x in lines), 1)
        self.assertEqual(lines[2:], ["Goal: g", "Done:"])


if __name__ == "__main__":
    unittest.main()
