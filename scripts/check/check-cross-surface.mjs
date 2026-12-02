// Fails when the surfaces disagree with each other, or with VERSION.
//
// Each check here guards a drift that every other gate passes cleanly on.
// A value added to an enum on one surface and not the other is a valid OpenAPI
// document and a schema that builds; an `info.version` left behind when VERSION
// moves is both; a component copied into `shared/` and then edited in only one
// of its two homes is both. They are caught here or not at all.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, sep } from "node:path";
import { load } from "js-yaml";
import { buildSchema, getNamedType, isInputObjectType } from "graphql";
import { createRequire } from "node:module";
import { CORE_SCHEMAS } from "../lib/sdk-units.mjs";

const require = createRequire(import.meta.url);

const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

// --- the contract tag is one number ---------------------------------------
const version = readFileSync("VERSION", "utf8").trim();
check(/^v\d+\.\d+\.\d+$/.test(version), `VERSION is "${version}", expected vMAJOR.MINOR.PATCH`);

const documents = {};
for (const surface of ["api", "tiles"]) {
  const document = load(readFileSync(`openapi/${surface}.yaml`, "utf8"));
  documents[surface] = document;
  check(
    document.info.version === version.replace(/^v/, ""),
    `openapi/${surface}.yaml: info.version is "${document.info.version}", but VERSION is "${version}"`,
  );
  check(document.info.license !== undefined, `openapi/${surface}.yaml: info.license is missing`);
}

// README.md tells an integrator to fetch the bundles from a VERSIONED URL on the docs site,
// and the version in it is the tag. `info.version` on both bundles is checked above, and
// check-version.mjs checks the form of VERSION and its changelog record; the README's
// versioned URLs are checked here. The site serves the current tag's bundles, so a stale
// URL hands a reader either nothing or the contract of an older tag, and neither looks wrong
// in the README: the second lints and generates happily against operations as they stood.
const readme = readFileSync("README.md", "utf8");
const pinned = [...readme.matchAll(/schemas\/(v\d+\.\d+\.\d+)\/openapi\/\w+\.yaml/g)];
check(pinned.length > 0, "README.md pins no bundle URL to a tag; each bundle URL it gives must name the tag in VERSION");
for (const [url, tag] of pinned) {
  check(tag === version, `README.md pins "${url}", but VERSION is "${version}"`);
}

// --- `shared/` is shared, not copied --------------------------------------
// Both surfaces reach every component under `shared/` by `$ref` across the tree.
// Neither holds its own version, so there is nothing to keep in step and nothing
// to drift. That is the invariant this enforces: a file under a bucket of
// `shared/` must have no same-named file under the same bucket of either
// surface's own components tree.
//
// A copy is how the drift this gate exists to catch begins, and a copy reads as
// harmless right up to the moment the two are edited apart. Reaching across the
// tree costs a longer `$ref` and nothing else: bundling inlines the component
// either way, so a generator pointed at one bundle never resolves the other.
//
// Asked of the enums and parameters as well as the schemas, because each has a
// shared half and a copy of any of them drifts the same way.
//
// Both halves file a component under the same domain, so the relative name
// carries the domain and the comparison is exact:
// `shared/enums/layer/TileLayerType` against
// `api/components/enums/layer/TileLayerType`.
for (const bucket of ["schemas", "enums", "parameters", "headers"]) {
  const root = `openapi/shared/${bucket}`;
  if (!existsSync(root)) continue;
  for (const entry of readdirSync(root, { recursive: true })) {
    const name = String(entry).split(sep).join("/");
    if (!name.endsWith(".yaml")) continue;
    for (const surface of ["api", "tiles"]) {
      const copy = join(`openapi/${surface}/components/${bucket}`, name);
      // headers are filed flat, so a copy is the same file name anywhere in the tree
      if (bucket === "headers") {
        const flat = join(`openapi/${surface}/components/headers`, name.split("/").pop());
        check(!existsSync(flat), `${flat} is a copy of ${join(root, name)}; delete it and $ref the shared one instead`);
        continue;
      }
      check(
        !existsSync(copy),
        `${copy} is a copy of ${join(root, name)}; delete it and $ref the shared one instead`,
      );
    }
  }
}

// --- the SDK namespace uses a known group ---------------------------------
// check-sdk-extensions.mjs accepts any `word.word`, so a new top-level group would pass it
// without anyone deciding to add one. This names the set instead.
const GROUPS = new Set(["studio", "admin", "agent"]);
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
for (const [route, item] of Object.entries(documents.api.paths)) {
  for (const method of METHODS) {
    const operation = item[method];
    if (operation === undefined) continue;
    const namespace = operation["x-sdk-namespace"] ?? "";
    const group = namespace.split(".")[0];
    check(
      GROUPS.has(group),
      `${operation.operationId}: x-sdk-namespace "${namespace}" uses group "${group}", not one of ${[...GROUPS].join(", ")}`,
    );
  }
}

