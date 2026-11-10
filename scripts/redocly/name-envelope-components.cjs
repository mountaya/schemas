// Gives the shared envelope components names a code generator can use.
//
// They arrive from the shared response documents keyed by status code, so the
// bundle ends up with `components.schemas["400"]`. A schema name is a type name
// in every generated SDK, and no language has a type called `400`, so each
// generator invents its own escape (`N400`, `Model400`, `_400`, `Schema400`),
// which means the same contract produces a differently-named error type in
// every language, and none of them says what it is.
//
// `components.responses` has exactly the same problem, and renaming only the
// schemas does not solve it: the `$ref`s pointing at
// `#/components/responses/400` would still be named by whatever a generator
// invented. Generators that derive a name from a response component, which is
// most of them for the operation's error return, read that bucket rather than the
// schema one. Both buckets are handled here. The response names drop the
// `Response` suffix the schema names carry, because the two live in separate
// namespaces and reusing one string for both invites a collision in generators
// that flatten them.
//
// Renaming happens here rather than in the sources because the sources `$ref`
// the shared documents directly and those keys are not ours to choose. It runs
// at `Root.leave`, once the whole document exists, so the keys and every `$ref`
// pointing at them move together.
const NAMES = {
  200: "OkResponse",
  201: "CreatedResponse",
  202: "AcceptedResponse",
  400: "BadRequestResponse",
  401: "UnauthorizedResponse",
  402: "PaymentRequiredResponse",
  403: "ForbiddenResponse",
  404: "NotFoundResponse",
  405: "MethodNotAllowedResponse",
  409: "ConflictResponse",
  412: "PreconditionFailedResponse",
  413: "PayloadTooLargeResponse",
  429: "TooManyRequestsResponse",
  500: "InternalErrorResponse",
  502: "BadGatewayResponse",
  503: "ServiceUnavailableResponse",
  504: "GatewayTimeoutResponse",
};

// Keyed by the same status codes; the values are deliberately not the schema
// names above.
const RESPONSE_NAMES = {
  400: "BadRequest",
  401: "Unauthorized",
  402: "PaymentRequired",
  403: "Forbidden",
  404: "NotFound",
  405: "MethodNotAllowed",
  409: "Conflict",
  412: "PreconditionFailed",
  413: "PayloadTooLarge",
  429: "TooManyRequests",
  500: "InternalError",
  502: "BadGateway",
  503: "ServiceUnavailable",
  504: "GatewayTimeout",
};

const SCHEMA_REF = /^#\/components\/schemas\/(\d{3})$/;
const RESPONSE_REF = /^#\/components\/responses\/(\d{3})$/;

const rewriteReferences = (node, seen) => {
  if (node === null || typeof node !== "object" || seen.has(node)) {
    return;
  }
  seen.add(node);

  if (Array.isArray(node)) {
    for (const item of node) rewriteReferences(item, seen);
    return;
  }

  if (typeof node.$ref === "string") {
    const schema = SCHEMA_REF.exec(node.$ref);
    if (schema !== null && NAMES[schema[1]] !== undefined) {
      node.$ref = `#/components/schemas/${NAMES[schema[1]]}`;
    }
    const response = RESPONSE_REF.exec(node.$ref);
    if (response !== null && RESPONSE_NAMES[response[1]] !== undefined) {
      node.$ref = `#/components/responses/${RESPONSE_NAMES[response[1]]}`;
    }
  }

  for (const value of Object.values(node)) rewriteReferences(value, seen);
};

const nameEnvelopeComponents = () => ({
  Root: {
    leave(root) {
      if (root.components === undefined) {
        return;
      }

      rewriteReferences(root, new Set());

      // Rebuilt rather than mutated in place, so the renamed entries keep the
      // position they had. Redocly serializes in key order and the drift check
      // in build-bundles.sh compares bytes, so a reordering here would be a
      // whole-file diff on every build.
      const rekey = (bucket, names) => {
        if (bucket === undefined) return undefined;
        const renamed = {};
        for (const [key, value] of Object.entries(bucket)) {
          renamed[names[key] ?? key] = value;
        }
        return renamed;
      };

      const schemas = rekey(root.components.schemas, NAMES);
      if (schemas !== undefined) root.components.schemas = schemas;

      const responses = rekey(root.components.responses, RESPONSE_NAMES);
      if (responses !== undefined) root.components.responses = responses;
    },
  },
});

module.exports = () => ({
  decorators: { oas3: { "name-envelope-components": nameEnvelopeComponents } },
  id: "mountaya-envelope",
});

// The response components this decorator names. A bundle also carries the ones its own
// barrel registers, each because it declares a header the shared response cannot: the
// two surfaces' `TooManyRequests`, which declare `Retry-After`, and the Map Studio API's
// `TooManyRequestsOrLimitReached`, whose `Retry-After` a ceiling leaves out,
// `PreconditionFailed` and `IdempotencyKeyInUse`. A barrel component that takes a name
// listed here replaces the shared one under it. check:surfaces reads this list rather
// than keeping a copy.
module.exports.ENVELOPE_RESPONSES = Object.values(RESPONSE_NAMES);
