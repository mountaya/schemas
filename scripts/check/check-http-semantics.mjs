// Fails when an operation uses HTTP in a way the contract's conventions do not.
//
// Every rule here is one a document can break and still bundle, lint and pass every
// other gate: a PUT is valid OpenAPI, a 201 without `Location` is a valid response, and
// a write that forgets `If-Match` is a write with one parameter fewer. They are the
// rules the API introduction states once for every operation, and an operation that
// breaks one makes that introduction false for it without a word.
//
// Checked against the bundles, after the decorators have run, because the response
// headers every answer carries are declared there rather than in the sources.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { load } from "js-yaml";

// Which keyed answers a repeat of the key can be given, read from the decorator that
// declares `Idempotent-Replayed` on them, so the rule has one home.
const { REPLAYABLE, STORED_413, NOT_A_REPLAY } = createRequire(import.meta.url)("../redocly/declare-common-headers.cjs");

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const WRITES = new Set(["post", "put", "patch", "delete"]);

// The only operations that answer 202: each starts work that goes on after the
// answer, an agent run, and the two inputs to a run already going, and the deliveries
// of a resend, a test or a redelivery, which run on the delivery schedule.
const ACCEPTED = new Set(["postAgentRun", "postAgentRunInput", "postAgentRunFeedback", "postOrganizationWebhookDelivery"]);

// The writes that take no `Idempotency-Key`, and why each can. Every one of them is
// `x-idempotent: true`, which this gate asks of each: a write a repeat can make twice
// is exactly the write a key exists for.
const NO_IDEMPOTENCY_KEY = new Map([
  ["postSession",
    "a repeat is answered from the session the key and user already hold for as long as it " +
      "lasts, and it is authenticated by a secret key rather than the publishable key an " +
      "idempotency key is scoped to"],
  ["postOrganizationLookup",
    "a read sent as a POST because its subject is a key, which travels in the body rather " +
      "than in a URL; it writes nothing and takes no credential to scope a key to"],
  ["postItineraryCollab",
    "a collaboration signal states where its sender is rather than adding to anything, so a " +
      "repeat restates it, and signals are sent too often for an answer to be worth keeping"],
  ["postZoneCollab",
    "a collaboration signal states where its sender is rather than adding to anything, so a " +
      "repeat restates it, and signals are sent too often for an answer to be worth keeping"],
]);

// The metadata the 409 of every keyed write admits: the first answer a write was given,
// on the refusal coded IDEMPOTENCY_ANSWER_UNAVAILABLE that repeating its key gets when that
// answer cannot be replayed: it was too large to keep whole, a 5xx after the write was made, or it
// carried a credential shown only once.
const IDEMPOTENT_ANSWER = "ResponseMetadataIdempotentAnswer";

// The operations that can meet a ceiling, each with the ceilings it meets as `LimitKey`
// names them. A ceiling is a count of something the organization or the person holds,
// lifted when something is freed or the agreement changes and never by waiting, so its
// refusal is a 429 coded LIMIT_REACHED that sends no `Retry-After`. Each of these answers
// its 429 with `TooManyRequestsOrLimitReached`, whose `Retry-After` is declared and not
// required, present on a limit counted over a window and absent on a ceiling, and whose
// `extensions.metadata` admits `ResponseMetadataLimitReached`; and each names its
// ceilings in its own text. Every other 429 refuses only a limit counted over a window,
// which always says when it lifts, so its `Retry-After` is required, and no answer but one
// of these 429s admits the ceiling's metadata: an operation that starts meeting a
// ceiling, or a ceiling answered with another status, fails until it is written here.
const CEILINGS = new Map([
  ["postItinerary", ["personal-itineraries"]],
  ["postItineraryImport", ["personal-itineraries"]],
  ["postItineraryPreview", ["personal-itineraries"]],
  ["postItineraryDuplicate", ["personal-itineraries"]],
  ["postItineraryPublication", ["published-itineraries"]],
  ["postZonePublication", ["published-zones"]],
  ["postOrganizationInvitation", ["seats", "pending-invitations"]],
  ["postOrganizationWebhookEndpoint", ["webhook-endpoints"]],
  ["patchOrganizationSettings", ["allowed-domains"]],
]);
const LIMIT_REACHED = "ResponseMetadataLimitReached";

