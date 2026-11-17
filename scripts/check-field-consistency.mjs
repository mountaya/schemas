// Fails when one property name carries two different sets of constraints.
//
// A property name is a promise. A caller who has learned that `description` is at most a
// hundred characters on an itinerary carries that to a zone, and a generated client turns the
// disagreement into two types wearing one word. Nothing else in this repository asks the
// question: `redocly lint` reads each schema on its own, and the surface and composition checks
// compare documents rather than fields, so a property that picks up a different ceiling in a new
// domain is valid YAML, a clean lint, and a client that refuses a value the server accepts.
//
// What is compared, and what deliberately is not.
//
// Only BARE SHAPES. A property whose schema is a `$ref`, an `allOf` or an `anyOf` names a type,
// and the type is where its constraints live; comparing those here would report `mode` against
// `mode` for two unrelated enums. What is left is the case this check exists for: a string, a
// number or an array of them, written out in place, where the constraints are the whole of the
// contract and there is nothing else to hold them to.
//
// NOT required-ness, and NOT nullability. Both differ between a create parameter, an update
// parameter and the resource read back, and the difference is the documented idiom rather than
// drift: omission means "leave alone" and `null` means "clear it", so a create is non-nullable
// where the matching update is nullable because a create has nothing to clear. A check that
// reported those would report the design.
//
// The waivers below are the other half of this check, and the reason it is worth having rather
// than merely strict. Most of them are two genuinely different concepts that share a word, and
// each waiver says which. A waiver records the number of shapes that were understood
// when it was written, so a NEW disagreement on a waived name still fails: the waiver forgives
// the divergence that was reasoned about, not the name.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { load } from "js-yaml";

// Every authored tree a property or a parameter can be declared in. A root that
// does not exist is skipped, which is the case of the tile surface's schemas
// directory. The tile parameters are here so that a name declared on both
// surfaces is compared across them, as `itinerary_id` is.
const SCHEMA_ROOTS = [
  "openapi/api/components/schemas",
  "openapi/shared/schemas",
  "openapi/tiles/components/schemas",
];
const PARAMETER_ROOTS = [
  "openapi/api/components/parameters",
  "openapi/shared/parameters",
  "openapi/tiles/components/parameters",
];
// Parameters written out in a path file rather than shared. They are compared
// beside the components, because an inline copy is exactly where a constraint
// drifts: the component is one file and a hand-typed copy is one per site.
const PATH_ROOTS = ["openapi/api/paths", "openapi/tiles/paths"];

const CONSTRAINTS = [
  "format", "pattern", "minLength", "maxLength", "minimum", "maximum",
  "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minItems", "maxItems", "uniqueItems",
  // A closed set is the strongest constraint a field can carry, and two fields
  // under one name where one has an enum and the other does not is the sharpest
  // version of this check's own failure: a set of values documented in prose on
  // one `status` while every other resolves to a real enum. `default` decides
  // what a caller gets when they send nothing, which is a promise as
  // load-bearing as a ceiling; `const` is an enum of one.
  "enum", "default", "const",
];
const SCALARS = new Set(["string", "integer", "number", "boolean"]);

