#!/usr/bin/env bash
#
# Fails when the repository is missing the file that licenses it, or tracks a file that must
# never ship. Every question here is asked of the git index rather than of the working tree,
# because the index is what a push publishes.
#
#   - LICENSE is present. Generating a client from these documents and shipping it is the
#     point, which only holds while the terms that permit it travel with them.
#
#   - Per-machine state is not tracked: .DS_Store, and the local half of the agent setup
#     (.claude/settings.local.json, .claude/worktrees, what Entire writes beside its
#     settings while a session runs, and the agent guide `entire brain setup` writes for
#     this machine's Brain). The shared half of the agent setup DOES ship, so a
#     contributor's agent starts with the same rules as everyone's: AGENTS.md, .agents/,
#     .claude/settings.json, all rendered from .agents/manifest.json.
#     check:leaks scans that half like any other file. What it must never see published is
#     the local half, which can hold a person's own allowlist or a session transcript.
#
# Usage:
#   bash scripts/check/check-repository.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
. "$ROOT/scripts/lib/common.sh"
answer_help "$@"

cd "$ROOT"

status=0

# Present on disk AND in the index: a LICENSE that exists only in this working tree is one a
# push leaves behind.
if [ -f LICENSE ] && git ls-files --error-unmatch LICENSE >/dev/null 2>&1; then
  echo "LICENSE is present and tracked."
else
  echo "LICENSE is missing or untracked. The terms that permit generating and shipping a client travel with the documents." >&2
  status=1
fi

for path in .DS_Store .claude/settings.local.json .claude/worktrees \
  .entire/settings.local.json .entire/metadata .entire/logs .entire/tmp .entire/agent-guide.md; do
  tracked="$(git ls-files -- "$path")"
  if [ -n "$tracked" ]; then
    {
      echo "$path is tracked. It is listed in .gitignore because it is not part of the API"
      echo "contract, and an ignore rule does not apply to a file that is already tracked."
      echo "Drop it from the index with a cached-only removal and keep it out."
      printf '%s\n' "$tracked" | sed 's/^/  tracked: /'
    } >&2
    status=1
  fi
done

[ "$status" -eq 0 ] || exit 1
echo "Neither .DS_Store nor the local agent state is tracked."
