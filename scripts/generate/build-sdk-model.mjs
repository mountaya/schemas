// Builds sdk/model.json: the two bundles and the SDL restated as one language-neutral
// document, which the native SDK generators print their languages from.
//
// It exists because of what happens without it. A generator in each language has to settle
// the same questions on its own: which of three encodings says a value may be null, what an
// inline schema is called, whether an operation takes a share token, what the full selection
// of a query is and in which order. Two generators that settle one of them differently ship
// two SDKs that disagree, and no fixture sees it, because each is consistent with itself. So
// the questions are answered here, once, and a generator that reads the model derives none
// of them.
//
// The model states what the bundles and the SDL state and decides nothing a language
// decides: no type mapping, no identifier, no file layout. It is a build artifact exactly as
// the bundles are. `--check` rebuilds it in memory and compares bytes, so an edit to a source
// that was never rebuilt fails rather than shipping a model that describes the previous
// contract.
//
// Three rules shape everything below.
//
// Order lives in arrays. Nothing is keyed by contract data, because not every JSON reader
// keeps the order of an object's keys and some reorder the ones that look like integers. A
// list the sources order (properties, enum members, parameters, media types, the SDL's
// fields) keeps that order, since it is meaning. A list the sources do not order (the
// components of a bundle, its operations) is sorted by code unit, so the order the bundler
// happened to hoist things in cannot move a byte.
//
// Nothing unknown is skipped. Every schema keyword, format, parameter location, media-type
// shape and security scheme this script understands is on a closed list, and anything off
// the list stops the build with the place it was found. A normaliser that skipped what it
// did not recognise would make every SDK wrong in the same way, which is the one defect no
// parity check between SDKs can see.
//
// The derivation is written here and nowhere else in this repository. `check:auth` reads
// the same credentials for its own questions and deliberately shares no code with this
// file: two readings that agree are worth more than one reading used twice.
//
// Usage:
//   node scripts/generate/build-sdk-model.mjs            # write sdk/model.json
//   node scripts/generate/build-sdk-model.mjs --check    # fail if it has drifted
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { load, CORE_SCHEMA } from "js-yaml";
import {
  buildSchema,
  isEnumType,
  isInputObjectType,
  isListType,
  isNonNullType,
  isObjectType,
  isScalarType,
  isSpecifiedScalarType,
  parse,
  validate,
  valueFromASTUntyped,
} from "graphql";
import { CORE_SCHEMAS } from "../lib/sdk-units.mjs";

const require = createRequire(import.meta.url);

const TARGET = join("sdk", "model.json");

// The version of this document's FORMAT, which is not the contract's. It moves when a key
// is removed, renamed or changes meaning, when a `kind` is added or removed, or when a
// sorting or normalisation rule changes so that the same contract yields different facts.
// It does not move for an added key or for content that changed because the contract did.
//
// 2: `credentials.actingUser` is the operation's `x-acting-user` value rather than a boolean;
// `success.status` became `success.responses`, one entry per success status with the headers
// it declares; the `null` kind and the `closed` flag on an object; and `timeoutMs`,
// `idempotencyKey`, `conditional`, `pagination` and `notModified` on an operation.
//
// Added since, which moves no version: `tasks` on an operation that writes, and `webhooks` on
// a surface that sends any, one entry per public event type naming its envelope, its object
// and the fields its `previous_attributes` can carry; `secret` on a property whose value a
// printer never prints, from its `x-secret`; `credentials` and `success.responses` on a
// Data API operation, read off the SDL's introduction; and `unit` on every operation, template,
// webhook and component of an OpenAPI surface, the unit of a client it belongs to.
const MODEL_VERSION = 2;

// The banner keeps the path this script had before scripts/ took folders: sdk/model.json's bytes are
// among those modelDigest hashes (lib/sdk-model-digest.mjs), which every SDK records, so the path
// moves with the next change of the contract, which every SDK prints again anyway.
const BANNER =
  "GENERATED FILE. DO NOT EDIT. Built by scripts/build-sdk-model.mjs from openapi/api.yaml, " +
  "openapi/tiles.yaml and graphql/data/*.graphqls. Regenerate with: npm run build";

class ModelError extends Error {}
const fail = (message) => {
  throw new ModelError(message);
};
const check = (condition, message) => {
  if (!condition) fail(message);
};

// By code unit, never by locale: a locale-aware comparison orders the same names
// differently on two machines, and the output of this script is compared byte for byte.
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a, b) => byCodeUnit(a.name, b.name);

const upperFirst = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// --- the closed lists --------------------------------------------------------

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

// Every keyword a schema in either bundle may carry. Those under CONSTRAINTS and DOCS are
// understood and deliberately not carried: validation is the server's, and an example or an
// enum's prose belongs to the reference a reader opens, which is the bundle.
const CONSTRAINTS = [
  "exclusiveMaximum", "exclusiveMinimum", "maxItems", "maxLength", "maxProperties", "maximum",
  "minItems", "minLength", "minProperties", "minimum", "pattern", "uniqueItems", "x-max-bytes",
];
const DOCS = ["example"];
const SCHEMA_KEYWORDS = new Set([
  "$ref", "additionalProperties", "allOf", "const", "default", "deprecated", "description",
  "discriminator", "enum", "format", "items", "nullable", "oneOf", "properties",
  "propertyNames", "readOnly", "required", "type", "writeOnly", "x-enum-descriptions",
  "x-enum-varnames", "x-pkey-scope-includes", "x-pkey-scope-needs", "x-secret", ...CONSTRAINTS,
  ...DOCS,
]);

const SCALAR_KINDS = new Set(["string", "integer", "number", "boolean"]);
const FORMATS = new Set(["binary", "date", "date-time", "double", "email", "int32", "int64", "uri", "uuid"]);

const OPERATION_KEYS = new Set([
  "deprecated", "description", "operationId", "parameters", "requestBody", "responses",
  "security", "summary", "tags", "x-acting-user", "x-codeSamples", "x-idempotent",
  "x-pending-invitee", "x-pkey-scope", "x-sdk-ignore", "x-sdk-namespace", "x-task", "x-timeout-ms",
]);
const PARAMETER_KEYS = new Set(["description", "example", "in", "name", "required", "schema"]);
const MEDIA_KEYS = new Set(["encoding", "example", "examples", "schema"]);
// What an encoding entry may state of a form's part: the media type it carries. The rest of what
// OpenAPI lets one say (a part's headers, a style) no SDK reads, so it is refused until one does.
const ENCODING_KEYS = new Set(["contentType"]);
const RESPONSE_KEYS = new Set(["content", "description", "headers"]);
const HEADER_KEYS = new Set(["deprecated", "description", "example", "required", "schema"]);
const BODY_KEYS = new Set(["content", "description", "required"]);
// What an inline object composed into a component or a response may carry.
const INLINE_OBJECT_KEYS = new Set(["description", "example", "properties", "required", "type"]);

const SECURITY_SCHEMES = new Set(["ApiKey", "SessionToken", "ShareToken", "ShareTokenQuery"]);
const SHARE_SCHEMES = new Set(["ShareToken", "ShareTokenQuery"]);

// Who an operation acts as, from its `x-acting-user`: `required` names a user, so the session
// token it is sent with must have been minted for one; `optional` acts as one where the session
// names one and reads without one where it does not; `none` acts as nobody, and a user the
// session names is ignored.
const ACTING_USER = new Set(["required", "optional", "none"]);

// The headers the client fills rather than the caller, keyed by their lowercased name since a
// header name is case-insensitive. Each is stated as a fact of the operation, never listed
// among its header parameters, so a generator that walks that list cannot publish one as an
// argument of its own: the client sends its language on every request, the stream transport
// sends the position it resumes from, and a write's key and its tag ride the call's own
// `idempotencyKey` and `ifMatch`, which `idempotencyKey` and `conditional` say it takes.
const CLIENT_HEADERS = new Map([
  ["accept-language", "Accept-Language"],
  ["idempotency-key", "Idempotency-Key"],
  ["if-match", "If-Match"],
  ["last-event-id", "Last-Event-ID"],
]);

// A header no operation of this contract declares: the session token names the user an
// operation acts as.
const RETIRED_ACTING_USER_HEADER = "x-user-id";

// The server's own budget for an operation, which the client's per-attempt timeout is
// derived from. An event stream declares none, since it has no answer to wait for.
const TIMEOUT_RANGE = { min: 1000, max: 60000 };

// The methods that never carry a write's key or its tag: they change nothing to deduplicate
// or to guard.
const READ_METHODS = new Set(["get", "head", "options"]);

const JSON_MEDIA = "application/json";
const STREAM_MEDIA = "text/event-stream";
const FORM_MEDIA = "multipart/form-data";

// GeoJSON is defined by RFC 7946 rather than by these documents, so an SDK declares it once
// by hand and the model only says which component is which geometry. A ninth component with
// this prefix is one no SDK has a type for, and stops the build.
const GEOJSON = new Map([
  ["GeoJSONGeometry", "Geometry"],
  ["GeoJSONGeometryCollection", "GeometryCollection"],
  ["GeoJSONLineString", "LineString"],
  ["GeoJSONMultiLineString", "MultiLineString"],
  ["GeoJSONMultiPoint", "MultiPoint"],
  ["GeoJSONMultiPolygon", "MultiPolygon"],
  ["GeoJSONPoint", "Point"],
  ["GeoJSONPolygon", "Polygon"],
]);