// Every property name below is one word covering two or more things. `shapes` is how many
// distinct constraint sets were reasoned about, counted per name rather than across the list:
// a new spelling of `name` fails until somebody has decided which of the ones below it is, or
// that it is one more.
const WAIVED = [
  { property: "color", shapes: 4, why:
    "A write accepts three or six digits in any case and a read is always six lowercase, " +
    "because the server expands and lowercases on the way in; a proposed segment adds the empty " +
    "string, which is what a preview carries when the source file named no colour; and a tile " +
    "legend step is case-insensitive because it is read from a palette rather than written by a " +
    "caller. Each of the four says so where it is declared." },
  { property: "content", shapes: 2, why:
    "A caller's message to an agent is bounded; the agent's own output is not, because a ceiling " +
    "on it would be a promise about a model rather than about this API." },
  { property: "currency", shapes: 2, why:
    "A billing read reports the currency as the payment provider gives it and promises no more; a " +
    "webhook event bounds every string it carries, so the invoice it carries holds the three " +
    "lowercase letters of an ISO 4217 code, which is what the provider gives." },
  { property: "country", shapes: 2, why:
    "A billing address accepts the empty string to CLEAR the country, so it declares no minimum; " +
    "the country a payment method is held in is always the full two letters." },
  { property: "description", shapes: 3, why:
    "Every description a person writes on a resource is at most a hundred characters with no " +
    "floor. The unbounded ones are read by a model rather than a person, or parsed out of an " +
    "uploaded file and not validated until the draft is confirmed. A client tool's, which a " +
    "browser writes for a model to read, is bounded at 2000 because a request carries it." },
  { property: "duration", shapes: 2, why:
    "A segment's is a count of seconds; a promotion code's is the payment provider's word for " +
    "how long a discount lasts. The collision is unfortunate and both fields name it." },
  { property: "email", shapes: 3, why:
    "Every address a request carries or a read returns about an account or an invitation is " +
    "held to the 254 characters an address may run to; the email on a place a caller authored " +
    "carries the ceiling every caller-authored field on a waypoint carries; and on a member's " +
    "notification preferences it is a boolean, whether the notification is sent by email." },
  { property: "id", shapes: 5, why:
    "Most are UUIDs Mountaya issues. The others are opaque identifiers issued elsewhere, by a " +
    "payment provider or as a composite path, and each of them says not to parse it as a UUID; " +
    "a payment method's carries the `pm_` pattern its path parameter declares, so the id a " +
    "listing returns is provably one the operations acting on it accept. A webhook event bounds " +
    "every string it carries, so the provider's identifiers it holds, and the object it is about, " +
    "are held to 255 characters; and the request an event names is the request's `X-Request-Id`, " +
    "32 hexadecimal characters." },
  { property: "key", shapes: 5, why:
    "Five unrelated closed vocabularies: a publishable key's value, an AI credential field's " +
    "snake_case id, a caller-authored waypoint property's kebab-case id, a tile layer's concept " +
    "slug where the empty string is a real value, and a billing product's provider-side id." },
  { property: "label", shapes: 2, why:
    "A label a caller authors is bounded; a label a caller never writes, a billing product's or " +
    "the one a payment provider returns on a discount, is not, because no write has to be held " +
    "to it." },
  { property: "limit", shapes: 2, why:
    "The page size a caller SENDS carries `default: 50`, because a request that omits it is " +
    "served pages of 50. The page size a response REPORTS carries none: it is the size the page " +
    "was served at, and a default on a reported figure would say a server may leave it out." },
  { property: "location", shapes: 2, why:
    "A zone source's is a coordinate pair, where the reachable area is computed from; the " +
    "answer an idempotent write was first given names its `Location`, the path of what it " +
    "created. Two meanings of one word, each named where it is declared." },
  { property: "message", shapes: 2, why:
    "A caller's message to an agent is bounded; the sentence an error event carries is not." },
  { property: "name", shapes: 7, why:
    "Two to thirty for every resource this API mints, and on the way in a pattern besides, " +
    "which holds the name to one line before the server trims it, as a read never needs to; " +
    "two to a hundred for a payer, who is a " +
    "legal entity; no minimum on the billing update, where the empty string restores the " +
    "organization's own name; one to a hundred and twenty for a named geographic boundary; a " +
    "dotted identifier of at most sixty-four characters for a client tool, which a model calls " +
    "rather than a person reads; and unbounded for the names this API does not mint, which are " +
    "parsed out of a file, produced by the routing engine, or carried by an account." },
  { property: "speed", shapes: 3, why:
    "A speed an author commits to a stored segment or group, and one an import preview proposes " +
    "for a segment, is at least 0.01 km/h, because it is stored to two decimal places and " +
    "anything smaller would round to zero, and at most 999.99, the largest value stored. A " +
    "segment's or a group's speed read back is a positive rate under that same ceiling. A speed " +
    "given to the computation behind a zone's reachable area, and the `speed` query parameter " +
    "on getItineraryPace, a rate an anonymous VISITOR supplies on a published surface, are " +
    "bounded to 0.5 and 100 km/h and refused outside them: nobody walks those." },
  { property: "segment_ids", shapes: 2, why:
    "A duplicate copies a trimmed run and needs at least one; a group of one segment is " +
    "indistinguishable from naming that segment, so a group needs at least two. Both say so." },
  { property: "object", shapes: 24, why:
    "Every webhook event object names its own kind as a constant, the family of the event types " +
    "that carry it, which is what discriminates `WebhookEventObject`; and the envelope names " +
    "itself `webhook_event`. One constant per kind is the design rather than a divergence, and " +
    "a new kind arrives with a new one." },
  { property: "type", shapes: 12, why:
    "A tax identifier's register, bounded because the vocabulary is the payment provider's, and " +
    "declaring the register the server applies when a write omits it, where the read has none " +
    "to declare; a " +
    "payment method's kind, which is the payment provider's own word and carries no ceiling " +
    "this API can promise; and the GeoJSON discriminator, which is not one shape but eight. " +
    "Each geometry declares a single-value enum of its own name, which is what makes the union " +
    "discriminable at all: a shared `type: string` would let a Point claim to be a Polygon. The " +
    "eight are therefore the design rather than a divergence, and a ninth arrives with a ninth " +
    "geometry. The object a webhook event is about names its type as its family, dotted words " +
    "bounded to 64 characters." },
  { property: "end_at", shapes: 2, why:
    "A zone's validity window closes at an INSTANT, so it is a date-time; a usage report is " +
    "asked for in whole UTC days, so its bound is a date. Sending an instant to the usage " +
    "operations would suggest a precision the figures do not have, since a day's usage is " +
    "counted as a day." },
  { property: "revision", shapes: 2, why:
    "A resource's optimistic-concurrency counter, an integer that climbs on every write, and " +
    "the tile route's cache token, which is an opaque string accepting either that counter or " +
    "an event stream id. The second is a superset spelling of the first, deliberately, so a " +
    "collaborator can paste whichever one it is holding." },
  { property: "start_at", shapes: 2, why:
    "A date-time where it opens a validity window on a zone or a segment, and a date where it " +
    "bounds a usage report, for the reason `end_at` beside it gives." },
  { property: "timestamp", shapes: 2, why:
    "A boolean on an overlay's capabilities, where it answers WHETHER that side of the wire " +
    "resolves the moment an overlay depicts, and a date-time on the tile routes, where it IS " +
    "that moment. The capability says the parameter is available; the parameter carries the " +
    "value." },
  { property: "url", shapes: 3, why:
    "An address this API mints or hands on, resolvable as given; a caller-authored link held " +
    "to a scheme and a ceiling; and the address of a webhook endpoint, which Mountaya delivers " +
    "to, so it is https alone and runs to the 2048 characters a URL may." },
  { property: "value", shapes: 5, why:
    "Five unrelated measurements and identifiers: a tax registration number as a request sends " +
    "it, bounded at 64, and as a read returns it, at 100; a caller-authored waypoint property; " +
    "a slope or a speed as a number; and a usage count." },
  { property: "website", shapes: 2, why:
    "An organization has one address and carries the conventional URL ceiling; a waypoint may " +
    "carry many links and each is held to the shorter one every caller-authored field there is. " +
    "Both require an http or https scheme." },
  { property: "error", shapes: 2, why:
    "The failure message a browser reports for a client tool is bounded at 2000, because a " +
    "request carries it; the one a run's event carries is the run's to write, a server tool's " +
    "included, and a read refuses nothing." },
  { property: "position", shapes: 2, why:
    "A position a caller writes, a waypoint's or a collection member's, is between 0 and 9999, " +
    "as every number a request carries is bounded; the position a read reports is the one the " +
    "chain holds, which a read never refuses." },
  { property: "terrain", shapes: 2, why:
    "The terrain an organization's embed defaults name is any string up to 64, because a slug " +
    "the catalog no longer lists leaves the map on the default terrain rather than refusing " +
    "the settings; the terrain a Tile API path names is the catalog slug's own shape, since " +
    "a path addresses a terrain the catalog serves." },
  { property: "tool_call_id", shapes: 2, why:
    "The tool-call id a browser SENDS back to a run is bounded and patterned, as every value a " +
    "request carries is; the one a run's event carries is the model provider's own, which a " +
    "read never refuses." },
  { property: "sort", shapes: 6, why:
    "Each listing's order, a closed set of its own fields: a listing sorts on what it lists, so " +
    "the itineraries, collections and zones take updated_at, created_at and name, a " +
    "collection's itineraries its position, the members joined_at, the invitations created_at, " +
    "and the keys created_at and name. check:http holds each to one form: an enum of keys with " +
    "a default." },
  { property: "summary", shapes: 2, why:
    "A webhook event type's summary is Mountaya's own one line, bounded at 120 characters as " +
    "getWebhookEventTypes answers it; an agent's tool result carries a line the agent wrote for " +
    "the chat transcript, unbounded for the reason `content` is." },
];

