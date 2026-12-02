#!/usr/bin/env bash
#
# Builds the two published bundles, openapi/api.yaml and openapi/tiles.yaml, from the sources
# authored beside them.
#
#   openapi/api/index.yaml    -> openapi/api.yaml
#   openapi/tiles/index.yaml  -> openapi/tiles.yaml
#
# A bundle is a build artifact, not a source. Editing one by hand is undone by
# the next build, and `--check` is the gate that says so before a change is
# pushed: it rebuilds into a temporary directory and compares bytes, so a
# component or path edited without a rebuild fails loudly rather than shipping a
# bundle that describes the previous contract.
#
# Usage:
#   bash scripts/generate/build-bundles.sh            # write the bundles
#   bash scripts/generate/build-bundles.sh --check    # fail if either has drifted

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
. "$ROOT/scripts/lib/common.sh"
answer_help "$@"
require_pinned npm

cd "$ROOT"

MODE=write
if [ $# -gt 0 ]; then
  case "$1" in
    --check) MODE=check ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
fi

REDOCLY="$ROOT/node_modules/.bin/redocly"
if [ ! -x "$REDOCLY" ]; then
  echo "redocly is not installed. Run: npm ci" >&2
  exit 1
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Prepends the DO-NOT-EDIT header to a freshly bundled document. The header is
# part of the committed bytes, so it is written here rather than by hand, because a
# banner that drifted from the build would fail --check for a reason that has
# nothing to do with the contract.
banner_onto() {
  local surface="$1" bundled="$2" out="$3"
  {
    printf '# GENERATED FILE. DO NOT EDIT.\n'
    printf '#\n'
    printf '# Public bundle of openapi/%s/, built from the sources beside it.\n' "$surface"
    printf '# Regenerate with:\n'
    printf '#\n'
    printf '#   npm run build\n'
    printf '#\n'
    printf '# This is the input to SDK generation. Edit the sources, not this file.\n'
    cat "$bundled"
  } > "$out"
}

status=0
for surface in api tiles; do
  bundled="$WORK/$surface-bundled.yaml"
  staged="$WORK/$surface.yaml"
  target="$ROOT/openapi/$surface.yaml"

  "$REDOCLY" bundle "openapi/$surface/index.yaml" \
    --remove-unused-components \
    -o "$bundled" >/dev/null

  banner_onto "$surface" "$bundled" "$staged"

  # A bundle that lost operations still parses and still lints. A $ref that
  # cannot be resolved fails the bundle step above on its own, but a $ref that
  # resolves to the wrong document, or a path entry deleted from an index file,
  # bundles cleanly and takes its operations with it.
  #
  # Counted rather than merely present: "at least one operationId" passes on a
  # bundle that lost all but one. An entry of `webhooks` carries one as well, so the
  # Map Studio count is its operations and its webhook event types together. The expected count is written down per surface
  # and moves with a deliberate edit, which is the point: adding or removing an
  # operation is exactly the change that should not pass unnoticed.
  case "$surface" in
    api)   expected=200 ;;
    tiles) expected=19 ;;
    *)     echo "no expected operation count for surface $surface" >&2; exit 1 ;;
  esac

  actual="$(grep -c 'operationId:' "$staged")"
  if [ "$actual" -ne "$expected" ]; then
    {
      echo "openapi/$surface.yaml bundled to $actual operations, expected $expected."
      if [ "$actual" -lt "$expected" ]; then
        echo "Operations are missing: a path entry left an index file, or a \$ref there resolves to the wrong document."
      else
        echo "Operations were added."
      fi
      echo "If the change is deliberate, update the expected count in scripts/generate/build-bundles.sh"
      echo "and record what moved in CHANGELOG.md."
    } >&2
    exit 1
  fi

  if [ "$MODE" = check ]; then
    if [ ! -f "$target" ]; then
      echo "  openapi/$surface.yaml: missing from the working tree" >&2
      status=1
    elif ! cmp -s "$staged" "$target"; then
      printf '  openapi/%s.yaml: %s lines on disk, %s rebuilt, first difference at line %s\n' \
        "$surface" \
        "$(wc -l < "$target" | tr -d ' ')" \
        "$(wc -l < "$staged" | tr -d ' ')" \
        "$(cmp "$staged" "$target" 2>/dev/null | sed -n 's/.*line \([0-9]*\).*/\1/p' | head -1)" >&2
      status=1
    fi
  else
    cp "$staged" "$target"
    printf 'openapi/%s.yaml  %s operations\n' "$surface" "$(grep -c 'operationId:' "$staged")"
  fi
done

if [ "$MODE" = check ]; then
  if [ "$status" -ne 0 ]; then
    echo >&2
    echo "The bundles do not match the sources beside them." >&2
    echo "Rebuild them with npm run build, and commit them with the source change." >&2
    exit 1
  fi
  echo "Both bundles match their sources."
fi
