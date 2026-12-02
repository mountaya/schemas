// Fails when the tasks, the writes that trigger them and the webhook events they record
// disagree, when a webhook payload carries more than a lean object may, or when a signature
// test vector no longer verifies the way it says.
//
// Three documents describe one fact from three sides, and each can be edited alone and still
// build, lint and pass every other gate: an operation's `x-task` names the task a write runs,
// openapi/api/tasks.yaml says what triggers each task and which event types it records, and
// the `webhooks` of the Map Studio bundle describes each event type's payload. A write that
// names no task is a change no receiver hears of; a task that records a type `webhooks` does
// not describe is a payload nobody can parse; a type no task records is a subscription that
// never fires. So this asks every question in both directions.
//
// It then asks what a payload may carry. A webhook event leaves the organization's control the
// moment it is delivered, to a URL that may log it, so `data.object` is a lean object:
// identifiers and bounded figures, never geometry, a file or a credential. FORBIDDEN names the
// schemas that carry one, and no lean object may reach them, however indirectly; no property a
// lean object declares may be named for one either, which FORBIDDEN_TOKENS reads word by word;
// every string a lean object carries is bounded and so is every array, so a payload stays small
// whatever the resource holds. The refusals are then run over a lean object planted with what
// they must refuse, so a change that stops one refusing fails here, not in a payload.
//
// Last, the signature test vectors in openapi/api/webhooks/signature-vectors.json are
// recomputed: every signature, and whether each case verifies, by a reference verifier written
// here. A vector is what every receiver's implementation is tested against, so one that drifted
// would pass a wrong implementation everywhere at once. Every vector is then looked up in the SDK
// fixture that proves an SDK's verifier, sdk/fixtures/transport/webhook-signature.json, where it
// must appear as it is: the two are copies of one case, and a copy edited alone would hold the
// SDKs to a secret, a header or a body the vectors no longer teach.
//
// Read from the BUNDLE, after the decorators have run, because that is what every generator
// and every reader of the contract sees; tasks.yaml and the vectors are read as authored.
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`);

const bundle = load(readFileSync("openapi/api.yaml", "utf8"));
const schemas = bundle.components?.schemas ?? {};
const TASKS_FILE = "openapi/api/tasks.yaml";
const VECTORS_FILE = "openapi/api/webhooks/signature-vectors.json";
const FIXTURE_FILE = "sdk/fixtures/transport/webhook-signature.json";
const { tasks = [] } = load(readFileSync(TASKS_FILE, "utf8")) ?? {};

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const WRITES = new Set(["post", "put", "patch", "delete"]);

// The writes that name no task, and why each can. check:http exempts the same operation from
// `Idempotency-Key` for the same reason.
const NO_TASK = new Map([
  ["postOrganizationLookup",
    "a read sent as a POST because its subject is a key, which travels in the body rather than " +
      "in a URL; it changes nothing, so there is nothing for a task to do"],
]);

// What triggers a task, beside an operation of this surface. Each is described in the header
// of tasks.yaml, and a kind off this list is a trigger nobody has said the meaning of.
const TRIGGER_KINDS = new Set(["operation", "web-application", "staff", "schedule", "payment-provider", "system"]);

// A task is the resource's path and an imperative verb; a type the path and a past tense.
const TASK_NAME = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

// The schemas no lean object may reach, each with what it carries. Named rather than inferred:
// a geometry or a credential is told by what it means, which no keyword says, so each schema
// that carries one is listed, and a name here that the bundle stops declaring fails, so the list
// cannot rot into naming nothing.
const FORBIDDEN = new Map([
  ["GeoJSONGeometry", "geometry"],
  ["GeoJSONGeometryCollection", "geometry"],
  ["GeoJSONLineString", "geometry"],
  ["GeoJSONMultiLineString", "geometry"],
  ["GeoJSONMultiPoint", "geometry"],
  ["GeoJSONMultiPolygon", "geometry"],
  ["GeoJSONPoint", "geometry"],
  ["GeoJSONPolygon", "geometry"],
  ["Boundaries", "a bounding box"],
  ["ZoneFeature", "a zone's area"],
  ["ZoneSource", "the coordinates a zone is computed from"],
  ["CollabPosition", "a position on the map"],
  ["ItinerarySegment", "a segment's geometry"],
  ["ItineraryWaypoint", "a waypoint's location"],
  ["ItineraryWithDetails", "an itinerary's geometry"],
  ["Zone", "a zone's geometry"],
  ["ShareLink", "a share token"],
  ["PublishableKey", "a publishable key's value"],
  ["Session", "a session token"],
  ["SetupIntentSession", "a payment provider's client secret"],
  ["AiProviderConfigCreateParams", "an AI provider's credential"],
  ["AiProviderConfigUpdateParams", "an AI provider's credential"],
  ["WebhookEndpointWithSecret", "a webhook endpoint's signing secret"],
]);

// The words that name what FORBIDDEN keeps out, for a property written into a lean object
// directly rather than through a schema. A property is refused when any word of its name is
// one of these, the name read word by word (`signing_secret` is `signing` and `secret`), since
// a list of whole names refuses `key` and lets `api_key`, `key_hash` and `access_token` by.
// A hash of a credential is refused with the credential: it is what the credential is checked
// against. A URL is refused because it carries credentials in its user part, its path and its
// query, and a webhook endpoint's is one; an object that must name where something points
// carries the host under a name of its own.
const FORBIDDEN_TOKENS = new Map([
  ["key", "a key's value"],
  ["token", "a token"],
  ["secret", "a secret"],
  ["password", "a password"],
  ["credential", "a credential"],
  ["hash", "the hash of a credential"],
  ["url", "a URL, which carries credentials"],
  ["geojson", "geometry"],
  ["geometry", "geometry"],
  ["coordinates", "coordinates"],
  ["bbox", "a bounding box"],
  ["center", "a position"],
  ["lat", "a latitude"],
  ["lng", "a longitude"],
  ["latitude", "a latitude"],
  ["longitude", "a longitude"],
]);

// The properties a forbidden word names that carry none of what the word stands for, by the
// schema that declares each, with why. Closed: a property is allowed here, on that schema, or
// refused, and an entry naming a property its schema no longer declares fails, so the list
// cannot rot into allowing nothing. A key's `suffix` and an endpoint's `host` need no entry:
// neither name holds a forbidden word, which is why they are named so.
const ALLOWED_PROPERTIES = new Map([
  ["AiProviderConfigEventObject.credential_hint",
    "the last four characters of the stored credential, as the read of the configuration " +
      "shows them, and empty for a credential shorter than 12 characters: a hint an admin " +
      "recognizes the credential by, bounded at four characters, never the credential"],
]);

// The words of a property name: lowercased, cut at every character that is neither a letter
// nor a digit, and at every capital, so `api_key`, `api-key` and `apiKey` read the same.
const wordsOf = (property) =>
  String(property).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// The formats and keywords that bound a string as surely as a `maxLength`: a UUID, an instant
// and a day have a fixed length, a closed set cannot run on, and neither can a pattern anchored
// at both ends that repeats nothing without a ceiling, such as a colour's `^#[0-9a-f]{6}$`.
const BOUNDED_FORMATS = new Set(["uuid", "date-time", "date"]);
const boundedPattern = (pattern) =>
  typeof pattern === "string" && pattern.startsWith("^") && pattern.endsWith("$") && !/[*+]|\{\d+,\}/.test(pattern);

