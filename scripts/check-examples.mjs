// Fails when an example does not satisfy the schema it sits on, and when an
// example carries an entity tag the server never answers (ANSWERED_TAG below).
//
// An example is the part of a reference people actually copy. It is rendered
// beside the field in Redoc, it is what a reader pastes into a terminal, and on
// several schemas here it is the only place the shape appears filled in at all.
// `redocly lint` holds schema, parameter and payload examples to their schemas,
// and redocly.yaml makes each of those rules an error. This reads the BUILT
// bundles rather than the sources, and fails on a singular `example` wherever it
// sits, on a schema, a parameter or a payload, so an example carrying a value its
// own schema rejects cannot ship whichever of the two readers sees it first.
//
// The failure it exists for is the one that arrives with a narrowing. A slug
// that gains a pattern, a status that becomes an enum, a coordinate that gains
// a bound: each of those makes some example wrong, and the example is the copy
// a caller trusts. Adding the constraint and leaving the example is worse than
// adding neither, because the document then contradicts itself in the two
// places a reader looks first.
//
// Checked against the BUNDLES: the bundle is what Redoc renders and what a
// generator reads, and an example that is right in a source file and wrong once
// composed is wrong.
//
// This is a validator for the JSON Schema dialect this contract actually uses,
// not a general one. Every keyword below appears in these documents; a keyword
// that does not appear is not implemented, and an unknown keyword is ignored
// rather than guessed at.
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

const FORMATS = {
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  "date-time": /^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  uri: /^[a-z][a-z0-9+.-]*:/i,
};

const typeOf = (value) => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value === "number" ? "number" : typeof value;
};

const matchesType = (value, declared) => {
  const wanted = Array.isArray(declared) ? declared : [declared];
  const actual = typeOf(value);
  return wanted.some((type) => type === actual || (type === "number" && actual === "integer"));
};

// One local `$ref` hop at a time. Everything external is already inlined by the
// bundler, so a reference here always points into this document.
const makeResolver = (document) => {
  const resolve = (node, depth = 0) => {
    if (node === null || typeof node !== "object" || depth > 50) return node ?? {};
    if (typeof node.$ref !== "string" || !node.$ref.startsWith("#/")) return node;
    const target = node.$ref
      .slice(2)
      .split("/")
      .reduce((current, key) => current?.[key.replace(/~1/g, "/").replace(/~0/g, "~")], document);
    return resolve(target, depth + 1);
  };
  return resolve;
};

const validate = (value, rawSchema, resolve, where, problems, depth = 0) => {
  if (depth > 40) return;
  const schema = resolve(rawSchema);
  if (schema === null || typeof schema !== "object") return;
  const fail = (what) => problems.push(`${where}: ${what}`);

  if (schema.const !== undefined && JSON.stringify(value) !== JSON.stringify(schema.const)) {
    fail(`is ${JSON.stringify(value)} and the schema declares const ${JSON.stringify(schema.const)}`);
  }
  if (Array.isArray(schema.enum)) {
    const allowed = schema.enum.some((member) => JSON.stringify(member) === JSON.stringify(value));
    if (!allowed) {
      fail(`is ${JSON.stringify(value)}, which is not one of ${JSON.stringify(schema.enum)}`);
    }
  }
  if (schema.type !== undefined && !matchesType(value, schema.type)) {
    fail(`is a ${typeOf(value)} and the schema declares ${JSON.stringify(schema.type)}`);
    return;
  }

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      fail(`is ${value.length} characters and minLength is ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      fail(`is ${value.length} characters and maxLength is ${schema.maxLength}`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) {
      fail(`is ${JSON.stringify(value)} and does not match ${schema.pattern}`);
    }
    const format = FORMATS[schema.format];
    if (format !== undefined && !format.test(value)) {
      fail(`is ${JSON.stringify(value)} and is not a valid ${schema.format}`);
    }
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) fail(`is ${value} and minimum is ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) fail(`is ${value} and maximum is ${schema.maximum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
      fail(`is ${value} and exclusiveMinimum is ${schema.exclusiveMinimum}`);
    }
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
      fail(`is ${value} and exclusiveMaximum is ${schema.exclusiveMaximum}`);
    }
    if (schema.multipleOf !== undefined && value % schema.multipleOf !== 0) {
      fail(`is ${value} and is not a multiple of ${schema.multipleOf}`);
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      fail(`has ${value.length} items and minItems is ${schema.minItems}`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      fail(`has ${value.length} items and maxItems is ${schema.maxItems}`);
    }
    if (schema.items !== undefined) {
      value.forEach((item, index) => validate(item, schema.items, resolve, `${where}[${index}]`, problems, depth + 1));
    }
  }

  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const required of schema.required ?? []) {
      if (!(required in value)) fail(`is missing the required property \`${required}\``);
    }
    for (const [name, property] of Object.entries(schema.properties ?? {})) {
      if (!(name in value)) continue;
      validate(value[name], property, resolve, `${where}.${name}`, problems, depth + 1);
    }
  }

  for (const member of schema.allOf ?? []) validate(value, member, resolve, where, problems, depth + 1);

  // A `oneOf` is satisfied when exactly one member accepts the value. Reported
  // as "no member accepts it" rather than per-member, because a union's members
  // are alternatives and a failure against one of them says nothing.
  const union = schema.oneOf ?? schema.anyOf;
  if (Array.isArray(union) && union.length > 0) {
    const accepted = union.filter((member) => {
      const attempt = [];
      validate(value, member, resolve, where, attempt, depth + 1);
      return attempt.length === 0;
    });
    if (accepted.length === 0) {
      fail(`matches none of the ${union.length} alternatives the schema offers`);
    }
  }
};

