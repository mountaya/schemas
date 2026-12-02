// What scripts/check/check-no-internal-references.mjs skips of the Go-selector rule, and what it still
// reads: a name in the registry's `published:` blocks, in PARITY.md's "Published names" section
// and in a report's `published` object is an SDK's own spelling and is skipped, while the same
// text anywhere else in those files, or in any other file, is still a leak, and every other rule
// still reads those spans.
//
//   node --test scripts/check/check-no-internal-references.test.mjs
//
// This file is scanned like any other, so the selector-shaped name it proves with is invented and
// assembled when the test runs, and so is the em dash: written out, either would be a leak here.

import assert from "node:assert/strict";
import test from "node:test";

import { leaksIn, SHAPED } from "./check-no-internal-references.mjs";

// A member of a nested type, written through the type's path, as a Swift column spells one.
const SELECTOR = ["Widget", "Kind", "folded"].join(".");
const SELECTOR_FOUND = ["Widget", "Kind"].join(".");
const EM_DASH = String.fromCodePoint(0x2014);

/** A registry of one entry, its `rule` and its Swift column given, and a field after the block. */
const registry = ({ rule = "A rule written in plain words.", swift = "widgetFolded", after = "" }) =>
  [
    "# Every capability an SDK implements.",
    "",
    "version: 11",
    "",
    "capabilities:",
    "  - id: transport.example",
    "    layer: transport",
    "    api: true",
    "    rule: >-",
    `      ${rule}`,
    "    fixture: transport/example.json",
    "    published:",
    "      typescript:",
    "        - widgetFolded",
    "      dart:",
    "        - widgetFolded",
    "      swift:",
    `        - ${swift}`,
    "      kotlin:",
    "        - widgetFolded",
    ...(after === "" ? [] : [after]),
    "",
    "  - id: transport.next",
    "    layer: transport",
    "",
  ].join("\n");

/** PARITY.md's outline, with what stands in its legend and in its "Published names" section. */
const parity = ({ legend = "A legend.", named = "`widgetFolded`" }) =>
  [
    "# Parity",
    "",
    legend,
    "",
    "## Transport",
    "",
    "| Capability | TypeScript | Dart | Swift | Kotlin |",
    "| --- | --- | --- | --- | --- |",
    "| `transport.example` | ✅ | ✅ | ✅ | ✅ |",
    "",
    "## Published names",
    "",
    "### Transport",
    "",
    "| Capability | TypeScript | Dart | Swift | Kotlin |",
    "| --- | --- | --- | --- | --- |",
    `| \`transport.example\` | \`widgetFolded\` | \`widgetFolded\` | ${named} | \`widgetFolded\` |`,
    "",
    "## Reading a 🚧",
    "",
    "A closing word.",
    "",
  ].join("\n");

/** An SDK's report, as its conformance run writes it: statuses, then the names it verified. */
const report = ({ status = "pass", named = "widgetFolded", after = "" }) =>
  [
    "{",
    '  "capabilities": {',
    `    "transport.example": "${status}"`,
    "  },",
    '  "published": {',
    '    "transport.example": [',
    `      "${named}"`,
    "    ]",
    `  }${after === "" ? "" : ","}`,
    ...(after === "" ? [] : [`  "note": "${after}"`]),
    "}",
    "",
  ].join("\n");

const selectorLeaks = (found) => found.filter((leak) => leak.includes("a Go selector"));

test("a selector in a capability's rule is still a leak", () => {
  const found = leaksIn("sdk/registry.yaml", registry({ rule: `It reads ${SELECTOR} aloud.` }), SHAPED);

  assert.equal(selectorLeaks(found).length, 1);
  assert.match(found[0], new RegExp(`^sdk/registry\\.yaml:10: a Go selector, not a wire fact: "${SELECTOR_FOUND}"`));
});

test("the same name inside a published: block is an SDK's spelling, and skipped", () => {
  assert.deepEqual(leaksIn("sdk/registry.yaml", registry({ swift: SELECTOR }), SHAPED), []);
});

test("with a name in each, the rule's is caught, on its own line, and the block's is not", () => {
  // Two names, since the scan reports each distinct match once and one name would hide a second.
  const other = ["Gadget", "Mode", "open"].join(".");
  const found = leaksIn(
    "sdk/registry.yaml",
    registry({ rule: `It reads ${SELECTOR} aloud.`, swift: other }),
    SHAPED,
  );

  assert.equal(found.length, 1);
  assert.match(found[0], new RegExp(`^sdk/registry\\.yaml:10: a Go selector, not a wire fact: "${SELECTOR_FOUND}"`));
});