// The fields every webhook event carries, as the envelope declares them.
const ENVELOPE = "WebhookEvent";
const ENVELOPE_FIELDS = [
  "id", "object", "type", "api_version", "created_at", "organization_id", "task",
  "related_object", "data", "request", "actor",
];
const UNION = "WebhookEventObject";
const TYPES = "WebhookEventType";

const refName = (node) => (typeof node?.$ref === "string" ? node.$ref.split("/").pop() : undefined);
const resolve = (node) => {
  let current = node;
  for (let hops = 0; hops < 10 && typeof current?.$ref === "string"; hops += 1) {
    current = current.$ref.slice(2).split("/").reduce((into, key) => into?.[key], bundle);
  }
  return current ?? {};
};
const familyOf = (type) => type.slice(0, type.lastIndexOf("."));

// --- 1. tasks.yaml is well formed -----------------------------------------------------------

const taskByName = new Map();
for (const [index, task] of tasks.entries()) {
  const where = `${TASKS_FILE} tasks[${index}]${task?.name ? ` ${task.name}` : ""}`;
  if (typeof task?.name !== "string" || !TASK_NAME.test(task.name)) {
    report(where, "names no task, or one that is not the resource's path and a verb, dot-separated and snake_case.");
    continue;
  }
  if (taskByName.has(task.name)) report(where, "is defined twice.");
  taskByName.set(task.name, task);
  if (typeof task.summary !== "string" || task.summary.trim() === "") report(where, "has no summary.");
  if (!Array.isArray(task.triggers) || task.triggers.length === 0) report(where, "has no trigger, so nothing runs it.");
  for (const trigger of task.triggers ?? []) {
    if (!TRIGGER_KINDS.has(trigger?.kind)) {
      report(where, `has a trigger of kind ${JSON.stringify(trigger?.kind)}, which is not one of ${[...TRIGGER_KINDS].join(", ")}.`);
    }
    if (typeof trigger?.description !== "string" || trigger.description.trim() === "") {
      report(where, `has a ${trigger?.kind} trigger with no description.`);
    }
    if ((trigger?.kind === "operation") !== (trigger?.operation !== undefined)) {
      report(where, "has a trigger that names an operation without being of kind `operation`, or the other way round.");
    }
  }
  if (!Array.isArray(task.emits)) report(where, "has no `emits`: a task that records nothing public says so with `emits: []`.");
  const emitted = new Set();
  for (const emit of task.emits ?? []) {
    if (typeof emit?.type !== "string") report(where, "emits something with no `type`.");
    if (typeof emit?.when !== "string" || emit.when.trim() === "") report(where, `emits ${emit?.type} without saying when.`);
    if (emitted.has(emit?.type)) report(where, `emits ${emit.type} twice; say every condition in one \`when\`.`);
    emitted.add(emit?.type);
  }
}

