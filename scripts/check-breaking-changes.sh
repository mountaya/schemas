#!/usr/bin/env bash
#
# Fails when the contract breaks a caller under a version bump too small to carry it.
#
# README.md states a versioning contract (removing an operationId is MAJOR, adding a
# required field is MAJOR, adding an optional one is MINOR) and a stated contract nothing
# checks is a suggestion. Every other gate asks whether the contract is well formed. This one
# asks whether it is the SAME contract, which is the only question a caller who already
# pinned a tag actually has.
#
# Compared against the previous tag rather than against `main`: `main` is where the next tag
# is assembled, so a breaking change is expected there and only becomes a promise when it
# ships. The previous tag is the highest `v*` tag THIS CLONE holds, read without fetching, so
# a clone that has not fetched the newest tag compares against an older one.
#
# A clone that holds no `v*` tag fails, naming the tag to create: CHANGELOG.md records the
# releases, and a release with no tag is one this gate cannot compare against, so passing
# there would wave every breaking change through unseen. One case passes: VERSION moves from
# the newest release CHANGELOG.md records by a bump that permits breaking changes. There the
# comparison only lists what changed and fails nothing, so not running it misses nothing.
# This repository's history was started afresh on 2026-11-02, and v0.6.0 was released from
# the history it replaced, so no clone can hold that tag: it is that case until v0.7.0 is
# tagged.
#
# There is no override. A breaking change is allowed, it just has to arrive as a MAJOR bump,
# which is a decision a human makes by moving VERSION, not something a gate waves through.
#
# Reaches the network: the GraphQL diff runs a pinned @graphql-inspector/cli through npx.
# oasdiff is a Go binary and the npm package of that name is a placeholder with no `bin`, so
# it is not run through npx. mise.toml pins it and `mise install` puts it on the PATH; the
# digest of the binary is checked here, against the release this script was written for, so a
# diff that decides whether a change ships is never a binary anybody could publish over.
#
# Usage:
#   bash scripts/check-breaking-changes.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=lib/common.sh
. "$ROOT/scripts/lib/common.sh"
answer_help "$@"
require_pinned npx

cd "$ROOT"

current="$(cat VERSION)"
major_of() { echo "${1#v}" | cut -d. -f1; }
minor_of() { echo "${1#v}" | cut -d. -f2; }

# Which bump licenses a breaking change depends on whether the MAJOR is 0. At 1.0 and above
# it is a MAJOR, as README.md's table says. Below it, semver gives a 0.y bump the standing a
# MAJOR bump has from 1.0 on, so a MINOR bump carries one. Both readings are written down:
# the README says the same thing in prose, and this is the half that fails a run.
licensed_from() {
  if [ "$(major_of "$current")" != "$(major_of "$1")" ]; then
    echo "VERSION moves $1 -> $current, a MAJOR bump: breaking changes are permitted."
  elif [ "$(major_of "$current")" = "0" ] && [ "$(minor_of "$current")" != "$(minor_of "$1")" ]; then
    echo "VERSION moves $1 -> $current, a MINOR bump below 1.0: breaking changes are permitted."
  else
    return 1
  fi
}

previous="$(git for-each-ref --sort=-v:refname --format='%(refname:short)' 'refs/tags/v*' | head -n 1)"
if [ -z "$previous" ]; then
  # The newest release CHANGELOG.md records, the tag this clone should hold.
  released="$(sed -n 's/^## \[\(v[0-9][0-9.]*\)\].*/\1/p' CHANGELOG.md | head -n 1)"
  if [ -n "$released" ] && licensed_from "$released"; then
    echo "This clone holds no v* tag, and a comparison against $released could list changes but fail none: skipped."
    exit 0
  fi
  {
    echo "This clone holds no v* tag, so nothing tells a breaking change from a permitted one."
    if [ -n "$released" ]; then
      echo "CHANGELOG.md records $released as released: tag the commit it was released from as $released"
      echo "(git tag $released <commit>), fetch the tags if they exist elsewhere, and run this again."
    else
      echo "Tag the last release as v<VERSION>, or fetch the tags if they exist elsewhere."
    fi
  } >&2
  exit 1
