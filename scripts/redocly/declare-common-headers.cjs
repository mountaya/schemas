// Declares the response headers every answer of a kind carries, on every response
// of that kind.
//
// Three headers are answered by the route rather than by any operation:
// `X-Request-Id` on every answer, `WWW-Authenticate` on every `401` and `Allow` on
// every `405`. A fourth follows from a request header rather than from a status:
// `Idempotent-Replayed` on every answer of an operation that takes
// `Idempotency-Key` that a repeat of the key can be given, which is every answer the
// key stores (see REPLAYABLE). Writing them into the sources would mean a copy in every
// response of every path file, and it is not possible at all for the responses
// `$ref`d from the shared response documents: a header written beside a `$ref` is
// dropped by most generators, and the sources cannot reach inside the document the
// `$ref` names. So they are declared here, once the bundle exists, the way
// describe-envelope documents the shared envelope.
//
// A header is declared only where the surface's barrel registers its component
// under `components.headers`, so each surface opts in by registration and the
// header text lives in one file under openapi/shared/headers/ or the surface's own
// components/headers/. The bundler drops a registered component nothing points at
// only after the decorators have run, which is what lets every pointer to these
// four come from here.
//
// A header a response already declares is never overwritten: where a source says
// something specific about one of them, that wording wins.
//
// Runs at `Root.leave`, after the envelope components are named, so the response
// components it walks carry their final names.

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

// Header name on the wire -> the component it points at, and which responses get it.
const EVERY_RESPONSE = [["X-Request-Id", "XRequestId"]];
const BY_STATUS = {
  401: [["WWW-Authenticate", "WWWAuthenticate"]],
  405: [["Allow", "Allow"]],
};
const REPLAYED = ["Idempotent-Replayed", "IdempotentReplayed"];
const IDEMPOTENCY_KEY = "Idempotency-Key";

// Whether a keyed operation's answer of `status` can be a replay. The key stores every
// answer below 500 but a 429, a refusal included, and replays it marked
// `Idempotent-Replayed`. A 401 never reaches the key: it refuses the credential the key
// is scoped to. Nor, on most operations, does a 413: the one a service's edge answers
// refuses a body over the operation's ceiling, one the key's fingerprint cannot read, so
// the write runs unkeyed and that answer is never stored. A 413 an operation
// answers itself, once it has read a body within that ceiling and found what it carries
// too large, comes after the key is claimed and is stored as any other refusal is:
// STORED_413 names the operations that answer one, each with what it refuses.
const NEVER_STORED = new Set(["401", "413", "429"]);
const STORED_413 = new Map([
  ["postItineraryPreview",
    "an uploaded file over 25 MiB inside a form within the edge's ceiling, and an uploaded " +
      "source past the coordinate ceiling or holding a stretch the confirm could not take " +
      "back, each found once the body has been read"],
  ["postAgentRun",
    "a start whose content, encoded as the run is handed it, weighs more than 1 MiB and " +
      "16 KiB, found once the body has been read and the start authorized"],
  ["postAgentRunInput",
    "an input whose content, encoded as the run is delivered it, weighs more than 1 MiB and " +
      "16 KiB, found once the body has been read and the input admitted"],
]);
const REPLAYABLE = (status, operationId) =>
  /^[1-4]\d\d$/.test(status) && (!NEVER_STORED.has(status) || (status === "413" && STORED_413.has(operationId)));

// What a keyed operation's own copy of a shared response says, by status. The shared
// one says only its status phrase, which a response written for this operation cannot
// stop at; a status missing here fails the build rather than ship that phrase.
const COPY_DESCRIPTIONS = {
  400:
    "The request was malformed, or a field failed validation: each entry names what, a " +
    "field-level one at its `path`. The same `Idempotency-Key` sent with another request is " +
    "refused here too, at `[\"request\", \"headers\", \"Idempotency-Key\"]`. A refusal the " +
    "write itself made is stored for its key, so a repeat of the key is refused again in the " +
    "same words, marked `Idempotent-Replayed: true`.",
  413:
    "The body, or what it carries, is over a ceiling the operation holds it to: each entry " +
    "names what. A body over the operation's ceiling is refused before its " +
    "`Idempotency-Key` is read, so that answer is never stored and a retry runs again. What " +
    "the operation refuses once it has read the body is stored for its key, so a repeat of " +
    "the key is refused again in the same words, marked `Idempotent-Replayed: true`.",
};

// The shared response no answer to a key's first request ever is: the key's own 409,
// telling of a first request still running or of an answer that cannot be replayed, which
// is what a repeat of the key gets IN PLACE of a replay.
const NOT_A_REPLAY = new Set(["IdempotencyKeyInUse"]);

