// Fails when a published operation is missing the documentation a generated
// client carries into someone's editor.
//
// `redocly lint`, under the rules redocly.yaml escalates, answers whether the
// document is well formed and carries the descriptions those rules ask for. This
// answers whether it is usable: a request body with no description generates a
// method whose input is unexplained, a schema property with no description is a
// field an editor has nothing to say about, and a 2xx described only as "OK"
// tells a reader nothing the status code did not already say. Each of those
// lints clean.
//
// Checked against the bundles rather than the sources, because the bundle is
// what SDK generation reads and what Redoc renders. Local $refs are resolved
// first: an operation that reaches its description through a component has one.
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

// A response component a surface's barrel registers is written here, with a
// description of its own, and counts as authored; one the shared documents supply
// carries only its status phrase.
const registeredResponses = (surface) =>
  new Set(Object.keys(load(readFileSync(`openapi/${surface}/index.yaml`, "utf8")).components?.responses ?? {}));

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

// A response that restates its status code. The status line already says this,
// so a description that repeats it is a description nobody wrote.
//
// Applied to EVERY status class rather than to 2xx alone. A 409 described as
// "Conflict" tells a reader nothing about WHICH conflict, and that is the one
// they have to branch on; the same is true of a 402 that says "Payment Required"
// and not what the organization lacks.
const EMPTY_RESPONSE_PROSE =
  /^(ok|created|accepted|no content|success(ful)?|bad request|unauthorized|payment required|forbidden|not found|method not allowed|conflict|payload too large|too many requests|internal server error|not implemented|bad gateway|service unavailable|gateway timeout)\.?$/i;

// The statuses that must be written HERE rather than reached by `$ref`.
//
// The shared components carry the status phrase and nothing else, and for a 401
// or a 500 that is the whole truth: the answer is the same on every operation,
// so one sentence in `info.description` serves all of them. It is not the whole
// truth for these. A 403 differs by which scope, role or grant was short; a 404
// differs by which of the resources in the path was not found; a 402 differs by
// what the organization lacks and which codes the operation can carry; a 409
// differs by what conflicted. Each of those is the thing a caller branches on,
// and none of them can be said in a component every operation shares.
//
// A `description` written beside a `$ref` is refused by check:composition and
// dropped by most generators, so the only way to say it is the long form: an
// explicit `description:` and a `content.schema.$ref`, or a response component a
// barrel registers and describes itself, as the 412 and the 409 of a write whose
// only conflict is its own `Idempotency-Key` are. That is what this asks for.
const MUST_BE_AUTHORED = new Set(["402", "403", "404", "409", "412"]);

// A 200 whose `data` is an array reports the window it served, or it is one of
// these, each of which is a set with a ceiling the caller does not control.
//
// The rule exists because the other kind, a listing that grows with use, is
// unbounded on the wire: a client reads the whole of it on every call and finds
// out at the worst moment. Adding a name here is a claim that the set cannot
// grow without bound, and it should be made with the resource in mind rather
// than to quiet the check.
const UNPAGED_LISTINGS = new Map([
  ["getActivities", "the built-in activity catalog, one entry per activity Mountaya supports"],
  ["getAiProviders", "the built-in AI provider catalog"],
  ["getBillingProducts", "the built-in product catalog, one entry per thing an organization can buy"],
  ["getOrganizationUsageData", "one entry per day that recorded usage, surface, resource kind, metric, status class and SDK version across the requested window, which spans at most 366 days, each series naming at most twelve version values of an SDK a day (its ten highest in the window, every lower one as `older`, and none)"],
  ["getOrganizationUsageTiles", "one entry per day that recorded usage, surface, resource kind, status class and SDK version across the requested window, which spans at most 366 days, each series naming at most twelve version values of an SDK a day (its ten highest in the window, every lower one as `older`, and none)"],
  ["getWebhookEventTypes", "the public webhook event types, the members of WebhookEventType, which the contract fixes"],
]);

