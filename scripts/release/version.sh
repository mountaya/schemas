#!/usr/bin/env bash
# USAGE-START
# Writes a release of the contract into its files: VERSION (`v<X.Y.Z>`), the `info.version` of
# both specifications, the README's versioned URLs and the CHANGELOG's `[Unreleased]` notes,
# dated, then the bundles and the SDK model rebuilt from them, which carry the version too.
#
#   mise run version <X.Y.Z>
#
# It edits files alone, so an agent may run it, and run again it changes nothing. Commit what it
# wrote as "version: Release v<X.Y.Z>" and push main: `mise run release <X.Y.Z>` tags that commit,
# once CI passed on it. The version follows the bump rules of the README.
# USAGE-END
set -euo pipefail

# shellcheck source=../lib/common.sh
. "$(dirname "$0")/../lib/common.sh"
# shellcheck source=../lib/release.sh
. "$(dirname "$0")/../lib/release.sh"
answer_help "$@"
require_pinned node
require_pinned npm

root="$(cd "$(dirname "$0")/../.." && pwd -P)"
cd "$root"

version="${1:-}"
[ "$#" -le 1 ] || die "The version takes one argument, and was given $#." "mise run version <X.Y.Z>, such as: mise run version 0.10.0"
release_is_version "$version" || die "\`$version\` is no release version: a release is MAJOR.MINOR.PATCH, each a number with no leading zero." \
  "mise run version <X.Y.Z>, such as: mise run version 0.10.0"

if ! release_dated CHANGELOG.md "$version" && [ -z "$(awk '/^## \[Unreleased\]/ { inside = 1; next } inside && /^## \[/ { exit } inside && NF { print; exit }' CHANGELOG.md)" ]; then
  die "CHANGELOG.md has no section for v$version and nothing under \`## [Unreleased]\`, so the release would say nothing of what moved." \
    "Record what moved under \`## [Unreleased]\`, then run this again."
fi

previous="$(tr -d '[:space:]' <VERSION)"
printf 'v%s\n' "$version" >VERSION
# Both specifications' own version, the one line `version:` holds under `info`.
for spec in openapi/api/index.yaml openapi/tiles/index.yaml; do
  sed -E -i.bak "s/^  version: \"[^\"]*\"$/  version: \"$version\"/" "$spec"
  rm -f "$spec.bak"
done
# The README's commands fetch the bundles of the current tag.
if [ -n "$previous" ] && [ "$previous" != "v$version" ]; then
  sed -i.bak "s#docs\.mountaya\.com/schemas/$previous/#docs.mountaya.com/schemas/v$version/#g" README.md
  rm -f README.md.bak
fi
dated="$(mktemp)"
# The contract's sections are headed by its tag, `## [v<X.Y.Z>] - <date>`.
release_date_unreleased CHANGELOG.md "v$version" >"$dated"
mv "$dated" CHANGELOG.md
npm run --silent build >/dev/null
ok "The contract is v$version in VERSION, both specifications, the README, the CHANGELOG, the bundles and the SDK model."
echo "Commit it as \"version: Release v$version\", push main, then, once CI passed: mise run release $version"