// --- the admin unit holds what only it reaches ----------------------------
//
// A client ships as two units, the core and the admin unit (sdk/SPEC.md, "The three layers, in
// every language"), and sdk/model.json states the unit of every operation, template, webhook
// event and component of both OpenAPI surfaces, which scripts/generate/build-sdk-model.mjs derives. This
// reads the split again from the model alone, as a printer reads it, and shares no code with that
// derivation. An operation is the admin unit's exactly where its namespace is in the `admin`
// group, and every webhook event is. A component is the admin unit's exactly where an operation
// of the admin unit or a webhook event reaches it and nothing the core holds does: the core holds
// its operations and templates, the envelope and the geometries every SDK declares by hand, and
// each component CORE_SCHEMAS keeps, since an SDK's hand-written core names it. So no operation
// or component of the core reaches one of the admin unit, which is what lets a core be built
// without it, and every name CORE_SCHEMAS keeps is a component the Map Studio bundle declares.
// Reach follows every reference an entry holds, wherever it sits, the parents a component
// `extends` and the members of a discriminated union.
const unitCounts = { operations: 0, webhooks: 0, components: 0 };
{
  const model = JSON.parse(readFileSync("sdk/model.json", "utf8"));
  const UNITS = new Set(["core", "admin"]);
  const referencesIn = (entry) => {
    const found = [];
    const scan = (node) => {
      if (Array.isArray(node)) return node.forEach(scan);
      if (node === null || typeof node !== "object") return;
      if (node.kind === "ref") found.push(node.name);
      for (const value of Object.values(node)) scan(value);
    };
    scan(entry);
    return found;
  };
  for (const surface of ["rest", "tiles"]) {
    const where = `sdk/model.json ${surface}`;
    const { operations = [], templates = [], schemas = [], webhooks = [] } = model[surface] ?? {};
    const routes = [...operations, ...templates];
    const components = new Map(schemas.map((schema) => [schema.name, schema]));
    const named = (schema) => [
      ...referencesIn(schema),
      ...(schema.extends ?? []),
      ...(schema.kind === "union" && schema.discriminator !== undefined ? schema.members.map((member) => member.type) : []),
    ];
    const reachedFrom = (roots) => {
      const reached = new Set();
      const pending = [...roots];
      while (pending.length > 0) {
        const name = pending.pop();
        if (reached.has(name)) continue;
        check(components.has(name), `${where}: something names ${name}, which is no component of the surface`);
        if (!components.has(name)) continue;
        reached.add(name);
        pending.push(...named(components.get(name)));
      }
      return reached;
    };

    for (const route of routes) {
      const admin = (route.namespace ?? "").split(".")[0] === "admin";
      check(
        route.unit === (admin ? "admin" : "core"),
        `${where}: ${route.operationId} is in the ${route.unit ?? "no"} unit, where ` +
          (admin ? "every operation of the admin group is the admin unit's" : "every operation outside the admin group is the core's"),
      );
    }
    for (const webhook of webhooks) {
      check(webhook.unit === "admin", `${where}: the webhook event ${webhook.type} is in the ${webhook.unit ?? "no"} unit, where receiving an event is the admin unit's`);
    }
    for (const schema of schemas) {
      check(
        UNITS.has(schema.unit),
        `${where}: ${schema.name} states ${schema.unit === undefined ? "no unit" : `the unit ${JSON.stringify(schema.unit)}`}, where every component is core or admin`,
      );
    }

    const kept = surface === "rest" ? [...CORE_SCHEMAS.keys()].filter((name) => components.has(name)) : [];
    const inCore = reachedFrom([
      ...routes.filter((route) => route.unit !== "admin").flatMap(referencesIn),
      ...schemas.filter((schema) => schema.role === "envelope" || schema.kind === "geojson").map((schema) => schema.name),
      ...kept,
    ]);
    const inAdmin = reachedFrom([
      ...routes.filter((route) => route.unit === "admin").flatMap(referencesIn),
      ...webhooks.flatMap((webhook) => [webhook.envelope, webhook.object]),
    ]);
    for (const schema of schemas.filter((candidate) => UNITS.has(candidate.unit))) {
      const expected = inAdmin.has(schema.name) && !inCore.has(schema.name) ? "admin" : "core";
      check(
        schema.unit === expected,
        `${where}: ${schema.name} is in the ${schema.unit} unit, where ` +
          (expected === "admin"
            ? "only operations of the admin unit and webhook events reach it, so the admin unit holds it"
            : "the core reaches it, or CORE_SCHEMAS keeps it, so the core holds it"),
      );
    }

    // Nothing the core holds reaches the admin unit, asked of each operation and each component
    // so a failure names the one that does.
    const inTheAdminUnit = (name) => components.get(name)?.unit === "admin";
    for (const route of routes.filter((candidate) => candidate.unit === "core")) {
      const reached = [...reachedFrom(referencesIn(route))].filter(inTheAdminUnit);
      check(
        reached.length === 0,
        `${where}: ${route.operationId}, an operation of the core, reaches ${reached.join(", ")}, which the admin ` +
          `unit holds, so the core cannot be built without it.`,
      );
    }
    for (const schema of schemas.filter((candidate) => candidate.unit === "core")) {
      const reached = named(schema).filter(inTheAdminUnit);
      check(
        reached.length === 0,
        `${where}: ${schema.name}, a component of the core, names ${[...new Set(reached)].join(", ")}, which the ` +
          `admin unit holds, so the core cannot be built without it.`,
      );
    }

    unitCounts.operations += routes.filter((route) => route.unit === "admin").length;
    unitCounts.webhooks += webhooks.filter((webhook) => webhook.unit === "admin").length;
    unitCounts.components += schemas.filter((schema) => schema.unit === "admin").length;
  }
  const declared = new Set((model.rest?.schemas ?? []).map((schema) => schema.name));
  for (const name of CORE_SCHEMAS.keys()) {
    check(
      declared.has(name),
      `scripts/lib/sdk-units.mjs keeps ${name} in the core, and the Map Studio bundle declares no such ` +
        `component. Drop the entry, or name the component as the bundle now does.`,
    );
  }
}