// --- 2. every write names its tasks, and every task names its operations back ----------------

const operations = new Map();
for (const [route, item] of Object.entries(bundle.paths ?? {})) {
  for (const method of METHODS) {
    const operation = item[method];
    if (operation === undefined) continue;
    const id = operation.operationId;
    const where = `openapi/api.yaml: ${id}`;
    const declared = operation["x-task"];
    const named = declared === undefined ? [] : Array.isArray(declared) ? declared : [declared];
    operations.set(id, named);
    if (!WRITES.has(method)) {
      if (declared !== undefined) report(where, `is a ${method.toUpperCase()} and names a task; a read changes nothing.`);
      continue;
    }
    if (NO_TASK.has(id)) {
      if (declared !== undefined) report(where, "names a task and is exempted in NO_TASK. Drop one of the two.");
      continue;
    }
    if (named.length === 0) {
      report(where, `is a write on ${method.toUpperCase()} ${route} and names no task in \`x-task\`. Name the task it runs, defined in ${TASKS_FILE}.`);
      continue;
    }
    if (Array.isArray(declared) && declared.length < 2) report(where, "names its one task as a list; write it as a string.");
    if (new Set(named).size !== named.length) report(where, "names one task twice in `x-task`.");
    for (const name of named) {
      const task = taskByName.get(name);
      if (task === undefined) {
        report(where, `names the task ${name}, which ${TASKS_FILE} does not define.`);
      } else if (!(task.triggers ?? []).some((trigger) => trigger.kind === "operation" && trigger.operation === id)) {
        report(where, `names the task ${name}, whose triggers do not name ${id} back.`);
      }
    }
  }
}
for (const [id] of NO_TASK) {
  if (!operations.has(id)) report("scripts/check/check-events.mjs", `NO_TASK names ${id}, which no operation declares. Rename or drop the entry.`);
}
for (const task of taskByName.values()) {
  for (const trigger of task.triggers ?? []) {
    if (trigger.kind !== "operation") continue;
    const named = operations.get(trigger.operation);
    if (named === undefined) {
      report(`${TASKS_FILE} ${task.name}`, `is triggered by ${trigger.operation}, which no operation of the Map Studio API declares.`);
    } else if (!named.includes(task.name)) {
      report(`${TASKS_FILE} ${task.name}`, `is triggered by ${trigger.operation}, whose \`x-task\` does not name it back.`);
    }
  }
}

