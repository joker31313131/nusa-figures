#!/usr/bin/env bash
# auto_submit.sh — enter /root/bounty/stats-site in best-national-statistics-site-20261126-0539
# the moment the competition opens.
#
# Design notes that matter:
#  * Waiting is a 15 s poll of `date -u +%s`, not one long sleep: a deep sleep or a clock
#    jump cannot overshoot the opening by more than one poll.
#  * GitHub is reached through the REST API with the token already in ~/.git-credentials,
#    because `gh` is not installed on this machine.
#  * A pre-flight `check` runs before anything is created or uploaded. A rejected entry
#    still counts against the day's submission limit (RULES.txt), so this script refuses
#    to upload while a transcript gate still fails. Set FORCE_SUBMIT=1 to override.
set -uo pipefail

PROJ=/root/bounty/stats-site
KIT="$PROJ/best-national-statistics-site-20261126-0539-kit"
CLI="$KIT/cli/makefun.mjs"
SLUG=best-national-statistics-site-20261126-0539
LOG="$PROJ/auto_submit.log"
BUNDLE="$PROJ/transcripts.tar.gz"
CHK="$PROJ/auto_check.txt"
KEYPAIR=/data/data/com.termux/files/home/.secrets/makefun-keypair.json
SYSPROMPT=/root/.makefun/oc-system-prompt.md
OCDB=/root/.local/share/opencode
SESSION_ID=${SESSION_ID:-ses_deaff4496ffefxoe5XLKsc406S}
REPO_NAME=${REPO_NAME:-nusa-figures}
TARGET=${TARGET:-$(date -u -d "2026-11-26T05:39:05Z" +%s)}

cd "$PROJ" || { echo "FATAL: cannot cd $PROJ"; exit 1; }

log()  { printf '[%s] %s\n' "$(date -u +%FT%TZ)" "$*"; }
# termux-toast blocks forever when the Termux:API service is absent, so it is capped and
# sent to the background: a notification must never stall the submission.
toast() {
  if command -v termux-toast >/dev/null 2>&1; then
    { timeout 3 termux-toast "$1" >/dev/null 2>&1 & } 2>/dev/null
  fi
  return 0
}
die()  { log "FATAL: $*"; toast "auto-submit GAGAL: $*"; exit 1; }

# ---------------------------------------------------------------- wait for opening
log "auto-submit armed"
log "target       : 2026-11-26T05:39:05Z (epoch $TARGET) / 12:39:05 WIB"
log "session      : $SESSION_ID"
log "repo         : $REPO_NAME"
log "now          : $(date -u +%FT%TZ) (epoch $(date -u +%s)), ${TARGET} - now = $(( TARGET - $(date -u +%s) ))s"
toast "auto-submit armed, waiting for opening"

n=0
while :; do
  now=$(date -u +%s)
  [ "$now" -ge "$TARGET" ] && break
  n=$((n + 1))
  # Re-log the countdown every 20 polls (5 min) so the log shows the worker is alive.
  [ $((n % 20)) -eq 0 ] && log "waiting: $(( TARGET - now ))s left"
  sleep 15
done

log "competition window reached at $(date -u +%FT%TZ); starting submission"
toast "auto-submit: STARTING submission"

# ---------------------------------------------------------------- pre-flight
log "--- pre-flight: rebuilding dossier ---"
rm -rf out && mkdir -p out
MAKEFUN_OUTPUT_DIR=out tsx main.ts >>"$LOG" 2>&1 || die "main.ts failed to write the dossier"
[ -s out/dossier.json ] || die "out/dossier.json missing"

log "--- pre-flight: bundling this session's transcripts ---"
node "$CLI" bundle \
  --repo . \
  --out "$BUNDLE" \
  --opencode-dir "$OCDB" \
  --system-prompt "$SYSPROMPT" \
  --mcp none \
  --effort high \
  --prompt-origin typed \
  >>"$LOG" 2>&1 || die "bundle refused the run record (see log above)"