// --- every bundled component is registered in its barrel ------------------
//
// The bundler hoists a `$ref`d file into `components` whether or not the barrel names it,
// and when it does not, it names the component after the FILE. So a schema that was never
// registered still publishes under a name that looks deliberate, and nothing in `build`
// or `lint` says the barrel has fallen out of step with what ships. The other direction
// is the same defect: a registration nothing references is dropped by the bundler, so it
// publishes nothing and reads as if it did.
//
// The envelope components are the one exception. They arrive from the shared response
// documents rather than from a source here, and the two decorators that name and document
// them are where their list lives, so this reads it from there. The headers every answer
// of a kind carries are registered in a barrel and pointed at by the decorator that
// declares them, which is why a registration nothing in the sources references is not
// dropped for those.
{
  const { ENVELOPE_SCHEMAS } = require("../redocly/describe-envelope.cjs");
  const { ENVELOPE_RESPONSES } = require("../redocly/name-envelope-components.cjs");
  const envelope = { schemas: new Set(ENVELOPE_SCHEMAS), responses: new Set(ENVELOPE_RESPONSES) };
  for (const surface of ["api", "tiles"]) {
    const barrel = load(readFileSync(`openapi/${surface}/index.yaml`, "utf8"));
    for (const bucket of ["schemas", "parameters", "responses", "securitySchemes", "headers"]) {
      const bundled = Object.keys(documents[surface].components?.[bucket] ?? {});
      const registered = new Set(Object.keys(barrel.components?.[bucket] ?? {}));
      for (const name of bundled) {
        if (registered.has(name) || envelope[bucket]?.has(name)) continue;
        check(
          false,
          `openapi/${surface}.yaml: components.${bucket}.${name} is published and openapi/${surface}/index.yaml ` +
            `does not register it. The bundler named it after its file; register it in the barrel so the ` +
            `name is a decision.`,
        );
      }
      for (const name of registered) {
        check(
          bundled.includes(name),
          `openapi/${surface}/index.yaml registers components.${bucket}.${name}, and nothing references ` +
            `it, so the bundle drops it. Reference it or delete it.`,
        );
      }
    }
  }
}

// --- the shared enums hold the same members -------------------------------
//
// Walked recursively, because the enum trees are split by domain and a
// non-recursive read would find nothing at all: every file sits one directory
// down, under the domain that owns it. The domain is not part of the name, so
// two domains cannot both define `Language` and have this notice only one.
const restEnums = {};
const restEnumDescriptions = {};
const restEnumVarnames = {};
for (const directory of ["openapi/api/components/enums", "openapi/shared/enums"]) {
  for (const entry of readdirSync(directory, { recursive: true })) {
    const name = String(entry).split(sep).join("/");
    if (!name.endsWith(".yaml")) continue;
    const parsed = load(readFileSync(join(directory, name), "utf8"));
    if (!Array.isArray(parsed?.enum)) continue;
    const bare = name.slice(name.lastIndexOf("/") + 1).replace(/\.yaml$/, "");
    check(
      restEnums[bare] === undefined,
      `enum ${bare} is defined in two places; a component name is global, so one of them ` +
        `is unreachable and the pair will drift`,
    );
    restEnums[bare] = parsed.enum;
    restEnumDescriptions[bare] = parsed["x-enum-descriptions"] ?? [];
    restEnumVarnames[bare] = parsed["x-enum-varnames"];
  }
}

// --- every enum names and describes every member it has -------------------
//
// The two sidecar arrays are POSITIONAL: entry n describes member n, and neither
// carries the member it belongs to. Nothing else in the repository notices when one
// falls out of step with `enum`, so a member appended to `enum` alone silently takes
// the name and the doc comment of no member at all, and a member inserted in the
// middle shifts every description after it onto the wrong value. Both produce a valid
// document, lint clean, and generate a constant whose comment describes its neighbour.
//
// Asked of every enum, not only of those shared with GraphQL: the rest are read by
// exactly the same generators.
for (const [name, values] of Object.entries(restEnums)) {
  const descriptions = restEnumDescriptions[name];
  check(
    descriptions.length === values.length,
    `enum ${name}: ${descriptions.length} x-enum-descriptions for ${values.length} members. ` +
      `The array is positional, so a short one describes the wrong member from the gap on.`,
  );
  const varnames = restEnumVarnames[name];
  if (varnames === undefined) continue;
  check(
    Array.isArray(varnames) && varnames.length === values.length,
    `enum ${name}: ${Array.isArray(varnames) ? varnames.length : "no"} x-enum-varnames for ` +
      `${values.length} members. The array is positional, so a short one names the wrong ` +
      `member from the gap on.`,
  );
}

