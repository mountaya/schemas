#!/usr/bin/env node
// Fails when Trail's scenario, or its demo itinerary, is not one every native SDK can build its
// sample app and its journey from.
//
// `sdk/trail.yaml` describes Trail, the sample app each native SDK ships: the settings it reads,
// the steps it does, the accessibility ids its journey finds an element by, the journey every
// SDK's device test walks through it, and the placeholders its measured build is compiled with.
// `sdk/trail/itinerary.json` is the demo itinerary each app ships a byte-identical copy of and
// decodes as a `getItinerary` answer. Both are read in three repositories, so a defect in either
// fails three gates at once, or, worse, leaves a journey nobody can pass in any of them.
//
// This gate holds what every one of those readers relies on:
//
//   - the scenario's shape: each step and accessibility id `trail.` and a kebab-case name, listed
//     once; each setting named, read by an app or the session server, and asking only scopes a
//     publishable key carries; every sentence a sentence; every `trail.` id a sentence names in
//     backticks one the file declares; and no field the file does not define.
//   - the demo is an `ItineraryWithDetails` as `sdk/model.json` states the type: every member it
//     requires present, none it does not declare, each value of the kind, format and closed set
//     the model names, and each geometry one RFC 7946 describes. Every app decodes its copy with
//     the types its SDK prints from the model, so a demo the model does not describe is one no
//     app can read.
//   - the demo is the itinerary the API would answer: published and public, each segment and
//     waypoint naming it, its counts its lists', its segments one connected chain whose stated
//     distances are their lines' great-circle lengths, every vertex carrying its altitude so the
//     profile draws, a waypoint offering amenities so the waypoint table shows them, and its
//     vertices few enough for every app to carry.
//   - the journey and the demo agree: each segment's steps tile its line and end on an arrival,
//     the waypoint instructions the journey expects are the ones `geo.navigation.itinerary-route`
//     reads off the demo, each stays on screen long enough at the journey's replay speed to be
//     read, and the whole route is replayed well within the time the journey gives the arrival.
//
// What it does NOT check is whether an app does each step, marks it, or keeps its copy of the
// demo. Only the SDK can see its own tree, so that half lives in each SDK repository, as the
// registry's coverage gate does (sdk/SPEC.md §10).
//
//   node scripts/check/sdk/check-sdk-trail.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

import { SDK_COLUMNS } from "../../lib/sdk-columns.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SCENARIO = "sdk/trail.yaml";
const DEMO = "sdk/trail/itinerary.json";

// The ids a marker, an accessibility identifier and a sentence carry: `trail.` and a kebab-case
// name, as every SDK's gate reads them.
const ID = /^trail\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const MENTION = /`(trail\.[^`\s]*)`/g;
// A setting is an environment variable a shell, a build and a test all set the same way.
const SETTING = /^MOUNTAYA_[A-Z0-9]+(?:_[A-Z0-9]+)*$/;
const READERS = new Set(["app", "session-server"]);
const ACTIONS = new Set(["see", "press", "read"]);
// A key or a session token: what no placeholder may be shaped as, since a value of that shape
// under an app is what each SDK's gate refuses.
const CREDENTIAL = /(?:^|[^0-9a-z])(?:pk|sk)_[0-9a-f]{32}|sess_[0-9a-f]{32}/;
const SHORTEST = 40;

const FIELDS = {
  scenario: ["version", "sdks", "settings", "steps", "accessibility", "journey", "measured"],
  setting: ["name", "readers", "required", "scopes", "use"],
  step: ["id", "does"],
  accessibility: ["id", "marks"],
  journey: ["settings", "replayMetersPerSecond", "arrivalSeconds", "waypoints", "checks"],
  check: ["target", "action", "holds"],
};

// The demo's ceiling. Every app ships it and every journey replays it, and a few hundred vertices
// is a short walk drawn as finely as a routed line is.
const MOST_VERTICES = 300;
// The share of the journey's time the replay may take to walk the whole route. The rest is the
// app's own: drawing the screen, answering the route, starting the voice.
const REPLAY_SHARE = 2 / 3;
// How long a waypoint's instruction stays on screen at the journey's speed, at least: the time the
// replay takes over the step leading to the waypoint, while the waypoint is the maneuver ahead. A
// test reading the screen as it changes reads it twice in that time.
const INSTRUCTION_SECONDS = 2;
// A stated distance is written to the decimetre.
const DISTANCE_SLACK_METERS = 0.1;

const isMapping = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isSentence = (value) =>
  typeof value === "string" && value.trim().length >= SHORTEST && value.trim().endsWith(".");
const unknownFields = (value, fields) => Object.keys(value).filter((field) => !fields.includes(field));
const quoted = (fields) => fields.map((field) => `\`${field}\``).join(", ");
const isList = (value, test) => Array.isArray(value) && new Set(value).size === value.length && value.every(test);