// What each of the SDL's own scalars is on the wire. A fourth custom scalar is one no SDK
// has a type for, and stops the build.
const SCALAR_WIRE = new Map([
  ["DateTime", { kind: "string", format: "date-time" }],
  ["GeoJSON", { kind: "geojson", geometry: "Geometry" }],
  ["URL", { kind: "string", format: "uri" }],
]);

// The deepest a full selection goes, counting an operation's result type as the first
// level. No result type reaches it; it is the stop that keeps a self-referential type from
// producing an unbounded document.
const MAX_SELECTION_DEPTH = 8;

// The envelope components arrive from the shared response documents rather than from a
// source here, and the decorator that documents them is where their list lives.
const { ENVELOPE_SCHEMAS } = require("../redocly/describe-envelope.cjs");
const ENVELOPES = new Set(ENVELOPE_SCHEMAS);
const SUCCESS_ENVELOPES = new Set(["OkResponse", "CreatedResponse", "AcceptedResponse"]);

// The two units a client ships as (`sdk/SPEC.md`, "The three layers, in every language"). The
// admin unit holds every operation of the `admin` group, every webhook event and every component
// only those reach; the core holds everything else, the components `CORE_SCHEMAS` keeps
// included. Which is which is settled here, once, so no printer splits a client its own way.
const CORE = "core";
const ADMIN = "admin";
const ADMIN_GROUP = "admin";

// --- a REST surface ----------------------------------------------------------

