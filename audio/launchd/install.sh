#!/bin/zsh
# Install (or refresh) the library-fill, made-for-you and fill-pace launchd jobs. Makes the runner clone if missing.
# Every reload goes through seq-bin launchd-reload (21 Nov 2026): a paused job keeps its pause, a running
# fill is not killed (its new file is applied after it ends), and a reload that fails puts the last good
# file back. A fill whose plist is HELD (~/.peace-be-still/held/, moved in by its own one-shot) is never
# written or loaded from here: the hold is the one-shot's to end.
# `install.sh <job>` writes and loads that ONE job and leaves the others' files and schedules as they
# are (27 Dec 2026: made-for-you goes on while the two fill jobs stay paused).
set -eu
JOBS=(com.seq.pbs-library-fill com.seq.pbs-made-for-you com.seq.pbs-fill-pace)
if [ $# -gt 0 ]; then
  if [ $# -ne 1 ] || (( ! ${JOBS[(Ie)$1]} )); then   # exact name, never a part of the list
    echo "NAMED STOP [UNKNOWN_JOB] give one job name of: ${JOBS[*]} (got: $*). Nothing installed." >&2; exit 2
  fi
  JOBS=("$1")
fi
RUNNER="${PBS_RUNNER:-$HOME/GitHub/.pbs-runner}"
RELOAD="${LAUNCHD_RELOAD:-$HOME/bin/launchd-reload}"
HELD="$HOME/.peace-be-still/held"
# Every Mac job waits out her 7-10 rest and runs in its Schedule class (boss-os plist-central.mjs, the
# same one seq-bin install-launchd.sh uses), so npm run mac-day:check holds these jobs too (12 Dec 2026:
# pbs-fill-pace ran unguarded because this installer skipped it).
BOSS="${BOSS_RUNTIME:-$HOME/.boss-os/runtime}"
[ -f "$BOSS/scripts/ops/plist-central.mjs" ] || BOSS="$HOME/GitHub/boss-os"
CENTRAL="$BOSS/scripts/ops/plist-central.mjs"
[ -f "$CENTRAL" ] || { echo "NAMED STOP [NO_PLIST_CENTRAL] $CENTRAL is missing; the jobs would run unguarded. Nothing installed." >&2; exit 4; }
[ -x "$RELOAD" ] || { echo "NAMED STOP [NO_LAUNCHD_RELOAD] $RELOAD is missing (seq-bin install-launchd.sh puts it there). Nothing installed." >&2; exit 4; }
"$RELOAD" --seed >/dev/null || { echo "NAMED STOP [RELOAD_SEED_FAILED] could not keep the last good plists. Nothing installed." >&2; exit 4; }
[ -d "$RUNNER/.git" ] || git clone -q https://github.com/seq23/peace-be-still.git "$RUNNER"
git -C "$RUNNER" pull --rebase -q
mkdir -p "$HOME/.peace-be-still/logs"
rc=0
for JOB in "${JOBS[@]}"; do
  if [ -e "$HELD/$JOB.plist" ]; then
    echo "HELD $JOB: its plist is held in $HELD; left alone (its one-shot moves it in)"
    continue
  fi
  DEST="$HOME/Library/LaunchAgents/$JOB.plist"
  sed -e "s#__RUNNER__#$RUNNER#g" -e "s#__HOME__#$HOME#g" "$RUNNER/audio/launchd/$JOB.plist" > "$DEST"
  node "$CENTRAL" "$DEST" || { echo "NAMED STOP [GUARD_FAILED] $JOB: plist-central could not guard it; not loaded." >&2; rc=1; continue; }
  "$RELOAD" "$DEST" || rc=1
  echo "installed $JOB (runner $RUNNER)"
done
[ "$rc" = 0 ] || { echo "NAMED STOP [RELOAD_FAILED] a job kept its OLD schedule (lines above)." >&2; exit 1; }