/** The publishable key's scopes, as `sdk/model.json` states `PublishableKeyScope`. */
export const keyScopesOf = (model) =>
  new Set(
    model.rest.schemas
      .find((schema) => schema.name === "PublishableKeyScope")
      ?.members.map((member) => member.value) ?? [],
  );

// --- the scenario --------------------------------------------------------------------------------

/**
 * Every problem of the scenario's shape. `scopes` are the publishable key's, and every id a
 * sentence names is held to the steps and accessibility ids the scenario declares.
 */
export const scenarioProblems = (scenario, scopes) => {
  const problems = [];
  const check = (condition, message) => {
    if (!condition) problems.push(`${SCENARIO}: ${message}`);
  };

  if (!isMapping(scenario)) {
    return [`${SCENARIO}: must be a mapping of ${quoted(FIELDS.scenario)}.`];
  }
  const extra = unknownFields(scenario, FIELDS.scenario);
  check(
    extra.length === 0,
    `${quoted(extra)} is no field of the scenario. A field no gate defines is read by none of the ` +
      "SDKs that ship Trail.",
  );
  for (const field of FIELDS.scenario) check(field in scenario, `\`${field}\` is missing.`);

  check(
    Number.isInteger(scenario.version) && scenario.version > 0,
    "`version` must be a positive whole number: each SDK's size baseline records it, and compares " +
      "only builds made against the same one.",
  );

  const known = new Set(SDK_COLUMNS.map((column) => column.sdk));
  check(
    isList(scenario.sdks, (sdk) => known.has(sdk)) && scenario.sdks.length > 0,
    `\`sdks\` must name the SDKs that ship Trail, each once, drawn from ${[...known].join(", ")}, ` +
      "since every SDK's gate finds itself there by its own name.",
  );

  // Settings.
  const settings = Array.isArray(scenario.settings) ? scenario.settings : [];
  check(settings.length > 0, "`settings` must list what an app reads, the publishable key at least.");
  const settingNames = new Set();
  const appSettings = new Set();
  for (const [index, setting] of settings.entries()) {
    const at = `setting #${index + 1}${typeof setting?.name === "string" ? ` (${setting.name})` : ""}`;
    if (!isMapping(setting)) {
      check(false, `${at}: must be a mapping of ${quoted(FIELDS.setting)}.`);
      continue;
    }
    const unknown = unknownFields(setting, FIELDS.setting);
    check(unknown.length === 0, `${at}: ${quoted(unknown)} is no field of a setting.`);
    check(
      typeof setting.name === "string" && SETTING.test(setting.name),
      `${at}: \`name\` must be an environment variable, \`MOUNTAYA_\` and upper-case words joined ` +
        "by underscores, which a shell, a build and a test all set the same way.",
    );
    check(!settingNames.has(setting.name), `${at}: is listed twice.`);
    settingNames.add(setting.name);

    check(
      isList(setting.readers, (reader) => READERS.has(reader)) && setting.readers.length > 0,
      `${at}: \`readers\` must name who reads it, each once, drawn from ${[...READERS].join(" and ")}.`,
    );
    if (Array.isArray(setting.readers) && setting.readers.includes("app")) appSettings.add(setting.name);

    check(typeof setting.required === "boolean", `${at}: \`required\` must be true or false.`);
    check(
      isList(setting.scopes, (scope) => scopes.has(scope)),
      `${at}: \`scopes\` must list, each once, the publishable key's scopes it needs, ` +
        `drawn from \`PublishableKeyScope\` (${[...scopes].join(", ")}), and be empty where it ` +
        "needs none.",
    );
    check(
      isSentence(setting.use),
      `${at}: \`use\` must say what it is for, in a sentence of ${SHORTEST} characters or more ` +
        "ending in a full stop.",
    );
  }

  // Steps and accessibility ids.
  const ids = new Set();
  const listOf = (field, entryFields, what) => {
    const entries = Array.isArray(scenario[field]) ? scenario[field] : [];
    const said = entryFields[1];
    check(entries.length > 0, `\`${field}\` must be a non-empty list.`);
    const seen = new Set();
    for (const [index, entry] of entries.entries()) {
      const at = `${what} #${index + 1}${typeof entry?.id === "string" ? ` (${entry.id})` : ""}`;
      if (!isMapping(entry)) {
        check(false, `${at}: must be a mapping of ${quoted(entryFields)}.`);
        continue;
      }
      const unknown = unknownFields(entry, entryFields);
      check(unknown.length === 0, `${at}: ${quoted(unknown)} is no field of ${what === "step" ? "a" : "an"} ${what}.`);
      check(
        typeof entry.id === "string" && ID.test(entry.id),
        `${at}: \`id\` must be \`trail.\` and a kebab-case name, lowercase words and digits joined ` +
          "by hyphens. It is what an app's marker, `trail: <id>`, and its accessibility identifiers " +
          "carry in every SDK.",
      );
      check(!seen.has(entry.id), `${at}: is listed twice.`);
      seen.add(entry.id);
      ids.add(entry.id);
      check(
        isSentence(entry[said]),
        `${at}: \`${said}\` must be one sentence of ${SHORTEST} characters or more ending in a full ` +
          "stop.",
      );
    }
    return seen;
  };
  listOf("steps", FIELDS.step, "step");
  const accessibility = listOf("accessibility", FIELDS.accessibility, "accessibility id");

  // The journey.
  check(isMapping(scenario.journey), "`journey` must be a mapping.");
  const journey = isMapping(scenario.journey) ? scenario.journey : {};
  const unknownInJourney = unknownFields(journey, FIELDS.journey);
  check(unknownInJourney.length === 0, `journey: ${quoted(unknownInJourney)} is no field of the journey.`);
  check(
    isList(journey.settings, (name) => appSettings.has(name)),
    "journey: `settings` must list, each once, the settings an app reads that the journey sets, and " +
      "be empty where it sets none.",
  );
  for (const field of ["replayMetersPerSecond", "arrivalSeconds"]) {
    check(
      typeof journey[field] === "number" && Number.isFinite(journey[field]) && journey[field] > 0,
      `journey: \`${field}\` must be a positive number.`,
    );
  }
  check(
    Array.isArray(journey.waypoints) &&
      journey.waypoints.length > 0 &&
      journey.waypoints.every((name) => typeof name === "string" && name !== ""),
    "journey: `waypoints` must name the waypoint instructions the demo's route yields, one at " +
      "least, since the journey reads one.",
  );
  const checks = Array.isArray(journey.checks) ? journey.checks : [];
  check(checks.length > 0, "journey: `checks` must list what the journey checks, in order.");
  const targeted = new Set();
  for (const [index, entry] of checks.entries()) {
    const at = `journey: check #${index + 1}`;
    if (!isMapping(entry)) {
      check(false, `${at}: must be a mapping of ${quoted(FIELDS.check)}.`);
      continue;
    }
    const unknown = unknownFields(entry, FIELDS.check);
    check(unknown.length === 0, `${at}: ${quoted(unknown)} is no field of a check.`);
    check(
      accessibility.has(entry.target),
      `${at}: \`target\` is ${JSON.stringify(entry.target)}, which is no accessibility id the file ` +
        "declares. A journey finds an element only by an id every app gives it.",
    );
    targeted.add(entry.target);
    check(ACTIONS.has(entry.action), `${at}: \`action\` must be one of ${[...ACTIONS].join(", ")}.`);
    check(
      isSentence(entry.holds),
      `${at}: \`holds\` must be one sentence of ${SHORTEST} characters or more ending in a full stop.`,
    );
  }
  for (const id of accessibility) {
    check(
      targeted.has(id),
      `accessibility: \`${id}\` is the target of no check. An id the journey never reads is one no ` +
        "gate notices an app dropping.",
    );
  }

  // The measured build.
  const measured = isMapping(scenario.measured) ? scenario.measured : null;
  check(measured !== null, "`measured` must map each setting an app reads to its placeholder.");
  for (const name of appSettings) {
    check(
      measured === null || name in measured,
      `measured: \`${name}\` is read by an app and has no placeholder, so a compiler that folds it ` +
        "would measure an app that never shows what it reaches.",
    );
  }
  for (const [name, placeholder] of Object.entries(measured ?? {})) {
    check(appSettings.has(name), `measured: \`${name}\` is no setting an app reads.`);
    check(
      typeof placeholder === "string" && placeholder !== "",
      `measured: \`${name}\` must be a non-empty text.`,
    );
    if (typeof placeholder !== "string") continue;
    check(
      !CREDENTIAL.test(placeholder),
      `measured: \`${name}\` is shaped as a key or a session token, which no file under an app may ` +
        "hold, a placeholder included.",
    );
    let host = null;
    try {
      host = new URL(placeholder).hostname;
    } catch {
      host = null;
    }
    check(
      host === null || host === "" || host === "invalid" || host.endsWith(".invalid"),
      `measured: \`${name}\` names the host ${JSON.stringify(host)}. A placeholder address names a ` +
        "host under `.invalid`, which never resolves, so a measured build reaches nobody.",
    );
  }

  // Every id a sentence names in backticks is one the file declares.
  const sentences = [
    ...settings.map((setting) => setting?.use),
    ...(Array.isArray(scenario.steps) ? scenario.steps.map((step) => step?.does) : []),
    ...(Array.isArray(scenario.accessibility) ? scenario.accessibility.map((entry) => entry?.marks) : []),
    ...checks.map((entry) => entry?.holds),
  ].filter((text) => typeof text === "string");
  for (const text of sentences) {
    for (const [, id] of text.matchAll(MENTION)) {
      check(ids.has(id), `a sentence names \`${id}\`, which is no step or accessibility id the file declares.`);
    }
  }

  return problems;
};