// `kept` names the components the core keeps whatever reaches them: `CORE_SCHEMAS` on the Map
// Studio bundle, and none on the Tile API's, which holds no operation of the admin unit.
const restSurface = (surface, document, kept = new Map()) => {
  const components = document.components?.schemas ?? {};
  const synthesized = new Map();

  const refName = (ref, bucket, where) => {
    const prefix = `#/components/${bucket}/`;
    check(typeof ref === "string" && ref.startsWith(prefix), `${where}: "${ref}" is not a local ${bucket} reference`);
    const name = ref.slice(prefix.length);
    check(document.components?.[bucket]?.[name] !== undefined, `${where}: "${ref}" resolves to nothing`);
    return name;
  };

  const assertKeys = (node, allowed, where, what) => {
    for (const key of Object.keys(node)) {
      check(allowed.has(key), `${where}: ${what} carries "${key}", which this script does not know how to state`);
    }
  };

  // An inline schema has no name in the contract and needs one in every language, so it is
  // named here, once, from where it sits: the owner's name, then each step down to it.
  const nameAt = (at, where) => {
    const name = at[0] + at.slice(1).map((step) => step.split("_").map(upperFirst).join("")).join("");
    check(components[name] === undefined, `${where}: the inline schema would be named "${name}", which is a component`);
    check(!synthesized.has(name) || synthesized.get(name) === where, `${where}: the inline schema would be named "${name}", which ${synthesized.get(name)} already takes`);
    synthesized.set(name, where);
    return name;
  };

  const withNull = (type, nullable) => (nullable ? { ...type, nullable: true } : type);

  // The type a schema node declares. `at` is the path that names an inline schema found
  // here; `nested` says the node is an element, a map value or a union member, where a
  // `default` or an access flag has no property to belong to.
  const typeOf = (node, at, where, nested = false) => {
    check(node !== null && typeof node === "object" && !Array.isArray(node), `${where}: expected a schema`);
    assertKeys(node, SCHEMA_KEYWORDS, where, "a schema");
    if (nested) {
      for (const key of ["default", "deprecated", "readOnly", "writeOnly"]) {
        check(node[key] === undefined, `${where}: "${key}" on something that is not a property or a parameter`);
      }
    }

    if (node.$ref !== undefined) {
      check(Object.keys(node).length === 1, `${where}: a $ref with a sibling key, which most generators drop`);
      return { kind: "ref", name: refName(node.$ref, "schemas", where) };
    }

    // A discriminated union belongs to a component, where it has a name a caller writes. An inline
    // closed set may name its members, as a listing's `sort` does, and only there; read below.
    check(node.discriminator === undefined, `${where}: a discriminated union that is not a component`);
    check(node["x-enum-varnames"] === undefined || Array.isArray(node.enum), `${where}: member names on something that is not an enum`);
    check(node["x-pkey-scope-includes"] === undefined, `${where}: a scope inclusion on something that is not an enum component`);
    check(node["x-pkey-scope-needs"] === undefined, `${where}: a scope requirement on something that is not an enum component`);
    check(node["x-secret"] === undefined, `${where}: x-secret on something that is not a property, where only a property holds a value a printer never prints`);

    // Nullability, under all three encodings, reduced to one flag on the type it qualifies.
    let nullable = node.nullable === true;
    let declared = node.type;
    if (Array.isArray(declared)) {
      const rest = declared.filter((entry) => entry !== "null");
      check(rest.length === 1, `${where}: a type array naming ${rest.length} types besides null`);
      nullable = nullable || rest.length !== declared.length;
      declared = rest[0];
    }

    if (node.allOf !== undefined) {
      // A single $ref inside an allOf is how a property carries a description, a default or
      // a form part's own `type` beside a reference. It is the reference and nothing more.
      check(node.allOf.length === 1 && node.allOf[0].$ref !== undefined, `${where}: an allOf that is not a single $ref`);
      for (const key of ["const", "enum", "format", "items", "oneOf", "properties", "additionalProperties", "discriminator"]) {
        check(node[key] === undefined, `${where}: "${key}" beside a single-$ref allOf, which would restate the type it references`);
      }
      return withNull(typeOf(node.allOf[0], at, where), nullable);
    }

    if (node.oneOf !== undefined) {
      const members = node.oneOf.filter((member) => member.type !== "null");
      if (members.length !== node.oneOf.length) {
        check(members.length === 1, `${where}: a nullable oneOf with ${members.length} members besides null`);
        return withNull(typeOf(members[0], at, where, nested), true);
      }
      return withNull(
        {
          kind: "union",
          name: nameAt(at, where),
          members: members.map((member, index) => typeOf(member, [...at, `Member${index}`], `${where} member ${index}`, true)),
        },
        nullable,
      );
    }

    if (node.format !== undefined) {
      check(FORMATS.has(node.format), `${where}: format "${node.format}" is not one this script knows`);
      check(SCALAR_KINDS.has(declared), `${where}: a format on something that is not a scalar`);
    }

    if (node.enum !== undefined || node.const !== undefined) {
      check(SCALAR_KINDS.has(declared), `${where}: an enum or a const on something that is not a scalar`);
      const scalar = { kind: declared, ...(node.format !== undefined && { format: node.format }) };
      if (node.const !== undefined) return withNull({ ...scalar, const: node.const }, nullable);
      // A closed set of one value is a constant, and reads as one in every language.
      if (node.enum.length === 1) {
        check(node["x-enum-varnames"] === undefined, `${where}: member names on a constant, which names no member`);
        return withNull({ ...scalar, const: node.enum[0] }, nullable);
      }
      // The names its members are printed under, positional as the bundle writes them, so an
      // inline set a caller writes, a listing's `sort`, is printed under words as a component is.
      const names = node["x-enum-varnames"];
      check(
        names === undefined || (Array.isArray(names) && names.length === node.enum.length && names.every((name) => typeof name === "string")),
        `${where}: enum and x-enum-varnames are positional and are not the same length`,
      );
      return withNull(
        { ...scalar, name: nameAt(at, where), enum: [...node.enum], ...(names !== undefined && { enumNames: [...names] }) },
        nullable,
      );
    }

    if (SCALAR_KINDS.has(declared)) {
      return withNull({ kind: declared, ...(node.format !== undefined && { format: node.format }) }, nullable);
    }

    // A value that is always null: what a success that has no payload declares at `data`, so
    // a generator types the answer rather than leaving it open.
    if (declared === "null") {
      const meaningful = Object.keys(node).filter((key) => key !== "type" && key !== "description" && !DOCS.includes(key));
      check(meaningful.length === 0, `${where}: a null type that also carries ${meaningful.join(", ")}`);
      return { kind: "null" };
    }

    if (declared === "array") {
      check(node.items !== undefined, `${where}: an array that declares no items`);
      const items = Object.keys(node.items).length === 0
        ? { kind: "any" }
        : typeOf(node.items, [...at, "Item"], `${where}[]`, true);
      return withNull({ kind: "array", items }, nullable);
    }

    if (declared === "object") {
      const additional = node.additionalProperties;
      // `additionalProperties: false` closes an object: the API refuses a key it does not
      // declare, which every object a request body reaches says. It is stated as `closed`,
      // since a generator that lets a caller attach keys of their own would build requests
      // the API refuses.
      const closed = additional === false;
      const additionalType = additional === undefined || closed
        ? undefined
        : additional === true
          ? { kind: "any" }
          : typeOf(additional, [...at, "Value"], `${where}{}`, true);

      if (node.properties !== undefined || closed) {
        check(node.propertyNames === undefined, `${where}: propertyNames beside declared properties or a closed object`);
        return withNull(
          {
            kind: "object",
            name: nameAt(at, where),
            properties: propertiesOf(node, at, where),
            ...(additionalType !== undefined && { additional: additionalType }),
            ...(closed && { closed: true }),
          },
          nullable,
        );
      }

      check(additionalType !== undefined, `${where}: an object declaring neither properties nor additionalProperties`);
      check(node.required === undefined, `${where}: required on an object that declares no properties`);
      return withNull(
        {
          kind: "map",
          ...(node.propertyNames !== undefined && { keys: typeOf(node.propertyNames, [...at, "Key"], `${where} keys`, true) }),
          values: additionalType,
        },
        nullable,
      );
    }

    check(declared === undefined, `${where}: type "${declared}" is not one this script knows`);
    const meaningful = Object.keys(node).filter((key) => key !== "description" && !DOCS.includes(key));
    check(meaningful.length === 0, `${where}: a schema with no type that still carries ${meaningful.join(", ")}`);
    return { kind: "any" };
  };

  // The properties an object schema declares itself, in the order it declares them.
  const propertiesOf = (node, at, where) => {
    const required = node.required ?? [];
    const declared = node.properties ?? {};
    for (const name of required) {
      check(declared[name] !== undefined, `${where}: requires "${name}", which it does not declare`);
    }
    return Object.entries(declared).map(([name, property]) => {
      // A credential's value, which a printer never prints: the session token `postSession`
      // answers is one. It is read here, on the property, and refused anywhere else.
      const { "x-secret": secret, ...schema } = property;
      check(secret === undefined || secret === true, `${where}.${name}: x-secret is ${JSON.stringify(secret)}, where it is written \`true\` or not at all`);
      check(secret === undefined || schema.type === "string", `${where}.${name}: x-secret on a property that is not a string, where every credential is one`);
      return {
        name,
        required: required.includes(name),
        type: typeOf(schema, [...at, name], `${where}.${name}`),
        ...(secret === true && { secret: true }),
        ...(property.default !== undefined && { default: property.default }),
        ...(property.readOnly === true && { readOnly: true }),
        ...(property.writeOnly === true && { writeOnly: true }),
        ...(property.deprecated === true && { deprecated: true }),
        ...(property.description !== undefined && { description: property.description }),
      };
    });
  };

  // --- components ---

  const built = new Map();
  const building = new Set();

  const schemaOf = (name) => {
    if (built.has(name)) return built.get(name);
    check(!building.has(name), `components.schemas.${name}: composes itself`);
    building.add(name);

    const node = components[name];
    const where = `openapi/${surface}.yaml components.schemas.${name}`;
    assertKeys(node, SCHEMA_KEYWORDS, where, "a schema");
    check(node.$ref === undefined && node.nullable === undefined, `${where}: a component that is a bare reference or is nullable`);

    const head = {
      name,
      ...(ENVELOPES.has(name) && { role: "envelope" }),
      ...(node.description !== undefined && { description: node.description }),
    };

    // Which scopes a publishable-key scope reaches beside its own. It is stated on the member
    // that includes, so a generator documenting what an operation's scope accepts reads one
    // list. Refused anywhere but on an enum, and for a name the enum does not declare.
    const includes = node["x-pkey-scope-includes"] ?? {};
    check(
      node["x-pkey-scope-includes"] === undefined || (node["x-enum-varnames"] !== undefined && Array.isArray(node.enum)),
      `${where}: a scope inclusion on something that is not an enum`,
    );
    for (const [scope, included] of Object.entries(includes)) {
      check(
        node.enum.includes(scope) && Array.isArray(included) && included.length > 0 &&
          included.every((entry) => entry !== scope && node.enum.includes(entry)),
        `${where}: x-pkey-scope-includes names "${scope}", or a scope under it, that the enum does not declare`,
      );
    }

    // Which scopes a key must carry beside a publishable-key scope, which a key create or
    // update refuses to leave out rather than adds. Stated on the member that needs, as an
    // inclusion is, and refused in the same places.
    const needs = node["x-pkey-scope-needs"] ?? {};
    check(
      node["x-pkey-scope-needs"] === undefined || (node["x-enum-varnames"] !== undefined && Array.isArray(node.enum)),
      `${where}: a scope requirement on something that is not an enum`,
    );
    for (const [scope, needed] of Object.entries(needs)) {
      check(
        node.enum.includes(scope) && Array.isArray(needed) && needed.length > 0 &&
          needed.every((entry) => entry !== scope && node.enum.includes(entry)),
        `${where}: x-pkey-scope-needs names "${scope}", or a scope under it, that the enum does not declare`,
      );
    }

    let schema;
    if (GEOJSON.has(name)) {
      schema = { ...head, kind: "geojson", geometry: GEOJSON.get(name) };
    } else if (name.startsWith("GeoJSON")) {
      fail(`${where}: a GeoJSON component this script has no geometry for`);
    } else if (node["x-enum-varnames"] !== undefined) {
      const names = node["x-enum-varnames"];
      const descriptions = node["x-enum-descriptions"];
      check(Array.isArray(node.enum) && SCALAR_KINDS.has(node.type), `${where}: member names on something that is not an enum of scalars`);
      check(
        Array.isArray(descriptions) && names.length === node.enum.length && descriptions.length === node.enum.length,
        `${where}: enum, x-enum-varnames and x-enum-descriptions are positional and are not the same length`,
      );
      if (node.format !== undefined) check(FORMATS.has(node.format), `${where}: format "${node.format}" is not one this script knows`);
      schema = {
        ...head,
        kind: "enum",
        valueType: node.type,
        ...(node.format !== undefined && { format: node.format }),
        members: node.enum.map((value, index) => ({
          value,
          name: names[index],
          description: descriptions[index],
          ...(includes[value] !== undefined && { includes: includes[value] }),
          ...(needs[value] !== undefined && { needs: needs[value] }),
        })),
      };
    } else if (node.enum !== undefined) {
      fail(`${where}: an enum component that does not name its members`);
    } else if (node.discriminator !== undefined) {
      const { propertyName, mapping } = node.discriminator;
      check(node.allOf === undefined && Array.isArray(node.oneOf) && mapping !== undefined, `${where}: a discriminator without a oneOf and a mapping`);
      const listed = node.oneOf.map((member) => refName(member.$ref, "schemas", where));
      const members = Object.entries(mapping).map(([value, ref]) => ({ value, type: refName(ref, "schemas", where) }));
      check(
        members.length === listed.length && members.every((member, index) => member.type === listed[index]),
        `${where}: the discriminator's mapping and the oneOf do not name the same members in the same order`,
      );
      schema = { ...head, kind: "union", discriminator: propertyName, members };
    } else if (node.oneOf !== undefined) {
      fail(`${where}: a oneOf component with no discriminator`);
    } else if (node.allOf !== undefined) {
      const parents = [];
      const own = [];
      for (const member of node.allOf) {
        if (member.$ref !== undefined) {
          check(own.length === 0, `${where}: a $ref after an inline member of its allOf`);
          parents.push(refName(member.$ref, "schemas", where));
        } else {
          own.push(member);
        }
      }
      check(node.type === undefined && node.properties === undefined, `${where}: an allOf beside its own type or properties`);
      if (own.length === 0) {
        check(parents.length === 1, `${where}: an allOf of ${parents.length} references and nothing else`);
        schema = { ...head, kind: "alias", type: { kind: "ref", name: parents[0] } };
      } else {
        check(own.length === 1 && own[0].type === "object" && parents.length > 0, `${where}: an allOf this script cannot flatten`);
        // Flattened, parents first: a language with no intersection type needs one list.
        const inherited = parents.flatMap((parent) => {
          const base = schemaOf(parent);
          check(base.kind === "object", `${where}: extends ${parent}, which is not an object`);
          return base.properties.map(({ description, ...property }) => ({
            ...property,
            from: property.from ?? parent,
            ...(description !== undefined && { description }),
          }));
        });
        const added = propertiesOf(own[0], [name], where);
        for (const property of added) {
          check(!inherited.some((base) => base.name === property.name), `${where}: redeclares "${property.name}", which it inherits`);
        }
        assertKeys(own[0], INLINE_OBJECT_KEYS, where, "the inline member of an allOf");
        schema = { ...head, kind: "object", extends: parents, properties: [...inherited, ...added] };
      }
    } else if (node.type === "object" && (node.properties !== undefined || node.additionalProperties === false)) {
      const additional = node.additionalProperties;
      const closed = additional === false;
      check(node.propertyNames === undefined, `${where}: propertyNames on an object component`);
      schema = {
        ...head,
        kind: "object",
        properties: propertiesOf(node, [name], where),
        ...(additional !== undefined && !closed && {
          additional: additional === true ? { kind: "any" } : typeOf(additional, [name, "Value"], `${where}{}`, true),
        }),
        ...(closed && { closed: true }),
      };
    } else if (node.type === "object") {
      schema = { ...head, kind: "alias", type: typeOf(node, [name], where) };
    } else {
      fail(`${where}: a component shape this script does not know`);
    }

    building.delete(name);
    built.set(name, schema);
    return schema;
  };

  const schemas = Object.keys(components).sort(byCodeUnit).map(schemaOf);

  // Each member of a union types its discriminator as the whole enum. The value that
  // selects it is stated here too, so no generator builds the reverse index its own way.
  const selectedBy = new Map();
  for (const union of schemas.filter((schema) => schema.kind === "union")) {
    for (const member of union.members) {
      const target = built.get(member.type);
      const where = `openapi/${surface}.yaml components.schemas.${union.name}`;
      check(target.kind === "object", `${where}: member ${member.type} is not an object`);
      const index = target.properties.findIndex((candidate) => candidate.name === union.discriminator);
      check(target.properties[index]?.required === true, `${where}: member ${member.type} does not require "${union.discriminator}"`);
      check(!selectedBy.has(member.type), `${where}: member ${member.type} also belongs to ${selectedBy.get(member.type)}`);
      selectedBy.set(member.type, union.name);
      const { name, required, type, ...rest } = target.properties[index];
      target.properties[index] = { name, required, type, discriminatorValue: member.value, ...rest };
    }
  }

  // --- operations ---

  const documentSecurity = document.security ?? [];

  const credentialsOf = (operation, where) => {
    // An operation's own `security` replaces the document's rather than adding to it, and
    // an empty list stays empty, so every fact below is read from the one list that applies.
    const requirements = operation.security ?? documentSecurity;
    for (const requirement of requirements) {
      const schemes = Object.keys(requirement);
      check(schemes.length > 0, `${where}: an empty security requirement`);
      for (const scheme of schemes) check(SECURITY_SCHEMES.has(scheme), `${where}: security scheme "${scheme}" is not one this script knows`);
    }
    const actingUser = operation["x-acting-user"];
    check(ACTING_USER.has(actingUser), `${where}: x-acting-user is "${actingUser}", where every operation declares one of ${[...ACTING_USER].join(", ")}`);
    const credentials = {
      actingUser,
      acceptsShareToken: requirements.some((requirement) => {
        const schemes = Object.keys(requirement);
        return schemes.length === 1 && SHARE_SCHEMES.has(schemes[0]);
      }),
      requiresSession: requirements.length > 0 && requirements.every((requirement) => "SessionToken" in requirement),
      requiresSecretKey: operation["x-pkey-scope"] === "none" && requirements.length > 0,
      takesNoCredential: requirements.length === 0,
      pendingInvitee: operation["x-pending-invitee"] === true,
    };
    const { acceptsShareToken, requiresSession, requiresSecretKey, takesNoCredential } = credentials;
    // A user is named only by a session token, so an operation that acts as one, or may,
    // takes no credential that cannot carry one.
    check(
      actingUser === "none" || requiresSession,
      `${where}: x-acting-user is "${actingUser}" on an operation that does not require a session token, the only credential that names a user`,
    );
    check(
      !(requiresSecretKey && (acceptsShareToken || requiresSession)),
      `${where}: is authenticated by a secret key and also names a share token or a session`,
    );
    check(
      !(takesNoCredential && (acceptsShareToken || requiresSession || requiresSecretKey)),
      `${where}: takes no credential and also declares one`,
    );
    check(!(requiresSession && acceptsShareToken), `${where}: requires a session token and also accepts a share token alone`);
    check(
      !credentials.pendingInvitee || actingUser === "required",
      `${where}: x-pending-invitee on an operation whose x-acting-user is "${actingUser}", where an invitee is a user the session token names`,
    );
    return credentials;
  };

  const parametersOf = (item, operation, route, owner, where) => {
    const seen = new Set();
    const path = [];
    const query = [];
    const header = [];
    // The client headers the operation declares, by lowercased name.
    const client = new Set();

    // The path item's parameters come first, as they apply to every operation under it.
    for (const entry of [...(item.parameters ?? []), ...(operation.parameters ?? [])]) {
      const parameter = entry.$ref === undefined ? entry : document.components.parameters[refName(entry.$ref, "parameters", where)];
      const at = `${where} parameter "${parameter.name}"`;
      assertKeys(parameter, PARAMETER_KEYS, at, "a parameter");
      const key = `${parameter.in}:${parameter.name}`;
      check(!seen.has(key), `${at}: declared twice`);
      seen.add(key);

      const type = typeOf(parameter.schema, [owner, parameter.name], at);
      const description = parameter.description !== undefined && { description: parameter.description };
      const fallback = parameter.schema.default !== undefined && { default: parameter.schema.default };

      if (parameter.in === "path") {
        check(parameter.required === true, `${at}: a path parameter that is not required`);
        check(route.includes(`{${parameter.name}}`), `${at}: not in the path "${route}"`);
        path.push({ name: parameter.name, type, ...description });
      } else if (parameter.in === "query") {
        query.push({ name: parameter.name, required: parameter.required === true, type, ...fallback, ...description });
      } else if (parameter.in === "header") {
        const lowered = parameter.name.toLowerCase();
        check(
          lowered !== RETIRED_ACTING_USER_HEADER,
          `${at}: no operation declares X-User-Id; the session token names the user an operation acts as, which x-acting-user declares`,
        );
        if (CLIENT_HEADERS.has(lowered)) {
          check(parameter.name === CLIENT_HEADERS.get(lowered), `${at}: spelled otherwise than ${CLIENT_HEADERS.get(lowered)}`);
          // A client header goes out only where the client has one: a language left unset, a
          // first open with no position, a write in a runtime with no source of keys, a write
          // whose caller names no tag. One the operation requires is a request the client
          // cannot always make.
          check(parameter.required !== true, `${at}: required, where the client sends it only when it has one`);
          check(!client.has(lowered), `${at}: declared twice`);
          client.add(lowered);
        } else {
          header.push({ name: parameter.name, required: parameter.required === true, type, ...description });
        }
      } else {
        fail(`${at}: is in "${parameter.in}", which this script does not know how to state`);
      }
    }

    const templated = [...route.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
    for (const name of templated) check(seen.has(`path:${name}`), `${where}: the path names "{${name}}" and no parameter declares it`);
    // In the path's own order, which is the order a caller reads them in.
    path.sort((a, b) => templated.indexOf(a.name) - templated.indexOf(b.name));

    return { path, query, header, client };
  };

  // What a paged listing takes: the members of its `sort` and the one it sorts by when the
  // caller names none, or no `sort` at all where the listing has one order. A listing pages
  // by an opaque `cursor` and a `limit`, both or neither; the walk an SDK publishes sends both
  // and reads `next_cursor` back, so an operation that took one without the other could be
  // walked by no rule.
  const paginationOf = (query, where) => {
    const named = (name) => query.find((parameter) => parameter.name === name);
    const cursor = named("cursor");
    const limit = named("limit");
    const sort = named("sort");
    check((cursor === undefined) === (limit === undefined), `${where}: takes ${cursor === undefined ? "limit" : "cursor"} without ${cursor === undefined ? "cursor" : "limit"}, where a listing pages by both`);
    check(named("offset") === undefined, `${where}: takes offset, where a listing pages by cursor`);
    if (cursor === undefined) {
      check(sort === undefined, `${where}: takes sort, which only a listing paged by cursor does`);
      return undefined;
    }
    check(cursor.type.kind === "string" && limit.type.kind === "integer", `${where}: cursor is not a string or limit is not an integer`);
    if (sort === undefined) return { sort: [], defaultSort: null };

    const members = sort.type.kind === "ref" ? schemaOf(sort.type.name).members?.map(({ value }) => value) : sort.type.enum;
    check(
      Array.isArray(members) && members.every((member) => typeof member === "string" && /^-?[a-z_]+$/.test(member)),
      `${where}: sort is not a closed set of keys, each a field name with a leading "-" where it descends`,
    );
    check(members.includes(sort.default), `${where}: sort declares no default among its members`);
    return { sort: members, defaultSort: sort.default };
  };

  // The headers a response declares, sorted by name. A shared one arrives as a reference to
  // the barrel's `headers`, which is where the request id and the rate-limit fields live.
  const headersOf = (response, owner, at) =>
    Object.entries(response.headers ?? {})
      .map(([name, entry]) => {
        const header = entry.$ref === undefined ? entry : document.components.headers[refName(entry.$ref, "headers", at)];
        const where = `${at} header "${name}"`;
        assertKeys(header, HEADER_KEYS, where, "a header");
        check(header.schema !== undefined, `${where}: declares no schema`);
        const step = name.split("-").map((part) => upperFirst(part.toLowerCase())).join("");
        return {
          name,
          required: header.required === true,
          type: typeOf(header.schema, [owner, "Header", step], where),
          ...(header.deprecated === true && { deprecated: true }),
          ...(header.description !== undefined && { description: header.description }),
        };
      })
      .sort(byName);

  const bodyOf = (operation, owner, where) => {
    const body = operation.requestBody;
    if (body === undefined) return undefined;
    assertKeys(body, BODY_KEYS, where, "a request body");
    return {
      required: body.required === true,
      content: Object.entries(body.content).map(([mediaType, media]) => {
        assertKeys(media, MEDIA_KEYS, `${where} body ${mediaType}`, "a media type");
        // An inline body has no name in the contract. Only a form is written inline, and it
        // is named after its operation so every language calls it the same thing.
        check(
          media.schema.$ref !== undefined || mediaType === FORM_MEDIA,
          `${where} body ${mediaType}: an inline schema that is not a form`,
        );
        const type = typeOf(media.schema, [`${owner}MultipartBody`], `${where} body ${mediaType}`);
        // The media type each part a form names carries where its caller names none, by the
        // part's property, in code-unit order since the bundle orders an encoding by nothing.
        const encoding = Object.entries(media.encoding ?? {})
          .map(([property, entry]) => {
            check(mediaType === FORM_MEDIA, `${where} body ${mediaType}: an encoding on a body that is not a form`);
            assertKeys(entry, ENCODING_KEYS, `${where} body ${mediaType} encoding ${property}`, "an encoding");
            check(
              type.kind === "object" && type.properties.some((member) => member.name === property),
              `${where} body ${mediaType}: an encoding for ${property}, which the form does not declare`,
            );
            check(typeof entry.contentType === "string", `${where} body ${mediaType} encoding ${property}: no contentType`);
            return { property, contentType: entry.contentType };
          })
          .sort((a, b) => (a.property < b.property ? -1 : a.property > b.property ? 1 : 0));
        return { mediaType, type, ...(encoding.length > 0 && { encoding }) };
      }),
    };
  };

  // The `extensions.metadata` an inline composition adds to an envelope, and whether it is
  // always there.
  const metadataOf = (member, owner, where) => {
    const extensions = member.properties?.extensions;
    if (extensions === undefined) return undefined;
    assertKeys(extensions, INLINE_OBJECT_KEYS, where, "an envelope's extensions");
    const names = Object.keys(extensions.properties ?? {});
    check(names.length === 1 && names[0] === "metadata", `${where}: extensions declaring something other than metadata`);
    return {
      required: (member.required ?? []).includes("extensions") && (extensions.required ?? []).includes("metadata"),
      type: typeOf(extensions.properties.metadata, [owner, "Metadata"], `${where} metadata`),
    };
  };

  // An envelope response is a reference to one of the envelope components, alone or
  // composed with one inline object that narrows `data` and `extensions.metadata`.
  const envelopeOf = (schema, allowed, owner, where) => {
    if (schema.$ref !== undefined) {
      const name = refName(schema.$ref, "schemas", where);
      check(allowed(name), `${where}: answers with ${name}, which is not the envelope this status takes`);
      return {};
    }
    check(
      Array.isArray(schema.allOf) && schema.allOf.length === 2 && schema.allOf[0].$ref !== undefined && Object.keys(schema).length === 1,
      `${where}: a response shape this script does not know`,
    );
    const name = refName(schema.allOf[0].$ref, "schemas", where);
    check(allowed(name), `${where}: answers with ${name}, which is not the envelope this status takes`);
    const member = schema.allOf[1];
    assertKeys(member, INLINE_OBJECT_KEYS, where, "the inline member of a response");
    for (const key of Object.keys(member.properties ?? {})) {
      check(key === "data" || key === "extensions", `${where}: narrows "${key}", which is not part of the envelope`);
    }
    const data = member.properties?.data;
    if (data !== undefined) check((member.required ?? []).includes("data"), `${where}: declares data without requiring it`);
    const metadata = metadataOf(member, owner, where);
    return {
      ...(data !== undefined && { data: { type: typeOf(data, [owner, "Data"], `${where} data`) } }),
      ...(metadata !== undefined && { metadata }),
    };
  };

  const responsesOf = (operation, method, owner, where) => {
    // One shape per operation, however many success statuses answer it: a write that sets a
    // state or returns the one already set answers 201 the first time and 200 after, with the
    // same body. Each status keeps the headers it declares, which is where they differ: only
    // the 201 names the `Location` of what it created.
    let shape;
    const responses = [];
    let notModified = false;
    const errors = [];
    const rendererFetched = operation["x-sdk-ignore"] === true;
    for (const [code, entry] of Object.entries(operation.responses)) {
      const status = Number(code);
      const at = `${where} response ${code}`;
      check(Number.isInteger(status) && String(status) === code, `${at}: a status this script does not know how to state`);
      const response = entry.$ref === undefined ? entry : document.components.responses[refName(entry.$ref, "responses", at)];
      assertKeys(response, RESPONSE_KEYS, at, "a response");

      // A conditional read answered from the caller's own copy: no body, and nothing an SDK
      // decodes.
      if (status === 304) {
        check(method === "get", `${at}: a 304 on a ${method.toUpperCase()}, where only a read is answered from the caller's copy`);
        check(response.content === undefined, `${at}: a 304 that carries a body`);
        notModified = true;
        continue;
      }

      const content = Object.entries(response.content ?? {});
      check(content.length > 0, `${at}: declares no content`);
      for (const [mediaType, media] of content) assertKeys(media, MEDIA_KEYS, `${at} ${mediaType}`, "a media type");
      const mediaTypes = content.map(([mediaType]) => mediaType);

      if (status >= 200 && status < 300) {
        check([200, 201, 202].includes(status), `${at}: a success status this script does not know`);
        // The body a status declares, without the examples that illustrate it. A second
        // success status must declare the first one's exactly: an inline schema is named from
        // where it sits, so building it twice would name one type twice, and two shapes would
        // be two return types for one method.
        const declared = JSON.stringify(content.map(([mediaType, media]) => [mediaType, media.schema]));
        if (shape !== undefined) {
          check(declared === shape.declared, `${at}: declares another body than the success before it, where one operation returns one type`);
        } else if (rendererFetched) {
          // A route a map renderer is handed and fetches on its own (x-sdk-ignore): what it
          // answers is bytes the renderer reads, a JSON document it reads as it arrives
          // included, so it is never the envelope and no SDK decodes it. A JSON document is a
          // reference to the component that describes it; everything else is bytes.
          for (const [mediaType, media] of content) {
            check(
              mediaType !== STREAM_MEDIA &&
                (mediaType === JSON_MEDIA
                  ? media.schema?.$ref !== undefined && Object.keys(media.schema).length === 1
                  : media.schema?.type === "string" && media.schema?.format === "binary" && Object.keys(media.schema).length === 2),
              `${at} ${mediaType}: a renderer's answer that is neither bytes nor a document component`,
            );
          }
          // The document a renderer reads is still named, so a generator documenting the
          // route can say what arrives there, and so the component counts as received.
          const documents = content
            .filter(([mediaType]) => mediaType === JSON_MEDIA)
            .map(([mediaType, media]) => ({ mediaType, type: typeOf(media.schema, [owner, "Document"], at) }));
          shape = { declared, answered: { kind: "binary", mediaTypes, ...(documents.length > 0 && { documents }) } };
        } else if (mediaTypes.length === 1 && mediaTypes[0] === JSON_MEDIA) {
          shape = { declared, answered: { kind: "envelope", ...envelopeOf(content[0][1].schema, (name) => SUCCESS_ENVELOPES.has(name), owner, at) } };
        } else if (mediaTypes.length === 1 && mediaTypes[0] === STREAM_MEDIA) {
          shape = { declared, answered: { kind: "event-stream", event: typeOf(content[0][1].schema, [owner, "Event"], at) } };
        } else {
          for (const [mediaType, media] of content) {
            check(
              mediaType !== JSON_MEDIA && mediaType !== STREAM_MEDIA &&
                media.schema?.type === "string" && media.schema?.format === "binary" && Object.keys(media.schema).length === 2,
              `${at} ${mediaType}: mixes bytes with a typed body, or types its bytes as something else`,
            );
          }
          shape = { declared, answered: { kind: "binary", mediaTypes } };
        }
        responses.push({ status, headers: headersOf(response, owner, at) });
      } else {
        check(status >= 400 && status < 600, `${at}: neither a success nor an error`);
        check(mediaTypes.length === 1 && mediaTypes[0] === JSON_MEDIA, `${at}: an error that is not the JSON envelope`);
        const narrowed = envelopeOf(
          content[0][1].schema,
          (name) => ENVELOPES.has(name) && !SUCCESS_ENVELOPES.has(name) && name.endsWith("Response"),
          `${owner}${status}`,
          at,
        );
        check(narrowed.data === undefined, `${at}: an error that carries data`);
        errors.push({ status, ...narrowed });
      }
    }
    check(shape !== undefined, `${where}: declares no success status`);
    const { answered } = shape;
    check(!(notModified && answered.kind === "event-stream"), `${where}: a 304 on an event stream`);
    check(answered.kind !== "event-stream" || responses.length === 1, `${where}: an event stream with more than one success status`);
    responses.sort((a, b) => a.status - b.status);
    return { success: { ...answered, responses }, notModified, errors: errors.sort((a, b) => a.status - b.status) };
  };

  const operations = [];
  const templates = [];
  const operationIds = new Set();

  for (const [route, item] of Object.entries(document.paths)) {
    for (const key of Object.keys(item)) {
      check(key === "parameters" || METHODS.includes(key), `openapi/${surface}.yaml ${route}: a path item carrying "${key}"`);
    }
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;
      const id = operation.operationId;
      const where = `openapi/${surface}.yaml ${id}`;
      check(typeof id === "string" && /^[a-z][A-Za-z0-9]*$/.test(id), `openapi/${surface}.yaml ${method} ${route}: no usable operationId`);
      check(!operationIds.has(id), `${where}: an operationId declared twice`);
      operationIds.add(id);
      assertKeys(operation, OPERATION_KEYS, where, "an operation");
      check(typeof operation["x-idempotent"] === "boolean", `${where}: x-idempotent is not a boolean`);
      check(typeof operation["x-pkey-scope"] === "string", `${where}: declares no x-pkey-scope`);

      const namespace = operation["x-sdk-namespace"];
      if (namespace !== undefined) check(/^[a-z]+\.[A-Za-z]+$/.test(namespace), `${where}: x-sdk-namespace "${namespace}" is not <group>.<resource>`);

      const owner = upperFirst(id);
      const parameters = parametersOf(item, operation, route, owner, where);
      const requestBody = bodyOf(operation, owner, where);
      const { success, notModified, errors } = responsesOf(operation, method, owner, where);
      const pagination = paginationOf(parameters.query, where);

      // The server's budget, which an event stream has none of, and every other operation
      // states, since the client's per-attempt timeout is derived from it.
      const timeoutMs = operation["x-timeout-ms"];
      if (success.kind === "event-stream") {
        check(timeoutMs === undefined, `${where}: x-timeout-ms on an event stream, which has no answer to wait for`);
      } else {
        check(
          Number.isInteger(timeoutMs) && timeoutMs >= TIMEOUT_RANGE.min && timeoutMs <= TIMEOUT_RANGE.max,
          `${where}: x-timeout-ms is ${timeoutMs}, where every operation but an event stream states a whole number of milliseconds from ${TIMEOUT_RANGE.min} to ${TIMEOUT_RANGE.max}`,
        );
      }

      // A write's key and its tag guard a change, so a read takes neither; and the position a
      // stream resumes from belongs to a stream.
      const { client } = parameters;
      for (const name of ["idempotency-key", "if-match"]) {
        check(!(client.has(name) && READ_METHODS.has(method)), `${where}: ${CLIENT_HEADERS.get(name)} on a ${method.toUpperCase()}, which changes nothing`);
      }
      check(!client.has("last-event-id") || success.kind === "event-stream", `${where}: Last-Event-ID on an operation that answers no event stream`);

      // The tasks the operation triggers, as `tasks.yaml` names them: one, or several where the
      // request decides which. A read names none.
      const task = operation["x-task"];
      const tasks = task === undefined ? [] : Array.isArray(task) ? task : [task];
      check(tasks.every((name) => typeof name === "string" && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(name)), `${where}: x-task names something that is not a task`);

      const record = {
        operationId: id,
        method: method.toUpperCase(),
        path: route,
        ...(namespace !== undefined && { namespace }),
        // The unit is the namespace's group: an operation of the `admin` group is the admin
        // unit's, and every other one, a route with no namespace included, the core's.
        unit: namespace?.split(".")[0] === ADMIN_GROUP ? ADMIN : CORE,
        scope: operation["x-pkey-scope"],
        idempotent: operation["x-idempotent"],
        ...(timeoutMs !== undefined && { timeoutMs }),
        idempotencyKey: client.has("idempotency-key"),
        conditional: client.has("if-match"),
        ...(operation.deprecated === true && { deprecated: true }),
        credentials: credentialsOf(operation, where),
        pathParameters: parameters.path,
        queryParameters: parameters.query,
        headerParameters: parameters.header,
        ...(pagination !== undefined && { pagination }),
        ...(requestBody !== undefined && { requestBody }),
        success,
        ...(notModified && { notModified: true }),
        errors,
        ...(tasks.length > 0 && { tasks }),
        summary: operation.summary,
        ...(operation.description !== undefined && { description: operation.description }),
      };

      // A route an SDK binds no method to is kept apart rather than flagged, so a
      // generator that walks `operations` cannot emit one by forgetting to read a flag.
      (operation["x-sdk-ignore"] === true ? templates : operations).push(record);
    }
  }

  operations.sort((a, b) => byCodeUnit(a.operationId, b.operationId));
  templates.sort((a, b) => byCodeUnit(a.operationId, b.operationId));

  // --- webhooks: what Mountaya sends an endpoint ---
  //
  // One entry per public webhook event type, keyed in the document by the type. Every entry
  // is a POST whose body is the shared envelope narrowed to the type and to the lean object its
  // `data.object` holds, so the model states the pair and nothing else: a generator types an
  // event by its `type` from this list, and reads the envelope and the object as components.
  const webhooks = [];
  for (const [type, item] of Object.entries(document.webhooks ?? {})) {
    const where = `openapi/${surface}.yaml webhooks.${type}`;
    check(Object.keys(item).length === 1 && item.post !== undefined, `${where}: a webhook that is not one POST`);
    check(typeof item.post.operationId === "string", `${where}: a webhook with no operationId`);
    const schema = item.post.requestBody?.content?.[JSON_MEDIA]?.schema;
    const [envelope, narrowing] = schema?.allOf ?? [];
    check(envelope?.$ref !== undefined && narrowing?.type === "object", `${where}: a payload that is not the envelope narrowed to its type`);
    check(narrowing.properties?.type?.const === type, `${where}: a payload whose type is not narrowed to "${type}"`);
    const object = narrowing.properties?.data?.properties?.object?.allOf?.[0]?.$ref;
    check(object !== undefined, `${where}: a payload that names no object at data.object`);
    const previous = Object.keys(narrowing.properties?.data?.properties?.previous_attributes?.properties ?? {});
    check(
      previous.every((field) => built.get(refName(object, "schemas", where))?.properties?.some((property) => property.name === field)),
      `${where}: previous_attributes names a field data.object does not carry`,
    );
    webhooks.push({
      type,
      // Receiving an event is the admin unit's, as the operations that manage its endpoints are.
      unit: ADMIN,
      envelope: refName(envelope.$ref, "schemas", where),
      object: refName(object, "schemas", where),
      ...(previous.length > 0 && { previousAttributes: previous }),
      summary: item.post.summary,
      ...(item.post.description !== undefined && { description: item.post.description }),
    });
  }
  webhooks.sort((a, b) => byCodeUnit(a.type, b.type));

  // --- usage: which direction each component travels in ---
  //
  // A type sent and a type received are not the same thing to a generator: only a sent one
  // needs building, and only a property that is optional and nullable on a sent one has
  // three states. Derived by walking from every request and every response, so no
  // generator decides it from a naming convention.
  const usage = new Map(schemas.map((schema) => [schema.name, new Set()]));

  // What a GeoJSON component reaches. The model states one by name only, so what it contains is
  // read from the component itself.
  const geometryParts = (name) => {
    const within = (node) =>
      node === null || typeof node !== "object"
        ? []
        : Object.entries(node).flatMap(([key, value]) => (key === "$ref" ? [value] : within(value)));
    return within(components[name])
      .filter((ref) => ref.startsWith("#/components/schemas/"))
      .map((ref) => ({ kind: "ref", name: refName(ref, "schemas", name) }));
  };

  // Every type an operation sends or receives, with the direction it travels in, and what a
  // webhook delivers: the envelope every payload is and the object its `data.object` holds.
  // Usage and units both walk from these, so a position one of them reads the other reads too.
  const carriedBy = (operation) => [
    ...[...operation.pathParameters, ...operation.queryParameters, ...operation.headerParameters]
      .map((parameter) => [parameter.type, "request"]),
    ...(operation.requestBody?.content ?? []).map((media) => [media.type, "request"]),
    [operation.success.data?.type, "response"],
    [operation.success.metadata?.type, "response"],
    [operation.success.event, "response"],
    ...(operation.success.documents ?? []).map((document) => [document.type, "response"]),
    ...operation.success.responses.flatMap(({ headers }) => headers.map((header) => [header.type, "response"])),
    ...operation.errors.map((error) => [error.metadata?.type, "response"]),
  ];
  const deliveredBy = (webhook) => [{ kind: "ref", name: webhook.envelope }, { kind: "ref", name: webhook.object }];

  const reach = (type, direction) => {
    if (type === undefined) return;
    if (type.kind === "ref") {
      const seen = usage.get(type.name);
      check(seen !== undefined, `openapi/${surface}.yaml: a reference to ${type.name}, which is not a component`);
      if (seen.has(direction)) return;
      seen.add(direction);
      const target = built.get(type.name);
      if (target.kind === "object") {
        for (const property of target.properties) reach(property.type, direction);
        reach(target.additional, direction);
      } else if (target.kind === "union") {
        for (const member of target.members) reach({ kind: "ref", name: member.type }, direction);
      } else if (target.kind === "alias") {
        reach(target.type, direction);
      } else if (target.kind === "geojson") {
        for (const part of geometryParts(type.name)) reach(part, direction);
      }
      return;
    }
    reach(type.items, direction);
    reach(type.values, direction);
    reach(type.keys, direction);
    reach(type.additional, direction);
    for (const property of type.properties ?? []) reach(property.type, direction);
    for (const member of type.kind === "union" ? type.members : []) reach(member, direction);
  };

  for (const operation of [...operations, ...templates]) {
    for (const [type, direction] of carriedBy(operation)) reach(type, direction);
  }
  // What a webhook carries is received too, by the endpoint the event is delivered to.
  for (const webhook of webhooks) {
    for (const type of deliveredBy(webhook)) reach(type, "response");
  }
  // Every envelope is something received, whichever operation answers with it.
  for (const schema of schemas.filter((candidate) => candidate.role === "envelope")) {
    reach({ kind: "ref", name: schema.name }, "response");
  }

  // --- unit: which of a client's two units each component belongs to ---
  //
  // A component is the admin unit's where an operation of the admin unit or a webhook event
  // reaches it and nothing the core holds does. The core holds its operations and templates, the
  // components every SDK declares by hand (the envelope and the GeoJSON geometries), the ones
  // `kept` names, and everything each of those reaches, so no component of the core reaches one
  // of the admin unit: a core built without the admin unit names no type only that unit declares.
  // Every component is reached from one side or the other, since usage above walks from the same
  // roots and refuses a component nothing reaches. This walk also follows the parents an object
  // `extends`, which usage need not, since their properties are flattened into it: a printer may
  // still declare a parent as a type of its own.
  for (const name of kept.keys()) {
    check(built.has(name), `scripts/lib/sdk-units.mjs keeps ${name} in the core, and openapi/${surface}.yaml declares no such component`);
  }
  const reachedFrom = (roots) => {
    const reached = new Set();
    const visit = (type) => {
      if (type === undefined) return;
      if (type.kind === "ref") {
        if (reached.has(type.name)) return;
        reached.add(type.name);
        const target = built.get(type.name);
        for (const parent of target.extends ?? []) visit({ kind: "ref", name: parent });
        if (target.kind === "object") {
          for (const property of target.properties) visit(property.type);
          visit(target.additional);
        } else if (target.kind === "union") {
          for (const member of target.members) visit({ kind: "ref", name: member.type });
        } else if (target.kind === "alias") {
          visit(target.type);
        } else if (target.kind === "geojson") {
          for (const part of geometryParts(type.name)) visit(part);
        }
        return;
      }
      visit(type.items);
      visit(type.values);
      visit(type.keys);
      visit(type.additional);
      for (const property of type.properties ?? []) visit(property.type);
      for (const member of type.kind === "union" ? type.members : []) visit(member);
    };
    for (const root of roots) visit(root);
    return reached;
  };
  const carriedIn = (unit) =>
    [...operations, ...templates]
      .filter((operation) => operation.unit === unit)
      .flatMap((operation) => carriedBy(operation).map(([type]) => type));
  const declaredByHand = schemas.filter((schema) => schema.role === "envelope" || schema.kind === "geojson");
  const inCore = reachedFrom([
    ...carriedIn(CORE),
    ...[...declaredByHand.map(({ name }) => name), ...kept.keys()].map((name) => ({ kind: "ref", name })),
  ]);
  const inAdmin = reachedFrom([...carriedIn(ADMIN), ...webhooks.flatMap(deliveredBy)]);

  const ordered = schemas.map((schema) => {
    const directions = usage.get(schema.name);
    check(directions.size > 0, `openapi/${surface}.yaml components.schemas.${schema.name}: nothing sends or receives it`);
    const { name, role, description, kind, ...rest } = schema;
    return {
      name,
      kind,
      ...(role !== undefined && { role }),
      usage: ["request", "response"].filter((direction) => directions.has(direction)),
      unit: inAdmin.has(name) && !inCore.has(name) ? ADMIN : CORE,
      ...(description !== undefined && { description }),
      ...rest,
    };
  });

  check(Array.isArray(document.servers) && document.servers.length === 1, `openapi/${surface}.yaml: expected exactly one server`);

  return {
    origin: document.servers[0].url,
    operations,
    templates,
    schemas: ordered,
    ...(webhooks.length > 0 && { webhooks }),
  };
};