test("a field after the block is read again: the block ends where its names do", () => {
  const found = leaksIn(
    "sdk/registry.yaml",
    registry({ swift: SELECTOR, after: `    note: ${SELECTOR}` }),
    SHAPED,
  );

  assert.equal(selectorLeaks(found).length, 1);
  assert.match(found[0], /^sdk\/registry\.yaml:21: /);
});

test("the skip is the registry's and PARITY.md's alone: the same block anywhere else is a leak", () => {
  for (const name of ["sdk/SPEC.md", "sdk/registry.yml", "openapi/api.yaml"]) {
    assert.equal(selectorLeaks(leaksIn(name, registry({ swift: SELECTOR }), SHAPED)).length, 1, name);
  }
});

test("every other rule still reads a published: block", () => {
  const found = leaksIn("sdk/registry.yaml", registry({ swift: `widget${EM_DASH}folded` }), SHAPED);

  assert.equal(found.length, 1);
  assert.match(found[0], /an em dash in public prose/);
});

test("a name in PARITY.md's Published names section is skipped, under its layer's heading too", () => {
  assert.deepEqual(leaksIn("sdk/PARITY.md", parity({ named: `\`${SELECTOR}\`` }), SHAPED), []);
});

test("the same name in PARITY.md's prose, before the tables or after them, is still a leak", () => {
  const before = leaksIn("sdk/PARITY.md", parity({ legend: `It reads ${SELECTOR} aloud.` }), SHAPED);
  assert.equal(selectorLeaks(before).length, 1);
  assert.match(before[0], /^sdk\/PARITY\.md:3: /);

  const after = leaksIn(
    "sdk/PARITY.md",
    parity({ named: `\`${SELECTOR}\`` }).replace("A closing word.", `It reads ${SELECTOR} aloud.`),
    SHAPED,
  );
  assert.equal(selectorLeaks(after).length, 1);
  assert.match(after[0], /^sdk\/PARITY\.md:21: /);
});

test("a name in a report's published object is skipped, in every SDK's report", () => {
  for (const sdk of ["typescript", "dart", "swift", "kotlin"]) {
    assert.deepEqual(leaksIn(`sdk/reports/${sdk}.json`, report({ named: SELECTOR }), SHAPED), [], sdk);
  }
});

test("the same name in another member of a report, or in a JSON file that is no report, is still a leak", () => {
  const status = leaksIn("sdk/reports/swift.json", report({ status: SELECTOR }), SHAPED);
  assert.equal(selectorLeaks(status).length, 1);
  assert.match(status[0], /^sdk\/reports\/swift\.json:3: /);

  const after = leaksIn("sdk/reports/swift.json", report({ named: SELECTOR, after: SELECTOR }), SHAPED);
  assert.equal(selectorLeaks(after).length, 1);
  assert.match(after[0], /^sdk\/reports\/swift\.json:10: /);

  for (const name of ["sdk/fixtures/transport/example.json", "sdk/reports/swift.json.bak", "sdk/reports/nested/swift.json"]) {
    assert.equal(selectorLeaks(leaksIn(name, report({ named: SELECTOR }), SHAPED)).length, 1, name);
  }
});

// A repository of ours that is not public, and the directory the release scripts keep their state
// in inside git's own, both assembled when the test runs: written out, the first would be a leak here.
const PRIVATE_REPOSITORY = ["mountaya", "platform"].join("/");
const RELEASE_STATE = ["mountaya", "release"].join("/");

/** The lines of `found` that name a repository that is not public. */
const repositoryLeaks = (found) => found.filter((line) => /names a repository that is not public/.test(line));

test("the release state inside git's own directory names no repository, after .git/ or $(release_git_dir)/", () => {
  for (const line of [`lock="$(release_git_dir)/${RELEASE_STATE}.lock"`, `release_ran() { [ -f "$(release_git_dir)/${RELEASE_STATE}/$1-$2" ]; }`, `a marker under .git/${RELEASE_STATE}/ per commit`]) {
    assert.deepEqual(repositoryLeaks(leaksIn("scripts/lib/release.sh", line, SHAPED)), [], line);
  }
});

test("a repository that is not public is still named one anywhere else, a path under another directory included", () => {
  for (const line of [`https://github.com/${PRIVATE_REPOSITORY}`, `cloned from ${PRIVATE_REPOSITORY} beside it`, `cd "$HOME/${PRIVATE_REPOSITORY}"`, `"$(pwd)/x/${RELEASE_STATE}"`]) {
    assert.equal(repositoryLeaks(leaksIn("README.md", line, SHAPED)).length, 1, line);
  }
});