// Whether a listing says how much of itself it just served.
//
// `data` an array and no `pagination` in the response metadata means a caller
// reads the whole set on every call and cannot tell a complete answer from a
// truncated one. Either the operation pages by `cursor` and `limit` and reports
// the page, or it is named in UNPAGED_LISTINGS with the reason its set has a
// ceiling.
const reportUnpagedListing = (where, operation, response, resolve, report) => {
  const media = response.content?.["application/json"];
  if (!media?.schema) return;
  const schema = resolve(media.schema);
  let dataIsArray = false;
  let reportsPagination = false;
  for (const part of schema.allOf ?? [schema]) {
    const resolvedPart = resolve(part);
    if (resolve(resolvedPart.properties?.data ?? {}).type === "array") dataIsArray = true;
    const extensions = resolve(resolvedPart.properties?.extensions ?? {});
    const metadata = resolve(extensions.properties?.metadata ?? {});
    if (metadata.properties?.pagination !== undefined) reportsPagination = true;
  }
  if (!dataIsArray || reportsPagination) return;
  if (UNPAGED_LISTINGS.has(operation.operationId)) return;
  report(
    where,
    `200 returns an array and reports no pagination, so a caller reads the whole set on ` +
      `every call and cannot tell a complete answer from a truncated one. Page it by cursor ` +
      `and limit and report the page at extensions.metadata.pagination, or name it in ` +
      `UNPAGED_LISTINGS in this script with the reason its set has a ceiling`,
  );
};

// Whether a reader of the rendered reference sees a filled-in payload for this
// response.
//
// The bar is deliberately not "the media type carries an `example`". These
// responses are an envelope composed with `allOf`, and the interesting part is
// `data`, whose schema is a component that usually carries its own example, and
// Redoc composes the sample from that, so requiring a second copy on the media
// type would mean maintaining the same object twice and letting the two drift.
//
// A response whose `data` is the empty schema passes: it is one of the writes
// that answers `data: null`, and there is nothing to show.
const rendersASample = (content, resolve) =>
  Object.values(content).some((media) => {
    if ("example" in media || "examples" in media) return true;
    if (media.schema === undefined) return false;

    const schema = resolve(media.schema);
    for (const part of schema.allOf ?? [schema]) {
      const data = resolve(part).properties?.data;
      if (data === undefined) continue;

      const resolved = resolve(data);
      // `data: null`, the writes that answer without a body. The empty schema
      // is what says so. It carries a description (a decorator documents the
      // envelope at bundle time), and prose is not a constraint, so
      // documentation keywords do not count towards "this schema says something
      // about the shape".
      const constraints = Object.keys(resolved).filter((key) => key !== "description" && key !== "title");
      if (constraints.length === 0) return true;
      // `data: {type: "null"}`, the same writes declaring the null they answer.
      if (resolved.type === "null") return true;
      if ("example" in resolved) return true;
      if (resolved.type === "array" && "example" in resolve(resolved.items ?? {})) return true;
      return false;
    }
    // No `data` at all: the operation reports through `extensions` alone, and
    // the envelope component supplies the sample.
    return true;
  });

// Whether a reader sees a filled-in body for this request.
//
// Deliberately not `rendersASample`: that one looks through the response
// envelope for `data`, and a request body has no envelope: the schema IS the
// payload. So the sample is either on the media type or on the schema the body
// resolves to.
const rendersARequestSample = (content, resolve) =>
  Object.values(content).some((media) => {
    if ("example" in media || "examples" in media) return true;
    if (media.schema === undefined) return false;
    return "example" in resolve(media.schema);
  });

const problems = [];