// An entity tag in an example is a tag this server answers. A tag is opaque to a
// caller and compared whole, so the example is the one place a reader sees its
// spelling, and the value a mock server built from this contract hands back: a
// tag the server never answers, sent back as `If-Match`, is refused as stale on
// every write it conditions. A read of a resource as it stands is tagged
// `"d<version>"` and a read of an itinerary's published snapshot
// `"p<publication>"`; a write is conditioned on the first, or on `*`. A schema's
// own `pattern` cannot say this, because the tag is opaque by contract.
const ANSWERED_TAG = /^"[dp][1-9][0-9]*"$/;
const CONDITION_TAG = /^(\*|"d[1-9][0-9]*")$/;

/*
Returns one problem per entity tag in the document's examples that this server
never answers: an `etag` member at any depth of any example's data, singular or
named; the example of a schema property named `etag`; and the example of an
`ETag` response header. The example of the `If-Match` header parameter is a
condition rather than an answer, so it is held to a draft tag or `*`.
*/
const tagProblems = (document, path) => {
  const found = [];
  const seen = new Set();
  const report = (where, value, rule) => found.push(`${path}: ${where} is ${JSON.stringify(value)}, and ${rule}.`);
  const READ_RULE = 'a read is tagged "d<version>", or "p<publication>" for a published snapshot';
  const CONDITION_RULE = 'a write is conditioned on a draft tag "d<version>" or on *';

  const scanData = (value, where) => {
    if (value === null || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      const at = Array.isArray(value) ? `${where}[${key}]` : `${where}.${key}`;
      if (key === "etag" && typeof child === "string" && !ANSWERED_TAG.test(child)) {
        report(at, child, READ_RULE);
      }
      scanData(child, at);
    }
  };

  const scanExamples = (examples, where) => {
    if (Array.isArray(examples)) {
      examples.forEach((value, index) => scanData(value, `${where}[${index}]`));
      return;
    }
    for (const [name, entry] of Object.entries(examples ?? {})) {
      scanData(entry !== null && typeof entry === "object" && "value" in entry ? entry.value : entry, `${where}.${name}`);
    }
  };

  // parentKey separates a keyword from a name: under `properties` and `headers`
  // every key is a name, so a property called `example` is never read as one.
  const walk = (node, where, parentKey) => {
    if (node === null || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    const names = parentKey === "properties" || parentKey === "headers";

    if (!names && node.in === "header" && typeof node.name === "string" && node.name.toLowerCase() === "if-match") {
      if (typeof node.example === "string" && !CONDITION_TAG.test(node.example)) {
        report(`${where} example`, node.example, CONDITION_RULE);
      }
    }

    for (const [key, child] of Object.entries(node)) {
      const at = `${where}/${key}`;
      if (names) {
        const tagged = (parentKey === "properties" && key === "etag") || (parentKey === "headers" && key === "ETag");
        if (tagged && typeof child?.example === "string" && !ANSWERED_TAG.test(child.example)) {
          report(`${at} example`, child.example, READ_RULE);
        }
        walk(child, at, null);
        continue;
      }
      if (key === "example") {
        scanData(child, at);
        continue;
      }
      if (key === "examples") {
        scanExamples(child, at);
        continue;
      }
      walk(child, at, key);
    }
  };

  walk(document, "#", null);
  return found;
};

const problems = [];
let checked = 0;

// The code below reads a singular `example` from a schema, a media type and a
// parameter. A named `examples` map is not read here: lint's media-type rule holds
// its entries, and `redocly.yaml` makes that rule an error.
const walk = (node, schemaFor, resolve, where, seen) => {
  if (node === null || typeof node !== "object") return;
  if (seen.has(node)) return;
  seen.add(node);
  for (const [key, child] of Object.entries(node)) {
    if (key === "example" || key === "examples") continue;
    walk(child, schemaFor, resolve, `${where}/${key}`, seen);
  }
};

for (const surface of ["api", "tiles"]) {
  const path = `openapi/${surface}.yaml`;
  const document = load(readFileSync(path, "utf8"));
  const resolve = makeResolver(document);

  // The positions that carry both a schema and an example, gathered by name
  // rather than by walking blindly: an `example` key deep inside another
  // example's data is data, and a blind walk reads it as a keyword.
  const sites = [];
  const collectSchema = (schema, where) => {
    if (schema === null || typeof schema !== "object") return;
    if ("example" in schema) sites.push({ value: schema.example, schema, where });
    for (const [name, property] of Object.entries(schema.properties ?? {})) {
      collectSchema(property, `${where}.${name}`);
    }
    if (schema.items !== undefined) collectSchema(schema.items, `${where}[]`);
    for (const key of ["allOf", "oneOf", "anyOf"]) {
      (schema[key] ?? []).forEach((member, index) => collectSchema(member, `${where}/${key}[${index}]`));
    }
  };

  for (const [name, schema] of Object.entries(document.components?.schemas ?? {})) {
    collectSchema(schema, `components.schemas.${name}`);
  }
  for (const [name, parameter] of Object.entries(document.components?.parameters ?? {})) {
    if ("example" in parameter && parameter.schema !== undefined) {
      sites.push({ value: parameter.example, schema: parameter.schema, where: `components.parameters.${name}` });
    }
  }
  for (const [route, item] of Object.entries(document.paths ?? {})) {
    const parameters = [
      ...(item.parameters ?? []).map((p) => [route, p]),
      ...["get", "put", "post", "patch", "delete"].flatMap((method) =>
        (item[method]?.parameters ?? []).map((p) => [`${route} ${method}`, p]),
      ),
    ];
    for (const [label, parameter] of parameters) {
      const resolved = resolve(parameter);
      if ("example" in resolved && resolved.schema !== undefined) {
        sites.push({ value: resolved.example, schema: resolved.schema, where: `${label} parameter ${resolved.name}` });
      }
    }
    for (const method of ["get", "put", "post", "patch", "delete"]) {
      const operation = item[method];
      if (operation === undefined) continue;
      const bodies = Object.entries(operation.requestBody?.content ?? {});
      for (const [media, body] of bodies) {
        if ("example" in body && body.schema !== undefined) {
          sites.push({ value: body.example, schema: body.schema, where: `${operation.operationId} request ${media}` });
        }
      }
      for (const [status, response] of Object.entries(operation.responses ?? {})) {
        const resolved = resolve(response);
        for (const [media, content] of Object.entries(resolved.content ?? {})) {
          if (media === "text/event-stream") continue;
          if ("example" in content && content.schema !== undefined) {
            sites.push({
              value: content.example,
              schema: content.schema,
              where: `${operation.operationId} ${status} ${media}`,
            });
          }
        }
      }
    }
  }

  // What Mountaya sends an endpoint: each entry of `webhooks` carries the example of the event
  // it describes, which is the payload a receiver's tests are written against, and the
  // headers it is delivered with.
  for (const [type, item] of Object.entries(document.webhooks ?? {})) {
    const operation = item.post;
    if (operation === undefined) continue;
    for (const parameter of (operation.parameters ?? []).map(resolve)) {
      if ("example" in parameter && parameter.schema !== undefined) {
        sites.push({ value: parameter.example, schema: parameter.schema, where: `webhooks.${type} parameter ${parameter.name}` });
      }
    }
    for (const [media, body] of Object.entries(operation.requestBody?.content ?? {})) {
      if ("example" in body && body.schema !== undefined) {
        sites.push({ value: body.example, schema: body.schema, where: `webhooks.${type} ${media}` });
      }
    }
  }

  for (const site of sites) {
    checked += 1;
    validate(site.value, site.schema, resolve, `${path}: ${site.where}`, problems);
  }

  problems.push(...tagProblems(document, path));
}

if (problems.length > 0) {
  console.error(`${problems.length} examples do not satisfy their own schema:\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    `\nAn example is the value a reader copies. One the schema would reject is worse than none: ` +
      `the document contradicts itself in the two places a reader looks first.`,
  );
  process.exit(1);
}
console.log(`Every example satisfies the schema it sits on: ${checked} examples across both bundles.`);