// --- every enum member is named by its words -------------------------------
//
// A printer names a member by its words, never by its whole `x-enum-varnames` name, which
// repeats the type at every use (`TileLayerTypeLine`, a member of `TileLayerType`): the name
// less its type's name, split before each capital, a first word that starts with a digit
// keeping the type's last word in front of it, since no identifier starts with one
// (`ElevationTileSize512` is `size512`). sdk/SPEC.md §9 states the rule, and every printer
// derives the words by it alone, so a name the rule cannot read prints as nothing a reader can
// use, and two members leaving the same words print as one name, each a valid document that
// builds. So each name starts with its type's name, leaves well-formed words behind it, and
// leaves words no other member of its enum leaves, joined and compared without regard to case,
// as every casing a printer writes compares them. Each bundle is read as the model reads it, so
// an enum both bundles hold is asked about on each; the Data API's enums are asked the same once
// the SDL is read, below.
const MEMBER_WORDS = /^[A-Z0-9][a-z0-9]*([A-Z][a-z0-9]*)*$/;
const typeLastWord = (type) => type.match(/[A-Z][a-z0-9]*$/)?.[0] ?? type;
const withTypeWord = (type, words) =>
  /^[0-9]/.test(words[0] ?? "") ? [typeLastWord(type), ...words] : words;
const joinedWords = (words) => words.join("").toLowerCase();
const holdWordsApart = (where, type, names, wordsOf) => {
  const seen = new Map();
  names.forEach((name, index) => {
    if (wordsOf[index] === undefined) return;
    const joined = joinedWords(wordsOf[index]);
    check(
      !seen.has(joined),
      `${where}: enum ${type}: ${seen.get(joined)} and ${name} both leave the words "${joined}", ` +
        `so every printer names the two members alike. Rename one of them.`,
    );
    seen.set(joined, name);
  });
};
const memberWords = { api: new Map(), tiles: new Map() };
let wordedEnums = 0;
let wordedMembers = 0;
for (const surface of ["api", "tiles"]) {
  for (const [type, component] of Object.entries(documents[surface].components?.schemas ?? {})) {
    if (!Array.isArray(component.enum)) continue;
    wordedEnums += 1;
    wordedMembers += component.enum.length;
    // An enum component that names no member is refused by the model's build, and its arity above.
    const varnames = component["x-enum-varnames"];
    if (!Array.isArray(varnames)) continue;
    const words = varnames.map((name) => {
      const text = String(name);
      const own = text.startsWith(type) ? text.slice(type.length) : undefined;
      check(
        own !== undefined,
        `openapi/${surface}.yaml: enum ${type}: x-enum-varnames ${text} does not start with ` +
          `${type}, so no printer can take the type's name off the front and name the member by ` +
          `its words.`,
      );
      check(
        own === undefined || MEMBER_WORDS.test(own),
        `openapi/${surface}.yaml: enum ${type}: x-enum-varnames ${text} leaves "${own}" after ` +
          `its type's name, which is no words: a member's own name is one word or more, each a ` +
          `capital or a digit followed by lowercase letters and digits.`,
      );
      return own !== undefined && MEMBER_WORDS.test(own)
        ? withTypeWord(type, own.match(/[A-Z0-9][a-z0-9]*/g))
        : undefined;
    });
    holdWordsApart(`openapi/${surface}.yaml`, type, varnames, words);
    memberWords[surface].set(type, words);
  }
}

// A listing's `sort` is a closed set written inline, which the model names after its operation
// (`GetItinerariesSort`), and a caller writes it as a component's member is written, so its members
// are named by the same rule. The model carries each one's `x-enum-varnames` name as `enumNames`,
// which starts with that name and leaves the key's words, its snake_case words joined and a leading
// `-` read as a last word, `Descending` (sdk/SPEC.md §9): `-updated_at` is `UpdatedAtDescending`.
// Every closed set a parameter takes names its members, so a printer never names one by its value.
{
  const model = JSON.parse(readFileSync("sdk/model.json", "utf8"));
  const keyWords = (value) =>
    value.replace(/^-/, "").split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("") +
    (value.startsWith("-") ? "Descending" : "");
  for (const surface of ["rest", "tiles"]) {
    for (const operation of model[surface]?.operations ?? []) {
      for (const [key, parameters] of Object.entries(operation)) {
        if (!key.endsWith("Parameters") || !Array.isArray(parameters)) continue;
        for (const parameter of parameters) {
          const type = parameter.type;
          if (!Array.isArray(type?.enum)) continue;
          const where = `sdk/model.json: ${operation.operationId} ${parameter.name}`;
          check(
            Array.isArray(type.enumNames),
            `${where}: the closed set ${type.name} names no member, so every printer names each by its ` +
              `wire value. Give the parameter's schema \`x-enum-varnames\`.`,
          );
          if (!Array.isArray(type.enumNames)) continue;
          wordedEnums += 1;
          wordedMembers += type.enum.length;
          const words = type.enumNames.map((name) => {
            const own = name.startsWith(type.name) ? name.slice(type.name.length) : undefined;
            check(
              own !== undefined && MEMBER_WORDS.test(own),
              `${where}: x-enum-varnames ${name} does not start with ${type.name} followed by words of its own.`,
            );
            return own !== undefined && MEMBER_WORDS.test(own)
              ? withTypeWord(type.name, own.match(/[A-Z0-9][a-z0-9]*/g))
              : undefined;
          });
          holdWordsApart(where, type.name, type.enumNames, words);
          if (parameter.name !== "sort") continue;
          type.enum.forEach((value, index) => {
            const expected = `${type.name}${keyWords(String(value))}`;
            check(
              type.enumNames[index] === expected,
              `${where}: the key ${value} is named ${type.enumNames[index]}, where its words make it ${expected}.`,
            );
          });
        }
      }
    }
  }
}