const walk = (directory) =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);

    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".yaml") ? [path] : [];
  });

// The non-null half of either nullability idiom, so that `string` and `string | null` are read
// as one shape. Which of the two a property uses is a separate question, and check:composition
// is where it is asked.
const withoutNull = (schema) => {
  if (schema === null || typeof schema !== "object") return null;
  if (Array.isArray(schema.oneOf)) {
    const branches = schema.oneOf.filter((branch) => branch?.type !== "null");

    return branches.length === 1 ? branches[0] : null;
  }
  if (Array.isArray(schema.type)) {
    return { ...schema, type: schema.type.find((member) => member !== "null") };
  }

  return schema;
};

const shapeOf = (property) => {
  const schema = withoutNull(property);
  if (schema === null) return null;
  // A named type. Its constraints live on the type, which is the right place for them.
  if (schema.$ref || schema.allOf || schema.oneOf || schema.anyOf) return null;

  if (schema.type === "array") {
    const items = withoutNull(schema.items);
    if (!items || items.$ref || items.allOf || !SCALARS.has(items.type)) return null;

    const shape = { type: `array<${items.type}${items.format ? `:${items.format}` : ""}>` };
    for (const key of CONSTRAINTS) if (schema[key] !== undefined) shape[key] = schema[key];

    return shape;
  }

  if (!SCALARS.has(schema.type)) return null;

  const shape = { type: schema.type };
  for (const key of CONSTRAINTS) if (schema[key] !== undefined) shape[key] = schema[key];

  return shape;
};

