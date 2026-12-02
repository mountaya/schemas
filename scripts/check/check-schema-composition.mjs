// Fails when a schema is written in a way OpenAPI 3.1 does not mean the way it
// reads. Everything below lints clean and bundles clean, and still misleads a
// generated client.
//
// Checked against the authored sources rather than the bundles: this is about
// how a schema is written, and the bundler rewrites some of it on the way out.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative, dirname } from "node:path";
import { load } from "js-yaml";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const SKIP_DIRS = new Set(["node_modules", ".git"]);
const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (entry.endsWith(".yaml")) out.push(path);
  }
  return out;
};

// The built bundles are generated, and a bundler may emit shapes an author
// should not write by hand.
const sources = walk(join(ROOT, "openapi")).filter(
  (path) => !/^openapi\/(api|tiles)\.yaml$/.test(relative(ROOT, path)),
);

// The extensions this contract is allowed to ship.
//
// Nothing else enforces this. A storage hint, a visibility marker, or a codegen
// hint for one vendor's tool would all lint clean and bundle clean, and would
// then be published: an extension is invisible to every OpenAPI rule because
// the specification's answer to an unknown `x-` key is to ignore it. An
// allow-list is the only thing that can notice.
//
// The same set holds for the authored tree and for the built documents: nothing
// authored here is stripped on the way into a bundle, so an extension written
// here is an extension published.
const EXTENSIONS = new Set([
  "x-pkey-scope",          // which publishable-key scope an operation needs
  "x-pkey-scope-includes", // which key scopes reach what another scope does
  "x-pkey-scope-needs",    // which key scopes a key must carry beside another one
  "x-idempotent",          // whether repeating the request can produce a second effect
  "x-sdk-namespace",       // where the method lives in a generated client
  "x-sdk-ignore",          // whether it gets a method at all
  "x-enum-varnames",       // the identifier a generator gives each enum member
  "x-enum-descriptions",   // the doc comment it gives each one
  "x-codeSamples",         // worked calls rendered beside an operation
  "x-max-bytes",           // the most bytes an uploaded part or an open map holds, which a client checks first
  "x-acting-user",         // whether the session token must, may or need not name the user an operation acts as
  "x-pending-invitee",     // whether a user whose invitation is still waiting may make it, beside the members
  "x-timeout-ms",          // the time budget an operation runs under, which a client's own timeout outlasts
  "x-task",                // the task, or the tasks, a write triggers, each defined in openapi/api/tasks.yaml
  "x-secret",              // a property holding a credential, whose value a generated type never prints
]);

// GraphQL has the same hole: an unknown directive is a schema that still builds.
const DIRECTIVES = new Set(["pkeyScope", "specifiedBy", "deprecated", "include", "skip", "oneOf"]);

const problems = [];

const collectExtensions = (node, into) => {
  if (node === null || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach((member) => collectExtensions(member, into));
  for (const [key, value] of Object.entries(node)) {
    if (key === "example" || key === "examples") continue;
    if (key.startsWith("x-")) into.add(key);
    collectExtensions(value, into);
  }
};

for (const path of sources) {
  const name = relative(ROOT, path);
  let document;
  try {
    document = load(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`${name}: ${error.message}`);
    process.exit(1);
  }

  const walkSchema = (node, where) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member) => walkSchema(member, where));

    // 1. `nullable`, which OpenAPI 3.0 understood and 3.1 does not.
    //
    // The worst kind of mistake: it is not rejected, it is ignored. A field
    // carrying it reads as "this may be null" to a human and validates as
    // "this may not be" to everything else. In 3.1 the way to say it is
    // `type: [T, "null"]`, or `oneOf: [$ref X, {type: "null"}]` where the type
    // comes from a reference.
    if (node.nullable !== undefined) {
      problems.push(
        `${name}: ${where} uses \`nullable\`, which OpenAPI 3.1 ignores. ` +
          `Write \`type: [T, "null"]\`, or \`oneOf: [$ref, {type: "null"}]\` for a reference`,
      );
    }

    // 2. Draft-4's boolean form of the exclusive bounds. 3.1 takes JSON Schema
    // 2020-12, where the keyword carries the bound itself. The boolean form is
    // a type error that only shows up once something validates against it.
    for (const keyword of ["exclusiveMinimum", "exclusiveMaximum"]) {
      if (typeof node[keyword] === "boolean") {
        problems.push(
          `${name}: ${where} gives \`${keyword}\` a boolean. 3.1 wants the bound itself, as a number`,
        );
      }
    }

    // 3. A `$ref` with sibling keys.
    //
    // Legal in 3.1, unlike 3.0, and it does what it reads. It is still refused
    // here because the generators are not all 3.1: a 3.0-era one drops the
    // siblings silently, so a property description written that way reaches no
    // SDK. A one-member `allOf` says the same thing and survives both.
    if (node.$ref !== undefined) {
      const siblings = Object.keys(node).filter((key) => key !== "$ref");
      if (siblings.length > 0) {
        problems.push(
          `${name}: ${where} puts ${siblings.map((key) => `\`${key}\``).join(", ")} beside a $ref. ` +
            `Wrap the $ref in a one-member allOf, which every generator reads`,
        );
      }
    }

    // Walked generically, so a schema nested in a path file (under responses,
    // content, parameters) is covered too. `example` and `examples` hold data,
    // whose keys are values: a payload with a field called `$ref` is not a
    // reference, and one called `nullable` is not a keyword.
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      walkSchema(value, node.properties === value ? where : `${where}.${key}`);
    }
  };

  walkSchema(document, "(root)");

  const extensions = new Set();
  collectExtensions(document, extensions);
  for (const extension of extensions) {
    if (!EXTENSIONS.has(extension)) {
      problems.push(`${name}: carries \`${extension}\`, which is not one of the extensions this contract ships`);
    }
  }
}