// --- every enum member is kebab-case --------------------------------------
//
// One spelling for every value a caller sends or matches, so nobody has to learn which
// enum uses which separator: lowercase words joined by hyphens. It is also exactly what a
// shared enum's SDL member becomes when it is lowercased and its underscores are turned
// into hyphens, which is why the next check can ask for that transform with no exception.
//
// The exceptions are values whose spelling belongs to someone else, and each one says
// whose. An enum listed here is still held to its own pattern, so a snake_case member
// cannot hide inside an exception either. The error-code enum is not here because it is
// not authored here: a decorator injects it into the bundles, and check:errors holds it to
// the SDL's `ErrorCode`, whose SCREAMING_SNAKE it shares on every surface.
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DOTTED_KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/;
const SPELLED_ELSEWHERE = new Map([
  ["CollabSignalType", { spelling: new RegExp(`${DOTTED_KEBAB.source}|${KEBAB.source}`), why:
    "an event name: a topic and an action joined by a dot, each of them kebab-case" }],
  ["CollabStreamEventType", { spelling: new RegExp(`${DOTTED_KEBAB.source}|${KEBAB.source}`), why:
    "an event name: a topic and an action joined by a dot, each of them kebab-case" }],
  ["WebhookEventType", { spelling: /^[a-z0-9]+(_[a-z0-9]+)*(\.[a-z0-9]+(_[a-z0-9]+)*)+$/, why:
    "a webhook event type: the resource's path, each segment's hyphens written as underscores so " +
    "a segment reads as one word, then what happened to it, joined by dots" }],
  ["OverlayContentType", { spelling: /^[a-z]+\/[a-z0-9.+-]+$/, why:
    "a media type, which its registration spells" }],
  ["UnitLegend", { spelling: /^[a-z]+(\/[a-z]+)?$/, why:
    "a unit symbol as a legend prints it, such as km/h" }],
]);
for (const [name, values] of Object.entries(restEnums)) {
  const exception = SPELLED_ELSEWHERE.get(name);
  const spelling = exception?.spelling ?? KEBAB;
  // A numeric enum, a tile size in pixels, has no spelling to hold.
  const wrong = values.filter((value) => typeof value === "string" && !spelling.test(value));
  check(
    wrong.length === 0,
    exception === undefined
      ? `enum ${name}: ${wrong.join(", ")} is not kebab-case. Every enum member on the REST surfaces ` +
          `is lowercase words joined by hyphens, which is also what its SDL twin becomes once ` +
          `lowercased with each underscore turned into a hyphen.`
      : `enum ${name}: ${wrong.join(", ")} does not follow the spelling this enum is excepted for ` +
          `(${exception.why}).`,
  );
}
for (const name of SPELLED_ELSEWHERE.keys()) {
  check(name in restEnums, `SPELLED_ELSEWHERE names ${name}, which no enum file declares. Drop the entry.`);
}

// The same question of the enums written inline in a schema, which are few: a closed
// set worth naming is a component. The GeoJSON object types are the exception, because
// RFC 7946 spells them, and so are the keys of a listing's `sort` parameter, which are
// field names, snake_case as every field on these surfaces is, with a leading `-` for
// a descending order; check:http holds them to that form.
const GEOJSON_TYPES = new Set([
  "Feature", "FeatureCollection", "GeometryCollection", "LineString", "MultiLineString",
  "MultiPoint", "MultiPolygon", "Point", "Polygon",
]);
{
  const inlineEnums = (node, file, where) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member, index) => inlineEnums(member, file, `${where}[${index}]`));
    if (node.name === "sort" && node.in === "query") return;
    if (Array.isArray(node.enum)) {
      const wrong = node.enum.filter((value) => typeof value === "string" && !KEBAB.test(value) && !GEOJSON_TYPES.has(value));
      check(wrong.length === 0, `${file}${where}: inline enum member ${wrong.join(", ")} is not kebab-case.`);
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      inlineEnums(value, file, `${where}.${key}`);
    }
  };
  for (const root of ["openapi/api", "openapi/shared", "openapi/tiles"]) {
    for (const entry of readdirSync(root, { recursive: true })) {
      const name = String(entry).split(sep).join("/");
      if (!name.endsWith(".yaml") || name.includes("enums/")) continue;
      inlineEnums(load(readFileSync(join(root, name), "utf8")), join(root, name), "");
    }
  }
}

const sdlFiles = readdirSync("graphql/data").filter((file) => file.endsWith(".graphqls")).sort();
const schema = buildSchema(sdlFiles.map((file) => readFileSync(join("graphql/data", file), "utf8")).join("\n"));

// Each surface spells a shared enum idiomatically, and the two idioms are one transform
// apart with no exception: an SDL member lowercased, with each underscore turned into a
// hyphen, is its REST member. That is the helper a caller speaking to both surfaces
// writes once, so the members are compared through it exactly rather than with every
// separator removed, which would let `hikingandtrail` pass for `HIKING_AND_TRAIL` and hand
// that caller a value the other surface rejects.
const toRest = (sdlMember) => String(sdlMember).toLowerCase().replace(/_/g, "-");
const flatten = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, "");
let shared = 0;
for (const [name, values] of Object.entries(restEnums)) {
  const graphqlEnum = schema.getType(name);
  if (graphqlEnum?.getValues === undefined) continue;
  shared += 1;
  const there = graphqlEnum.getValues().map((value) => toRest(value.name));
  check(
    JSON.stringify(values) === JSON.stringify(there),
    `enum ${name} differs between surfaces once the SDL is lowercased with its underscores turned ` +
      `into hyphens:\n      REST:    ${values.join(", ")}\n      GraphQL: ${there.join(", ")}`,
  );
}
check(shared >= 13, `only ${shared} enums are shared by name; a rename on one surface breaks the pair`);

