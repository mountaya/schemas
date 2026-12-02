#!/usr/bin/env bash
# USAGE-START
# Releases the contract: the annotated tag v<X.Y.Z> on the commit CI passed, noted with its
# CHANGELOG.md section, pushed to the repository on Entire, then the wait for the public mirror on
# GitHub, where mirror.yml makes its GitHub Release. The docs site serves each tag's bundles from
# platform's next deploy.
#
#   mise run release <X.Y.Z> [--yes]
#   mise run release <X.Y.Z> --check
#   mise run release <X.Y.Z> --credentials
#
# <X.Y.Z> is the version VERSION holds, `v<X.Y.Z>` (`mise run version <X.Y.Z>` writes it), with a
# dated CHANGELOG.md section, past the newest `v*` tag. The release runs from `main`, clean, at the
# commit Entire's `main` is at, on which CI finished green. It asks before it tags; --yes answers
# yes. --check runs every check, says what a release would do, and changes nothing. --credentials
# checks the credentials a release needs: none, for this repository. Run again after
# a stop, it resumes: the tag made here, on Entire or on the mirror is taken as done. The repository
# on Entire is the remote `origin`; RELEASE_ENTIRE_REMOTE names another, and RELEASE_MIRROR_URL
# another mirror, for a test.
# USAGE-END
set -euo pipefail

# shellcheck source=../lib/common.sh
. "$(dirname "$0")/../lib/common.sh"
# shellcheck source=../lib/release.sh
. "$(dirname "$0")/../lib/release.sh"
answer_help "$@"
require_pinned node

root="$(cd "$(dirname "$0")/../.." && pwd -P)"
cd "$root"

version=""
yes=0
check=0
credentials=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --yes) yes=1 ;;
    --check) check=1 ;;
    --credentials) credentials=1 ;;
    -*) die "\`$1\` is no option of the release." "bash scripts/release/release.sh --help" ;;
    *)
      [ -z "$version" ] || die "The release takes one version, and was given \`$version\` and \`$1\`." "mise run release <X.Y.Z>"
      version="$1"
      ;;
  esac
  shift
done
[ -n "$version" ] || die "The release takes the version it releases." "mise run release <X.Y.Z>, such as: mise run release 0.10.0"
entire="${RELEASE_ENTIRE_REMOTE:-origin}"
tag="v$version"
if [ "$credentials" -eq 1 ]; then
  ok "A release of the contract needs no credential beyond Entire's login."
  exit 0
fi

release_checks "$entire" "$version"
stated="$(tr -d '[:space:]' <VERSION 2>/dev/null || true)"
if [ "$stated" != "$tag" ]; then
  release_refuse "VERSION holds ${stated:-nothing}, and the release is $tag, so the tag and the contract every
SDK records would part ways.

  Fix: mise run version $version, commit it as \"version: Release $tag\", push main, then run the
  release again once CI passed."
elif ! release_dated CHANGELOG.md "$version"; then
  release_refuse "CHANGELOG.md has no dated section for $tag, so the release would say nothing of what moved.

  Fix: mise run version $version, which dates the [Unreleased] notes, commit it, push main, then run
  the release again once CI passed."
fi
release_refused "the contract $tag"

echo ""
echo "${PF_BOLD}The release of the contract $tag:${PF_RESET}"
echo "  1. The annotated tag $tag on $(git rev-parse --short=12 HEAD), noted with its CHANGELOG.md section."
echo "  2. $tag pushed alone to $entire ($(git remote get-url "$entire")): main is there already."
echo "  3. A wait until the mirror, $RELEASE_MIRROR, lists it: mirror.yml pushes it and makes its GitHub Release."
echo ""
if [ "$check" -eq 1 ]; then
  ok "Every check passed: nothing was tagged or pushed."
  exit 0
fi
release_confirm "the contract $tag" "$yes"

release_lock
notes="$(release_git_dir)/mountaya/release/notes-$tag"
mkdir -p "$(dirname "$notes")"
release_notes CHANGELOG.md "$version" >"$notes"
release_tag "$tag" "schemas $tag" "$notes"
rm -f "$notes"
release_push_tag "$entire" "$tag"
release_wait_mirror "$tag"
ok "The contract $tag is released: $RELEASE_MIRROR/releases/tag/$tag"