// --- the demo against the model ------------------------------------------------------------------

// Each string format the model names, with what a value of it is called.
const FORMATS = {
  uuid: [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, "a lowercase uuid"],
  "date-time": [/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/, "an RFC 3339 date-time"],
  date: [/^\d{4}-\d{2}-\d{2}$/, "a date"],
  email: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "an email address"],
  uri: [/^[a-z][a-z0-9+.-]*:\S+$/i, "a URI"],
};
const INT32 = [-(2 ** 31), 2 ** 31 - 1];
const GEOMETRIES = [
  "Point",
  "MultiPoint",
  "LineString",
  "MultiLineString",
  "Polygon",
  "MultiPolygon",
  "GeometryCollection",
];

const describe = (value) =>
  value === null
    ? "null"
    : Array.isArray(value)
      ? "a list"
      : typeof value === "object"
        ? "an object"
        : JSON.stringify(value);
// Each kind of type node, as a sentence names a value of it.
const KINDS = {
  string: "a string",
  integer: "an integer",
  number: "a number",
  boolean: "a boolean",
  array: "an array",
  map: "a map",
  object: "an object",
  union: "a union",
  any: "a value",
};

/** Every problem of a position: two or three finite numbers, a longitude and a latitude in range. */
const positionProblems = (value, where) => {
  const numbers = Array.isArray(value) && value.every((n) => typeof n === "number" && Number.isFinite(n));
  if (!numbers || value.length < 2 || value.length > 3) {
    return [`${where} is ${describe(value)} where RFC 7946 writes a position as two or three finite numbers`];
  }
  return Math.abs(value[0]) > 180 || Math.abs(value[1]) > 90
    ? [`${where} is [${value.slice(0, 2).join(", ")}], a longitude and a latitude out of range`]
    : [];
};