// 4. A property written as a bare `$ref` whose name is documented elsewhere.
//
// Rule 3 above catches a description written BESIDE a `$ref`. This catches the
// other half of the same defect, which is the half that leaves no trace: a
// property whose whole value is a `$ref` can carry no description at all, so
// the property arrives in every generated client with nothing said about it,
// however well documented the target is. The target says what the VALUES mean;
// only the property can say what the FIELD is.
//
// Not every bare `$ref` is wrong. Where the target's own description is the
// whole answer, a wrapper adds noise. The signal that one IS wrong is a sibling:
// if the same property name is documented on another schema, then a description
// belongs on this one too, and its absence is drift rather than a decision.
{
  const bare = [];
  const documented = new Map();
  const visit = (node, file) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member) => visit(member, file));
    if (node.properties !== null && typeof node.properties === "object" && !Array.isArray(node.properties)) {
      for (const [property, value] of Object.entries(node.properties)) {
        if (value === null || typeof value !== "object") continue;
        if (value.$ref !== undefined && Object.keys(value).length === 1) {
          bare.push({ property, file });
        } else if (typeof value.description === "string") {
          const composed =
            (Array.isArray(value.allOf) && value.allOf.length === 1 && value.allOf[0]?.$ref) ||
            (Array.isArray(value.oneOf) && value.oneOf.some((member) => member?.$ref));
          if (composed) {
            if (!documented.has(property)) documented.set(property, []);
            documented.get(property).push(file);
          }
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      visit(value, file);
    }
  };
  for (const path of sources) {
    const file = relative(ROOT, path);
    try {
      visit(load(readFileSync(path, "utf8")), file);
    } catch {
      // Already reported by the parse above.
    }
  }
  // `data` is exempt: it is the envelope's payload, whose meaning the envelope itself
  // states once for every operation, and which a response describes in its own
  // description rather than on the property.
  for (const { property, file } of bare) {
    if (property === "data") continue;
    const elsewhere = documented.get(property);
    if (elsewhere === undefined) continue;
    problems.push(
      `${file}: property \`${property}\` is a bare $ref, so it reaches every generated client ` +
        `with no description. The same property is documented on ${elsewhere[0]}` +
        (elsewhere.length > 1 ? ` and ${elsewhere.length - 1} other schema(s)` : "") +
        `, so wrap the $ref in a one-member allOf and say what the field is here too.`,
    );
  }
}