const byName = new Map();
const record = (name, property, path) => {
  const shape = shapeOf(property);
  if (shape === null) return;
  const key = JSON.stringify(shape);
  if (!byName.has(name)) byName.set(name, new Map());
  const shapes = byName.get(name);
  if (!shapes.has(key)) shapes.set(key, []);
  if (!shapes.get(key).includes(path)) shapes.get(key).push(path);
};

// Every position a property can sit in, not only the top level of a file.
//
// A walk of the top level alone reads green over nested disagreements: `lat`
// inside `CollabPosition` is a top-level property and `lat` inside an array of
// positions is not, and only the first would be compared. `items`, `allOf`,
// `oneOf`, `anyOf` and `additionalProperties` are followed for the same reason,
// and `example` is NOT, because its keys are values.
const descend = (node, path, depth = 0) => {
  if (node === null || typeof node !== "object" || depth > 12) return;
  if (node.properties && typeof node.properties === "object" && !Array.isArray(node.properties)) {
    for (const [name, property] of Object.entries(node.properties)) {
      if (property === null || typeof property !== "object") continue;
      record(name, property, path);
      descend(property, path, depth + 1);
    }
  }
  if (node.items) descend(node.items, path, depth + 1);
  for (const key of ["allOf", "oneOf", "anyOf"]) {
    for (const member of node[key] ?? []) descend(member, path, depth + 1);
  }
  if (node.additionalProperties && typeof node.additionalProperties === "object") {
    descend(node.additionalProperties, path, depth + 1);
  }
};

const read = (path) => {
  try {
    return load(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`${path}: could not be read as YAML: ${error.message}`);
    process.exit(1);
  }
};

for (const root of SCHEMA_ROOTS) {
  let files = [];
  try { files = walk(root); } catch { continue; }
  for (const path of files) descend(read(path), path);
}

// A parameter is a property by another name: it carries the same keywords and a
// caller meets it in the same place, as an argument of a generated method. A
// `slug` that is bounded where it is READ and unbounded where it is SENT is the
// disagreement this half exists to catch.
const recordParameter = (parameter, path) => {
  if (parameter === null || typeof parameter !== "object") return;
  if (typeof parameter.name !== "string" || parameter.schema === undefined) return;
  record(parameter.name, parameter.schema, path);
  descend(parameter.schema, path);
};

for (const root of PARAMETER_ROOTS) {
  let files = [];
  try { files = walk(root); } catch { continue; }
  for (const path of files) recordParameter(read(path), path);
}

// An inline parameter, keyed on everything a reader would compare. Two path
// files declaring the same name with the same words and the same schema are two
// copies of one parameter, and the copies are the problem: the next hand to
// improve one of them improves one of several. A name declared twice with
// DIFFERENT prose is not this: a sentence written for each operation is two
// sentences worth having.
const inlineCopies = new Map();
for (const root of PATH_ROOTS) {
  let files = [];
  try { files = walk(root); } catch { continue; }
  for (const path of files) {
    const document = read(path);
    if (!document || typeof document !== "object") continue;
    const seen = [
      ...(document.parameters ?? []),
      ...["get", "put", "post", "patch", "delete"].flatMap((method) => document[method]?.parameters ?? []),
    ];
    for (const parameter of seen) {
      recordParameter(parameter, path);
      if (parameter?.$ref !== undefined || typeof parameter?.name !== "string") continue;
      const key = JSON.stringify({
        name: parameter.name,
        in: parameter.in,
        required: parameter.required,
        description: (parameter.description ?? "").replace(/\s+/g, " ").trim(),
        schema: parameter.schema,
      });
      if (!inlineCopies.has(key)) inlineCopies.set(key, { name: parameter.name, files: [] });
      const entry = inlineCopies.get(key);
      if (!entry.files.includes(path)) entry.files.push(path);
    }
  }
}

const waivers = new Map(WAIVED.map((entry) => [entry.property, entry]));
const problems = [];