/** Every problem of a GeoJSON geometry of the kind `geometry` names, `Geometry` naming any. */
const geometryProblems = (value, geometry, where) => {
  if (!isMapping(value) || !GEOMETRIES.includes(value.type)) {
    return [`${where} is ${describe(value)} where the model declares a GeoJSON ${geometry}`];
  }
  if (geometry !== "Geometry" && value.type !== geometry) {
    return [`${where} is a ${value.type} where the model declares a ${geometry}`];
  }
  const member = value.type === "GeometryCollection" ? "geometries" : "coordinates";
  const problems = Object.keys(value)
    .filter((key) => key !== "type" && key !== member)
    .map((key) => `${where}.${key} is no member of a ${value.type}`);
  const items = value[member];
  if (value.type !== "Point" && !Array.isArray(items)) return [...problems, `${where}.${member} must be a list`];

  const positions = (list, at, least) => [
    ...(list.length < least ? [`${at} holds ${list.length} positions, fewer than ${least}`] : []),
    ...list.flatMap((position, i) => positionProblems(position, `${at}[${i}]`)),
  ];
  const lists = (list, at, inner) =>
    list.flatMap((item, i) => (Array.isArray(item) ? inner(item, `${at}[${i}]`) : [`${at}[${i}] must be a list`]));
  const ring = (list, at) => [
    ...positions(list, at, 4),
    ...(list.length >= 4 && JSON.stringify(list[0]) !== JSON.stringify(list.at(-1)) ? [`${at} does not close`] : []),
  ];
  const at = `${where}.${member}`;
  switch (value.type) {
    case "Point":
      return [...problems, ...positionProblems(items, at)];
    case "MultiPoint":
      return [...problems, ...positions(items, at, 0)];
    case "LineString":
      return [...problems, ...positions(items, at, 2)];
    case "MultiLineString":
      return [...problems, ...lists(items, at, (line, inner) => positions(line, inner, 2))];
    case "Polygon":
      return [...problems, ...lists(items, at, ring)];
    case "MultiPolygon":
      return [...problems, ...lists(items, at, (polygon, inner) => lists(polygon, inner, ring))];
    default:
      return [...problems, ...items.flatMap((item, i) => geometryProblems(item, "Geometry", `${at}[${i}]`))];
  }
};