const resolve = (root, node) => {
  let current = node;
  for (let hops = 0; hops < 8 && typeof current?.$ref === "string" && current.$ref.startsWith("#/"); hops += 1) {
    current = current.$ref
      .slice(2)
      .split("/")
      .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((into, segment) => into?.[segment], root);
  }
  return current;
};

const declare = (response, available, pairs) => {
  if (response === null || typeof response !== "object" || response.$ref !== undefined) return;
  for (const [header, component] of pairs) {
    if (!available.has(component)) continue;
    response.headers ??= {};
    if (response.headers[header] !== undefined) continue;
    response.headers[header] = { $ref: `#/components/headers/${component}` };
  }
};

const forStatus = (status) => [...EVERY_RESPONSE, ...(BY_STATUS[status] ?? [])];

const componentName = (reference) => reference.split("/").pop();

const operationsOf = (root) => {
  const operations = [];
  for (const item of Object.values(root.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item?.[method];
      if (operation === undefined) continue;

      const parameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])];
      const keyed = parameters.some((parameter) => {
        const resolved = resolve(root, parameter);
        return resolved?.in === "header" && resolved?.name === IDEMPOTENCY_KEY;
      });
      operations.push({ keyed, operation });
    }
  }
  return operations;
};

const declareCommonHeaders = () => ({
  Root: {
    leave(root) {
      const available = new Set(Object.keys(root.components?.headers ?? {}));
      if (available.size === 0) return;

      // A response component is named rather than keyed by status, so its status is
      // read from the operations that point at it below; the headers that do not
      // depend on the status are declared here, which covers a component no
      // operation reaches by a status this decorator knows.
      for (const response of Object.values(root.components?.responses ?? {})) {
        declare(response, available, EVERY_RESPONSE);
      }

      const operations = operationsOf(root);

      // The shared responses an operation that takes no key points at, which therefore
      // cannot carry the replay header for the keyed operations pointing at them too.
      const sharedWithUnkeyed = new Set();
      for (const { keyed, operation } of operations) {
        if (keyed) continue;
        for (const response of Object.values(operation.responses ?? {})) {
          if (typeof response?.$ref === "string") sharedWithUnkeyed.add(componentName(response.$ref));
        }
      }

      for (const { keyed, operation } of operations) {
        for (const [status, response] of Object.entries(operation.responses ?? {})) {
          const replayable = keyed && REPLAYABLE(status, operation.operationId);
          if (typeof response?.$ref !== "string") {
            declare(response, available, replayable ? [...forStatus(status), REPLAYED] : forStatus(status));
            continue;
          }

          // A shared response component: the status-specific headers go on the
          // component itself, which every operation answering that status shares.
          const component = resolve(root, response);
          declare(component, available, forStatus(status));

          const name = componentName(response.$ref);
          if (!replayable || NOT_A_REPLAY.has(name)) continue;

          if (!sharedWithUnkeyed.has(name)) {
            // Pointed at by keyed operations alone, so the component carries it for all.
            declare(component, available, [REPLAYED]);
            continue;
          }

          // Shared with an operation that takes no key, whose answer is never a replay:
          // this operation answers with its own copy, the same description and body,
          // which is where the header goes. The body stays a reference to the hoisted
          // schema, so a generated client still names one error type for the status.
          const description = COPY_DESCRIPTIONS[status];
          if (description === undefined) {
            throw new Error(
              `declare-common-headers: ${operation.operationId} answers ${status} with ${name}, ` +
                `which an operation taking no key answers too, and COPY_DESCRIPTIONS says ` +
                `nothing of a keyed ${status}. Write its description there.`,
            );
          }
          const copy = { ...JSON.parse(JSON.stringify(component)), description };
          declare(copy, available, [REPLAYED]);
          operation.responses[status] = copy;
        }
      }
    },
  },
});

module.exports = () => ({
  decorators: { oas3: { "declare-common-headers": declareCommonHeaders } },
  id: "mountaya-headers",
});

// The headers this decorator declares, which a surface registers under
// `components.headers` without any source pointing at them. check:surfaces reads
// this list rather than keeping a copy.
module.exports.COMMON_HEADERS = [
  ...EVERY_RESPONSE.map(([, component]) => component),
  ...Object.values(BY_STATUS).flat().map(([, component]) => component),
  REPLAYED[1],
];

// Which keyed answers can be a replay, and the shared response that never is. check:http
// holds every bundled operation to them, rather than keeping a copy of the rule.
module.exports.REPLAYABLE = REPLAYABLE;
module.exports.STORED_413 = STORED_413;
module.exports.NOT_A_REPLAY = NOT_A_REPLAY;