// The Data API's members are named by the same rule, their words split at each underscore, and
// an enum both surfaces declare is one vocabulary a consumer reads on either: each member leaves
// the same words on both, or one value reaches a consumer under two names. They are compared
// joined, as every casing a printer writes compares them, so `Mtb0` on REST and `MTB_0` on the
// Data API, which split apart, name one member.
for (const [type, graphqlEnum] of Object.entries(schema.getTypeMap())) {
  if (type.startsWith("__") || graphqlEnum.getValues === undefined) continue;
  const names = graphqlEnum.getValues().map((value) => value.name);
  wordedEnums += 1;
  wordedMembers += names.length;
  const words = names.map((name) => withTypeWord(type, name.split("_")));
  holdWordsApart("graphql/data", type, names, words);
  for (const surface of ["api", "tiles"]) {
    const rest = memberWords[surface].get(type);
    if (rest === undefined) continue;
    const here = rest.map((member) => (member === undefined ? "?" : joinedWords(member)));
    const there = words.map(joinedWords);
    check(
      JSON.stringify(here) === JSON.stringify(there),
      `enum ${type} names its members differently on the two surfaces once each is read as its ` +
        `words:\n      REST:    ${here.join(", ")}\n      GraphQL: ${there.join(", ")}`,
    );
  }
}

// --- a shared member means the same thing on both surfaces ----------------
//
// The check above compares member NAMES, which catches a value added to one
// surface and not the other and nothing else. Two surfaces can still say
// different things about the same value, and then which half of the contract a
// caller reads decides what they know. The descriptions are not decoration here;
// they become the doc comment on a generated constant, which is where most
// readers meet them and the only place some readers ever do.
//
// Compared after the member names are normalized INTO the text, because a
// description that names a sibling has to spell it the way its own surface
// does: `use hiking-and-trail` on REST and `use HIKING_AND_TRAIL` on the SDL are
// one sentence in two idioms, not two sentences. Every other difference is a
// difference.
{
  const normalizeText = (text, restMembers, sdlMembers) => {
    let out = String(text ?? "").replace(/\s+/g, " ").trim();
    sdlMembers.forEach((sdlName, index) => {
      const restName = restMembers[index];
      if (restName === undefined) return;
      out = out.split(String(sdlName)).join(String(restName));
    });
    return out;
  };
  for (const [name, values] of Object.entries(restEnums)) {
    const graphqlEnum = schema.getType(name);
    if (graphqlEnum?.getValues === undefined) continue;
    const sdlValues = graphqlEnum.getValues();
    const sdlNames = sdlValues.map((value) => value.name);
    // Arity is settled above, for every enum rather than only for the shared ones.
    // What is left here is whether the two surfaces say the SAME thing about a member.
    const descriptions = restEnumDescriptions[name] ?? [];
    values.forEach((member, index) => {
      const sdl = sdlValues[index];
      if (sdl === undefined) return;
      const here = normalizeText(descriptions[index], values, sdlNames);
      const there = normalizeText(sdl.description, values, sdlNames);
      check(
        here === there,
        `enum ${name}.${member} is described differently on the two surfaces, so which half of ` +
          `the contract a caller reads decides what they know.\n      REST:    ${here}\n` +
          `      GraphQL: ${there}`,
      );
    });
  }
}


// --- the Data API carries the documentation a client needs ----------------
// The OpenAPI surfaces have scripts/check/check-documentation-floor.mjs; this is the
// same floor for the SDL. A type, a field, an input field, an enum value, an
// argument or a directive shipped undescribed becomes, in a GraphQL client, a
// symbol in an editor with nothing to say about itself.
for (const [name, type] of Object.entries(schema.getTypeMap())) {
  if (name.startsWith("__")) continue;

  // A type extension cannot carry a description (`extend type Query` in each
  // operation file is described once on the base type in schema.graphqls), so
  // built-in scalars are the only types legitimately without one.
  const builtin = ["String", "Int", "Float", "Boolean", "ID"].includes(name);
  if (!builtin) check(type.description, `type ${name} has no description`);

  for (const value of type.getValues?.() ?? []) {
    check(value.description, `${name}.${value.name} has no description`);
  }

  if (type.getFields === undefined) continue;
  for (const [fieldName, field] of Object.entries(type.getFields())) {
    check(field.description, `${name}.${fieldName} has no description`);
    for (const argument of field.args ?? []) {
      check(argument.description, `${name}.${fieldName}(${argument.name}) has no description`);
    }
  }
}
for (const directive of schema.getDirectives()) {
  check(directive.description, `@${directive.name} has no description`);
  for (const argument of directive.args) {
    check(argument.description, `@${directive.name}(${argument.name}) has no description`);
  }
}