/**
 * Every problem of `value` against a type node of `sdk/model.json`, at `where`. `schemas` are the
 * REST surface's components by name. A kind the model does not define is refused rather than
 * passed over, as every reader of the model refuses one.
 */
export const typeProblems = (schemas, type, value, where) => {
  const wrong = (what) => [`${where} is ${describe(value)} where the model declares ${what}`];
  if (value === null) {
    return type.nullable || type.kind === "null"
      ? []
      : wrong(`${type.kind === "ref" ? type.name : (KINDS[type.kind] ?? type.kind)} that is not nullable`);
  }
  switch (type.kind) {
    case "string": {
      if (typeof value !== "string") return wrong("a string");
      if (type.const !== undefined && value !== type.const) return wrong(JSON.stringify(type.const));
      if (Array.isArray(type.enum) && !type.enum.includes(value)) return wrong(`one of ${type.enum.join(", ")}`);
      const [pattern, called] = FORMATS[type.format] ?? [];
      return pattern === undefined || pattern.test(value) ? [] : wrong(called);
    }
    case "integer":
      if (!Number.isInteger(value)) return wrong("a whole number");
      if (type.format === "int32" && (value < INT32[0] || value > INT32[1])) return wrong("an int32");
      return Array.isArray(type.enum) && !type.enum.includes(value) ? wrong(`one of ${type.enum.join(", ")}`) : [];
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? [] : wrong("a finite number");
    case "boolean":
      return typeof value === "boolean" ? [] : wrong("true or false");
    case "null":
      return wrong("null");
    case "any":
      return [];
    case "array":
      return Array.isArray(value)
        ? value.flatMap((item, i) => typeProblems(schemas, type.items, item, `${where}[${i}]`))
        : wrong("a list");
    case "map":
      return isMapping(value)
        ? Object.entries(value).flatMap(([key, item]) => typeProblems(schemas, type.values, item, `${where}.${key}`))
        : wrong("a map");
    case "object":
      return objectProblems(schemas, type.properties ?? [], type.additional !== undefined, value, where);
    case "union": {
      const accepted = type.members.filter((member) => typeProblems(schemas, member, value, where).length === 0);
      return accepted.length === 1 ? [] : wrong(`exactly one member of ${type.name}`);
    }
    case "ref": {
      const schema = schemas.get(type.name);
      return schema === undefined
        ? [`${where}: the model names ${type.name}, which it does not declare`]
        : schemaProblems(schemas, schema, value, where);
    }
    default:
      return [`${where}: the model declares a type of kind ${JSON.stringify(type.kind)}, which this check does not read`];
  }
};

const objectProblems = (schemas, properties, open, value, where) => {
  if (!isMapping(value)) return [`${where} is ${describe(value)} where the model declares an object`];
  const problems = [];
  for (const property of properties) {
    if (Object.hasOwn(value, property.name)) {
      problems.push(...typeProblems(schemas, property.type, value[property.name], `${where}.${property.name}`));
    } else if (property.required) {
      problems.push(`${where} leaves out ${property.name}, which the model requires`);
    }
  }
  if (open) return problems;
  const declared = new Set(properties.map((property) => property.name));
  for (const key of Object.keys(value).filter((name) => !declared.has(name))) {
    problems.push(
      `${where}.${key} is no member the model declares. The demo states what the API answers and ` +
        "nothing else, so a member renamed in the contract fails here rather than in three apps",
    );
  }
  return problems;
};