// --- the Data API --------------------------------------------------------------

const dataSurface = () => {
  const directory = join("graphql", "data");
  const files = readdirSync(directory).filter((file) => file.endsWith(".graphqls")).sort(byCodeUnit);
  const schema = buildSchema(files.map((file) => readFileSync(join(directory, file), "utf8")).join("\n"));
  const query = schema.getQueryType();
  check(query !== undefined && query !== null, "graphql/data: the SDL declares no Query type");

  // The endpoint is stated once, in the sentence the root type's description gives it.
  const endpoint = /Endpoint: POST (https:\/\/[^\s/]+)(\/\S*?)\.(?:\s|$)/.exec(query.description ?? "");
  check(endpoint !== null, "graphql/data: the Query type's description no longer states the endpoint as \"Endpoint: POST <url>.\"");

  // So is the time budget, which every operation of this API runs under: the REST surfaces
  // declare theirs per operation as `x-timeout-ms`, and GraphQL has no place for one, so the
  // SDL states it once and every operation carries it as `timeoutMs`, the same fact a REST
  // operation carries.
  const budget = /Time budget: every operation is answered within (\d+) seconds\./.exec(query.description ?? "");
  check(budget !== null, "graphql/data: the Query type's description no longer states the time budget as \"Time budget: every operation is answered within <n> seconds.\"");
  const timeoutMs = budget === null ? undefined : Number(budget[1]) * 1000;
  check(
    timeoutMs === undefined || (timeoutMs >= TIMEOUT_RANGE.min && timeoutMs <= TIMEOUT_RANGE.max),
    `graphql/data: the time budget is ${timeoutMs} ms, where every operation states a whole number of milliseconds from ${TIMEOUT_RANGE.min} to ${TIMEOUT_RANGE.max}`,
  );

  // And so are the credentials every operation takes, which a REST operation declares through
  // its `security` and its `x-acting-user`, and GraphQL has no place for: every request carries a
  // publishable key and a session token, so each operation requires a session and takes no share
  // token and no secret key. No operation acts as a user: a token minted without `user_id` is
  // served what the key alone is, which is what `none` says on REST, and an invitee is served as
  // nobody is.
  const introduction = (query.description ?? "").replace(/\s+/g, " ");
  check(
    /Authentication: every request carries a publishable key \(pk_\) and a session token\./.test(introduction),
    "graphql/data: the Query type's description no longer states the credentials as \"Authentication: every request carries a publishable key (pk_) and a session token.\"",
  );
  const credentials = {
    actingUser: "none",
    acceptsShareToken: false,
    requiresSession: true,
    requiresSecretKey: false,
    takesNoCredential: false,
    pendingInvitee: false,
  };
  // And the status a success is answered with: a request refused before any field runs is
  // answered with the status its code names, and one that runs is answered 200, its fields'
  // errors in the body beside the data, as GraphQL over HTTP answers it. The SDL declares no
  // header on it.
  check(
    /A request refused before any field runs is answered with the HTTP status its code names/.test(introduction),
    "graphql/data: the Query type's description no longer states that a request refused before any field runs is answered with the HTTP status its code names",
  );
  const success = { responses: [{ status: 200, headers: [] }] };

  const typeRef = (type) => {
    if (isNonNullType(type)) {
      const { nullable, ...inner } = typeRef(type.ofType);
      return inner;
    }
    if (isListType(type)) return { kind: "array", items: typeRef(type.ofType), nullable: true };
    return { kind: "ref", name: type.name, nullable: true };
  };

  const named = Object.values(schema.getTypeMap())
    .filter((type) => !type.name.startsWith("__"))
    .sort(byName);

  const deprecated = (node) => node.deprecationReason !== undefined && node.deprecationReason !== null && { deprecated: true };
  const described = (node) => node.description !== undefined && node.description !== null && { description: node.description };

  const objects = named.filter((type) => isObjectType(type) && type !== query).map((type) => ({
    name: type.name,
    ...described(type),
    fields: Object.values(type.getFields()).map((field) => {
      check(field.args.length === 0, `graphql/data ${type.name}.${field.name}: a field that takes arguments outside Query`);
      return { name: field.name, type: typeRef(field.type), ...deprecated(field), ...described(field) };
    }),
  }));

  const inputs = named.filter(isInputObjectType).map((type) => ({
    name: type.name,
    ...described(type),
    fields: Object.values(type.getFields()).map((field) => {
      const literal = field.default?.literal;
      const fallback = literal !== undefined ? valueFromASTUntyped(literal) : field.default?.value;
      return {
        name: field.name,
        // Required is what a caller must send: non-null, and no default to stand in.
        required: isNonNullType(field.type) && fallback === undefined,
        type: typeRef(field.type),
        ...(fallback !== undefined && { default: fallback }),
        ...deprecated(field),
        ...described(field),
      };
    }),
  }));

  const enums = named.filter(isEnumType).map((type) => ({
    name: type.name,
    ...described(type),
    members: type.getValues().map((member) => ({ name: member.name, ...deprecated(member), ...described(member) })),
  }));

  const scalars = named.filter(isScalarType).map((type) => {
    if (isSpecifiedScalarType(type)) return { name: type.name, builtin: true };
    const wire = SCALAR_WIRE.get(type.name);
    check(wire !== undefined, `graphql/data: scalar ${type.name} is one this script has no wire type for`);
    return {
      name: type.name,
      wire,
      ...(type.specifiedByURL !== undefined && type.specifiedByURL !== null && { specifiedBy: type.specifiedByURL }),
      ...described(type),
    };
  });

  const known = new Set(named.map((type) => type.name));
  check(named.length === objects.length + inputs.length + enums.length + scalars.length + 1,
    "graphql/data: the SDL declares a kind of type this script does not know (a union or an interface)");

  // The full selection of a type: every field in the SDL's order, entering each object
  // type it meets. A type already on the path from the root is not entered again, and none
  // is entered beyond the depth above. A type cut off by either stop is left as a bare
  // field, which is an invalid document on purpose: the validation below then fails,
  // where a silently shortened selection would not.
  const selectionOf = (typeName, depth, path) => {
    const type = schema.getType(typeName);
    if (!isObjectType(type)) return undefined;
    if (depth > MAX_SELECTION_DEPTH || path.has(typeName)) return undefined;
    path.add(typeName);
    const fields = Object.values(type.getFields())
      .filter((field) => !field.name.startsWith("__"))
      .map((field) => {
        const children = selectionOf(namedTypeOf(field.type).name, depth + 1, path);
        return { name: field.name, ...(children !== undefined && { fields: children }) };
      });
    path.delete(typeName);
    return fields.length === 0 ? undefined : fields;
  };

  const namedTypeOf = (type) => (isNonNullType(type) || isListType(type) ? namedTypeOf(type.ofType) : type);

  // Two spaces to a level and one field to a line, the operation named after its field
  // with the first letter upper-cased, ending with one newline. These bytes are contract:
  // they are what a persisted-query digest is computed over.
  const printSelection = (selection, depth) => {
    const indent = "  ".repeat(depth + 1);
    return selection
      .map((field) =>
        field.fields === undefined
          ? `${indent}${field.name}\n`
          : `${indent}${field.name} {\n${printSelection(field.fields, depth + 1)}${indent}}\n`,
      )
      .join("");
  };
  const printDocument = (name, inputType, selection) => {
    const body = printSelection(selection ?? [], 1);
    return `query ${upperFirst(name)}($input: ${inputType}) {\n  ${name}(input: $input)${body === "" ? "" : ` {\n${body}  }`}\n}\n`;
  };

  const operations = Object.values(query.getFields())
    .filter((field) => !field.name.startsWith("__"))
    .map((field) => {
      const where = `graphql/data Query.${field.name}`;
      check(field.args.length === 1 && field.args[0].name === "input", `${where}: must take exactly one argument named input`);
      const input = field.args[0].type;
      check(isNonNullType(input) && isInputObjectType(input.ofType), `${where}: its input is not a non-null input type`);
      check(isNonNullType(field.type) && isObjectType(field.type.ofType), `${where}: its result is not a non-null object type`);

      const scope = field.astNode?.directives?.find((directive) => directive.name.value === "pkeyScope");
      const anyOf = scope?.arguments?.find((argument) => argument.name.value === "anyOf");
      check(anyOf !== undefined, `${where}: declares no @pkeyScope(anyOf:)`);
      const scopes = valueFromASTUntyped(anyOf.value);

      const selection = selectionOf(field.type.ofType.name, 1, new Set());
      const document = printDocument(field.name, String(input), selection);
      const problems = validate(schema, parse(document));
      check(problems.length === 0, `${where}: its full selection is not a valid document: ${problems.map((problem) => problem.message).join("; ")}`);

      return {
        name: field.name,
        input: input.ofType.name,
        inputType: String(input),
        resultType: field.type.ofType.name,
        scopes,
        timeoutMs,
        credentials,
        success,
        ...deprecated(field),
        selection: selection ?? [],
        document,
        ...described(field),
      };
    })
    .sort(byName);

  const refsIn = (type) => (type.kind === "ref" ? [type.name] : refsIn(type.items));
  for (const owner of [...objects, ...inputs]) {
    for (const field of owner.fields) {
      for (const name of refsIn(field.type)) check(known.has(name), `graphql/data ${owner.name}.${field.name}: names ${name}, which is not a type`);
    }
  }

  return { origin: endpoint[1], endpoint: endpoint[2], operations, objects, inputs, enums, scalars };
};