for (const [name, shapes] of [...byName].sort()) {
  const waiver = waivers.get(name);

  if (shapes.size < 2) {
    if (waiver !== undefined) {
      problems.push(
        `\`${name}\` is waived for ${waiver.shapes} shapes and has one. There is no ` +
          `disagreement to forgive, so the waiver is a stale note about a problem that does ` +
          `not exist: remove it from WAIVED in this script.`,
      );
    }
    continue;
  }

  if (waiver !== undefined && waiver.shapes === shapes.size) continue;

  const written = [...shapes]
    .map(([shape, files]) => `      ${shape}\n        ${files.join("\n        ")}`)
    .join("\n");

  problems.push(
    waiver === undefined
      ? `\`${name}\` is declared with ${shapes.size} different sets of constraints. One name is ` +
          `one promise: a caller who learned the bound in one place carries it to the next, and a ` +
          `generated client turns the disagreement into two types wearing one word. Either settle ` +
          `it on one shape, or add it to WAIVED in this script with a sentence saying which two ` +
          `things share the word.\n${written}`
      : `\`${name}\` is waived for ${waiver.shapes} shapes and has ${shapes.size}. The waiver ` +
          `forgives the divergence that was reasoned about, not the name, so the new one needs ` +
          `deciding before the count moves.\n${written}`,
  );
}

for (const { name, files } of inlineCopies.values()) {
  if (files.length < 2) continue;
  problems.push(
    `\`${name}\` is written out identically in ${files.length} path files. A parameter that says ` +
      `the same thing in more than one place belongs in one component: the next hand to improve ` +
      `one copy improves one of ${files.length}. Move it under ` +
      `components/parameters/ and \`$ref\` it.\n        ${files.join("\n        ")}`,
  );
}

// --- the resource alignment ----------------------------------------------
//
// The pass above asks whether one NAME carries one shape. This one asks whether one
// resource KIND answers the core fields the way every other kind does: a caller who has
// created an itinerary knows how to name, describe and clear a zone. The template is the
// same everywhere: a `name` is two to thirty characters and never null, required on the
// read and the create, optional on a merge and required on a replacement; a `description`
// is at most a hundred characters with no floor, nullable where it is read, not nullable
// where it is created, and nullable where `null` clears it; and a timestamp is always
// present. Each field is asked only of the kinds that carry it, and a kind that does not
// carry one must not grow it unremarked. A waypoint's name is checked for its bounds
// alone: whether one is present follows the waypoint's mode rather than the operation.
const SCHEMAS = "openapi/api/components/schemas";
const RESOURCE_KINDS = [
  { kind: "itinerary", description: true, updatedAt: true,
    read: ["itinerary/Itinerary"],
    create: ["itinerary/ItineraryCreateParams", "itinerary/ItineraryImportConfirmParams", "itinerary/ItineraryDuplicateParams"],
    update: ["itinerary/ItineraryUpdateParams"] },
  { kind: "collection", description: true, updatedAt: true,
    read: ["collection/Collection"],
    create: ["collection/CollectionCreateParams"],
    update: ["collection/CollectionUpdateParams"] },
  { kind: "zone", description: true, updatedAt: true,
    read: ["zone/Zone"], create: ["zone/ZoneCreateParams"], update: ["zone/ZoneUpdateParams"] },
  { kind: "segment", description: true,
    read: ["itinerary/ItinerarySegment"],
    create: ["itinerary/SegmentCreateParams", "itinerary/ItineraryImportConfirmSegment"],
    update: ["itinerary/SegmentUpdateParams"] },
  { kind: "segment group",
    read: ["itinerary/ItinerarySegmentGroup"],
    create: ["itinerary/SegmentGroupCreateParams"],
    update: ["itinerary/SegmentGroupUpdateParams"] },
  { kind: "waypoint", description: true, nameFollowsMode: true,
    read: ["itinerary/ItineraryWaypoint"],
    create: ["itinerary/WaypointCreateParams", "itinerary/ItineraryImportConfirmWaypoint"],
    update: ["itinerary/WaypointUpdateParams"] },
  { kind: "publishable key",
    read: ["apikey/PublishableKey"],
    create: ["apikey/PublishableKeyCreateParams"],
    update: ["apikey/PublishableKeyUpdateParams"] },
  { kind: "organization", updatedAt: true,
    read: ["organization/Organization"],
    create: ["organization/OrganizationCreateParams"],
    update: ["organization/OrganizationUpdateParams"] },
];

const typesOf = (property) => (Array.isArray(property.type) ? property.type : [property.type]);
const isNullable = (property) => typesOf(property).includes("null");
const baseType = (property) => typesOf(property).find((type) => type !== "null");