// The operations CEILINGS names that were found answering a 429, so an entry left behind
// by a renamed operation fails the gate.
const meetsCeiling = new Set();

// The keyed creates whose repeat names what they made even after a 5xx answered once it
// was made, each with the path its `Location` names. The API notes that path before the
// write, so the `409` coded IDEMPOTENCY_ANSWER_UNAVAILABLE carries it at
// `extensions.metadata.location` whatever the first answer was, where any other create
// names one only from a `201` it kept. Each of these says so in its own text, naming the
// path, and no other operation's text speaks of that `location`: a create added here
// without the words, or the words written on a create the API does not note, fail alike.
const NAMES_WHAT_IT_MADE = new Map([
  ["postOrganization", "/v1/organizations/{organization_id}"],
  ["postOrganizationInvitation", "/v1/organizations/{organization_id}/invitations/{invitation_id}"],
  ["postOrganizationPublishableKey", "/v1/organizations/{organization_id}/publishable-keys/{key_id}"],
  ["postItinerary", "/v1/itineraries/{itinerary_id}"],
  ["postItineraryDuplicate", "/v1/itineraries/{itinerary_id}"],
  ["postItineraryImport", "/v1/itineraries/{itinerary_id}"],
  ["postZone", "/v1/zones/{zone_id}"],
  ["postCollection", "/v1/collections/{collection_id}"],
  ["postOrganizationWebhookEndpoint", "/v1/organizations/{organization_id}/webhook-endpoints/{webhook_endpoint_id}"],
]);

// The operations NAMES_WHAT_IT_MADE names that were found, so an entry left behind by a
// renamed operation fails the gate.
const namesWhatItMade = new Set();

// An operation's own words: its description and those its responses write inline. A
// shared response, `IdempotencyKeyInUse` among them, is a `$ref` in the bundle and speaks
// for every operation alike, so it is not read as this one's.
const ownText = (operation) =>
  [operation.description ?? "", ...Object.values(operation.responses ?? {}).map((response) => response.description ?? "")].join("\n");

// The verbs a POST may end in when it is an action rather than a create, each with
// what it does. Anything else after the last path parameter is a noun, and is in
// RESOURCE_SEGMENTS.
const ACTION_SEGMENTS = new Map([
  ["merge", "joins a segment with the one after it"],
  ["split", "cuts a segment in two at a point"],
  ["convert", "re-derives a segment's geometry by the other way of drawing it"],
  ["rotate", "replaces a share link's token"],
  ["duplicate", "copies an itinerary"],
  ["import", "creates an itinerary from an uploaded file"],
  ["preview", "reads an uploaded file without saving anything"],
  ["lookup", "resolves an organization from a publishable key carried in the body"],
  ["provision", "opens the organization's billing account"],
  ["setup", "starts the confirmation of a new payment method"],
  ["set-default", "makes a payment method the one the organization is charged on"],
  ["accept", "answers an invitation by joining the organization"],
]);

// The nouns a POST may end in: a collection it creates in, or a state it sets.
const RESOURCE_SEGMENTS = new Map([
  ["sessions", "the session tokens a secret key mints"],
  ["itineraries", "a collection of itineraries, or the itineraries a collection holds"],
  ["zones", "a collection of zones, or the zones a collection holds"],
  ["collections", "a collection of collections"],
  ["segments", "an itinerary's segments"],
  ["segment-groups", "an itinerary's segment groups"],
  ["waypoints", "an itinerary's waypoints"],
  ["organizations", "a collection of organizations"],
  ["invitations", "an organization's invitations"],
  ["publishable-keys", "an organization's publishable keys"],
  ["payment-methods", "an organization's payment methods"],
  ["runs", "the agent runs"],
  ["input", "the inputs an agent run accepts"],
  ["feedback", "the ratings an agent run accepts"],
  ["collab", "the signals a collaboration session accepts"],
  ["publication", "an itinerary's or a zone's published state"],
  ["share-link", "a resource's share link"],
  ["subscription", "the organization's Data API subscription"],
  ["ai-provider-config", "the organization's AI provider configuration"],
  ["webhook-endpoints", "an organization's webhook endpoints"],
  ["webhook-deliveries", "the deliveries of an organization's webhook events, which a resend, a test and a redelivery add to"],
]);

