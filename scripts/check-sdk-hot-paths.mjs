// Fails when the hot-path registry is not one every SDK's gate can read.
//
// `sdk/hot-paths.yaml` names every hot path some SDK budgets: work that runs per pointer frame,
// per camera frame or per dispatch, whose failure no correctness test sees, because the output
// stays right while the count of work grows. Each SDK listed for an entry keeps a budget test of
// it, titled `hot-path budget <id>:`, or `hotPathBudget<Id>` where a language's test names cannot
// hold that title (sdk/SPEC.md §10), and fails its own gate without one, so the file is read in
// four repositories and a malformed entry fails all four at once, or, worse, budgets nothing in
// any of them without a word.
//
// This gate holds what every one of those readers relies on, and nothing more:
//
//   - an `id` a budget test's title can carry, kebab-case, listed once;
//   - `sdks`, the SDKs that budget it, drawn from the four and each named once, since a gate finds
//     the entries it owes a budget by its own name there;
//   - `holds`, the sentence saying what the budget holds, at least 40 characters and ending in a
//     full stop, since a label names a path without saying what its budget protects;
//   - no other field. A budget's number lives beside its test in each SDK and never here, because
//     a React render, a Flutter rebuild, a SwiftUI body and a Compose recomposition are different
//     units, and a field no gate defines is read by none of them.
//
// What it does NOT check is whether an SDK keeps the test. Only the SDK can see its own tree, so
// that half lives in each SDK repository, as the registry's coverage gate does (sdk/SPEC.md §10).
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

const FILE = "sdk/hot-paths.yaml";
// The SDKs a hot path may name, as every report and every SDK repository spells them.
const SDKS = new Set(["typescript", "dart", "swift", "kotlin"]);
// The id in a budget test's title, `hot-path budget <id>:`, as every SDK's gate reads it.
const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const FIELDS = new Set(["id", "sdks", "holds"]);
const SHORTEST = 40;

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

let document;
try {
  document = load(readFileSync(FILE, "utf8"));
} catch (error) {
  console.error(`${FILE}: is not readable YAML (${error.message}).`);
  process.exit(1);
}

check(
  document !== null && typeof document === "object" && Object.keys(document).join() === "paths",
  `${FILE}: holds ${JSON.stringify(Object.keys(document ?? {}))} at its top, where it holds ` +
    "`paths` alone. Every SDK's gate reads that list and nothing beside it.",
);
const paths = Array.isArray(document?.paths) ? document.paths : [];
check(
  paths.length > 0,
  `${FILE}: \`paths\` must be a non-empty list. An empty registry is one every SDK's gate agrees ` +
    "with at once, which is exactly the failure a budget gate is for.",
);

const ids = new Set();
const budgeted = new Map([...SDKS].map((sdk) => [sdk, 0]));
for (const [index, entry] of paths.entries()) {
  const at = `${FILE}: hot path #${index + 1}${typeof entry?.id === "string" ? ` (${entry.id})` : ""}`;

  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    problems.push(`${at}: must be a mapping of \`id\`, \`sdks\` and \`holds\`.`);
    continue;
  }

  const unknown = Object.keys(entry).filter((field) => !FIELDS.has(field));
  check(
    unknown.length === 0,
    `${at}: ${unknown.map((field) => `\`${field}\``).join(", ")} is no field of a hot path. A ` +
      "budget's number lives beside its test in each SDK, since a render, a rebuild, a body and a " +
      "recomposition are different units, and a field no gate defines is read by none.",
  );

  check(
    typeof entry.id === "string" && ID.test(entry.id),
    `${at}: \`id\` must be kebab-case, lowercase words and digits joined by hyphens. It is the ` +
      "name a budget test's title carries, `hot-path budget <id>:`, in every SDK.",
  );
  check(!ids.has(entry.id), `${at}: \`${entry.id}\` is listed twice.`);
  ids.add(entry.id);

  const sdks = Array.isArray(entry.sdks) ? entry.sdks : [];
  check(
    sdks.length > 0,
    `${at}: \`sdks\` must list the SDKs that budget it, one at least. A hot path no SDK budgets ` +
      "is a sentence nothing holds.",
  );
  const named = new Set();
  for (const sdk of sdks) {
    check(
      SDKS.has(sdk),
      `${at}: \`sdks\` names ${JSON.stringify(sdk)}, which is none of ${[...SDKS].join(", ")}. A ` +
        "gate finds the hot paths it owes a budget by its own name, so another spelling is a " +
        "budget no SDK keeps.",
    );
    check(!named.has(sdk), `${at}: \`sdks\` names ${sdk} twice.`);
    named.add(sdk);
    if (SDKS.has(sdk)) budgeted.set(sdk, budgeted.get(sdk) + 1);
  }

  const holds = typeof entry.holds === "string" ? entry.holds.trim() : "";
  check(
    holds.length >= SHORTEST,
    `${at}: \`holds\` must say what the budget holds in a sentence of ${SHORTEST} characters or ` +
      "more. A label names the path without saying what its budget protects.",
  );
  check(
    holds.endsWith("."),
    `${at}: \`holds\` must end in a full stop: it is a sentence saying what the budget holds, ` +
      "not a label.",
  );
}

if (problems.length > 0) {
  console.error(`${problems.length} hot-path registry problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

console.log(
  `The hot-path registry holds ${paths.length} hot paths, each with the sentence its budget ` +
    `holds: ${[...budgeted].map(([sdk, count]) => `${count} budgeted by ${sdk}`).join(", ")}.`,
);
