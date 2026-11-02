// Fails when the documents disagree with themselves about what a client may be
// sent, or name something that does not exist.
//
// Every question here is one every other gate passes cleanly on.
//
// The first is the error vocabulary. `errors[].extensions.code` is the one value
// a client branches on, and it is declared three times: as an enum in each REST
// bundle, and as `ErrorCode` in the SDL. The REST enums exist only in the
// BUNDLES, injected by scripts/redocly/describe-envelope.cjs, so
// check-cross-surface.mjs cannot see them: it compares the authored enum
// directories and there is no file there to find. Without this, a surface could
// publish an enum under a prose table that names fewer codes and calls itself
// closed, and nothing would notice.
//
// The second is that prose. Each surface's `info.description` publishes its
// vocabulary as a list a reader copies from, and a list that disagrees with the
// enum beside it means one of the two readers is wrong and neither can tell.
//
// The third is every `operationId` a description mentions. A reference in prose
// is unresolvable by every OpenAPI tool there is, so a description can name an
// operation that does not exist, in both bundles, through a green pipeline.
//
// The fourth is the same question asked of the repository's own prose files,
// which an integrator reads before the reference.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";
import { buildSchema } from "graphql";

// Where each surface's vocabulary passage stops being a declaration and starts
// being an explanation. Both `info.description`s carry this sentence, and every
// code named after it is one the OTHER surface declares and this one does not.
const DIFFERENCE_MARKER = "Where the two surfaces differ.";

const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

const bundles = {};
for (const surface of ["api", "tiles"]) {
  bundles[surface] = load(readFileSync(`openapi/${surface}.yaml`, "utf8"));
}

const codeEnum = (document) =>
  document.components?.schemas?.Error?.properties?.extensions?.properties?.code?.enum;