// --- 3. every type a task records is described, and every type described is recorded ---------

const webhooks = bundle.webhooks ?? {};
const members = schemas[TYPES]?.enum ?? [];
if (members.length === 0) report("openapi/api.yaml", `declares no ${TYPES} to hold the event types to.`);
const recordedBy = new Map();
for (const task of taskByName.values()) {
  for (const emit of task.emits ?? []) {
    if (!recordedBy.has(emit.type)) recordedBy.set(emit.type, []);
    recordedBy.get(emit.type).push(task.name);
    if (webhooks[emit.type] === undefined) {
      report(`${TASKS_FILE} ${task.name}`, `emits ${emit.type}, which no entry of \`webhooks\` describes.`);
    }
  }
}
for (const type of Object.keys(webhooks)) {
  if (!recordedBy.has(type)) report(`openapi/api.yaml webhooks.${type}`, `is recorded by no task in ${TASKS_FILE}, so it never fires.`);
  if (!members.includes(type)) report(`openapi/api.yaml webhooks.${type}`, `is not a member of ${TYPES}.`);
}
for (const member of members) {
  if (webhooks[member] === undefined) report(`openapi/api.yaml ${TYPES}`, `declares ${member}, which no entry of \`webhooks\` describes.`);
}

// --- 4. every payload is the envelope with a lean object -------------------------------------

const envelope = schemas[ENVELOPE];
if (envelope === undefined) {
  report("openapi/api.yaml", `declares no ${ENVELOPE}.`);
} else {
  for (const field of ENVELOPE_FIELDS) {
    if (!(envelope.required ?? []).includes(field)) report(`openapi/api.yaml ${ENVELOPE}`, `does not require \`${field}\`, which every webhook event carries.`);
  }
  if (envelope.properties?.object?.const !== "webhook_event") report(`openapi/api.yaml ${ENVELOPE}`, "does not name itself `webhook_event` at `object`.");
}

// The union `data.object` is, and which lean object each family maps to.
const union = schemas[UNION];
const mapping = new Map(Object.entries(union?.discriminator?.mapping ?? {}).map(([family, ref]) => [family, ref.split("/").pop()]));
if (union === undefined || union.discriminator?.propertyName !== "object") {
  report("openapi/api.yaml", `declares no ${UNION} discriminated by \`object\`.`);
}
for (const [family, name] of mapping) {
  if (schemas[name]?.properties?.object?.const !== family) {
    report(`openapi/api.yaml ${name}`, `is mapped from \`${family}\` by ${UNION}, and its \`object\` is not that constant.`);
  }
  if (!Object.keys(webhooks).some((type) => familyOf(type) === family)) {
    report(`openapi/api.yaml ${UNION}`, `maps \`${family}\`, the family of no event type.`);
  }
}

const leanObjects = new Set(mapping.values());

