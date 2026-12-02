// Fails when `VERSION` is not a contract tag, or names a tag nobody wrote down.
//
// The form first. The tag versions the contract, and the generated client records it in a
// SCHEMA_VERSION constant, so a malformed one propagates into a published client that cannot
// answer which contract it speaks. check:surfaces asks the same of the form, because it reads
// VERSION to compare it with each bundle's `info.version`; it is asked here as well so the
// question has an answer before anything is rebuilt.
//
// Then the record. `VERSION` moving is how a contract change is versioned, and a move nobody
// RECORDED is a tag that ships with an empty `[Unreleased]` and no section of its own: a
// contract nobody can diff by reading, which is what the changelog exists to make possible.
//
// Two shapes are correct, and this repository uses the second while a tag is still being
// assembled. Either `VERSION` names a released, dated section, meaning the tag has shipped,
// or it does not, and `[Unreleased]` carries the entries that will become it. What is wrong is
// neither: a tag ahead of the newest dated section with nothing written under `[Unreleased]`.

import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");

const version = readFileSync(join(ROOT, "VERSION"), "utf8").trim();
if (!/^v\d+\.\d+\.\d+$/.test(version)) {
  console.error(`VERSION is "${version}", expected the form vMAJOR.MINOR.PATCH`);
  process.exit(1);
}

const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
const escaped = version.replaceAll(".", "\\.");

if (new RegExp(`^## \\[${escaped}\\] - \\d{4}-\\d{2}-\\d{2}$`, "m").test(changelog)) {
  console.log(`VERSION is ${version}, and CHANGELOG.md has a released section for it.`);
  process.exit(0);
}

// Everything between `## [Unreleased]` and the next `## [` heading, with blank lines and the
// placeholder line removed. What is left is the entries.
const lines = changelog.split("\n");
const start = lines.findIndex((line) => line.startsWith("## [Unreleased]"));
const rest = start === -1 ? [] : lines.slice(start + 1);
const end = rest.findIndex((line) => line.startsWith("## ["));
const entries = (end === -1 ? rest : rest.slice(0, end)).filter(
  (line) => line.trim() !== "" && !/^nothing yet\.$/i.test(line),
);

if (entries.length === 0) {
  console.error(
    `VERSION is ${version}, CHANGELOG.md has no dated section for it, and [Unreleased] is empty. ` +
      `Record what moved, or date the section.`,
  );
  process.exit(1);
}

console.log(`VERSION is ${version}, recorded under [Unreleased].`);
