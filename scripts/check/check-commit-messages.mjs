// Fails when a commit message about to be pushed carries an unfinished note.
//
// check-no-internal-references.mjs asks this of every file that ships. A commit message
// is the one surface it cannot reach, and the surface where the answer matters most: a
// note in a description is one edit and a rebuild, the same note in a message is a
// rewritten history that everybody who already cloned has to recover from. It is also
// the first thing a reader of the history meets, before any document.
//
// Asked of a RANGE rather than of the whole history: a message already published cannot
// be reworded without rewriting that history, so asking about it would fail every run
// that follows. The range is the commits the next push would carry, `@{upstream}..HEAD`,
// meaning what this branch holds that the remote branch it tracks does not. That is read
// from the local copy of the remote branch, so it is as current as the last fetch, and a
// stale copy only widens the range to messages that are already published and were asked
// about when they were pushed. With no upstream configured, the head commit alone. An
// explicit range, `node scripts/check/check-commit-messages.mjs <from>..<to>`, overrides both.
//
// The vocabulary lives here rather than in the runner because a file holding a pattern
// matches it: every other script is scanned by check-no-internal-references.mjs, and this
// file is exempted there by name, as that script is itself. The exemption hides nothing,
// because the shape below names nothing internal.
import { execFileSync } from "node:child_process";

const UNFINISHED = /(^|[^A-Za-z0-9])(TODO|FIXME|HACK|XXX|WIP|TBD)([^A-Za-z0-9]|$)/i;

// The upstream range, or undefined when this branch tracks nothing. `git log -1` on the
// upstream is the read-only way to ask whether it resolves.
const upstreamRange = () => {
  try {
    execFileSync("git", ["log", "-1", "--format=%H", "@{upstream}"], { encoding: "utf8", stdio: "pipe" });
    return "@{upstream}..HEAD";
  } catch {
    return undefined;
  }
};

const range = process.argv[2] || upstreamRange();

// `%H %s` then the body, so a match in a subject line reports which commit carries it.
// A range naming a commit this checkout does not hold is not a pass: it is a question
// that was not asked, so it falls back to the head commit rather than to nothing.
const read = (revisions) => execFileSync("git", ["log", "--format=%H %s%n%b", ...revisions], { encoding: "utf8" });

let messages;
let where;
try {
  if (range === undefined || range === "") throw new Error("no range given");
  messages = read([range]);
  where = range;
} catch {
  messages = read(["-1", "HEAD"]);
  where = "HEAD";
}

const offences = messages
  .split("\n")
  .filter((line) => UNFINISHED.test(line))
  .map((line) => line.trim());

if (offences.length > 0) {
  console.error(`A commit message in ${where} carries an unfinished note:\n`);
  for (const offence of offences) console.error(`  ${offence}`);
  console.error(
    `\nA message is published with the repository and cannot be rebuilt out of it the way ` +
      `a description can. Reword it before it is pushed.`,
  );
  process.exit(1);
}
console.log(`No unfinished note in the commit messages for ${where}.`);