// Rule 5. A request body is closed, and a response is not.
//
// Every object a request body can carry declares the fields it takes, so the server
// refuses a field it does not declare with a 400 naming it rather than ignoring it:
// a misspelled field in a merge would otherwise write a new revision that changes
// nothing, and the caller would never learn why. So every object reachable from a
// request body carries `additionalProperties: false`, or is an open map by design,
// whose `additionalProperties` is `true` or a schema and which then bounds itself with
// `maxProperties` and `x-max-bytes`, since an open map is the one place a caller can
// otherwise send without limit.
//
// A schema reachable only from responses is the opposite case and stays open. A
// client generated from a closed response refuses an answer the moment the server
// adds a field, which would turn every additive change into a breaking one. A schema
// shared by a request and a response is closed for the request's sake: the field
// set it declares is then the whole of what either side sends.
{
  const read = (path) => load(readFileSync(path, "utf8"));
  const reachable = new Map(); // "file#pointer" -> node, every node reachable from a body
  const seen = new Set();
  const visit = (node, file, pointer) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member, index) => visit(member, file, `${pointer}/${index}`));
    if (typeof node.$ref === "string") {
      if (/^https?:/.test(node.$ref)) return;
      const [target, fragment] = node.$ref.split("#");
      const path = target ? join(dirname(file), target) : file;
      const key = `${path}#${fragment ?? ""}`;
      if (seen.has(key)) return;
      seen.add(key);
      let doc;
      try { doc = read(path); } catch { return; }
      if (fragment) doc = fragment.slice(1).split("/").reduce((into, k) => into?.[k], doc);
      return visit(doc, path, fragment ?? "");
    }
    reachable.set(`${file}#${pointer}`, node);
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples" || key === "description") continue;
      // `properties` is a map of names to schemas, and a schema may have a field that
      // is itself called `properties`: walk the map's values, never the map as a schema.
      if (key === "properties" && value !== null && typeof value === "object") {
        for (const [name, property] of Object.entries(value)) visit(property, file, `${pointer}/properties/${name}`);
        continue;
      }
      visit(value, file, `${pointer}/${key}`);
    }
  };
  for (const path of sources) {
    if (!/\/paths\//.test(path)) continue;
    let document;
    try { document = read(path); } catch { continue; }
    for (const method of ["post", "put", "patch", "delete"]) {
      for (const [type, media] of Object.entries(document?.[method]?.requestBody?.content ?? {})) {
        visit(media?.schema, path, `/${method}/requestBody/content/${type}/schema`);
      }
    }
  }
  const isObject = (node) =>
    node.type === "object" || (Array.isArray(node.type) && node.type.includes("object")) || node.properties !== undefined;
  for (const [where, node] of reachable) {
    if (!isObject(node)) continue;
    const name = relative(ROOT, where.split("#")[0]) + (where.split("#")[1] ? ` at ${where.split("#")[1]}` : "");
    const extra = node.additionalProperties;
    if (extra === false) continue;
    if (extra === true || (extra !== null && typeof extra === "object")) {
      if (node.maxProperties === undefined || node["x-max-bytes"] === undefined) {
        problems.push(
          `${name}: an open map a request body carries declares no ${node.maxProperties === undefined ? "`maxProperties`" : "`x-max-bytes`"}. ` +
            `An open map is the one place a caller can otherwise send without limit.`,
        );
      }
      continue;
    }
    problems.push(
      `${name}: an object a request body carries does not declare \`additionalProperties: false\`. A field ` +
        `it does not declare must be a 400 naming it, never silently dropped, so the schema says ` +
        `which fields it takes; an open map declares its \`additionalProperties\` schema and bounds it.`,
    );
  }
  // A closed schema no body reaches. The walk above parsed each file it followed, so
  // a node is matched by its content rather than by identity.
  const byFile = new Map();
  for (const [where, node] of reachable) {
    const file = where.split("#")[0];
    if (!byFile.has(file)) byFile.set(file, new Set());
    byFile.get(file).add(JSON.stringify(node));
  }
  for (const path of sources) {
    let document;
    try { document = read(path); } catch { continue; }
    const known = byFile.get(path) ?? new Set();
    const walk = (node, where) => {
      if (node === null || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach((member, index) => walk(member, `${where}[${index}]`));
      if (node.additionalProperties === false && !known.has(JSON.stringify(node))) {
        problems.push(
          `${relative(ROOT, path)}: \`additionalProperties: false\`${where === "" ? "" : ` at ${where}`} on a schema no ` +
            `request body reaches. It generates a strict model, so a client refuses the response the ` +
            `moment the server adds a field. A response stays open.`,
        );
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === "example" || key === "examples") continue;
        walk(value, `${where}.${key}`);
      }
    };
    walk(document, "");
  }
}