const schemaProblems = (schemas, schema, value, where) => {
  switch (schema.kind) {
    case "object":
      return objectProblems(schemas, schema.properties, false, value, where);
    case "enum":
      return schema.members.some((member) => member.value === value)
        ? []
        : [`${where} is ${describe(value)}, which is no member of ${schema.name}`];
    case "alias":
      return typeProblems(schemas, schema.type, value, where);
    case "geojson":
      return geometryProblems(value, schema.geometry, where);
    case "union": {
      const member = isMapping(value)
        ? schema.members.find((candidate) => candidate.value === value[schema.discriminator])
        : undefined;
      if (member === undefined) return [`${where} is ${describe(value)}, which names no member of ${schema.name}`];
      return typeProblems(schemas, { kind: "ref", name: member.type }, value, where);
    }
    default:
      return [
        `${where}: the model declares ${schema.name} of kind ${JSON.stringify(schema.kind)}, which this ` +
          "check does not read",
      ];
  }
};

/** Every problem of the demo as the model states `ItineraryWithDetails`. */
export const demoShapeProblems = (model, itinerary) => {
  const schemas = new Map(model.rest.schemas.map((schema) => [schema.name, schema]));
  return typeProblems(schemas, { kind: "ref", name: "ItineraryWithDetails" }, itinerary, "itinerary").map(
    (problem) => `${DEMO}: ${problem}.`,
  );
};

// --- the demo's route, as the journey follows it -------------------------------------------------

/** The contract's constants the route is read with, from the fixtures that state them. */
export const routeConstantsOf = (readFixture) => ({
  earthRadiusMeters: readFixture("geo/geodesy.json").constants?.earthRadiusMeters,
  proximityMeters: readFixture("geo/navigation-itinerary-route.json").constants?.proximityMeters,
});