// --- 1. each surface's enum matches the table in its own description --------
//
// The table is markdown, and the two surfaces write it differently: the Tile API
// as a three-column table, the Map Studio API as a prose list with the status in
// parentheses. Both spell a code the same way, in backticks or bare, in SCREAMING
// SNAKE, which is specific enough to pull out and too specific to match anything
// else in either document.
//
// Compared as SETS rather than in order. The order in prose is a reading choice:
// the Map Studio list puts VALIDATION_FAILED with the other codes that carry no
// status of their own rather than beside BAD_REQUEST, and that is a better list
// than a sorted one.
for (const [surface, document] of Object.entries(bundles)) {
  const declared = codeEnum(document);
  check(
    Array.isArray(declared) && declared.length > 0,
    `openapi/${surface}.yaml: errors[].extensions.code declares no enum. The decorator that ` +
      `injects it matched nothing, so every client would branch on a bare string.`,
  );
  if (!Array.isArray(declared)) continue;

  const introduction = document.info?.description ?? "";
  const start = introduction.indexOf("`extensions.code` is one of");
  check(start !== -1, `openapi/${surface}.yaml: info.description never introduces the code vocabulary`);
  if (start === -1) continue;

  // Only the passage that publishes the vocabulary. Later paragraphs discuss
  // individual codes by name, and counting those would make every explanation
  // look like a declaration. DIFFERENCE_MARKER is where the publishing stops
  // and the explaining starts: each surface names there the codes the OTHER one
  // declares and it does not, which is a sentence about a code rather than a
  // declaration of one.
  const boundary = introduction.indexOf(DIFFERENCE_MARKER, start);
  check(
    boundary !== -1,
    `openapi/${surface}.yaml: info.description never reaches "${DIFFERENCE_MARKER}". That ` +
      `sentence opens the passage explaining what the other surface declares and this one ` +
      `does not, and it is where this check stops reading the vocabulary as a declaration.`,
  );
  const passage = introduction.slice(start, boundary === -1 ? start + 4000 : boundary);
  const named = new Set();
  for (const [, code] of passage.matchAll(/\b([A-Z][A-Z_]{4,})\b/g)) {
    if (declared.includes(code) || /^[A-Z_]+$/.test(code)) named.add(code);
  }
  // Words the prose uses that are not codes. Listed rather than pattern-matched,
  // because the pattern that excludes them also excludes real codes.
  for (const word of ["CLOSED", "SUBSET", "REST", "SDL", "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "JSON", "API", "AND", "NOT", "ALL"]) {
    named.delete(word);
  }

  const missing = declared.filter((code) => !named.has(code));
  const extra = [...named].filter((code) => !declared.includes(code));
  check(
    missing.length === 0,
    `openapi/${surface}.yaml: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} in the ` +
      `declared enum and absent from the vocabulary published in info.description. A closed set a ` +
      `reader cannot see is not a closed set.`,
  );
  check(
    extra.length === 0,
    `openapi/${surface}.yaml: info.description publishes ${extra.join(", ")}, which the declared ` +
      `enum omits. A client that handles it has written a dead branch; one that meets it has no ` +
      `branch at all.`,
  );
}

// --- 1b. every code the two surfaces disagree about is explained on both ----
//
// The two enums are not the same set, and that is a decision rather than a
// defect. What would be a defect is a reader meeting a code on one surface,
// looking for it on the other, and finding neither the code nor a reason. Each
// surface therefore names every code in the symmetric difference, in the
// passage that opens with DIFFERENCE_MARKER, and this asks that none has been
// left out: a code added to one enum and not the other is a sentence somebody
// owes both references.
{
  const apiCodes = new Set(codeEnum(bundles.api) ?? []);
  const tileCodes = new Set(codeEnum(bundles.tiles) ?? []);
  const difference = [
    ...[...apiCodes].filter((code) => !tileCodes.has(code)),
    ...[...tileCodes].filter((code) => !apiCodes.has(code)),
  ];
  for (const [surface, document] of Object.entries(bundles)) {
    const introduction = document.info?.description ?? "";
    const boundary = introduction.indexOf(DIFFERENCE_MARKER);
    if (boundary === -1) continue;
    const explained = introduction.slice(boundary);
    const silent = difference.filter((code) => !explained.includes(code));
    check(
      silent.length === 0,
      `openapi/${surface}.yaml: ${silent.join(", ")} ${silent.length === 1 ? "is" : "are"} ` +
        `declared by one surface and not the other, and this document's "${DIFFERENCE_MARKER}" ` +
        `passage does not say why. A reader who meets the code on one reference and looks for ` +
        `it on the other finds nothing to read.`,
    );
  }
}

// --- 2. the two REST surfaces and the SDL draw from one vocabulary ----------
//
// Not one SET. The Tile API takes no request body and holds no state, so the
// codes that report those conditions cannot arrive there, and the Data API
// starts no agent run and has no equivalent of the timeout restatement.
// What must hold is that no surface invents a code the Map Studio API does not
// carry: that one is the union, and a code outside it is a value no reader of
// this contract has ever been shown.
const mapStudio = new Set(codeEnum(bundles.api) ?? []);
const tile = codeEnum(bundles.tiles) ?? [];
for (const code of tile) {
  check(
    mapStudio.has(code),
    `openapi/tiles.yaml: declares ${code}, which the Map Studio API does not. The two surfaces ` +
      `draw from one vocabulary, and this one is invented.`,
  );
}

// The codes the Data API legitimately does not carry, each with the reason.
// Named rather than counted, because the point of the exemption is that it is a
// decision: a code that drifts out of the SDL unremarked looks exactly like one
// that was meant to be left out.
const SDL_EXEMPT = new Map([
  ["AI_PROVIDER_NOT_CONFIGURED", "a per-entry refinement of a 409 answered only when an agent run is started, which the Data API cannot do"],
  ["LIMIT_REACHED", "a per-entry refinement of the 402 or 403 that refuses a ceiling, the seats, the published itineraries, the published zones, the pending invitations and the personal space's itineraries, none of which the Data API reaches"],
  ["IDEMPOTENCY_KEY_IN_USE", "a per-entry refinement of the 409 a write answers while another request with its Idempotency-Key still runs; the Data API takes no write and no Idempotency-Key"],
  ["IDEMPOTENCY_ANSWER_UNAVAILABLE", "a per-entry refinement of the 409 a write answers when the first answer to its Idempotency-Key cannot be replayed, too large to keep whole, a 5xx after the write or carrying a credential shown once; the Data API takes no write and no Idempotency-Key"],
  ["PRECONDITION_FAILED", "the 412 a stale If-Match is answered with; the Data API changes no state, so it takes no If-Match"],
]);
{
  const files = readdirSync("graphql/data").filter((file) => file.endsWith(".graphqls")).sort();
  const schema = buildSchema(files.map((file) => readFileSync(join("graphql/data", file), "utf8")).join("\n"));
  const errorCode = schema.getType("ErrorCode");
  check(errorCode?.getValues !== undefined, "graphql/data: no ErrorCode enum to compare against");
  if (errorCode?.getValues !== undefined) {
    const there = new Set(errorCode.getValues().map((value) => value.name));
    for (const code of there) {
      check(
        mapStudio.has(code),
        `graphql/data: ErrorCode declares ${code}, which the Map Studio API does not. The two ` +
          `surfaces draw from one vocabulary, and this one is invented.`,
      );
    }
    for (const code of mapStudio) {
      if (there.has(code)) continue;
      check(
        SDL_EXEMPT.has(code),
        `graphql/data: ErrorCode omits ${code}, which the Map Studio API declares. Add it, or add ` +
          `it to SDL_EXEMPT with the reason the Data API genuinely cannot emit it.`,
      );
    }
    for (const code of SDL_EXEMPT.keys()) {
      check(
        !there.has(code),
        `graphql/data: ErrorCode declares ${code}, which SDL_EXEMPT says it cannot emit. One of ` +
          `the two is stale.`,
      );
    }
  }
}

// --- 3. every operationId named in prose resolves ---------------------------
//
// Across both bundles at once, because the surfaces reference each other by
// name: the share-token scheme is one description shared by both and it names
// operations from each.
const operationIds = new Set();
for (const document of Object.values(bundles)) {
  for (const item of Object.values(document.paths ?? {})) {
    for (const operation of Object.values(item)) {
      if (operation?.operationId) operationIds.add(operation.operationId);
    }
  }
}

// A backticked lowerCamelCase word beginning with an HTTP verb. Narrow on
// purpose: it is the shape every operationId in this contract has, and matching
// anything looser turns a field name in backticks into a false positive.
const MENTION = /`((?:get|post|put|patch|delete|head|options)[A-Z][A-Za-z0-9]*)`/g;
const seen = new Map();
const scanProse = (node, where) => {
  if (node === null || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach((member) => scanProse(member, where));
  for (const [key, value] of Object.entries(node)) {
    if (key === "example" || key === "examples") continue;
    if (key === "description" || key === "summary") {
      if (typeof value !== "string") continue;
      for (const [, id] of value.matchAll(MENTION)) {
        if (!seen.has(id)) seen.set(id, new Set());
        seen.get(id).add(where);
      }
      continue;
    }
    scanProse(value, where);
  }
};
for (const [surface, document] of Object.entries(bundles)) scanProse(document, `openapi/${surface}.yaml`);

for (const [id, where] of [...seen].sort()) {
  check(
    operationIds.has(id),
    `${[...where].join(" and ")}: a description names \`${id}\`, which no operation on either ` +
      `surface declares. A published reference to an operation that does not exist is the one ` +
      `kind of defect a reader cannot check, and every OpenAPI tool there is reads straight past it.`,
  );
}

// --- 4. every operationId named in the repository's prose resolves ----------
//
// The same question as above, asked of the files an integrator reads BEFORE the
// reference: the changelog, the readme, the contributing guide and the SDK spec.
// Section 3 reads the bundles, so it cannot see any of them. A prose file naming an
// operation that appears in neither bundle sends a reader looking for something that
// is not there, and when the name belongs to an operation this repository
// deliberately does not publish, the mention publishes the shape of that surface.
//
// The changelog is the hard case, because it is the one file where naming an
// operation that does not exist is sometimes exactly right: an entry recording a
// REMOVAL has to name what was removed.
//
// So the exemption is a written list rather than a heading rule. A heading rule
// ("anything under ### Removed may dangle") would admit any name at all under that
// heading, including one this repository deliberately does not publish. A name on
// this list is one somebody decided about; a name not on it fails, which is the
// behaviour that catches the next one.
const PROSE_FILES = [
  "CHANGELOG.md",
  "README.md",
  "CONTRIBUTING.md",
  "CLAUDE.md",
  "sdk/SPEC.md",
  "sdk/README.md",
];

// Each entry is `{ id, why }`: the operationId a prose file may name without it
// existing, and the sentence saying why.
const ALLOWED_DANGLING = [
  { id: "putOrganizationBillingPromotionCode", why:
    "Published at v0.6.0 and removed since; the changelog's Removed section names it, which a " +
    "removal has to, and naming a published operation discloses nothing." },
  { id: "deleteOrganizationBillingPromotionCode", why:
    "Published at v0.6.0 and removed since; the changelog's Removed section names it, which a " +
    "removal has to, and naming a published operation discloses nothing." },
  { id: "postOrganizationBillingApiAccess", why:
    "Published at v0.6.0 and removed since; the changelog's Removed section names it, which a " +
    "removal has to, and naming a published operation discloses nothing." },
  { id: "deleteOrganizationBillingApiAccess", why:
    "Published at v0.6.0 and removed since; the changelog's Removed section names it, which a " +
    "removal has to, and naming a published operation discloses nothing." },
];
// The operations v0.6.0 published and 0.7.0 renamed or removed. The changelog names each,
// because a rename or a removal has to name what it renames or removes, and naming a
// published operation discloses nothing.
for (const id of [
  "deleteCollectionItineraries",
  "deleteCollectionShare",
  "deleteCollectionZones",
  "deleteItineraryPublish",
  "deleteItineraryShare",
  "deleteOrganizationAiConfig",
  "deleteOrganizationMembers",
  "getItineraryCollections",
  "getOrganizationAiConfig",
  "getOrganizationCollections",
  "getOrganizationItinerariesEvents",
  "getUserCollections",
  "getUserOrganizations",
  "getZoneCollections",
  "patchItinerarySegmentMode",
  "patchUserPreferences",
  "postCollectionShare",
  "postCollectionShareRotate",
  "postItineraryPublish",
  "postItinerarySegmentInsert",
  "postItineraryShare",
  "postItineraryShareRotate",
  "postOrganizationBillingPaymentMethodDefault",
  "postOrganizationBillingSetupIntent",
  "postOrganizationMembers",
  "putOrganization",
  "putOrganizationAiConfig",
  "putOrganizationMember",
  "putOrganizationMemberInvitation",
])
  ALLOWED_DANGLING.push({ id, why:
    "Published at v0.6.0 and renamed or removed in 0.7.0; the changelog's Changed or Removed " +
    "section names it, which a rename or a removal has to." });
const allowedDangling = new Map(ALLOWED_DANGLING.map((entry) => [entry.id, entry]));

const proseSeen = new Map();
for (const file of PROSE_FILES) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    problems.push(`${file}: named in PROSE_FILES and not present. Either add it back or drop it from the list.`);
    continue;
  }
  const lines = text.split("\n");
  for (const [, id] of text.matchAll(MENTION)) {
    if (operationIds.has(id)) continue;
    if (!proseSeen.has(id)) proseSeen.set(id, new Set());
    proseSeen.get(id).add(`${file}:${lines.findIndex((line) => line.includes(`\`${id}\``)) + 1}`);
  }
}

for (const [id, where] of [...proseSeen].sort()) {
  check(
    allowedDangling.has(id),
    `${[...where].join(" and ")}: prose names \`${id}\`, which no operation on either surface ` +
      `declares. A reader who looks it up finds nothing, and if it is an operation this ` +
      `repository deliberately does not publish, naming it here publishes its existence. ` +
      `Remove the mention, or add it to ALLOWED_DANGLING in this script with a sentence ` +
      `saying why the name is allowed to dangle.`,
  );
}