// Rule 6. A `default` the server would read as an instruction the caller never
// gave.
//
// The server validates every request against this contract before a handler runs,
// and the validator WRITES a property's `default` into a request that omitted it,
// before it checks `required`. Two places turn that into a defect nothing else
// sees.
//
// On a required property the `default` is never a default: an omission is filled
// in before the requirement is asked, so the 400 the schema promises never
// happens and the caller's silence is read as the default. For a switch like the
// one that turns session-token enforcement on, that is the switch turned off by
// a request that never mentioned it.
//
// In a request body that is not JSON the validator can insert the value and
// cannot write the body back, so the request that reaches the server is not the
// one that was validated. A form part's default is the server's to apply, and
// the description is where it is stated.
{
  const visit = (node, file, where, inForm) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member, index) => visit(member, file, `${where}[${index}]`, inForm));
    if (inForm && Object.prototype.hasOwnProperty.call(node, "default")) {
      problems.push(
        `${file}: a \`default\` at ${where} sits in a request body that is not JSON. The validator ` +
          `inserts it and cannot write the form back, so state the server's default in the ` +
          `description instead.`,
      );
    }
    const required = new Set(Array.isArray(node.required) ? node.required : []);
    for (const [name, property] of Object.entries(node.properties ?? {})) {
      if (required.has(name) && property !== null && typeof property === "object" &&
          Object.prototype.hasOwnProperty.call(property, "default")) {
        problems.push(
          `${file}: \`${name}\`${where === "" ? "" : ` at ${where}`} is required and carries a \`default\`. The validator fills ` +
            `the default in before it checks \`required\`, so an omission is read as the default ` +
            `rather than refused. Drop one of the two.`,
        );
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      const form = inForm || (where.endsWith(".requestBody.content") && key !== "application/json");
      visit(value, file, `${where}.${key}`, form);
    }
  };
  for (const path of sources) {
    try {
      visit(load(readFileSync(path, "utf8")), relative(ROOT, path), "", false);
    } catch {
      // Already reported by the parse above.
    }
  }
}