// --- the model -----------------------------------------------------------------

const build = () => {
  const contract = readFileSync("VERSION", "utf8").trim();
  check(/^v\d+\.\d+\.\d+$/.test(contract), `VERSION is "${contract}", expected vMAJOR.MINOR.PATCH`);

  // CORE_SCHEMA, stated rather than defaulted: it never turns a string that looks like a
  // timestamp into a date, and a default that changed under this script would change what
  // an example or a `const` is without changing a source.
  const read = (surface) => load(readFileSync(join("openapi", `${surface}.yaml`), "utf8"), { schema: CORE_SCHEMA });

  const model = {
    "//": BANNER,
    modelVersion: MODEL_VERSION,
    contract,
    rest: restSurface("api", read("api"), CORE_SCHEMAS),
    tiles: restSurface("tiles", read("tiles")),
    data: dataSurface(),
  };

  // Every description is text, since the generators in other languages print it as text. A YAML
  // list item that holds ": " is a one-key mapping, and an `x-enum-descriptions` item written
  // that way reaches the model as an object: write it as a `>-` block instead.
  const describedAsText = (node, path) => {
    if (Array.isArray(node)) {
      node.forEach((member, index) => describedAsText(member, `${path}[${index}]`));
      return;
    }
    if (node === null || typeof node !== "object") return;
    for (const [key, member] of Object.entries(node)) {
      check(
        key !== "description" || member === undefined || typeof member === "string",
        `${path}.${key}: a description that is not a string (a YAML list item holding ": " is a mapping; write it as a >- block)`,
      );
      describedAsText(member, `${path}.${key}`);
    }
  };
  describedAsText(model, "model");

  // The origins are also what `transport.base-urls` proves in every SDK, from its own
  // fixture. Two statements of one fact are held to each other here. A case that overrides the
  // surface it asks about expects the override, which no document states, so it is left to the
  // SDKs.
  const fixture = JSON.parse(readFileSync(join("sdk", "fixtures", "transport", "base-urls.json"), "utf8"));
  for (const { input, expect } of fixture.cases) {
    if (input.overrides?.[input.surface] !== undefined) continue;
    const stated = model[input.surface]?.origin;
    check(stated === expect, `sdk/fixtures/transport/base-urls.json expects ${expect} for "${input.surface}", and the documents state ${stated}`);
  }

  return model;
};