fi
echo "Comparing against $previous"

breaking_allowed=no
if licensed_from "$previous"; then
  breaking_allowed=yes
fi

# The oasdiff version is pinned in mise.toml. The digests below are of the `oasdiff` binary
# inside each platform's release archive for that version, taken after checking each archive
# against the release's own checksums. Moving the pin means taking new digests the same way;
# a version this table does not describe fails rather than running unverified.
OASDIFF_VERSION=1.33.0
oasdiff_digest() {
  case "$(uname -s)/$(uname -m)" in
    Darwin/*)              echo 14259eae1a315b73ea730e9f5ad4dc30eef4c1caaf0fe6511da913c74ec3106d ;;
    Linux/x86_64)          echo fa65aae43c867e9f79da9cb121d3c1a113637883afe014c0680fd5b50696f416 ;;
    Linux/aarch64|Linux/arm64) echo 05baaaad3cf4576f95b72ebd0f40052ef3a6873c6c347fb5e5905071255e4aff ;;
    *)                     echo "" ;;
  esac
}
sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

OASDIFF="$(command -v oasdiff || true)"
if [ -z "$OASDIFF" ]; then
  echo "oasdiff is not on the PATH. Run it through mise (mise run ci), which installs the version mise.toml pins." >&2
  exit 1
fi
expected="$(oasdiff_digest)"
if [ -z "$expected" ]; then
  echo "No oasdiff $OASDIFF_VERSION digest is recorded for $(uname -s)/$(uname -m) in scripts/check-breaking-changes.sh." >&2
  exit 1
fi
actual="$(sha256_of "$OASDIFF")"
if [ "$actual" != "$expected" ]; then
  {
    echo "$OASDIFF is not the oasdiff $OASDIFF_VERSION release binary for $(uname -s)/$(uname -m)."
    echo "  expected sha256 $expected"
    echo "  actual   sha256 $actual"
    echo "If mise.toml moved the pin, take the new digests from that release and update this script."
  } >&2
  exit 1
fi
"$OASDIFF" --version

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$WORK/previous"
for bundle in api tiles; do
  if ! git show "$previous:openapi/$bundle.yaml" > "$WORK/previous/$bundle.yaml" 2>/dev/null; then
    echo "openapi/$bundle.yaml did not exist at $previous; skipping it."
    continue
  fi
  if [ "$breaking_allowed" = yes ]; then
    "$OASDIFF" changelog "$WORK/previous/$bundle.yaml" "openapi/$bundle.yaml"
  else
    "$OASDIFF" breaking --fail-on ERR "$WORK/previous/$bundle.yaml" "openapi/$bundle.yaml"
  fi
done

# The SDL is authored as many documents and consumed as one, so it is concatenated the same
# way check-graphql-schema.mjs and the SDK model concatenate it: sorted by name.
concat() { for f in $(printf '%s\n' "$1"/*.graphqls | sort); do cat "$f"; echo; done; }
if git show "$previous:graphql/data" >/dev/null 2>&1; then
  mkdir -p "$WORK/previous-sdl"
  git archive "$previous" graphql/data | tar -x -C "$WORK/previous-sdl"
  concat "$WORK/previous-sdl/graphql/data" > "$WORK/previous.graphql"
  concat graphql/data > "$WORK/current.graphql"
  if [ "$breaking_allowed" = yes ]; then
    npx --yes @graphql-inspector/cli@7.0.0 diff "$WORK/previous.graphql" "$WORK/current.graphql" || true
  else
    npx --yes @graphql-inspector/cli@7.0.0 diff "$WORK/previous.graphql" "$WORK/current.graphql"
  fi
else
  echo "graphql/data did not exist at $previous; skipping the SDL diff."
fi