// What getWebhookEventTypes answers of each type (WebhookEventCatalogEntry) is its entry's
// summary and the first paragraph of its description, whitespace folded, each within the
// maxLength that schema declares: an entry past it would be answered past the contract's own
// bound, so the bound is read from the schema rather than restated here.
const catalogEntry = schemas["WebhookEventCatalogEntry"]?.properties ?? {};
const SUMMARY_MAX = catalogEntry.summary?.maxLength;
const DESCRIPTION_MAX = catalogEntry.description?.maxLength;
if (SUMMARY_MAX === undefined || DESCRIPTION_MAX === undefined) {
  report("openapi/api.yaml WebhookEventCatalogEntry", "does not bound both `summary` and `description` with a `maxLength`, which every entry of `webhooks` is held to.");
}
const folded = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
for (const [type, item] of Object.entries(webhooks)) {
  const where = `openapi/api.yaml webhooks.${type}`;
  const family = familyOf(type);
  const methods = Object.keys(item);
  if (methods.length !== 1 || item.post === undefined) {
    report(where, "is not one POST, which is what a delivery is.");
    continue;
  }
  const summary = folded(item.post.summary);
  if (summary === "") {
    report(where, "has no summary.");
  } else if (SUMMARY_MAX !== undefined && summary.length > SUMMARY_MAX) {
    report(where, `has a summary of ${summary.length} characters, past WebhookEventCatalogEntry's ${SUMMARY_MAX}.`);
  }
  const description = folded(String(item.post.description ?? "").split(/\n\s*\n/)[0]);
  if (description === "") {
    report(where, "has no description.");
  } else if (DESCRIPTION_MAX !== undefined && description.length > DESCRIPTION_MAX) {
    report(where, `has a description whose first paragraph is ${description.length} characters, past WebhookEventCatalogEntry's ${DESCRIPTION_MAX}.`);
  }
  const media = item.post.requestBody?.content?.["application/json"];
  const [base, narrowing] = media?.schema?.allOf ?? [];
  if (refName(base) !== ENVELOPE || narrowing === undefined) {
    report(where, `is not ${ENVELOPE} narrowed to its type, an allOf of the envelope and one object.`);
    continue;
  }
  if (narrowing.properties?.type?.const !== type) report(where, `does not narrow \`type\` to the constant \`${type}\`.`);
  const object = refName(narrowing.properties?.data?.properties?.object?.allOf?.[0]);
  if (object === undefined) {
    report(where, "names no lean object at `data.object`.");
    continue;
  }
  if (mapping.get(family) !== object) {
    report(where, `carries ${object} at \`data.object\`, where ${UNION} maps its family \`${family}\` to ${mapping.get(family) ?? "nothing"}.`);
  }
  leanObjects.add(object);
  const previous = narrowing.properties?.data?.properties?.previous_attributes?.properties ?? {};
  for (const field of Object.keys(previous)) {
    if (schemas[object]?.properties?.[field] === undefined) {
      report(where, `carries \`${field}\` in \`previous_attributes\`, which ${object} does not.`);
    }
  }
  const example = media.example;
  if (example === undefined) {
    report(where, "carries no example of its payload.");
  } else {
    if (example.type !== type) report(where, `has an example of type ${example.type}.`);
    if (example.data?.object?.object !== family) report(where, `has an example whose \`data.object.object\` is not \`${family}\`.`);
    if (example.related_object?.type !== family) report(where, `has an example whose \`related_object.type\` is not \`${family}\`.`);
    if (!(recordedBy.get(type) ?? []).includes(example.task)) {
      report(where, `has an example recorded by ${example.task}, which does not emit ${type}.`);
    }
  }
}