for (const entry of RESOURCE_KINDS) {
  const roles = [
    ...entry.read.map((name) => ({ name, role: "read" })),
    ...entry.create.map((name) => ({ name, role: "create" })),
    ...entry.update.map((name) => ({ name, role: entry.updateReplaces ? "replace" : "merge" })),
  ];
  for (const { name, role } of roles) {
    const path = `${SCHEMAS}/${name}.yaml`;
    const schema = read(path);
    const properties = schema.properties ?? {};
    const required = new Set(schema.required ?? []);
    const fail = (message) => problems.push(`${path}: ${entry.kind} ${role}: ${message}`);

    const nameField = properties.name;
    if (nameField === undefined) {
      fail("carries no `name`. Every resource kind here is named.");
    } else {
      if (baseType(nameField) !== "string" || nameField.minLength !== 2 || nameField.maxLength !== 30) {
        fail("`name` is not a string of 2 to 30 characters, the bounds every name a person reads carries.");
      }
      if (!entry.nameFollowsMode) {
        if (isNullable(nameField)) fail("`name` is nullable. A name is never null.");
        const wantRequired = role !== "merge";
        if (required.has("name") !== wantRequired) {
          fail(`\`name\` is ${wantRequired ? "optional" : "required"}. It is required on a read, a create ` +
            `and a replacement, and optional on a merge, where an omitted field keeps its value.`);
        }
      }
    }

    const description = properties.description;
    if (!entry.description) {
      if (description !== undefined) {
        fail("carries a `description`, which this kind has nowhere else. Add it to every schema of the kind or to none.");
      }
    } else if (description === undefined) {
      // A create or an update may take no description at all, as a duplicate and an
      // imported segment do; the read is where every resource of the kind shows one.
      if (role === "read") fail("carries no `description`, which every read of this kind shows.");
    } else {
      if (baseType(description) !== "string" || description.maxLength !== 100 || description.minLength !== undefined) {
        fail("`description` is not a string of at most 100 characters with no floor.");
      }
      const wantNullable = role !== "create";
      if (isNullable(description) !== wantNullable) {
        fail(`\`description\` is ${wantNullable ? "not nullable" : "nullable"}. It is nullable where it is ` +
          `read and where \`null\` clears it, and not nullable where it is created, where omitting it is how ` +
          `a caller says there is none.`);
      }
      if (role === "read" && !required.has("description")) {
        fail("`description` is optional on the read. It is always present, and null when there is none.");
      }
    }

    if (role !== "read") continue;
    for (const [field, carried] of [["created_at", true], ["updated_at", entry.updatedAt === true]]) {
      const property = properties[field];
      if (!carried) {
        if (property !== undefined) fail(`carries \`${field}\`, which this kind does not record.`);
        continue;
      }
      if (property === undefined) {
        fail(`carries no \`${field}\`.`);
        continue;
      }
      if (isNullable(property) || baseType(property) !== "string" || property.format !== "date-time" || !required.has(field)) {
        fail(`\`${field}\` is not a required, non-null date-time. A timestamp is always present.`);
      }
    }
  }
}

// --- a create takes no null ------------------------------------------------
//
// On a create there is nothing to clear, so leaving a field out is the one way to say "none"
// or "the default", and a `null` beside it would be a second spelling of that instruction which
// a generated client types as a distinct value. `null` means something on a merge, where it
// clears what is stored, and nowhere else. So every body sent to an operation other than a
// merge carries no nullable property, and neither does the create of any resource kind above,
// which reaches the ones nested inside another body, like an imported segment. A field where
// `null` IS the instruction would be waived here by name with its reason; there is none.
const NULL_ON_CREATE = new Map([]);

const admitsNull = (property) => {
  if (property === null || typeof property !== "object") return false;
  if (typesOf(property).includes("null")) return true;
  return ["oneOf", "anyOf"].some((key) => (property[key] ?? []).some(admitsNull));
};

const createBodies = new Map();
for (const entry of RESOURCE_KINDS) {
  for (const name of entry.create) {
    const path = `${SCHEMAS}/${name}.yaml`;
    createBodies.set(path, { label: path, schema: read(path), name: name.slice(name.lastIndexOf("/") + 1) });
  }
}
for (const root of PATH_ROOTS) {
  let files = [];
  try { files = walk(root); } catch { continue; }
  for (const path of files) {
    const document = read(path);
    for (const method of ["post", "put", "delete"]) {
      for (const [type, media] of Object.entries(document?.[method]?.requestBody?.content ?? {})) {
        const reference = media?.schema?.$ref;
        if (reference === undefined) {
          const label = `${path} ${method} ${type}`;
          createBodies.set(label, { label, schema: media?.schema, name: `${document[method].operationId}(${type})` });
        } else if (!/^https?:/.test(reference)) {
          const target = join(dirname(path), reference);
          createBodies.set(target, { label: target, schema: read(target), name: basename(target, ".yaml") });
        }
      }
    }
  }
}