[ -s "$BUNDLE" ] || die "transcripts.tar.gz was not written"

log "--- pre-flight: check ---"
node "$CLI" check --kit "$KIT" --repo . --transcripts "$BUNDLE" >"$CHK" 2>&1
log "check finished (see auto_check.txt); failures:"
grep -E '^FAIL' "$CHK" | while IFS= read -r line; do log "  $line"; done

# Gate rows that mean the entry would be refused on its transcripts.
fatal=""
for g in transcripts_present transcripts_recorded thinking_wellformed thinking_in_window \
         thinking_reproduces thinking_turns thinking_priced thinking_revised \
         transcripts_run_record thinking_own_work; do
  if grep -qE "^FAIL +${g}( |$)" "$CHK"; then fatal="$fatal $g"; fi
done

if [ -n "$fatal" ]; then
  log "BLOCKED: transcript gate(s) still failing:$fatal"
  log "BLOCKED: not creating a repository and not submitting, because a refused entry"
  log "BLOCKED: still consumes the day's submission limit (RULES.txt)."
  log "BLOCKED: the entry needs a session that STARTED at or after 2026-11-26T05:39:00Z,"
  log "BLOCKED: with the site's source actually written in it."
  toast "auto-submit BLOCKED: transcript gates fail, nothing uploaded"
  exit 2
fi

if [ "${FORCE_SUBMIT:-0}" = "1" ]; then
  log "FORCE_SUBMIT=1: continuing even though check printed a failure"
fi

# ---------------------------------------------------------------- GitHub repo
log "--- creating public GitHub repository ---"
TOKEN=$(sed -n 's#^https://[^:]*:\([^@]*\)@github.com.*#\1#p' "$HOME/.git-credentials" | head -1)
[ -n "$TOKEN" ] || die "no GitHub token in ~/.git-credentials"

LOGIN=$(curl -s -m 20 -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
  https://api.github.com/user | jq -r '.login // empty')
[ -n "$LOGIN" ] || die "GitHub token rejected"
log "GitHub account: $LOGIN"

create=$(curl -s -m 30 -X POST \
  -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
  https://api.github.com/user/repos \
  -d "{\"name\":\"$REPO_NAME\",\"private\":false,\"description\":\"Nusa Figures — Indonesia in numbers, a static national statistics site\"}")
html_url=$(printf '%s' "$create" | jq -r '.html_url // empty')
if [ -z "$html_url" ]; then
  err=$(printf '%s' "$create" | jq -r '.errors[0].message // .message // "unknown"')
  if printf '%s' "$err" | grep -qi "already exists"; then
    html_url="https://github.com/$LOGIN/$REPO_NAME"
    log "repository already exists, reusing $html_url"
  else
    die "repo create failed: $err"
  fi
fi
log "repository: $html_url"

log "--- pushing commit ---"
git rev-parse --git-dir >/dev/null 2>&1 || die "not a git repository"
git remote remove origin >/dev/null 2>&1
git remote add origin "https://x-access-token:$TOKEN@github.com/$LOGIN/$REPO_NAME.git"
git branch -M main
git push -u origin main --force >>"$LOG" 2>&1 || die "git push failed"
COMMIT=$(git rev-parse HEAD)
log "pushed commit $COMMIT"

# ---------------------------------------------------------------- submit
log "--- submit ---"
[ -f "$KEYPAIR" ] || die "wallet keypair not found at $KEYPAIR"
node "$CLI" submit \
  --competition "$SLUG" \
  --repo-url "$html_url" \
  --commit "$COMMIT" \
  --bundle "$BUNDLE" \
  --keypair "$KEYPAIR" \
  --title "Nusa Figures — Indonesia in Numbers" \
  >>"$LOG" 2>&1
status=$?
if [ $status -eq 0 ]; then
  log "SUBMITTED: $html_url@$COMMIT"
  toast "auto-submit: SUBMITTED OK"
else
  log "submit exited $status (see log above)"
  toast "auto-submit: submit FAILED (exit $status)"
fi
exit $status