// What each lean object reaches, every hop followed, and whether any of it is forbidden or
// unbounded. A function of the schemas it reads and of where it reports, so the same refusals
// run over the bundle and over the planted control below. `allowed` collects the entries of
// ALLOWED_PROPERTIES a walk met.
for (const name of FORBIDDEN.keys()) {
  if (schemas[name] === undefined) report("scripts/check/check-events.mjs", `FORBIDDEN names ${name}, which the bundle does not declare. Rename or drop the entry.`);
}
const checkLeanObject = (lean, schemas, report, allowed) => {
  const where = `openapi/api.yaml ${lean}`;
  if (FORBIDDEN.has(lean)) report(where, `is a lean object and carries ${FORBIDDEN.get(lean)}.`);
  if (schemas[lean]?.properties?.object?.const === undefined || !(schemas[lean].required ?? []).includes("object")) {
    report(where, "does not require `object`, the constant naming its kind.");
  }
  const seen = new Set();
  const walk = (node, at, owner) => {
    if (node === null || typeof node !== "object") return;
    const target = refName(node);
    if (target !== undefined) {
      if (FORBIDDEN.has(target)) report(where, `reaches ${target} at ${at}, which carries ${FORBIDDEN.get(target)}.`);
      if (seen.has(target)) return;
      seen.add(target);
      return walk(schemas[target], `${at} (${target})`, target);
    }
    const types = Array.isArray(node.type) ? node.type : [node.type];
    const closed = Array.isArray(node.enum) || node.const !== undefined;
    if (types.includes("string") && !closed && node.maxLength === undefined && !BOUNDED_FORMATS.has(node.format) && !boundedPattern(node.pattern)) {
      report(where, `carries an unbounded string at ${at}: give it a \`maxLength\`.`);
    }
    if (types.includes("array") && node.maxItems === undefined) {
      const items = resolve(node.items);
      if (!(node.uniqueItems === true && Array.isArray(items.enum))) {
        report(where, `carries an unbounded array at ${at}: give it a \`maxItems\`, or make it a set of a closed vocabulary.`);
      }
    }
    if (types.includes("object") && node.additionalProperties !== undefined && node.additionalProperties !== false) {
      report(where, `carries an open map at ${at}, which no bound holds.`);
    }
    for (const [property, value] of Object.entries(node.properties ?? {})) {
      const word = wordsOf(property).find((candidate) => FORBIDDEN_TOKENS.has(candidate));
      if (word !== undefined) {
        const entry = `${owner}.${property}`;
        if (ALLOWED_PROPERTIES.has(entry)) {
          allowed.add(entry);
        } else {
          report(where, `carries \`${property}\` at ${at}, named for ${FORBIDDEN_TOKENS.get(word)} (\`${word}\`). A lean object carries none: drop it, name what it holds instead, or, when it holds none of that, list \`${entry}\` in ALLOWED_PROPERTIES with why.`);
        }
      }
      walk(value, `${at}.${property}`, owner);
    }
    if (node.items !== undefined) walk(node.items, `${at}[]`, owner);
    for (const key of ["allOf", "oneOf", "anyOf"]) {
      for (const member of node[key] ?? []) walk(member, at, owner);
    }
  };
  walk(schemas[lean], lean, lean);
};
const allowedMet = new Set();
for (const lean of [...leanObjects].sort()) checkLeanObject(lean, schemas, report, allowedMet);
for (const entry of ALLOWED_PROPERTIES.keys()) {
  if (!allowedMet.has(entry)) report("scripts/check/check-events.mjs", `ALLOWED_PROPERTIES names ${entry}, which no lean object declares. Rename or drop the entry.`);
}