const nullWaiversUsed = new Set();
for (const { label, schema, name } of createBodies.values()) {
  for (const [field, property] of Object.entries(schema?.properties ?? {})) {
    if (!admitsNull(property)) continue;
    const key = `${name}.${field}`;
    if (NULL_ON_CREATE.has(key)) {
      nullWaiversUsed.add(key);
      continue;
    }
    problems.push(
      `${label}: \`${field}\` admits null on a create. There is nothing to clear on a create, so ` +
        `leaving the field out already says "none" or "the default", and \`null\` would be a second ` +
        `spelling of it. Make it optional and not nullable, and say in its description what ` +
        `omitting it does; \`null\` belongs on the matching merge, where it clears.`,
    );
  }
}
for (const [key, why] of NULL_ON_CREATE) {
  if (!nullWaiversUsed.has(key)) {
    problems.push(
      `\`${key}\` is waived as a create field that takes null, and no create body carries it as ` +
        `nullable. The waiver outlives what it explained: remove it from NULL_ON_CREATE.`,
    );
  }
  if (why.trim().length < 40) {
    problems.push(`\`${key}\`: a waiver needs a reason saying why \`null\` is the instruction there.`);
  }
}

// --- the resources a condition applies to carry their version -------------
//
// A write to one of these takes `If-Match`, and the value a client sends is the
// `etag` the read gave it, so every read of each carries `etag` as a required string.
// A read that lacked it would leave a client holding the resource with no way to
// make its next write conditional except a second read for the header.
const ETAG_READS = [
  "itinerary/Itinerary", "zone/Zone", "collection/Collection", "organization/Organization",
  "organization/OrganizationSettings", "apikey/PublishableKey", "aiconfig/AiProviderConfig",
  "webhook/WebhookEndpoint",
];
for (const name of ETAG_READS) {
  const path = `${SCHEMAS}/${name}.yaml`;
  const schema = read(path);
  const etag = schema.properties?.etag;
  if (etag === undefined || baseType(etag) !== "string" || isNullable(etag) || !(schema.required ?? []).includes("etag")) {
    problems.push(`${path}: carries no required, non-null string \`etag\`, which every read of a resource a write can be made conditional on carries.`);
  }
}

// --- every segment write states the ceilings its geometry is held to --------
//
// Every write that takes a segment's geometry holds it to the same two ceilings
// before anything is routed: 10,000 positions as sent, counted over what the mode
// reads, so a `directions` segment counts its MultiPoint alone and never the routed
// line read beside it, and 500 km for a `linestring` path. A position list carries
// no `maxItems` (GeoJSONLineString says why), so the prose is the only place a caller
// learns either one, and a write that applies them without saying so refuses a
// geometry its caller had no way to know was out of bounds. The import confirm did
// exactly that. The writes are the segment kind's creates and updates in
// RESOURCE_KINDS, so a new one is asked without editing this check.
{
  const SEGMENT_GEOMETRY_CEILINGS = [
    [/at most 10,000 positions as sent/, "the 10,000 positions it takes as sent"],
    [/only the MultiPoint read is counted/, "that a `directions` segment's count reads its MultiPoint alone"],
    [/at most 500 km/, "the 500 km a `linestring` path measures at most"],
  ];
  const segmentKind = RESOURCE_KINDS.find((entry) => entry.kind === "segment");
  for (const name of [...segmentKind.create, ...segmentKind.update]) {
    const path = `${SCHEMAS}/${name}.yaml`;
    const prose = (read(path).properties?.geojson?.description ?? "").replace(/\s+/g, " ");
    const missing = SEGMENT_GEOMETRY_CEILINGS.filter(([stated]) => !stated.test(prose)).map(([, what]) => what);
    if (missing.length > 0) {
      problems.push(
        `${path}: \`geojson\` does not state ${missing.join(", nor ")}. Every segment write holds ` +
          `its geometry to both ceilings, so every one says so, in the words SegmentCreateParams uses.`,
      );
    }
  }
}