for (const path of ["openapi/api.yaml", "openapi/tiles.yaml"]) {
  const document = load(readFileSync(path, "utf8"));

  // A component name is a type name in every generated SDK. The shared envelope
  // components arrive keyed by status code, and a decorator renames them at
  // bundle time; this is what notices a status the renaming misses, because a
  // component called `400` lints clean and bundles.
  //
  // Both buckets are checked, and the second one is the easier to forget: a
  // response component is as much a generated type name as a schema is, and a
  // bucket nobody asks about is where a component called `400` reaches a client
  // under that name.
  for (const bucket of ["schemas", "responses"]) {
    for (const name of Object.keys(document.components?.[bucket] ?? {})) {
      if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name)) {
        problems.push(`${path}: component ${bucket === "schemas" ? "schema" : "response"} "${name}" is not a usable type name`);
      }
    }
  }

  // A `$ref` that resolves to nothing returns `{}` rather than throwing. A
  // dangling local pointer is a real defect, being what a half-finished rename
  // of a shared component looks like, but it should be reported by the checks
  // below as missing documentation, not crash the run with a TypeError that
  // says nothing about which operation is broken.
  const resolve = (node, depth = 0) => {
    while (node !== null && typeof node === "object" && "$ref" in node && node.$ref.startsWith("#/") && depth < 10) {
      const target = node.$ref.slice(2).split("/").reduce((into, key) => (into === undefined || into === null ? undefined : into[key]), document);
      if (target === undefined) {
        problems.push(`${path}: $ref "${node.$ref}" resolves to nothing`);
        return {};
      }
      node = target;
      depth += 1;
    }
    return node ?? {};
  };

  const report = (where, what) => problems.push(`${path}: ${where}: ${what}`);

  // Whether a response is one this repository can write prose for.
  //
  // The shared envelope responses arrive from helix.go and bundle into
  // `#/components/responses/*`, so an operation reaches them by `$ref` and the
  // only description they have is the status phrase their own repository gives
  // them. There is nowhere in these sources to say more, and the error
  // vocabulary is documented once and centrally in `info.description` instead.
  // A response spelled out INLINE in a path file is the opposite case: someone
  // here chose to write it, which means someone here can say what it means.
  const local = registeredResponses(path.includes("tiles") ? "tiles" : "api");
  const authoredHere = (response) => {
    if (!(response !== null && typeof response === "object" && "$ref" in response)) return true;
    return response.$ref.startsWith("#/components/responses/") && local.has(response.$ref.split("/").pop());
  };


  // Every property of every published schema carries a description.
  //
  // The operation-level checks below cover the arguments of a generated method;
  // this covers the fields of the object it returns, which is where a reader
  // spends most of their time. A property reaches a description through `$ref`
  // or a composition keyword as well as by carrying one directly, so those
  // count.
  //
  // The walk steps through schema positions by name rather than recursing over
  // every object, because two things break a blind walk: `example` holds data,
  // whose keys are values and not properties, and a schema may have a property
  // literally called `properties` (`WaypointCreateParams` does), which a blind
  // walk reads as the keyword and then reports `type` and `maxItems` as
  // undocumented fields.
  // `$ref` and `allOf` count on their own: both name exactly one component, and
  // that component's description is the field's, which is why a bare `$ref` to a
  // well-described enum reads fine in an editor.
  //
  // `oneOf` and `anyOf` do NOT. They name a CHOICE between several shapes, and no
  // single member's description explains the choice. The common case here is the
  // nullable wrapper, `oneOf: [$ref, {type: "null"}]`, where the member's
  // description says what the type is and nothing says when the field is null.
  // So a branch has to carry its own description alongside.
  const describes = (definition) =>
    definition !== null &&
    typeof definition === "object" &&
    (definition.description !== undefined ||
      definition.$ref !== undefined ||
      definition.allOf !== undefined);

  const walkSchema = (schema, where, depth = 0) => {
    if (schema === null || typeof schema !== "object" || Array.isArray(schema) || depth > 12) return;

    if (schema.properties !== null && typeof schema.properties === "object") {
      for (const [property, definition] of Object.entries(schema.properties)) {
        if (!describes(definition)) problems.push(`${path}: ${where}.${property} has no description`);
        walkSchema(definition, `${where}.${property}`, depth + 1);
      }
    }
    walkSchema(schema.items, `${where}[]`, depth + 1);
    if (typeof schema.additionalProperties === "object") {
      walkSchema(schema.additionalProperties, `${where}{}`, depth + 1);
    }
    for (const keyword of ["allOf", "oneOf", "anyOf"]) {
      for (const [index, member] of (schema[keyword] ?? []).entries()) {
        walkSchema(member, `${where}/${keyword}[${index}]`, depth + 1);
      }
    }
  };


  // No component is exempt, the shared envelope components included. Their
  // property descriptions arrive from another repository, so there is nowhere in
  // these sources to write one: a decorator annotates them once they have been
  // inlined. They are the most-read shapes in the contract, so they are held to
  // the same floor as everything else.
  for (const [name, schema] of Object.entries(document.components?.schemas ?? {})) {
    // The schema itself, not only its properties. A component is a public type in
    // every generated SDK, and one without a description arrives in an editor as
    // a name and nothing else. The envelope components are no exception: each is
    // a shape every operation returns.
    if (!schema.description && schema.$ref === undefined) {
      problems.push(`${path}: schema ${name} has no description`);
    }
    walkSchema(schema, name);
  }

  const operationIds = new Map();

  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;

      const where = `${operation.operationId ?? `${method.toUpperCase()} ${route}`}`;

      // Every operation shows a worked call, in both languages the reference
      // renders. A description says what an operation does; a sample says what
      // to type, which is what a reader reaches for first and the only part
      // they can paste. Nothing else asks, because a missing sample renders as
      // an operation with one less panel rather than as anything wrong.
      //
      // Both languages, because the pair is the point: curl shows the wire and
      // js shows what a client does with `data`, and an operation with only one
      // of them is the one a reader has to translate.
      const samples = operation["x-codeSamples"] ?? [];
      if (samples.length === 0) {
        report(where, "carries no x-codeSamples. Every operation shows a worked call.");
      } else {
        for (const lang of ["curl", "js"]) {
          const sample = samples.find((entry) => entry.lang === lang);
          if (sample === undefined) {
            report(where, `has no "${lang}" code sample. Every operation carries curl and js.`);
          } else if (!sample.label || !sample.source) {
            report(where, `its "${lang}" code sample has no ${sample.label ? "source" : "label"}`);
          }
        }
      }

      // An operationId is the method name in every generated SDK, and the
      // README promises it is frozen from 1.0. An operation without one is
      // named by whatever each generator invents from its path. `redocly lint`
      // asks that one exists and is unique; this asks the same beside the rest of
      // an operation's documentation, and also that it is lowerCamelCase, the
      // form every operationId in this contract takes.
      if (!operation.operationId) {
        report(where, "no operationId");
      } else {
        if (!/^[a-z][A-Za-z0-9]*$/.test(operation.operationId)) {
          report(where, `operationId "${operation.operationId}" is not lowerCamelCase`);
        }
        if (operationIds.has(operation.operationId)) {
          report(where, `operationId "${operation.operationId}" is already used by ${operationIds.get(operation.operationId)}`);
        }
        operationIds.set(operation.operationId, `${method.toUpperCase()} ${route}`);
      }

      if (!operation.summary) report(where, "no summary");
      if (!operation.description) report(where, "no description");
      if (!operation.tags?.length) report(where, "no tag");

      for (const parameter of [...(operation.parameters ?? []), ...(item.parameters ?? [])]) {
        const resolved = resolve(parameter);
        if (!resolved.description) report(where, `parameter \`${resolved.name}\` has no description`);
      }

      if (operation.requestBody !== undefined) {
        const body = resolve(operation.requestBody);
        if (!body.description) report(where, "request body has no description");

        // A described body still leaves a caller guessing at the shape they have
        // to construct, which is the hardest half. Same bar as a 2xx: the sample
        // may come from the media type or from the schema the body resolves to.
        const bodyContent = body.content ?? {};
        if (Object.keys(bodyContent).length > 0 && !rendersARequestSample(bodyContent, resolve)) {
          report(where, "request body renders no sample payload");
        }
      }

      for (const [status, response] of Object.entries(operation.responses ?? {})) {
        const resolved = resolve(response);
        if (!resolved.description) {
          report(where, `${status} has no description`);
        } else if (authoredHere(response) && EMPTY_RESPONSE_PROSE.test(resolved.description.trim())) {
          report(where, `${status} is described only as "${resolved.description.trim()}"`);
        }
        if (MUST_BE_AUTHORED.has(status) && !authoredHere(response)) {
          report(
            where,
            `${status} is a bare $ref to the shared response, so it reaches a client as its ` +
              `status phrase. Write it out: an explicit description: beside a ` +
              `content.schema.$ref, the form that carries both through every generator`,
          );
        }
        if (!status.startsWith("2")) continue;
        const content = resolved.content ?? {};
        if (Object.keys(content).length > 0 && !rendersASample(content, resolve)) {
          report(where, `${status} renders no sample payload`);
        }
        if (status === "200") reportUnpagedListing(where, operation, resolved, resolve, report);

        // A stream is the hardest thing on this surface to integrate against and
        // the easiest to under-document: the schema describes one frame, or the
        // text, and neither tells a reader how the frames are delimited or what
        // arrives first. Only an example shows that, so it is required here even
        // though the generic rule above would accept a schema-composed sample.
        if (content["text/event-stream"] !== undefined) {
          const stream = content["text/event-stream"];
          if (!("example" in stream) && !("examples" in stream)) {
            report(where, `${status} is a text/event-stream with no example. Show the frames a client will read.`);
          }
        }
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} documentation gaps:\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log("Every operation carries the documentation a client needs.");