// The control: the refusals above, run over a lean object planted with what they must refuse.
// A refusal that reads names can stop refusing without any payload changing, and the bundle
// alone would not show it, since no lean object carries what is refused. So a copy of one
// lean object is given a property named for each forbidden word alone, so that no word is
// covered by another, then the names such a property is written with, and each must be
// reported; one that is not fails this check. The names are written out here rather than read
// from FORBIDDEN_TOKENS: the control says what must be refused whatever that list holds, so a
// word taken off the list fails it too. The planted `credential_hint` is the allowlist's
// other half: allowed on the schema that is listed, and refused on any other.
{
  const PLANTED = [
    "key", "token", "secret", "password", "credential", "hash", "url", "geojson", "geometry",
    "coordinates", "bbox", "center", "lat", "lng", "latitude", "longitude",
    "api_key", "key_hash", "signing_secret", "access_token", "client_secret", "share_token",
    "callback_url", "start_latitude", "apiKey", "signing-secret", "credential_hint",
  ];
  const host = [...leanObjects].sort().find((name) => name !== "AiProviderConfigEventObject" && schemas[name]?.properties !== undefined);
  if (host === undefined) {
    report("scripts/check/check-events.mjs", "found no lean object to plant its control in.");
  } else {
    const planted = { ...schemas, [host]: { ...schemas[host], properties: { ...schemas[host].properties } } };
    for (const property of PLANTED) planted[host].properties[property] = { type: "string", maxLength: 8 };
    const refused = [];
    checkLeanObject(host, planted, (_where, message) => refused.push(message), new Set());
    for (const property of PLANTED) {
      if (!refused.some((message) => message.startsWith(`carries \`${property}\` `))) {
        report("scripts/check/check-events.mjs", `no longer refuses a lean object carrying \`${property}\`: planted in a copy of ${host}, it was let by.`);
      }
    }
    const clean = [];
    checkLeanObject(host, schemas, (_where, message) => clean.push(message), new Set());
    if (refused.length !== clean.length + PLANTED.length) {
      report("scripts/check/check-events.mjs", `refuses ${refused.length - clean.length} of the ${PLANTED.length} properties planted in a copy of ${host}, or one of them twice.`);
    }
  }
}

// --- 5. the signature vectors verify the way they say ------------------------------------------

const sign = (secret, timestamp, body) => createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