const haversine = (from, to, radius) => {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((to[1] - from[1]) * rad) / 2) ** 2 +
    Math.cos(from[1] * rad) * Math.cos(to[1] * rad) * Math.sin(((to[0] - from[0]) * rad) / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** A segment's line: its geometry where it is a LineString, else the first LineString it collects. */
const lineOf = (geometry) =>
  geometry?.type === "LineString"
    ? geometry.coordinates
    : geometry?.type === "GeometryCollection"
      ? geometry.geometries?.find((member) => member?.type === "LineString")?.coordinates
      : undefined;

/** The great-circle distance from a line's first vertex to each of its vertices. */
const measure = (line, radius) => {
  const meters = [0];
  for (let i = 1; i < line.length; i += 1) meters.push(meters[i - 1] + haversine(line[i - 1], line[i], radius));
  return meters;
};

/** A stable order by `position`, two at one position kept in the order they are listed. */
const chain = (items) =>
  items
    .map((item, index) => ({ index, item }))
    .sort((x, y) => x.item.position - y.item.position || x.index - y.index)
    .map(({ item }) => item);

/** Whether a segment's steps tile its line in travel order, as `geo.navigation.steps` requires. */
const tiles = (steps, vertices) =>
  Array.isArray(steps) &&
  steps.length > 0 &&
  steps[0].from_index === 0 &&
  steps.at(-1).to_index === vertices - 1 &&
  steps.every(
    (step, i) =>
      Number.isInteger(step.from_index) &&
      Number.isInteger(step.to_index) &&
      step.to_index >= step.from_index &&
      (i === 0 || step.from_index === steps[i - 1].to_index),
  );

/**
 * What the journey reads off the demo's route: its length, the lines laid end to end, and each
 * waypoint it says on the way, in travel order, with the name `geo.navigation.itinerary-route`
 * gives it (null where no named waypoint stands within reach of where its segment ends, which is
 * said plain) and the length of the step leading to it, over which it is the maneuver ahead.
 */
export const readRoute = (itinerary, { earthRadiusMeters: radius, proximityMeters: reach }) => {
  const segments = chain(itinerary.segments).filter((segment) => (lineOf(segment.geojson) ?? []).length > 0);
  const named = chain(itinerary.waypoints).filter(
    (waypoint) =>
      typeof waypoint.name === "string" &&
      waypoint.name !== "" &&
      waypoint.name !== "-" &&
      waypoint.geojson?.type === "Point",
  );
  const waypoints = [];
  let length = 0;
  let previous = null;
  for (const [k, segment] of segments.entries()) {
    const line = lineOf(segment.geojson);
    const meters = measure(line, radius);
    // A line that starts away from the end of the one before reaches back across the gap.
    if (previous !== null && (previous[0] !== line[0][0] || previous[1] !== line[0][1])) {
      length += haversine(previous, line[0], radius);
    }
    length += meters.at(-1);
    previous = line.at(-1);
    if (k === segments.length - 1) break;

    // Steps that do not tile the line are a departure over it and an arrival on its end.
    const steps = tiles(segment.steps, line.length) ? segment.steps : null;
    if (steps !== null && steps.at(-1).type !== "goal") continue;
    const leading = steps?.findLast((step) => step.to_index > step.from_index);
    const lead = leading === undefined ? meters.at(-1) : meters[leading.to_index] - meters[leading.from_index];

    let nearest = null;
    for (const waypoint of named) {
      const distance = haversine(waypoint.geojson.coordinates, line.at(-1), radius);
      if (distance <= reach && (nearest === null || distance < nearest.distance)) {
        nearest = { distance, name: waypoint.name };
      }
    }
    waypoints.push({ lead, name: nearest?.name ?? null, segment: segment.name });
  }
  return { length, waypoints };
};

/** Every problem of the demo as the API would answer it, and as the journey follows it. */
export const journeyProblems = (scenario, itinerary, constants) => {
  const problems = [];
  const check = (condition, message) => {
    if (!condition) problems.push(`${DEMO}: ${message}`);
  };
  if (!isMapping(itinerary) || !Array.isArray(itinerary.segments) || !Array.isArray(itinerary.waypoints)) {
    return [`${DEMO}: must be an itinerary with its segments and its waypoints.`];
  }
  const { earthRadiusMeters: radius, proximityMeters: reach } = constants;
  if (typeof radius !== "number" || typeof reach !== "number") {
    return [
      `${DEMO}: the route is read on the sphere of sdk/fixtures/geo/geodesy.json with the reach of ` +
        "sdk/fixtures/geo/navigation-itinerary-route.json, and one of their constants is missing.",
    ];
  }

  // The itinerary the API would answer.
  check(
    itinerary.status === "published" && itinerary.is_private === false,
    "must be published and public, since it stands for what any publishable key reads.",
  );
  check(
    itinerary.count?.segments === itinerary.segments.length &&
      itinerary.count?.waypoints === itinerary.waypoints.length &&
      itinerary.count?.groups === itinerary.groups?.length,
    "`count` must state how many segments, waypoints and groups it lists.",
  );
  for (const [what, items] of [["segment", itinerary.segments], ["waypoint", itinerary.waypoints]]) {
    for (const item of items) {
      check(item.itinerary_id === itinerary.id, `${what} ${item.name}: \`itinerary_id\` must be the itinerary's \`id\`.`);
    }
  }
  const segments = chain(itinerary.segments);
  check(
    segments.every((segment, i) => segment.position === i),
    "segment positions must run from 0 without a gap, as the API numbers its chain.",
  );
  check(
    itinerary.waypoints.some((waypoint) => Array.isArray(waypoint.amenities) && waypoint.amenities.length > 0),
    "a waypoint must offer amenities, so the waypoint table and the profile show them.",
  );

  let vertices = 0;
  let previous = null;
  for (const segment of segments) {
    const at = `segment ${segment.name}`;
    const line = lineOf(segment.geojson);
    if (!Array.isArray(line) || line.length < 2) {
      check(false, `${at}: must hold a LineString of two vertices at least, the line a traveller follows.`);
      continue;
    }
    vertices += line.length;
    check(
      line.every((vertex) => vertex.length === 3 && Number.isFinite(vertex[2])),
      `${at}: every vertex must carry its altitude, or the profile has no elevation to draw.`,
    );
    check(
      previous === null || (previous[0] === line[0][0] && previous[1] === line[0][1]),
      `${at}: must start on the vertex the segment before it ends on, as a connected chain does.`,
    );
    previous = line.at(-1);
    const meters = measure(line, radius).at(-1);
    check(
      typeof segment.distance === "number" && Math.abs(segment.distance - meters) <= DISTANCE_SLACK_METERS,
      `${at}: \`distance\` is ${segment.distance}, where its line measures ${meters.toFixed(1)} m on the ` +
        "contract's sphere. The table states the one and the profile draws the other.",
    );
    check(
      tiles(segment.steps, line.length),
      `${at}: its steps must tile its line in travel order, from vertex 0 to the last, so the route ` +
        "is followed by them rather than by a bare departure and arrival.",
    );
    check(
      Array.isArray(segment.steps) && segment.steps.at(-1)?.type === "goal",
      `${at}: its last step must be a \`goal\`, the arrival the route says as a waypoint where ` +
        "another segment follows.",
    );
  }
  const sum = (field) => itinerary.segments.reduce((total, segment) => total + (segment[field] ?? 0), 0);
  check(
    typeof itinerary.distance === "number" && Math.abs(itinerary.distance - sum("distance")) <= DISTANCE_SLACK_METERS,
    "`distance` must be its segments' distances summed.",
  );
  check(itinerary.ascent === sum("ascent"), "`ascent` must be its segments' ascents summed.");
  check(
    vertices <= MOST_VERTICES,
    `holds ${vertices} vertices, more than ${MOST_VERTICES}. Every app ships the demo and every ` +
      "journey replays it, so it stays a short walk.",
  );

  // The journey.
  const journey = isMapping(scenario?.journey) ? scenario.journey : {};
  const speed = journey.replayMetersPerSecond;
  const seconds = journey.arrivalSeconds;
  if (!(typeof speed === "number" && speed > 0 && typeof seconds === "number" && seconds > 0)) return problems;
  const route = readRoute(itinerary, constants);
  const unnamed = route.waypoints.filter((waypoint) => waypoint.name === null);
  check(
    unnamed.length === 0,
    `every waypoint the route says must be named by a waypoint standing within ${reach} m of where its ` +
      `segment ends, and ${unnamed.map((waypoint) => waypoint.segment).join(", ")} ends where none does, ` +
      "so its instruction names nothing.",
  );
  const said = route.waypoints.map((waypoint) => waypoint.name);
  check(
    JSON.stringify(said) === JSON.stringify(journey.waypoints),
    `the journey expects the waypoint instructions ${JSON.stringify(journey.waypoints)}, and the demo's ` +
      `route yields ${JSON.stringify(said)}, read as \`geo.navigation.itinerary-route\` reads them.`,
  );
  for (const waypoint of route.waypoints) {
    check(
      waypoint.lead / speed >= INSTRUCTION_SECONDS,
      `the step leading to the waypoint at the end of segment ${waypoint.segment} is ` +
        `${waypoint.lead.toFixed(1)} m, which the replay passes in less than ${INSTRUCTION_SECONDS} s at ` +
        `${speed} m/s, too briefly for the journey to read its instruction.`,
    );
  }
  check(
    route.length / speed <= seconds * REPLAY_SHARE,
    `the route is ${route.length.toFixed(1)} m, which the replay walks in ` +
      `${(route.length / speed).toFixed(1)} s at ${speed} m/s, more than ` +
      `${Math.round(REPLAY_SHARE * 100)}% of the ${seconds} s the journey gives the arrival.`,
  );
  return problems;
};

const main = () => {
  const read = (path, parse) => {
    try {
      return parse(readFileSync(join(ROOT, path), "utf8"));
    } catch (error) {
      console.error(`${path}: is not readable (${error.message}).`);
      process.exit(1);
    }
  };
  const scenario = read(SCENARIO, load);
  const itinerary = read(DEMO, JSON.parse);
  const model = read("sdk/model.json", JSON.parse);
  const constants = routeConstantsOf((path) => read(join("sdk", "fixtures", path), JSON.parse));

  const problems = [
    ...scenarioProblems(scenario, keyScopesOf(model)),
    ...demoShapeProblems(model, itinerary),
    ...journeyProblems(scenario, itinerary, constants),
  ];
  if (problems.length > 0) {
    console.error(`${problems.length} Trail problems:\n`);
    for (const problem of problems) console.error(`  ${problem}\n`);
    process.exit(1);
  }

  const route = readRoute(itinerary, constants);
  console.log(
    `Trail holds ${scenario.steps.length} steps for ${scenario.sdks.join(", ")}, and its demo ` +
      `itinerary is an ItineraryWithDetails whose ${itinerary.segments.length} segments join into a ` +
      `${route.length.toFixed(0)} m route saying ${route.waypoints.length} waypoints on the way, as ` +
      "the journey expects.",
  );
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