// The resources whose reads carry `etag`, and the writes a condition applies to.
const ETAG_RESOURCES = new Set([
  "Itinerary", "ItineraryWithDetails", "Zone", "Collection", "Organization",
  "OrganizationSettings", "PublishableKey", "AiProviderConfig", "WebhookEndpoint",
  "WebhookEndpointWithSecret",
]);
const CONDITIONAL_RESOURCE_ROUTES = [
  /^\/v1\/itineraries\/\{itinerary_id\}$/,
  /^\/v1\/zones\/\{zone_id\}$/,
  /^\/v1\/collections\/\{collection_id\}$/,
  /^\/v1\/organizations\/\{organization_id\}$/,
  /^\/v1\/organizations\/\{organization_id\}\/settings$/,
  /^\/v1\/organizations\/\{organization_id\}\/publishable-keys\/\{key_id\}$/,
  /^\/v1\/organizations\/\{organization_id\}\/ai-provider-config$/,
  /^\/v1\/organizations\/\{organization_id\}\/webhook-endpoints\/\{webhook_endpoint_id\}$/,
];
const CONDITIONAL_WRITE_ROUTES = [
  /^\/v1\/itineraries\/\{itinerary_id\}\/(segments|segment-groups|waypoints|publication)(\/.*)?$/,
  /^\/v1\/zones\/\{zone_id\}\/publication$/,
  /^\/v1\/collections\/\{collection_id\}\/(itineraries|zones)(\/.*)?$/,
];
const conditional = (route, method) =>
  ((method === "patch" || method === "delete") && CONDITIONAL_RESOURCE_ROUTES.some((p) => p.test(route))) ||
  (WRITES.has(method) && CONDITIONAL_WRITE_ROUTES.some((p) => p.test(route)));

const FORBIDDEN_QUERY = new Set(["offset", "page", "page_size", "per_page"]);
const SORT_KEY = /^-?[a-z_]+$/;