// The reference verifier the vectors describe: the header's `t` and every `v1`, a signature
// over `<t>.<body>` keyed by the secret held, compared in constant time, and `t` within the
// tolerance of the receiver's clock. A signature is asked first, so a tampered body that is
// also late is told as tampered.
const verify = ({ secret, now, header, body }, tolerance) => {
  const pairs = String(header).split(",").map((part) => part.split("="));
  const timestamps = pairs.filter(([name]) => name === "t").map(([, value]) => value);
  const signatures = pairs.filter(([name]) => name === "v1").map(([, value]) => value);
  if (timestamps.length !== 1 || !/^[0-9]+$/.test(timestamps[0]) || signatures.length === 0) return { valid: false, reason: "header" };
  const expected = Buffer.from(sign(secret, timestamps[0], body), "hex");
  const matches = signatures.some((signature) => {
    const given = Buffer.from(signature, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!matches) return { valid: false, reason: "signature" };
  if (Math.abs(now - Number(timestamps[0])) > tolerance) return { valid: false, reason: "timestamp" };
  return { valid: true };
};

let vectors;
try {
  vectors = JSON.parse(readFileSync(VECTORS_FILE, "utf8"));
} catch (error) {
  report(VECTORS_FILE, `cannot be read: ${error.message}`);
}
if (vectors !== undefined) {
  const secretPattern = new RegExp(resolve(schemas["WebhookEndpointWithSecret"]?.allOf?.[1])?.properties?.secret?.pattern ?? "^$");
  if (vectors.algorithm !== "hmac-sha256") report(VECTORS_FILE, `names the algorithm ${vectors.algorithm}, not hmac-sha256.`);
  if (vectors.tolerance_seconds !== 300) report(VECTORS_FILE, `gives a tolerance of ${vectors.tolerance_seconds} seconds, where Mountaya-Signature says 300.`);
  const outcomes = new Set();
  for (const [index, vector] of (vectors.cases ?? []).entries()) {
    const where = `${VECTORS_FILE} cases[${index}] ${vector.name ?? ""}`.trim();
    if (!secretPattern.test(vector.secret)) report(where, "holds a secret that is not one a webhook endpoint is given.");
    for (const { secret, signature } of vector.signatures ?? []) {
      if (!secretPattern.test(secret)) report(where, "signs with a secret that is not one a webhook endpoint is given.");
      const timestamp = /(?:^|,)t=([0-9]+)/.exec(vector.header)?.[1];
      const body = vector.signed_body ?? vector.body;
      if (sign(secret, timestamp, body) !== signature) {
        report(where, `gives a signature that is not the HMAC-SHA256 of \`<t>.<body>\` keyed by its secret: ${sign(secret, timestamp, body)}.`);
      }
      if (!vector.header.split(",").includes(`v1=${signature}`)) report(where, "lists a signature its header does not carry.");
    }
    const got = verify(vector, vectors.tolerance_seconds);
    if (got.valid !== vector.expect?.valid || got.reason !== vector.expect?.reason) {
      report(where, `expects ${JSON.stringify(vector.expect)}, and the reference verifier answers ${JSON.stringify(got)}.`);
    }
    outcomes.add(JSON.stringify(vector.expect));
    let payload;
    try {
      payload = JSON.parse(vector.body);
    } catch {
      report(where, "carries a body that is not JSON.");
    }
    if (payload !== undefined && !members.includes(payload.type)) report(where, `carries a body of type ${payload.type}, which ${TYPES} does not declare.`);
  }
  const names = (vectors.cases ?? []).map((vector) => vector.name);
  for (const required of ["valid", "rotation-new-secret", "rotation-previous-secret", "tampered-body", "outside-tolerance"]) {
    if (!names.includes(required)) report(VECTORS_FILE, `has no \`${required}\` case.`);
  }
  if (outcomes.size < 2) report(VECTORS_FILE, "expects one outcome of every case, which a verifier answering it unconditionally passes.");
}

// --- 6. the SDK fixture holds every vector as it is --------------------------------------------

// A fixture case states a vector in the SDK fixtures' own shape: the receiver's side under
// `input`, the outcome under `expect`, with the event a valid delivery yields and the class a
// refused one is thrown as beside what the vector says. What the two can both say must be equal:
// the description the vector gives, the secret, the clock, the header, the body and the outcome.
// A tolerance the case states would move the vector's own, so none may be stated, and the fixture
// may hold more cases than the vectors, never fewer.
let fixture;
try {
  fixture = JSON.parse(readFileSync(FIXTURE_FILE, "utf8"));
} catch (error) {
  report(FIXTURE_FILE, `cannot be read: ${error.message}`);
}
if (vectors !== undefined && fixture !== undefined) {
  const fixtureCases = new Map((fixture.cases ?? []).map((kase) => [kase?.name, kase]));
  for (const vector of vectors.cases ?? []) {
    const where = `${FIXTURE_FILE} ${vector.name}`;
    const kase = fixtureCases.get(vector.name);
    if (kase === undefined) {
      report(FIXTURE_FILE, `has no \`${vector.name}\` case, which ${VECTORS_FILE} holds. Copy it in, under the same name.`);
      continue;
    }
    if (typeof kase.description !== "string" || !kase.description.startsWith(vector.description)) {
      report(where, `does not open with the description ${VECTORS_FILE} gives the case.`);
    }
    for (const field of ["secret", "now", "header", "body"]) {
      if (kase.input?.[field] !== vector[field]) {
        report(where, `holds a \`${field}\` that is not the one ${VECTORS_FILE} gives the case: ${JSON.stringify(vector[field])}.`);
      }
    }
    if (kase.input?.toleranceSeconds !== undefined) {
      report(where, `states a tolerance of ${kase.input.toleranceSeconds} seconds, where ${VECTORS_FILE} holds the case to ${vectors.tolerance_seconds}.`);
    }
    if (kase.expect?.valid !== vector.expect?.valid || kase.expect?.reason !== vector.expect?.reason) {
      report(where, `expects ${JSON.stringify(kase.expect)}, where ${VECTORS_FILE} expects ${JSON.stringify(vector.expect)}.`);
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} task and webhook event problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}
console.log(
  `Tasks and webhook events agree: ${taskByName.size} tasks, ${operations.size} operations, ` +
    `${Object.keys(webhooks).length} event types over ${leanObjects.size} lean objects, ` +
    `${vectors?.cases?.length ?? 0} signature vectors recomputed and found as they are in ${FIXTURE_FILE}.`,
);
