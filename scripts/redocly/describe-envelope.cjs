// Describes the two shapes every client touches on every call.
//
// The response envelope and the error entry arrive from the shared response
// components resolved over HTTP, and several of their properties arrive with no
// description at all. That is the most-read part of the contract: `data` is
// where the payload is, and `errors[].extensions.code` is what a client branches
// on. An undescribed property there generates as an undocumented field in every
// SDK at once, which is why the documentation floor exempts nothing.
//
// Written here rather than in the sources for the same reason the renaming is:
// the sources `$ref` those documents directly, and a `$ref` cannot reach inside
// its target to describe a property there, so the only moment they exist to be
// annotated is once they have been inlined.
//
// Runs at `Root.leave`, and is registered after the renaming decorator so the
// component names it keys off are already final.
//
// A description already present is never overwritten: where upstream documents
// one of these, that wording wins and the entry here is dead weight rather than
// a silent override.

// The closed vocabulary of `extensions.code`, as a real enum rather than a
// sentence, and one vocabulary per surface.
//
// The Data API declares this as a GraphQL enum, so a client there switches on it
// exhaustively and the compiler says when a new code appears. On REST the shared
// error component types it as a bare string, and prose alone in
// `info.description` would leave a caller transcribing a list by hand and
// matching strings against it: the one job an enum does better than a reader.
//
// Each surface declares the codes it can emit and no others. A surface's
// `info.description` publishes that same set, as a table or a list, and calls it
// CLOSED, and a closed set that names codes the prose says can never arrive is
// not a closed set, it is a wrong one: a client written against it handles
// branches that are dead on that surface, and a reader who trusts the prose and
// a reader who trusts the enum disagree. scripts/check/check-error-vocabulary.mjs
// compares the two in both bundles, so the prose and this list cannot drift
// apart.
//
// Keyed by `info.title`, and an unknown title is a hard failure rather than a
// fallback. A surface added without a vocabulary here would otherwise bundle
// with no enum at all, leaving `extensions.code` an undecorated string.
//
// Written as inline enums rather than a named component on purpose. A component
// added here would be unreachable at the moment `--remove-unused-components`
// runs, so it would be dropped again before anything could point at it.
const ERROR_CODES_BY_SURFACE = {
  // The Map Studio API takes request bodies, reports conflicts, refuses what an
  // organization's agreement does not include, and holds the ceilings an
  // agreement or the personal space sets, so it carries the whole vocabulary.
  "Mountaya Map Studio API": [
    "BAD_REQUEST",
    "VALIDATION_FAILED",
    "UNAUTHORIZED",
    "PAYMENT_REQUIRED",
    "LIMIT_REACHED",
    "FORBIDDEN",
    "NOT_FOUND",
    "METHOD_NOT_ALLOWED",
    "CONFLICT",
    "AI_PROVIDER_NOT_CONFIGURED",
    "IDEMPOTENCY_KEY_IN_USE",
    "IDEMPOTENCY_ANSWER_UNAVAILABLE",
    "REDELIVERY_IN_PROGRESS",
    "SECRET_ROTATION_IN_OVERLAP",
    "PRECONDITION_FAILED",
    "PAYLOAD_TOO_LARGE",
    "TOO_MANY_REQUESTS",
    "INTERNAL_ERROR",
    "NOT_IMPLEMENTED",
    "BAD_GATEWAY",
    "SERVICE_UNAVAILABLE",
    "GATEWAY_TIMEOUT",
  ],
  // The Tile API reads only, starts no agent run, and names only what its own
  // operations produce. The codes that follow from that are not declared here:
  // PAYLOAD_TOO_LARGE, CONFLICT, AI_PROVIDER_NOT_CONFIGURED,
  // IDEMPOTENCY_KEY_IN_USE, IDEMPOTENCY_ANSWER_UNAVAILABLE, PRECONDITION_FAILED,
  // LIMIT_REACHED, NOT_IMPLEMENTED, BAD_GATEWAY and SERVICE_UNAVAILABLE. Each surface's info.description gives
  // the reason for each, one at a time.
  //
  // METHOD_NOT_ALLOWED is declared even though every path publishes exactly one
  // operation: what refuses another method is not an operation but the surface,
  // which takes GET, HEAD and OPTIONS and answers anything else 405 before it
  // reads the credential. A code the surface can send is a code the enum has to
  // name, whichever layer sends it.
  "Mountaya Tile API": [
    "BAD_REQUEST",
    "VALIDATION_FAILED",
    "UNAUTHORIZED",
    "PAYMENT_REQUIRED",
    "FORBIDDEN",
    "NOT_FOUND",
    "METHOD_NOT_ALLOWED",
    "TOO_MANY_REQUESTS",
    "INTERNAL_ERROR",
    "GATEWAY_TIMEOUT",
  ],
};