// --- every root field says which scope opens it ---------------------------
//
// `@pkeyScope` is the SDL's counterpart to `x-pkey-scope`, and it is the only
// thing on this surface that says which publishable key may call a field. A
// field added without one is a valid schema that builds, so nothing else here
// would notice, and it would ship documenting no credential at all: a reader
// would have to guess, and a generated client would have nothing to put in its
// doc comment.
//
// Asked of the root types only. A scope is a property of an entry point rather
// than of a nested field, which resolves under whatever scope opened the query.
{
  const scopes = new Set(
    (schema.getType("PkeyScope")?.getValues?.() ?? []).map((value) => value.name),
  );
  check(scopes.size > 0, "graphql/data: no PkeyScope enum, so no scope can be checked against it");
  for (const root of [schema.getQueryType(), schema.getMutationType(), schema.getSubscriptionType()]) {
    if (!root) continue;
    for (const [name, field] of Object.entries(root.getFields())) {
      const directive = (field.astNode?.directives ?? []).find((d) => d.name.value === "pkeyScope");
      check(
        directive !== undefined,
        `graphql/data: ${root.name}.${name} carries no @pkeyScope, so nothing says which ` +
          `publishable key may call it.`,
      );
      if (directive === undefined) continue;
      const anyOf = directive.arguments?.find((argument) => argument.name.value === "anyOf");
      const named = (anyOf?.value?.values ?? []).map((value) => value.value);
      check(
        named.length > 0,
        `graphql/data: ${root.name}.${name} carries @pkeyScope with an empty anyOf, which ` +
          `authorizes nothing and reads as authorizing everything.`,
      );
      for (const scope of named) {
        check(
          scopes.has(scope),
          `graphql/data: ${root.name}.${name} names the scope "${scope}", which PkeyScope does not ` +
            `declare. It is a key nobody can issue.`,
        );
      }
    }
  }
}

// --- a geometry that names a line query says how to feed it ---------------
//
// Some queries take a line as `coordinates`, positions of exactly two numbers,
// rather than as the GeoJSON scalar. A field that answers GeoJSON and sends its
// reader to one of them hands over a value that may be a GeometryCollection and
// positions that may carry an altitude, and the query refuses both. So such a
// field has to say which LineString to take and that its positions are reduced to
// [longitude, latitude]. Without it, `ItinerarySegment.geometry` told a model to
// "feed this to terrainProfile", and every segment whose elevation had been read
// came back VALIDATION_FAILED at ["input", "coordinates", 0].
//
// The queries are found by what they take, not by name, so a new one is asked
// about without editing this check.
{
  const takesTwoNumberPositions = (field) => {
    const input = field.args.find((argument) => argument.name === "input");
    const coordinates = input === undefined ? undefined : getNamedType(input.type).getFields?.().coordinates;
    return (
      coordinates !== undefined &&
      String(coordinates.type) === "[[Float!]!]!" &&
      /exactly two numbers/.test(coordinates.description ?? "")
    );
  };
  const lineQueries = Object.values(schema.getQueryType().getFields())
    .filter(takesTwoNumberPositions)
    .map((field) => field.name);
  check(
    lineQueries.length > 0,
    "graphql/data: no query takes `coordinates` as positions of exactly two numbers, so the " +
      "check that a geometry says how to feed one asks nothing. Repoint it.",
  );

  for (const [typeName, type] of Object.entries(schema.getTypeMap())) {
    if (typeName.startsWith("__") || type.getFields === undefined || isInputObjectType(type)) continue;
    for (const [fieldName, field] of Object.entries(type.getFields())) {
      if (getNamedType(field.type).name !== "GeoJSON") continue;
      const description = field.description ?? "";
      const named = lineQueries.filter((name) => new RegExp(`\\b${name}\\b`).test(description));
      if (named.length === 0) continue;
      // The reduction itself, not any mention of the pair: a description saying a
      // position is [longitude, latitude] when no altitude was read has not said what
      // to do with one that was.
      check(
        description.includes("LineString") && /reduced\s+to\s+\[longitude, latitude\]/.test(description),
        `graphql/data: ${typeName}.${fieldName} answers GeoJSON and sends its reader to ` +
          `${named.join(" and ")}, which take positions of exactly two numbers. Say which ` +
          `LineString to take and that its positions are reduced to [longitude, latitude].`,
      );
    }
  }
}

// --- pairs the name match cannot see -------------------------------------
// The enum check above joins the two surfaces by TYPE NAME, which is the whole
// reason it works and the whole reason it has a blind spot: a concept spelled
// differently on each surface is invisible to it, and renaming either side
// silently unpairs them. The pairs below are declared so the join survives the
// names changing.
const PAIRS = [
  {
    what: "the set of languages",
    rest: () => Object.keys(load(readFileSync("openapi/shared/schemas/common/Locales.yaml", "utf8")).properties ?? {}),
    graphql: "Language",
  },
  {
    // A zone's reachable area and an isochrone are the same computation, so the
    // thing that says which units the range is measured in is one vocabulary.
    // It carries one NAME on both surfaces as well, so this entry repeats the
    // by-name comparison above and is kept anyway: a rename on either side would
    // unpair it there without a word, and an entry here fails whether or not the
    // names agree.
    what: "the range type a reachable area is measured in",
    rest: () => load(readFileSync("openapi/api/components/enums/itinerary/RangeType.yaml", "utf8")).enum ?? [],
    graphql: "RangeType",
  },
];

for (const pair of PAIRS) {
  const graphqlEnum = schema.getType(pair.graphql);
  if (graphqlEnum?.getValues === undefined) {
    check(false, `${pair.what}: GraphQL has no ${pair.graphql} to compare against`);
    continue;
  }
  const here = pair.rest().sort();
  const there = graphqlEnum.getValues().map((value) => toRest(value.name)).sort();
  check(
    JSON.stringify(here) === JSON.stringify(there),
    `${pair.what} differs between surfaces:\n      REST:    ${here.join(", ")}\n      GraphQL: ${there.join(", ")}`,
  );
}