const serialize = (model) => `${JSON.stringify(model, null, 2)}\n`;

const main = () => {
  const mode = process.argv[2];
  check(mode === undefined || mode === "--check", `unknown argument: ${mode}`);

  const rebuilt = serialize(build());

  if (mode === "--check") {
    if (!existsSync(TARGET)) {
      console.error(`  ${TARGET}: missing from the working tree`);
    } else {
      const onDisk = readFileSync(TARGET, "utf8");
      if (onDisk === rebuilt) {
        console.log("The SDK model matches the bundles and the SDL.");
        return;
      }
      const [before, after] = [onDisk.split("\n"), rebuilt.split("\n")];
      const first = after.findIndex((line, index) => line !== before[index]);
      console.error(`  ${TARGET}: ${before.length - 1} lines on disk, ${after.length - 1} rebuilt, first difference at line ${(first === -1 ? after.length : first) + 1}`);
    }
    console.error();
    console.error("The SDK model does not match the bundles and the SDL beside it.");
    console.error("Rebuild it with npm run build, and commit it with the source change.");
    process.exit(1);
  }

  writeFileSync(TARGET, rebuilt);
  const model = JSON.parse(rebuilt);
  const count = (surface) => `${model[surface].operations.length} operations`;
  const inAdmin = (entries = []) => entries.filter((entry) => entry.unit === ADMIN).length;
  console.log(`${TARGET}  rest ${count("rest")}, tiles ${count("tiles")}, data ${count("data")}`);
  console.log(
    `  the admin unit: ${inAdmin(model.rest.operations)} operations, ${inAdmin(model.rest.webhooks)} webhook events ` +
      `and ${inAdmin(model.rest.schemas)} of ${model.rest.schemas.length} components`,
  );
};

try {
  main();
} catch (error) {
  if (!(error instanceof ModelError)) throw error;
  console.error(`${TARGET} was not built.`);
  console.error(`  ${error.message}`);
  console.error();
  console.error("The model states only what this script understands. Either the construct is a mistake in a");
  console.error("source, or it is new, and the model's format has to learn to state it before any SDK reads it.");
  process.exit(1);
}