// A description for each envelope component itself, not only its properties.
//
// These arrive from the shared response documents with no top-level
// description, and without one every generated SDK carries a public type with
// nothing said about it. These are not obscure types: they are the success and
// failure shapes of every operation on both REST surfaces.
//
// The success ones say what the envelope is; the failure ones say what the
// status means HERE, which is the part a status-code table cannot: whether it is
// worth retrying, and what the caller is expected to do about it.
const SCHEMA_DESCRIPTIONS = {
  OkResponse:
    "A successful response. The payload is at `data`, and `extensions` carries " +
    "any response-scoped metadata the operation documents.",
  CreatedResponse:
    "A successful response to a request that created something. The new " +
    "resource is at `data`, complete, so a caller rarely needs to read it back.",
  AcceptedResponse:
    "A successful response to a request that started work rather than " +
    "finishing it. What was started is identified in `extensions.metadata`, and " +
    "the result arrives through whichever endpoint that operation names.",
  SuccessExtensions:
    "The `extensions` map every 2xx response carries. Mirrors the GraphQL-spec " +
    "response extensions: response-scoped metadata that is not part of the " +
    "payload.",
  // One sentence per surface where the two differ: the Tile API takes no request
  // body, asks for no card and opens no subscription, so a sentence written for
  // the Map Studio API would describe something that cannot happen there.
  Errors: {
    "Mountaya Map Studio API":
      "The failure envelope, used by every non-2xx response on this surface. " +
      "Carries one entry per failed validation rather than one per request, so a " +
      "body with three rejected fields answers with three entries.",
    "Mountaya Tile API":
      "The failure envelope, used by every non-2xx response on this surface. " +
      "Carries one entry per failed validation rather than one per request, so a " +
      "request with three rejected parameters answers with three entries.",
  },
  Error:
    "One failure. `message` is for a person, `extensions.code` is for a " +
    "program, and `path` (when present) names the field of the request this " +
    "entry is about.",
  BadRequestResponse: {
    "Mountaya Map Studio API":
      "The request was rejected before it was acted on: a malformed body, a " +
      "parameter that did not parse, or a field that failed validation. Every " +
      "rejected field gets its own entry with a `path`; an entry about the " +
      "request as a whole, such as a body that is not valid JSON, carries none. " +
      "Retrying without changing the request produces the same answer.",
    "Mountaya Tile API":
      "The request was rejected before it was acted on: a parameter that did " +
      "not parse or is out of range, or a tile outside the organization's zoom " +
      "bounds or geographic boundaries. Every rejected parameter gets its own " +
      "entry with a `path`; an entry about the request as a whole, such as a " +
      "tile outside the boundaries, carries none. Retrying without changing the " +
      "request produces the same answer.",
  },
  UnauthorizedResponse:
    "The credential was missing, malformed, or is not one this operation " +
    "accepts. Indistinguishable by design from a credential that was rotated or " +
    "disabled, so a client cannot use this status to probe which keys exist.",
  PaymentRequiredResponse: {
    "Mountaya Map Studio API":
      "The organization's account does not cover this call: it does not hold a " +
      "product the call needs, or the call would open the Data API subscription " +
      "with no payment method to bill it on or while an earlier invoice is still " +
      "owed. Not a permissions failure and not retryable: it clears when the " +
      "account changes, not when the request does. A ceiling is never this: it " +
      "is the `429` coded `LIMIT_REACHED`.",
    "Mountaya Tile API":
      "The organization does not hold the product this request needs: the Tile " +
      "API, or Map Publishing for a tile Mountaya's hosted embed draws, both " +
      "granted by its agreement with Mountaya. Not a permissions failure and not " +
      "retryable: it clears when the agreement changes, not when the request does.",
  },
  ForbiddenResponse:
    "The credential is valid and does not carry what this operation needs: a " +
    "scope, a role, or the organization the request names. Retrying with the " +
    "same credential produces the same answer.",
  NotFoundResponse:
    "No resource answers to that identifier, or none this credential can view. " +
    "The two are deliberately the same answer, so this status cannot be used to " +
    "discover which identifiers exist.",
  MethodNotAllowedResponse:
    "The path exists and does not take the method the request used. The `Allow` " +
    "response header names the methods it does take. Retrying the same method " +
    "produces the same answer.",
  ConflictResponse:
    "The request was well formed but cannot be applied to the current state, " +
    "such as a name another resource already carries or a lock another member " +
    "holds. The operation's own `409` says which states apply to it, and where " +
    "the conflict is with a particular resource, `extensions.metadata` names " +
    "it. Retrying the same request produces the same answer until that state " +
    "changes.",
  PayloadTooLargeResponse:
    "The request body exceeds what this operation accepts. Splitting the work " +
    "into smaller requests is the fix; retrying the same body is not.",
  // One sentence per surface, because the limits are not the same on both. The Tile
  // API carries `Retry-After` on every 429, a spent monthly allowance's counting to
  // the start of the organization's next billing period; the Map Studio API on
  // every 429 but a ceiling's, which no wait lifts.
  TooManyRequestsResponse: {
    "Mountaya Map Studio API":
      "A limit on the requests this operation is held to is spent. The answer " +
      "carries `Retry-After`, the whole seconds until the limit lifts: wait that " +
      "long and send the request again. On an operation whose description names " +
      "a ceiling, an entry coded `LIMIT_REACHED` refuses that ceiling instead, " +
      "named at `extensions.metadata`, and the answer carries no `Retry-After`, " +
      "since no wait lifts a ceiling.",
    "Mountaya Tile API":
      "A limit on the organization's requests is spent. The answer carries " +
      "`Retry-After`, the whole seconds until it lifts: the end of the minute " +
      "for a per-minute limit, and the start of the organization's next billing " +
      "period for a spent monthly allowance, until which every request is refused.",
  },
  InternalErrorResponse:
    "Something failed on our side. Opaque by construction (one entry, a " +
    "generic message, no field path and no metadata), so there is nothing in it " +
    "to branch on, and it does not say whether the request had any effect.",
  BadGatewayResponse:
    "A provider this operation depends on failed or answered unusably. Often " +
    "transient; the operation's `x-idempotent` says whether repeating the " +
    "request is safe.",
  ServiceUnavailableResponse:
    "The request could not be handled at that moment. Transient; the " +
    "operation's own description and its `x-idempotent` say whether repeating " +
    "the request is safe.",
  GatewayTimeoutResponse:
    "The request ran out of its time budget before finishing. It replaces " +
    "whichever error was in flight when the budget expired, so it says the " +
    "request took too long rather than what went wrong inside it. Retrying a " +
    "smaller request is more likely to succeed than retrying the same one.",
};