// Rule 7. A form part the validator cannot decode.
//
// A request body that is not JSON arrives as named parts, and the validator decodes
// each part by the `type` its property declares. A property that reaches its type
// only through a `$ref` or an `allOf` declares none of its own, so the part decodes
// to null and its enum or format refuses it: the request fails whatever it carried,
// and nothing that reads the schema sees why. Every property of such a body carries
// its own `type`, beside whatever it composes.
{
  const visit = (node, file, dir, where) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((member, index) => visit(member, file, dir, `${where}[${index}]`));
    if (where.endsWith(".requestBody.content")) {
      for (const [mediaType, media] of Object.entries(node)) {
        if (mediaType === "application/json") continue;
        let schema = media?.schema;
        if (typeof schema?.$ref === "string" && !schema.$ref.startsWith("#") && !/^https?:/.test(schema.$ref)) {
          try {
            schema = load(readFileSync(join(dir, schema.$ref), "utf8"));
          } catch {
            schema = undefined;
          }
        }
        for (const [name, property] of Object.entries(schema?.properties ?? {})) {
          if (property === null || typeof property !== "object") continue;
          if (typeof property.type === "string" || Array.isArray(property.type)) continue;
          problems.push(
            `${file}: the \`${name}\` part of the ${mediaType} body at ${where} declares no \`type\` of ` +
              `its own. The validator decodes a form part by its property's own \`type\`, so a part ` +
              `typed only through \`$ref\` or \`allOf\` decodes to null and is refused whatever it ` +
              `carried. Declare \`type\` beside the composition.`,
          );
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      visit(value, file, dir, `${where}.${key}`);
    }
  };
  for (const path of sources) {
    try {
      visit(load(readFileSync(path, "utf8")), relative(ROOT, path), dirname(path), "");
    } catch {
      // Already reported by the parse above.
    }
  }
}

// The built documents, where the extensions a decorator strips from the shared
// response components must not appear, and where `nullable` can arrive from
// somewhere the source scan cannot see. Those components are resolved over HTTP
// and inlined, so an upstream written against OpenAPI 3.0 would put a keyword
// into these documents that 3.1 ignores, and no amount of checking the authored
// tree would notice.
for (const bundle of ["openapi/api.yaml", "openapi/tiles.yaml"]) {
  const document = load(readFileSync(join(ROOT, bundle), "utf8"));

  const countNullable = (node) => {
    if (node === null || typeof node !== "object") return 0;
    if (Array.isArray(node)) return node.reduce((sum, member) => sum + countNullable(member), 0);
    let found = Object.prototype.hasOwnProperty.call(node, "nullable") ? 1 : 0;
    for (const [key, value] of Object.entries(node)) {
      if (key === "example" || key === "examples") continue;
      found += countNullable(value);
    }
    return found;
  };
  const stale = countNullable(document);
  if (stale > 0) {
    problems.push(
      `${bundle}: carries ${stale} \`nullable\` keyword${stale === 1 ? "" : "s"}, which OpenAPI 3.1 ignores. ` +
        `An inlined component is written against 3.0`,
    );
  }

  const extensions = new Set();
  collectExtensions(document, extensions);
  for (const extension of extensions) {
    if (!EXTENSIONS.has(extension)) {
      problems.push(`${bundle}: ships \`${extension}\`, which is not one of the extensions this contract ships`);
    }
  }
}

// GraphQL directives.
{
  const dir = join(ROOT, "graphql", "data");
  const sdl = readdirSync(dir)
    .filter((file) => file.endsWith(".graphqls"))
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n");
  for (const [, directive] of sdl.matchAll(/@([A-Za-z][A-Za-z0-9_]*)/g)) {
    if (!DIRECTIVES.has(directive)) {
      problems.push(`graphql/data: uses @${directive}, which is not one of the directives this contract ships`);
    }
  }
}

// --- every operation declares whether repeating it is safe ---------------
//
// `x-idempotent` is read by `sdk/SPEC.md`: an SDK repeats a 502, 503, 504 or a
// network failure only where the operation declares itself idempotent, and never
// infers it from the HTTP method. An operation that declares nothing therefore
// lands in whichever branch a given SDK's `undefined` happens to take, which is
// the one outcome the rule exists to prevent.
//
// Asked of EVERY operation, `false` included, for the reason `x-pkey-scope` is:
// an absent value is indistinguishable from an unanswered one, and only one of
// those is a bug. It is also the question most easily forgotten, because nothing
// about a missing extension fails to build, lint or bundle.
// --- every operation declares who it acts as and how long it may run ---------
//
// `x-acting-user` says what an operation asks of the user a session token names:
// `required`, `optional` or `none`. check:auth holds the value to the operation's
// scope; this asks only that it is there and is one of the three, on both bundles,
// because an SDK reads it to refuse locally a call a token minted without
// `user_id` cannot make, and an absent value would be read as `none`.
//
// `x-timeout-ms` is the budget an operation runs under before it is answered 504,
// which an SDK outlasts with its own per-attempt timeout. Every operation but a
// stream declares one, as an integer between one second and a minute; a stream runs
// under no budget, so declaring one would tell a client to drop a stream that is
// working.
const ACTING_USER = new Set(["required", "optional", "none"]);
for (const surface of ["api", "tiles"]) {
  const document = load(readFileSync(`openapi/${surface}.yaml`, "utf8"));
  for (const item of Object.values(document.paths ?? {})) {
    for (const operation of Object.values(item)) {
      if (operation === null || typeof operation !== "object" || !operation.operationId) continue;
      const where = `openapi/${surface}.yaml: ${operation.operationId}`;
      const acting = operation["x-acting-user"];
      if (!ACTING_USER.has(acting)) {
        problems.push(`${where}: x-acting-user is ${JSON.stringify(acting)}, not one of required, optional, none.`);
      }
      const stream = Object.values(operation.responses ?? {}).some(
        (response) => response?.content?.["text/event-stream"] !== undefined,
      );
      const budget = operation["x-timeout-ms"];
      if (stream && budget !== undefined) {
        problems.push(`${where}: answers a stream and declares x-timeout-ms. A stream runs under no budget.`);
      }
      if (!stream && !(Number.isInteger(budget) && budget >= 1000 && budget <= 60000)) {
        problems.push(
          `${where}: x-timeout-ms is ${JSON.stringify(budget)}. Every operation but a stream declares its ` +
            `budget as an integer number of milliseconds between 1000 and 60000.`,
        );
      }
    }
  }
}

for (const surface of ["api", "tiles"]) {
  const document = load(readFileSync(`openapi/${surface}.yaml`, "utf8"));
  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(item)) {
      if (operation === null || typeof operation !== "object" || !operation.operationId) continue;
      const declared = operation["x-idempotent"];
      const where = `openapi/${surface}.yaml: ${operation.operationId}`;
      if (declared === undefined) {
        problems.push(
          `${where}: declares no x-idempotent. Every operation answers it, including the ones ` +
            `that answer false: an SDK repeats a 502, 503, 504 or a dropped socket only where the ` +
            `operation says repeating is safe, and an absent value is not an answer. Decide it ` +
            `from what the OPERATION does rather than from ${method.toUpperCase()}: a POST that is ` +
            `a set-or-get rather than a create is true.`,
        );
        continue;
      }
      if (typeof declared !== "boolean") {
        problems.push(
          `${where}: x-idempotent is ${JSON.stringify(declared)}, which is not a boolean. It ` +
            `answers one question and has two answers.`,
        );
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} composition problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}
console.log("Schemas compose the way they read.");