// A waiver for a name no prose file mentions is a note about a problem that does
// not exist, and the next reader has to work out which. Same reasoning as the
// stale-waiver rule in check-field-consistency.mjs.
for (const entry of ALLOWED_DANGLING) {
  check(
    proseSeen.has(entry.id),
    `\`${entry.id}\` is on ALLOWED_DANGLING and no prose file mentions it. There is no ` +
      `dangling reference to allow, so the entry is a stale note: remove it from this script.`,
  );
}

// --- 5. every ceiling LIMIT_REACHED names is in each list of them -------------
//
// The ceilings are an enum, `LimitKey`, and three passages list them in words for
// the reader whose client handles the refusal: the Map Studio API's error vocabulary, the
// SDL's `ErrorCode`, and the SDK specification's 402 paragraph. A ceiling added to
// the enum and to none of those reaches a client as a refusal the list it handled
// said could not arrive, and published zones did exactly that.
//
// Read from the SOURCES rather than the bundles: the passages are authored prose,
// and the enum is authored once, so nothing the bundler does can change either.
// Each value is matched by the words a passage uses for it rather than by its slug,
// so a value with no words here fails until someone writes them.
const CEILING_WORDS = new Map([
  ["pending-invitations", /\binvitations\b/],
  ["personal-itineraries", /\bpersonal space\b/],
  ["published-itineraries", /\bpublished itineraries\b/],
  ["published-zones", /\bpublished zones\b/],
  ["seats", /\bseats\b/],
]);
{
  const limitKeys =
    load(readFileSync("openapi/api/components/enums/organization/LimitKey.yaml", "utf8")).enum ?? [];
  check(limitKeys.length > 0, "openapi/api/components/enums/organization/LimitKey.yaml: no enum to compare against");
  for (const key of limitKeys) {
    check(
      CEILING_WORDS.has(key),
      `LimitKey declares ${key}, which check-error-vocabulary.mjs has no words for. Add them to ` +
        `CEILING_WORDS, and the ceiling to every list of ceilings it checks.`,
    );
  }
  for (const key of CEILING_WORDS.keys()) {
    check(limitKeys.includes(key), `CEILING_WORDS names ${key}, which LimitKey does not declare. One of the two is stale.`);
  }

  const flat = (text) => text.replace(/\s+/g, " ");
  const between = (text, start, end) => {
    const from = text.indexOf(start);
    const to = from === -1 ? -1 : text.indexOf(end, from + start.length);
    return from === -1 || to === -1 ? undefined : text.slice(from, to);
  };

  const files = readdirSync("graphql/data").filter((file) => file.endsWith(".graphqls")).sort();
  const sdl = buildSchema(files.map((file) => readFileSync(join("graphql/data", file), "utf8")).join("\n"));
  const passages = [
    [
      "openapi/api/index.yaml, the LIMIT_REACHED entry of the error vocabulary",
      between(
        flat(load(readFileSync("openapi/api/index.yaml", "utf8")).info?.description ?? ""),
        "LIMIT_REACHED replaces PAYMENT_REQUIRED or FORBIDDEN",
        "Every such refusal",
      ),
    ],
    [
      "graphql/data, the LIMIT_REACHED sentence of ErrorCode",
      between(flat(sdl.getType("ErrorCode")?.description ?? ""), "LIMIT_REACHED (on", "none of which this API reaches"),
    ],
    [
      "sdk/SPEC.md, the 402 paragraph",
      between(flat(readFileSync("sdk/SPEC.md", "utf8")), "**402 is one class**", "A 409 is one class"),
    ],
  ];
  for (const [where, passage] of passages) {
    check(passage !== undefined, `${where}: not found. The passage moved; point this check at its new words.`);
    if (passage === undefined) continue;
    for (const [key, words] of CEILING_WORDS) {
      check(words.test(passage), `${where}: lists the ceilings LIMIT_REACHED refines and leaves out ${key}.`);
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} vocabulary problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}
console.log(
  `The vocabularies agree: ${mapStudio.size} codes on Map Studio, ${tile.length} on the Tile API, ` +
    `${seen.size} operationIds named in bundle prose and all of them real, ` +
    `${PROSE_FILES.length} prose files clean.`,
);
