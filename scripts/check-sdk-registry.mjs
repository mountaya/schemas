// Fails when the capability registry and the conformance fixtures disagree.
//
// `sdk/registry.yaml` is the language-neutral statement of what every Mountaya SDK must do
// that OpenAPI cannot express: the retry schedule, the session-refresh timing, the error
// ladder, the geodesy, the unit vocabulary, the studio's closed sets. `sdk/fixtures/**.json`
// is the proof: golden inputs and their exact outputs, so parity between two SDKs is checked
// against JSON rather than by calling into whichever one was written first.
//
// The registry is hand-maintained, which is the cost this arrangement pays. This gate is what
// buys it back. It runs in BOTH directions, because each direction catches a different way the
// pair goes wrong:
//
//   - A fixture no entry names is a rule that is proven and never claimed. Nobody implements
//     it, because nothing tells a port author it exists.
//   - An entry naming a fixture that is not on disk is a rule that is claimed and never
//     proven. Every SDK reports conformance against a file that was renamed under it.
//
// The second half of the pair lives in each SDK repository and asks the opposite question:
// whether every registry entry has a conformance test. Neither gate can be written where the
// other one lives: this repository cannot see an SDK's tests, and an SDK cannot see whether a
// fixture here is orphaned.
//
// What is NOT checked is the VALUES. A fixture's expected outputs are the contract; this gate
// has no way to second-guess them and no business trying. What it checks is that the two
// documents describe the same set of capabilities.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

const SDK = "sdk";
const FIXTURES = join(SDK, "fixtures");
const LAYERS = new Set(["geo", "map", "studio", "transport"]);
const TOLERANCE_KINDS = new Set(["absolute", "angular", "relative"]);
const NON_FINITE_SPELLINGS = new Set(["-Infinity", "Infinity", "NaN"]);

// The version of the registry's content, which an SDK's conformance report is keyed on. It
// moves when a capability is removed or a fixture's expected values change, and PARITY.md then
// reads a report written against the previous one as no report at all rather than as ticks
// earned against cases that are no longer the contract. Held here as well as in the registry so
// that moving it is a decision made in two places rather than a number nudged in one.
//
// 2: `transport.quotas` removed; the credentials, pagination, retry, timeout, error, envelope
// and reconnect fixtures rewritten for the session-named user, cursors, `Idempotency-Key`,
// `If-Match`, request ids and rate-limit fields; studio entitlements in kebab case.
// 3: the pagination walk follows an empty page that names a cursor, and
// `transport.idempotency.answer-too-large` is `transport.idempotency.answer-unavailable`.
// 4: the studio's own capability `embed` is `embedding`, spelled as the usage surface it
// stands for.
// 5: `studio.entitlements` expects `publish`, the entitlement a studio offers publishing, the
// draft download and the ways into an embed by.
// 6: `transport.data.apq-refusal` reads the Data API's own answer with the extension off,
// GRAPHQL_VALIDATION_FAILED with `no operation provided`, as the declined protocol, and a parse
// failure as an ordinary one.
// 7: a ceiling is a 429 coded LIMIT_REACHED naming no wait: `transport.errors.ladder` classifies
// it as a `RateLimitError` in place of the 402 it was, `transport.retry.eligibility` never repeats
// it, and `studio.tool-errors.thrown` reads it as `limit-reached` in place of the 402 and the 403.
// 8: the slit of a full-turn sensor has a width: `studio.zones.geometry` expects a ring whose two
// radial edges stand two clearances apart at the inner radius, each circle in nine positions at
// least, in place of the ring that ran in and out along one radius.
// 9: `geo.layers.order` ranks the `itinerary_restrictions` source layer, and
// `geo.data.segment-groups` expects a collapsed group to carry its members' road access ranges,
// null where no member states them.
const REGISTRY_VERSION = 9;

const registry = load(readFileSync(join(SDK, "registry.yaml"), "utf8"));

check(
  registry?.version === REGISTRY_VERSION,
  `sdk/registry.yaml: \`version\` is ${registry?.version}, where this gate expects ${REGISTRY_VERSION}. ` +
    `Move both together, and only when a capability is removed or a fixture's expected values change.`,
);
check(
  Array.isArray(registry?.capabilities) && registry.capabilities.length > 0,
  "sdk/registry.yaml: `capabilities` must be a non-empty list. An empty registry satisfies " +
    "every rule below at once, which is exactly the failure a coverage gate is for.",
);

const capabilities = Array.isArray(registry?.capabilities) ? registry.capabilities : [];