const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`);

// The operations STORED_413 names that were found keyed, answering a 413 marked as a
// replay, so an entry left behind by a renamed or rewritten operation fails the gate.
const stores413 = new Set();

const resolverFor = (document) => (node) => {
  let current = node;
  for (let hops = 0; hops < 10 && typeof current?.$ref === "string" && current.$ref.startsWith("#/"); hops += 1) {
    current = current.$ref
      .slice(2)
      .split("/")
      .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((into, segment) => into?.[segment], document);
  }
  return current ?? {};
};

const refName = (node) => (typeof node?.$ref === "string" ? node.$ref.split("/").pop() : undefined);

// The schema a 2xx's `data` is, as a component name, "null", "array", or undefined.
const dataOf = (resolve, response) => {
  const schema = resolve(response?.content?.["application/json"]?.schema);
  for (const part of schema.allOf ?? [schema]) {
    const data = resolve(part)?.properties?.data;
    if (data === undefined) continue;
    const raw = part.properties?.data ?? data;
    const named = refName(raw) ?? refName(raw.allOf?.[0]);
    if (named !== undefined) return { kind: named, schema: raw };
    if (raw.type === "null") return { kind: "null", schema: raw };
    if (raw.type === "array") return { kind: "array", schema: raw };
    if (Array.isArray(raw.oneOf)) {
      const names = raw.oneOf.map((member) => refName(member) ?? member.type);
      return { kind: names.filter((name) => name !== "null")[0] ?? "null", schema: raw, nullable: names.includes("null") };
    }
    return { kind: "inline", schema: raw };
  }
  return undefined;
};

// Whether a response's `extensions.metadata` is, or may be, the named component: the
// `$ref` itself, or one member of a `oneOf` there, in any part of an `allOf`.
const admitsMetadata = (resolve, response, component) => {
  const schema = resolve(response?.content?.["application/json"]?.schema);
  return (schema.allOf ?? [schema]).some((part) => {
    const metadata = resolve(resolve(part)?.properties?.extensions)?.properties?.metadata;
    if (metadata === undefined) return false;
    return refName(metadata) === component || (metadata.oneOf ?? []).some((member) => refName(member) === component);
  });
};

for (const surface of ["api", "tiles"]) {
  const bundle = `openapi/${surface}.yaml`;
  const document = load(readFileSync(bundle, "utf8"));
  const resolve = resolverFor(document);

  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;
      const id = operation.operationId ?? `${method.toUpperCase()} ${route}`;
      const where = `${bundle}: ${id}`;
      const responses = operation.responses ?? {};
      const parameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])].map(resolve);
      const named = (name, place) => parameters.find((p) => p.name === name && p.in === place);
      const stream = Object.values(responses).some((r) => resolve(r).content?.["text/event-stream"] !== undefined);

      // Verbs and bodies.
      if (method === "put") report(where, "is a PUT. This contract takes GET, POST, PATCH and DELETE: a partial change is a PATCH, and a state is a sub-resource a POST sets and a DELETE removes.");
      if ((method === "get" || method === "delete") && operation.requestBody !== undefined) {
        report(where, `is a ${method.toUpperCase()} with a request body, which an intermediary may drop.`);
      }

      // Statuses.
      for (const [status, response] of Object.entries(responses)) {
        const resolved = resolve(response);
        const headers = Object.fromEntries(Object.entries(resolved.headers ?? {}).map(([name, header]) => [name, resolve(header)]));
        if (status === "201") {
          if (method !== "post") report(where, "answers 201 on a method that creates nothing; 201 is a POST's answer to a creation.");
          if (headers["Location"] === undefined) report(where, "answers 201 without a `Location` header naming what it created.");
        } else if (headers["Location"] !== undefined) {
          report(where, `declares \`Location\` on its ${status}; only a 201 names what it created.`);
        }
        if (status === "202" && !ACCEPTED.has(operation.operationId)) {
          report(where, "answers 202, which only the agent operations that start work going on after the answer may.");
        }
        if (status === "304" && WRITES.has(method)) report(where, "declares a 304 on a write.");
        const ceilings = status === "429" ? CEILINGS.get(operation.operationId) : undefined;
        if (status === "429") {
          const retry = headers["Retry-After"];
          if (ceilings === undefined) {
            if (retry === undefined || retry.required !== true) {
              report(where, "declares a 429 without a required `Retry-After`. Every refusal for a limit counted over a window says when the limit lifts.");
            }
          } else {
            meetsCeiling.add(operation.operationId);
            if (retry === undefined) {
              report(where, "meets a ceiling and its 429 declares no `Retry-After`, which a limit counted over a window still sends.");
            } else if (retry.required === true) {
              report(where, "meets a ceiling and its 429 requires `Retry-After`, which a ceiling, lifted by no wait, never sends.");
            }
            if (!admitsMetadata(resolve, resolved, LIMIT_REACHED)) {
              report(where, `meets a ceiling and its 429 does not admit \`${LIMIT_REACHED}\` at \`extensions.metadata\`, which names the ceiling its refusal met.`);
            }
            const text = ownText(operation);
            for (const key of ceilings) {
              if (!text.includes(`\`${key}\``)) report(where, `meets the ceiling \`${key}\`, which its own text does not name.`);
            }
          }
          if (surface === "tiles" && (headers["RateLimit"] === undefined || headers["RateLimit-Policy"] === undefined)) {
            report(where, "declares a 429 without `RateLimit` and `RateLimit-Policy`, which the Tile API sends on every answer under a key.");
          }
        }
        if (ceilings === undefined && admitsMetadata(resolve, resolved, LIMIT_REACHED)) {
          report(where, `its ${status} admits \`${LIMIT_REACHED}\`. A ceiling is refused with a 429, by an operation CEILINGS names.`);
        }
        if (status === "405" && headers["Allow"] === undefined) report(where, "declares a 405 without `Allow`.");
        if (status === "401" && headers["WWW-Authenticate"] === undefined) report(where, "declares a 401 without `WWW-Authenticate`.");
        if (headers["X-Request-Id"] === undefined) report(where, `its ${status} declares no \`X-Request-Id\`, which every answer carries.`);
        if (surface === "tiles" && status === "200" && (headers["RateLimit"] === undefined || headers["RateLimit-Policy"] === undefined)) {
          report(where, "its 200 declares no `RateLimit` and `RateLimit-Policy`, which the Tile API sends on every answer under a key.");
        }
      }
      if (method === "delete") {
        if (responses["200"] === undefined) report(where, "is a DELETE that does not answer 200. A removal answers 200, `data` null or the resource the removal changed.");
        if (responses["404"] === undefined) report(where, "is a DELETE that declares no 404 for an identifier that names nothing.");
      }

      // Success bodies: typed null, one shape per operation, ETag.
      const successes = Object.entries(responses).filter(([status]) => status.startsWith("2"));
      const shapes = new Set();
      for (const [status, response] of successes) {
        const resolved = resolve(response);
        const json = resolved.content?.["application/json"];
        if (json === undefined) continue;
        // A route a map renderer fetches on its own (x-sdk-ignore) answers its JSON document as
        // it is, outside the envelope, because the renderer reads it as it arrives.
        if (operation["x-sdk-ignore"] === true) continue;
        const data = dataOf(resolve, resolved);
        if (data === undefined) {
          report(where, `its ${status} declares no \`data\`. A write that answers no payload declares \`data: {type: "null"}\`.`);
          continue;
        }
        shapes.add(JSON.stringify(data.kind === "inline" ? data.schema : data.kind));
        const etag = resolve(resolved.headers?.["ETag"]);
        if (ETAG_RESOURCES.has(data.kind)) {
          if (resolved.headers?.["ETag"] === undefined) report(where, `its ${status} answers ${data.kind} and declares no \`ETag\`.`);
        } else if (Object.keys(etag).length > 0) {
          report(where, `its ${status} declares \`ETag\` and answers no resource that carries one.`);
        }
      }
      if (shapes.size > 1) report(where, "answers two success statuses with two different bodies; a client reads one shape whichever it gets.");

      // Request headers.
      const ifMatch = named("If-Match", "header");
      const key = named("Idempotency-Key", "header");
      for (const header of [ifMatch, key]) {
        if (header?.required === true) report(where, `requires \`${header.name}\`; it is an option a client takes, never a condition of the call.`);
      }

      // `Idempotent-Replayed` is declared on exactly the answers the key stores and a
      // repeat of it is given again: never on an operation that takes no key, never on
      // the key's own refusal of a request still running, and on a 413 only where the
      // operation answers one after reading the body.
      for (const [status, response] of Object.entries(responses)) {
        const declares = resolve(response).headers?.["Idempotent-Replayed"] !== undefined;
        const stores = key !== undefined && REPLAYABLE(status, operation.operationId) && !NOT_A_REPLAY.has(refName(response));
        if (declares && !stores) {
          const keeper = key === undefined ? "an operation taking no key never stores" : "its key never stores";
          report(where, `its ${status} declares \`Idempotent-Replayed\`, an answer ${keeper}.`);
        }
        if (!declares && stores) {
          report(where, `its ${status} does not declare \`Idempotent-Replayed\`, though its key stores that answer and gives it to a repeat.`);
        }
        if (declares && stores && status === "413") stores413.add(operation.operationId);
      }
      if (WRITES.has(method)) {
        if (key === undefined && !NO_IDEMPOTENCY_KEY.has(operation.operationId)) {
          report(where, "is a write that takes no `Idempotency-Key`.");
        }
        if (key !== undefined && NO_IDEMPOTENCY_KEY.has(operation.operationId)) {
          report(where, `takes \`Idempotency-Key\` and is exempted from it in NO_IDEMPOTENCY_KEY. Drop one of the two.`);
        }
        if (NO_IDEMPOTENCY_KEY.has(operation.operationId) && operation["x-idempotent"] !== true) {
          report(where, "takes no `Idempotency-Key` and is not `x-idempotent: true`, so a retry of it can make the write twice.");
        }
        const conflict = resolve(responses["409"]);
        const waits = resolve(conflict.headers?.["Retry-After"]);
        if (key !== undefined) {
          // The key's own two refusals: one still running, which says when to come back,
          // and one whose first answer cannot be replayed, which names that answer.
          if (responses["409"] === undefined) {
            report(where, "takes `Idempotency-Key` and declares no 409 for a key whose first request is still running.");
          } else {
            if (Object.keys(waits).length === 0) {
              report(where, "takes `Idempotency-Key` and its 409 declares no `Retry-After` for a key whose first request is still running.");
            }
            if (!admitsMetadata(resolve, conflict, IDEMPOTENT_ANSWER)) {
              report(where, `takes \`Idempotency-Key\` and its 409 does not admit \`${IDEMPOTENT_ANSWER}\` at \`extensions.metadata\`, the answer a repeat of the key is told of when it cannot be replayed.`);
            }
          }
        } else if (Object.keys(waits).length > 0) {
          report(where, "takes no `Idempotency-Key` and its 409 declares `Retry-After`, which only a key still in use names.");
        }
      } else if (key !== undefined || ifMatch !== undefined) {
        report(where, `takes \`${key ? "Idempotency-Key" : "If-Match"}\` on a ${method.toUpperCase()}, which changes nothing to repeat or condition.`);
      }

      // What a repeat of a create names after a 5xx: said by exactly the creates the API
      // notes, each in one sentence naming both the `5xx` and the path its `201`'s
      // `Location` names, a path this surface serves. A sentence naming the path alone
      // promises no more than any keyed create gives: the `location` of a `201` it kept.
      const made = NAMES_WHAT_IT_MADE.get(operation.operationId);
      const locationSentences = ownText(operation).split(/\.\s/).filter((sentence) => /location`/.test(sentence));
      const speaksOfLocation = locationSentences.length > 0;
      if (made === undefined) {
        if (speaksOfLocation) {
          report(where, "says what `extensions.metadata.location` names after a `5xx`, and is not in NAMES_WHAT_IT_MADE: either the API notes what this create made, and it belongs there, or it does not, and the words go.");
        }
      } else {
        namesWhatItMade.add(operation.operationId);
        if (method !== "post" || key === undefined || resolve(responses["201"]).headers?.["Location"] === undefined) {
          report(where, "is in NAMES_WHAT_IT_MADE and is not a keyed create answering 201 with `Location`; only such a create names what it made to a repeat of its key.");
        }
        if (!locationSentences.some((sentence) => sentence.includes(`\`${made}\``) && sentence.includes("`5xx`"))) {
          report(where, `is in NAMES_WHAT_IT_MADE and its own text does not say that a repeat of its key, after a \`5xx\` answered once the write was made, carries \`${made}\` at \`extensions.metadata.location\`.`);
        }
        if (!(resolve(responses["201"]).description ?? "").includes(`\`${made}\``)) {
          report(where, `names \`${made}\` as what it made, and its 201 does not name that path as its \`Location\`.`);
        }
        const served = document.paths?.[made];
        if (served?.get === undefined && served?.delete === undefined) {
          report(where, `names \`${made}\` as what it made, a path this surface neither reads nor removes, so a client told of it can do nothing with it.`);
        }
      }
      if (surface === "api") {
        const wants = conditional(route, method);
        if (wants && (ifMatch === undefined || responses["412"] === undefined)) {
          report(where, "changes a resource that answers an `ETag`, and does not take `If-Match` with its 412.");
        }
        if (!wants && (ifMatch !== undefined || responses["412"] !== undefined)) {
          report(where, "takes `If-Match` or declares a 412 and changes no resource that answers an `ETag`.");
        }
      }
      if (named("Accept-Language", "header") === undefined) report(where, "does not declare `Accept-Language`.");
      if (named("Last-Event-ID", "header") !== undefined && !stream) report(where, "takes `Last-Event-ID` and answers no stream.");

      // The path's last segment.
      if (method === "post") {
        const last = route.split("/").pop();
        if (!last.startsWith("{") && !ACTION_SEGMENTS.has(last) && !RESOURCE_SEGMENTS.has(last)) {
          report(where, `is a POST to \`${last}\`, which is neither an action in ACTION_SEGMENTS nor a resource in RESOURCE_SEGMENTS. Name it in one, with what it is.`);
        }
      }

      // Pagination and order.
      const query = parameters.filter((p) => p.in === "query");
      for (const parameter of query) {
        if (FORBIDDEN_QUERY.has(parameter.name)) report(where, `takes \`${parameter.name}\`. Listings page by \`cursor\` and \`limit\`.`);
      }
      const rawParameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])];
      const cursor = rawParameters.find((p) => refName(p) === "PaginationCursor");
      const limit = rawParameters.find((p) => refName(p) === "PaginationLimit");
      const inlinePaging = query.filter((p) => (p.name === "cursor" || p.name === "limit")).length > (cursor ? 1 : 0) + (limit ? 1 : 0);
      if (inlinePaging) report(where, "writes `cursor` or `limit` inline; a listing pages through the shared PaginationCursor and PaginationLimit.");
      if (Boolean(cursor) !== Boolean(limit)) report(where, "takes one of `cursor` and `limit` without the other.");
      if (cursor) {
        const ok = resolve(responses["200"]);
        const schema = resolve(ok.content?.["application/json"]?.schema);
        const reports = (schema.allOf ?? [schema]).some((part) =>
          resolve(resolve(resolve(part).properties?.extensions)?.properties?.metadata)?.properties?.pagination !== undefined);
        if (!reports) report(where, "pages and reports no `extensions.metadata.pagination`.");
      }
      const sort = query.find((p) => p.name === "sort");
      if (sort !== undefined) {
        const values = sort.schema?.enum;
        if (!cursor) report(where, "takes `sort` and does not page; an order belongs to a listing that pages.");
        if (!Array.isArray(values) || values.length === 0 || values.some((v) => !SORT_KEY.test(v))) {
          report(where, "takes a `sort` that is not an enum of keys like `name` and `-updated_at`.");
        }
        if (sort.schema?.default === undefined || !values?.includes(sort.schema.default)) {
          report(where, "takes a `sort` without a default among its keys.");
        }
      }
    }
  }
}

for (const [operationId, refuses] of STORED_413) {
  if (!stores413.has(operationId)) {
    report(
      "scripts/redocly/declare-common-headers.cjs",
      `STORED_413 names ${operationId}, for ${refuses}, and no bundled operation of that id takes ` +
        "`Idempotency-Key` and answers a 413 marked as a replay. Rename or drop the entry.",
    );
  }
}

for (const [operationId, keys] of CEILINGS) {
  if (!meetsCeiling.has(operationId)) {
    report(
      "scripts/check/check-http-semantics.mjs",
      `CEILINGS names ${operationId}, which meets ${keys.join(" and ")}, and no bundled operation of that id answers a 429. Rename or drop the entry.`,
    );
  }
}

for (const [operationId, made] of NAMES_WHAT_IT_MADE) {
  if (!namesWhatItMade.has(operationId)) {
    report(
      "scripts/check/check-http-semantics.mjs",
      `NAMES_WHAT_IT_MADE names ${operationId}, which makes \`${made}\`, and no bundled operation has that id. Rename or drop the entry.`,
    );
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} HTTP semantics problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}
console.log("Every operation uses HTTP the way the introduction says it does.");