// --- a pair nobody declared ------------------------------------------------
// The count above catches a RENAME: the pair stops matching by name, `shared`
// drops, and the floor fails. It cannot catch the opposite edit. A concept
// introduced on both surfaces under two different names was never paired, so
// nothing about it moves the number, and PAIRS only holds the mismatches someone
// already noticed. That one is found by its MEMBERS instead: two enums carrying
// the same member set are the same vocabulary whatever they are called, so either
// the two names should agree or the pair belongs in PAIRS, where the join is
// declared and survives a rename.
//
// Enums with fewer than two members are skipped: a match at that size is a
// coincidence rather than a shared vocabulary.
const declared = new Set(PAIRS.map((pair) => pair.graphql));
const graphqlEnums = Object.entries(schema.getTypeMap()).filter(
  ([name, type]) => !name.startsWith("__") && type.getValues !== undefined && !(name in restEnums),
);

for (const [restName, values] of Object.entries(restEnums)) {
  if (schema.getType(restName)?.getValues !== undefined) continue; // paired by name already
  const here = values.map(flatten).sort();
  if (here.length < 2) continue;
  for (const [graphqlName, type] of graphqlEnums) {
    if (declared.has(graphqlName)) continue;
    const there = type.getValues().map((value) => flatten(value.name)).sort();
    check(
      JSON.stringify(here) !== JSON.stringify(there),
      `${restName} (REST) and ${graphqlName} (GraphQL) carry the same members under two names:\n` +
        `      ${here.join(", ")}\n` +
        `      Rename one to match the other, or declare the pair in PAIRS.`,
    );
  }
}

// --- an enum and the struct that shadows it ------------------------------
// Some search types carry one boolean per member of an enum. Nothing ties them
// together, so adding a member to the enum and forgetting the struct leaves a
// value a caller can name but never select, which reads as the API ignoring
// them rather than as a schema that lost a field.
const SHADOWS = [
  { enumName: "PlaceCategory", shadows: ["PlaceCategoriesInput"] },
  { enumName: "SearchTarget", shadows: ["SearchTargetsInput", "SearchTargets"] },
];

for (const { enumName, shadows } of SHADOWS) {
  const source = schema.getType(enumName);
  if (source?.getValues === undefined) continue;
  const members = source.getValues().map((value) => flatten(value.name)).sort();
  for (const shadowName of shadows) {
    const shadow = schema.getType(shadowName);
    if (shadow?.getFields === undefined) {
      check(false, `${shadowName} is listed as shadowing ${enumName}, and the schema declares no such type`);
      continue;
    }
    const fields = Object.keys(shadow.getFields()).map(flatten).sort();
    check(
      JSON.stringify(members) === JSON.stringify(fields),
      `${shadowName} carries one field per ${enumName} member, and they have drifted:\n` +
        `      ${enumName}: ${members.join(", ")}\n      ${shadowName}: ${fields.join(", ")}`,
    );
  }
}

// --- one name, one shape -------------------------------------------------
// Several type names exist on both surfaces. A polyglot SDK that generates both
// into one namespace collides on every one of them, and a collision between two
// shapes that AGREE is harmless while a collision between two that differ is a
// client reading the wrong fields. This does not forbid the sharing; it pins
// which of them differ, so a new divergence has to be deliberate.
//
// FIELD NAMES only. Optionality and type are compared field by field nowhere:
// comparing them would mean reconciling two type systems. Two shapes that carry
// the same names and disagree about which may be null therefore pass, a real
// divergence this check is the wrong instrument for.
const KNOWN_DIVERGENT = new Set([
  "ItinerarySegment",      // each surface carries fields the other does not
  "ItineraryWaypoint",     // REST carries the location as geojson, GraphQL as point
  "ItinerarySegmentGroup", // REST carries revision and audit fields
]);

const restSchemas = new Set(Object.keys(documents.api.components?.schemas ?? {}));
for (const [name, type] of Object.entries(schema.getTypeMap())) {
  if (name.startsWith("__") || type.getFields === undefined) continue;
  if (!restSchemas.has(name)) continue;

  const there = Object.keys(type.getFields()).map(flatten).sort();
  const here = Object.keys(documents.api.components.schemas[name].properties ?? {}).map(flatten).sort();
  const agree = JSON.stringify(here) === JSON.stringify(there);

  if (!agree && !KNOWN_DIVERGENT.has(name)) {
    check(false, `${name} exists on both surfaces with different fields, and is not one of the pairs known to differ`);
  }
  if (agree && KNOWN_DIVERGENT.has(name)) {
    check(false, `${name} is listed as differing between surfaces, and the two agree. Drop it from the list.`);
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} cross-surface problems:\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  `Surfaces agree: ${Object.keys(restEnums).length} enums named and described member for member, ` +
    `${shared} of them shared with GraphQL, the ${wordedMembers} members of the ${wordedEnums} ` +
    `enums the two bundles and the SDL declare each named by words of its own, one contract tag ` +
    `(${version}) in ${pinned.length + 3} places, and an admin unit of ${unitCounts.operations} operations, ` +
    `${unitCounts.webhooks} webhook events and ${unitCounts.components} components that nothing in the core reaches.`,
);