// --- every value a request carries is bounded --------------------------------
//
// A request body is the one input a caller writes without limit unless the contract
// sets one, and the server's validator enforces exactly what is declared here. So
// every string a body carries has a `maxLength`, unless a format, an enum, a constant
// or a pattern already bounds it; every number a minimum and a maximum; and every
// array a `maxItems`, unless its items are a closed set it may not repeat. Two
// shapes cannot declare their bound, and state it in prose instead: an array whose
// items are themselves arrays, a GeoJSON position list, where a declared bound
// generates the element type one level too deep, and the numbers of a position,
// whose two members have different ranges. The arrays whose ceiling is below eight
// are waived by name below, because a declared one generates a tuple type.
const BOUNDED_FORMATS = new Set(["uuid", "date-time", "date", "binary"]);
const ARRAY_BOUND_IN_PROSE = new Map([
  ["zone/ZoneSource.ranges", "at most six bands, stated in prose: a declared maxItems of 6 generates a union of tuples"],
  ["common/geojson/GeoJSONPoint.coordinates", "a position, two or three numbers, stated in prose: a declared minItems of 2 beside a maxItems of 3 generates a tuple the example does not satisfy, and its two members have different ranges"],
]);
// A waived position is a list of numbers whose bounds are stated in prose too.
const POSITIONS = new Set(["common/geojson/GeoJSONPoint.coordinates"]);
const arrayWaiversUsed = new Set();
{
  const seenRefs = new Set();
  const closedSet = (node, file) => {
    if (Array.isArray(node?.enum) || node?.const !== undefined) return true;
    if (typeof node?.$ref === "string" && !/^https?:/.test(node.$ref)) {
      try {
        if (Array.isArray(read(join(dirname(file), node.$ref))?.enum)) return true;
      } catch {
        return false;
      }
    }
    for (const member of node?.allOf ?? []) {
      if (typeof member?.$ref !== "string" || /^https?:/.test(member.$ref)) continue;
      try {
        if (Array.isArray(read(join(dirname(file), member.$ref))?.enum)) return true;
      } catch {
        return false;
      }
    }
    return false;
  };
  const visit = (node, file, where, position) => {
    if (node === null || typeof node !== "object") return;
    if (typeof node.$ref === "string") {
      if (/^https?:/.test(node.$ref)) return;
      const target = join(dirname(file), node.$ref.split("#")[0]);
      if (seenRefs.has(target)) return;
      seenRefs.add(target);
      const label = target.replace(`${SCHEMAS}/`, "").replace(/\.yaml$/, "");
      return visit(read(target), target, label, false);
    }
    const types = Array.isArray(node.type) ? node.type : [node.type];
    const at = `${file}: ${where}`;
    if (types.includes("string") && !closedSet(node, file) && node.maxLength === undefined &&
        !BOUNDED_FORMATS.has(node.format) && node.pattern === undefined) {
      problems.push(`${at}: a string a request carries with no \`maxLength\`.`);
    }
    if ((types.includes("integer") || types.includes("number")) && !closedSet(node, file) && !position) {
      const low = node.minimum !== undefined || node.exclusiveMinimum !== undefined;
      const high = node.maximum !== undefined || node.exclusiveMaximum !== undefined;
      if (!low || !high) problems.push(`${at}: a number a request carries with no ${low ? "maximum" : "minimum"}.`);
    }
    const itemTypes = Array.isArray(node.items?.type) ? node.items.type : [node.items?.type];
    const listOfLists = types.includes("array") && itemTypes.includes("array");
    if (types.includes("array") && node.maxItems === undefined) {
      if (ARRAY_BOUND_IN_PROSE.has(where)) arrayWaiversUsed.add(where);
      else if (!listOfLists && !position && !(node.uniqueItems === true && closedSet(node.items, file))) {
        problems.push(`${at}: an array a request carries with no \`maxItems\`. Declare it, or waive it in ARRAY_BOUND_IN_PROSE with its ceiling and the reason it is stated in prose.`);
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples" || key === "description") continue;
      if (key === "properties") {
        for (const [name, property] of Object.entries(value ?? {})) visit(property, file, `${where}.${name}`, false);
      } else if (key === "items") {
        // An array of arrays is a list of positions; what a position holds is bounded in prose.
        visit(value, file, `${where}[]`, listOfLists || position || POSITIONS.has(where));
      } else if (key === "additionalProperties" && typeof value === "object") {
        visit(value, file, `${where}{}`, false);
      } else if (["allOf", "oneOf", "anyOf"].includes(key)) {
        for (const member of value) visit(member, file, where, position);
      }
    }
  };
  for (const root of PATH_ROOTS) {
    let files = [];
    try { files = walk(root); } catch { continue; }
    for (const path of files) {
      const document = read(path);
      for (const method of ["post", "put", "patch", "delete"]) {
        for (const [type, media] of Object.entries(document?.[method]?.requestBody?.content ?? {})) {
          visit(media?.schema, path, `${document[method].operationId}(${type})`, false);
        }
      }
    }
  }
  for (const [name] of ARRAY_BOUND_IN_PROSE) {
    if (!arrayWaiversUsed.has(name)) {
      problems.push(`\`${name}\` is waived in ARRAY_BOUND_IN_PROSE and no request body carries it unbounded. Remove the waiver.`);
    }
  }
}

for (const [property] of waivers) {
  if (!byName.has(property)) {
    problems.push(
      `\`${property}\` is waived and is not a property of any authored schema. A waiver for a ` +
        `field that does not exist outlives what it explains.`,
    );
  }
}

for (const entry of WAIVED) {
  if (typeof entry.why !== "string" || entry.why.trim().length < 40) {
    problems.push(
      `\`${entry.property}\`: a waiver needs a \`why\` that says which two things share the word. ` +
        `Without one it is a list of names nobody can re-derive.`,
    );
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} field consistency problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

const compared = [...byName.values()].reduce((sum, shapes) => sum + [...shapes.values()].flat().length, 0);

console.log(
  `Field constraints agree: ${compared} bare-shape declarations under ${byName.size} names, ` +
    `${waivers.size} names waived as one word over several things.`,
);