// A worked failure body for the two shapes every integrator meets. They arrive
// from the shared response documents with no example at all, and the failure
// envelope is the payload a client writes its first branch against.
//
// One entry with a `path` and one without, because that difference is the thing
// a reader has to see: a field-level entry names the offending field, and an
// entry about the request as a whole carries no `path` at all.
const SCHEMA_EXAMPLES = {
  Errors: {
    errors: [
      {
        message: "Name must be at most 30 characters.",
        path: ["request", "body", "name"],
        extensions: { code: "VALIDATION_FAILED" },
      },
      {
        message: "Itinerary not found.",
        extensions: { code: "NOT_FOUND" },
      },
    ],
  },
  Error: {
    message: "Name must be at most 30 characters.",
    path: ["request", "body", "name"],
    extensions: { code: "VALIDATION_FAILED" },
  },
};

const ENVELOPE_DATA =
  "The operation's payload. Its shape is per-operation (the schema shown for " +
  "this response is the one this operation returns), and it is `null` on the " +
  "operations that report success without a body.";

const PROPERTIES = {
  Errors: {
    errors:
      "Every failure this request produced, in the order they were found. One " +
      "entry per failed validation rather than one per request, so a body with " +
      "three rejected fields answers with three entries. Never empty on a failure.",
  },
  Error: {
    message:
      "Human-readable description of this failure, localized by the " +
      "`Accept-Language` header. Written for a person; branch on " +
      "`extensions.code` instead of matching on this text, which is free to " +
      "change and differs by language.",
    path:
      "Which field of the request this entry is about, as a path from the root " +
      "of the request. The first segments say where the field came from: " +
      "`[\"request\", \"body\", …]` for a body field, `[\"request\", \"params\", …]` " +
      "for a path parameter, `[\"request\", \"query\", …]` for a query parameter, " +
      "`[\"request\", \"headers\", …]` for a header and `[\"request\", \"cookies\", …]` " +
      "for a cookie; a bare `[\"request\"]` names the request as a whole. Absent " +
      "on entries that are not about a particular field.",
    extensions:
      "Machine-readable detail for this entry. Always carries `code`, drawn " +
      "from the closed vocabulary listed in this document's introduction, which " +
      "is what a client should branch on.",
  },
};