// --- 1. every entry is well formed -----------------------------------------
//
// Each field is load-bearing somewhere: `id` keys an SDK's conformance report, `layer` decides
// which package of that SDK owns it, `api` decides whether a consumer can see it, and `rule` is
// what a port author reads before writing anything. A missing one is not a formatting problem,
// it is a capability nobody can act on.
const ids = new Set();
for (const [index, entry] of capabilities.entries()) {
  const at = `sdk/registry.yaml: capability #${index + 1}`;

  check(
    typeof entry?.id === "string" && /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(entry.id),
    `${at}: \`id\` must be a lowercase dotted identifier. It is the key an SDK's conformance ` +
      `report is written against, so it is never renamed once published.`,
  );
  check(!ids.has(entry?.id), `${at}: \`${entry?.id}\` is declared twice.`);
  ids.add(entry?.id);

  check(
    LAYERS.has(entry?.layer),
    `${at} (${entry?.id}): \`layer\` must be one of ${[...LAYERS].join(", ")}. The layer is ` +
      `what decides which package of an SDK owns the rule, and every SDK draws the same layers.`,
  );
  check(
    typeof entry?.api === "boolean",
    `${at} (${entry?.id}): \`api\` must say whether this is a surface a consumer calls or ` +
      `behaviour they only observe. The two are shipped differently in every language.`,
  );
  check(
    typeof entry?.rule === "string" && entry.rule.trim().length > 20,
    `${at} (${entry?.id}): \`rule\` must state the capability in one sentence. A rule that ` +
      `needs two sentences is two capabilities.`,
  );
  // One sentence: a full stop, a question or an exclamation followed by more text ends one. A
  // code span is read as a word, since a member or a value inside one may hold a full stop.
  check(
    typeof entry?.rule !== "string" ||
      !/[.!?]\s+\S/.test(entry.rule.replace(/`[^`]*`/g, "code").trim()),
    `${at} (${entry?.id}): \`rule\` holds more than one sentence. Join them into one claim, or ` +
      `split the entry into two capabilities, each with its fixture.`,
  );
  check(
    typeof entry?.fixture === "string" && entry.fixture.endsWith(".json"),
    `${at} (${entry?.id}): \`fixture\` must name a file under sdk/fixtures/. A capability with ` +
      `no fixture is one the next SDK reimplements from prose, which is what this tree ends.`,
  );
}

// --- 2. every entry's fixture exists, and says it is that capability --------
//
// The `capability` key inside the fixture is what makes the reference two-way. Without it a
// fixture could be pointed at by the wrong entry and both documents would still parse.
const claimed = new Set();
for (const entry of capabilities) {
  if (typeof entry?.fixture !== "string") continue;

  const path = join(FIXTURES, entry.fixture);
  let fixture;

  try {
    fixture = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    problems.push(
      `sdk/registry.yaml: \`${entry.id}\` names ${entry.fixture}, which is not readable JSON ` +
        `under sdk/fixtures/. Every SDK reports conformance for this entry against that file.`,
    );
    continue;
  }

  claimed.add(entry.fixture);

  check(
    fixture.capability === entry.id,
    `${entry.fixture}: says it proves \`${fixture.capability}\` while the registry points at ` +
      `it from \`${entry.id}\`. The reference is two-way on purpose, and one direction alone lets ` +
      `an entry adopt the wrong fixture and still parse.`,
  );
  check(
    typeof fixture.description === "string" && fixture.description.length > 40,
    `${entry.fixture}: needs a \`description\` a port author can read before implementing. The ` +
      `registry's one sentence says WHAT the rule is; this says how to read the cases.`,
  );
  check(
    Array.isArray(fixture.cases) && fixture.cases.length > 0,
    `${entry.fixture}: \`cases\` must be a non-empty list. A fixture with no cases passes every ` +
      `conformance run in every language.`,
  );

  const names = new Set();
  for (const [index, kase] of (fixture.cases ?? []).entries()) {
    const at = `${entry.fixture}: case #${index + 1}`;

    check(
      typeof kase?.name === "string" && kase.name.length > 0,
      `${at}: needs a \`name\`. A failing case is reported by name, in a language whose test ` +
        `runner knows nothing about this file.`,
    );
    check(!names.has(kase?.name), `${at}: \`${kase?.name}\` is declared twice.`);
    names.add(kase?.name);

    check(
      Object.hasOwn(kase ?? {}, "input"),
      `${at} (${kase?.name}): needs an \`input\`, even where it is \`{}\`. A case with no input ` +
        `is asserting a constant, and a constant belongs in the fixture's \`constants\` block.`,
    );
    check(
      Object.hasOwn(kase ?? {}, "expect"),
      `${at} (${kase?.name}): needs an \`expect\`. A case with no expectation is a case that ` +
        `cannot fail.`,
    );
  }

  // A tolerance is one of the kinds SPEC.md §10 defines. A harness fails a kind it does not
  // know, so a fixture stating one would fail in every language at once.
  if (fixture.tolerance !== undefined) {
    check(
      TOLERANCE_KINDS.has(fixture.tolerance?.kind) && typeof fixture.tolerance?.value === "number",
      `${entry.fixture}: \`tolerance\` must be { kind, value } with a kind SPEC.md §10 defines ` +
        `(${[...TOLERANCE_KINDS].join(", ")}) and a number.`,
    );
  }

  // A number JSON cannot carry is spelled `{ "$number": "NaN" | "Infinity" | "-Infinity" }`,
  // and nothing else is written under the key: a harness decodes the one-key spelling and
  // leaves anything else as data, so a misspelt one would compare as an object in silence.
  const misspelt = [];
  const spellings = (value, path) => {
    if (Array.isArray(value)) {
      value.forEach((member, index) => spellings(member, `${path}[${index}]`));
      return;
    }
    if (value === null || typeof value !== "object") return;
    if (Object.hasOwn(value, "$number")) {
      if (Object.keys(value).length !== 1 || !NON_FINITE_SPELLINGS.has(value.$number)) {
        misspelt.push(path);
      }
      return;
    }
    for (const [key, member] of Object.entries(value)) spellings(member, `${path}.${key}`);
  };
  spellings(fixture.cases, "cases");
  check(
    misspelt.length === 0,
    `${entry.fixture}: ${misspelt.join(", ")} must be exactly { "$number": "NaN" }, ` +
      `{ "$number": "Infinity" } or { "$number": "-Infinity" } (SPEC.md §10).`,
  );

  // And the cases must disagree with each other about something.
  //
  // This is the one question here that is about the CONTENT of a fixture, and it is worth the
  // exception because of what it costs to get wrong. A fixture is read as proof that a rule
  // holds, and an SDK passes it by returning whatever every case expects: status codes mapped
  // to error classes, written as cases that all expect one class, is a suite that a single
  // unconditional `throw` satisfies in full. It is not that the expected values
  // are RIGHT, which this gate has no way to second-guess and no business trying, but that the
  // fixture draws at least one distinction, so that passing it is evidence of something.
  //
  // A single-case fixture is exempt. One case cannot disagree with itself, and a rule with one
  // input is a legitimate shape: an invariant constant, or a closed set with one member.
  const outcomes = new Set((fixture.cases ?? []).map((kase) => JSON.stringify(kase?.expect)));

  check(
    (fixture.cases ?? []).length < 2 || outcomes.size > 1,
    `${entry.fixture}: all ${fixture.cases?.length} cases expect the same value. A fixture whose ` +
      `every case shares one expectation is passed by an implementation that returns that value ` +
      `unconditionally, so conformance against it is not evidence the rule holds.`,
  );
}

// --- 3. nothing under sdk/fixtures/ is orphaned -----------------------------
//
// The direction that catches a rule proven and never claimed. A port author reads the registry,
// not the fixtures directory, so a fixture nobody points at is work that reaches nobody.
//
// EVERY file, not only the `.json` a registry entry can name. Narrowing the walk to the one
// extension the registry uses would make this gate blind to exactly the file that has no
// business being here: scratch output left behind by a generator is not a fixture, this is the
// only check that looks in this directory, and the file ships to everyone who clones the
// repository. A file that cannot be claimed is orphaned by construction, and the message says
// which of the two kinds it is.
const walk = (directory) =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);

    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const onDisk = walk(FIXTURES).map((path) => path.slice(FIXTURES.length + 1));