const describeEnvelope = () => ({
  Root: {
    leave(root) {
      const schemas = root?.components?.schemas;
      if (!schemas) return;

      const surface = root?.info?.title;

      // A description is one sentence, or one per surface keyed by `info.title`,
      // and a surface a keyed one does not name is a hard failure rather than an
      // undocumented envelope.
      for (const [component, description] of Object.entries(SCHEMA_DESCRIPTIONS)) {
        const schema = schemas[component];
        if (!schema || schema.description !== undefined) continue;

        const text = typeof description === "string" ? description : description[surface];
        if (text === undefined) {
          throw new Error(
            `describe-envelope: ${component} is described per surface and names no ` +
              `description for the surface titled ${JSON.stringify(surface)}.`,
          );
        }
        schema.description = text;
      }

      for (const [component, example] of Object.entries(SCHEMA_EXAMPLES)) {
        const schema = schemas[component];
        if (schema && schema.example === undefined) {
          schema.example = example;
        }
      }

      for (const [component, properties] of Object.entries(PROPERTIES)) {
        const target = schemas[component]?.properties;
        if (!target) continue;
        for (const [property, description] of Object.entries(properties)) {
          if (target[property] && target[property].description === undefined) {
            target[property].description = description;
          }
        }
      }

      // `extensions.code` carries the closed vocabulary, so declare it as one,
      // drawn from the surface being bundled rather than from the union of both.
      // Only when it is an undecorated string: where upstream types it, that
      // wins rather than being overwritten from here.
      // Indexed rather than dotted. Dotted access onto a capitalized name reads
      // as a package selector to the leak check's Go-symbol shape rule, and this
      // file is scanned like every other, so the spelling that avoids the false
      // positive is the one to use.
      const codes = ERROR_CODES_BY_SURFACE[surface];
      if (!codes) {
        throw new Error(
          `describe-envelope: no error vocabulary is declared for the surface ` +
            `titled ${JSON.stringify(surface)}. Add one to ERROR_CODES_BY_SURFACE ` +
            `in scripts/redocly/describe-envelope.cjs, and publish the same set ` +
            `as the code table in that surface's info.description.`,
        );
      }

      const code = schemas["Error"]?.properties?.extensions?.properties?.code;
      if (code && code.type === "string" && code.enum === undefined) {
        code.enum = [...codes];
      }

      // The success envelopes compose `data` through an `allOf` member rather
      // than declaring it directly, so it is reached through the composition
      // rather than at the top level.
      for (const component of ["OkResponse", "CreatedResponse", "AcceptedResponse"]) {
        for (const member of schemas[component]?.allOf ?? []) {
          const data = member?.properties?.data;
          if (data && data.description === undefined) {
            data.description = ENVELOPE_DATA;
          }
        }
      }
    },
  },
});

module.exports = () => ({
  decorators: {
    oas3: {
      "describe-envelope": describeEnvelope,
    },
  },
  id: "mountaya-envelope-docs",
});

// The envelope schemas this decorator documents, which are every schema a bundle carries
// that no `index.yaml` registers: they arrive from the shared response documents rather
// than from a source here. check:surfaces reads this list rather than keeping a copy.
module.exports.ENVELOPE_SCHEMAS = Object.keys(SCHEMA_DESCRIPTIONS);