check(
  onDisk.length > 0,
  `sdk/fixtures/: holds no fixtures. Every rule below would pass over an empty set.`,
);

for (const fixture of onDisk) {
  if (claimed.has(fixture)) continue;

  problems.push(
    fixture.endsWith(".json")
      ? `sdk/fixtures/${fixture}: no registry entry names it. A fixture nobody points at is a ` +
          `rule that is proven and never claimed: no SDK implements it, because nothing tells a ` +
          `port author it exists.`
      : `sdk/fixtures/${fixture}: is not a fixture and no registry entry can name one. Every ` +
          `entry points at a .json file, so this is read by no SDK and shipped to every reader ` +
          `who clones the repository. Scratch output belongs outside the tree.`,
  );
}

// --- 4. the directory says the layer ---------------------------------------
//
// A fixture's directory and its entry's `layer` are the same claim written twice, and they are
// both worth having: the directory is what a reader sees first, the field is what an SDK's
// package split is derived from.
for (const entry of capabilities) {
  if (typeof entry?.fixture !== "string") continue;

  const [directory] = entry.fixture.split("/");

  check(
    directory === entry.layer,
    `sdk/fixtures/${entry.fixture}: sits under \`${directory}/\` while \`${entry.id}\` declares ` +
      `layer \`${entry.layer}\`. An SDK derives which of its packages owns a fixture from one of ` +
      `the two, and they must not be able to disagree.`,
  );
}

if (problems.length > 0) {
  console.error(`${problems.length} SDK registry problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

const byLayer = [...LAYERS]
  .map((layer) => `${capabilities.filter((entry) => entry.layer === layer).length} ${layer}`)
  .join(", ");

console.log(
  `The registry and the fixtures agree: ${capabilities.length} capabilities (${byLayer}), ` +
    `${onDisk.length} fixtures, none orphaned.`,
);
