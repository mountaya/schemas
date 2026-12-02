// Fails when the credentials disagree with each other.
//
// Authentication is the one place where a document that lints clean silently
// changes what a generated client can send. A `security` override that drops the
// session-token alternative reads as "a key alone is always enough", because an
// operation-level `security` REPLACES the document-level one; a scheme described
// one way on one surface and another way on the other tells each reader
// something the other denies; and an operation can declare a credential the
// server refuses. `redocly lint`'s `security-defined` rule catches none of them:
// it only asks whether a requirement names a scheme that exists.
//
// Checked against the bundles, because the bundle is what SDK generation reads.
// A source file that resolves to the right thing through a $ref is not the
// question; what the generator sees is.
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const WRITE_METHODS = new Set(["post", "put", "patch", "delete"]);

// The enum a key's scopes are drawn from, and what an operation that takes no
// scope declares instead.
//
// The set an operation is held to is DERIVED from that enum, below, once the
// bundles are read, rather than written out here a second time. A scope invented
// in a path file is a valid document and a key nobody can issue: the value
// reaches the generated client as a doc comment telling an integrator to enable
// something that does not exist. Read from the enum, the set an operation may
// declare and the set a key may be given cannot drift apart.
const SCOPE_ENUM = "PublishableKeyScope";
const NO_SCOPE = "none";

// The key scopes no REST operation declares, and why each one cannot. Named
// rather than inferred, because a `data` on a Map Studio operation would be a
// member of the enum and still a scope that authorizes nothing there.
const OFF_SURFACE_SCOPES = new Map([
  ["data", "it authorizes the Data API, which declares the scope each root field needs with @pkeyScope"],
  ["mcp", "it authorizes Mountaya's MCP server, which describes its own tools over the MCP protocol"],
]);

// The two scopes the acting user divides, and the rule that divides them.
//
// A publishable key names an organization and not a person. An operation that acts
// as the user its session token names, which is what Embedded Studio sells, takes
// MEMBER_SCOPE. A read that acts as nobody is what a published map makes, so it
// takes ANONYMOUS_SCOPE. The rule is exact in both directions, which is what lets a
// reader predict an operation's scope from its `x-acting-user`, and what lets the
// enum say once that the first scope includes the second.
const ANONYMOUS_SCOPE = "publishing";
const MEMBER_SCOPE = "studio-embedded";

// The scopes that belong to no product. Every other scope opens a product the
// organization may not hold, and a request under it is then a 402, so every
// operation that declares one declares the 402 a client has to branch on.
const PRODUCTLESS_SCOPES = new Set(["management", NO_SCOPE]);

// Operations allowed to offer a bare `ApiKey` alternative without also offering
// the key-plus-session pair. Exempted BY NAME and with a reason, because the
// point of the rule is that the omission is invisible: an operation that quietly
// drifts out of the pair looks exactly like one that was meant to.
const PAIR_EXEMPT = new Map([
  [
    "postSession",
    "it MINTS a session token, so offering the key-plus-session pair would tell a " +
      "generated client that holding a session is one way to ask for one. A caller " +
      "that has a session does not need this operation, and a caller that needs it " +
      "has no session to offer.",
  ],
]);

// The scopes whose operations must NOT offer a bare publishable key.
//
// Everywhere else, an operation-level `security` that omits an alternative is a
// defect: it narrows silently, which is what rule 1 exists to catch. Here the
// narrowing is the contract. A publishable key is safe to ship in a browser for
// what it reads alone, by its own scheme's description. `management` reads and
// writes an organization's account: a third-party provider secret goes in
// through it, and the setting that decides whether a session token is required
// at all is changed through it. MEMBER_SCOPE acts as a member, and the session
// token `postSession` minted for that user is what names and vouches for them, so
// a key that ships in a page cannot act as anybody on its own. A credential
// written to be public cannot be sufficient on its own for any of them.
//
// Keyed on the scope rather than on a list of names, so a new operation under
// either scope is covered on the day it is authored rather than on the day
// someone remembers to add it here.
const SESSION_REQUIRED_SCOPES = new Map([
  ["management", "this scope reads and writes an organization's account"],
  [MEMBER_SCOPE, "this scope acts as the user the session token names"],
]);

// What each operation asks of the user its session token names, read from its
// scope, its method and its path, so a new operation is held to the rule on the day
// it is authored. An operation under /v1/me answers about the user the token names
// and nobody else, so it requires one whatever its method; every other operation
// of MEMBER_SCOPE acts as that user; a `management` write acts as the administrator
// making it, and a `management` read asks a named user for their role and a token
// minted without `user_id` for none; every other operation acts as nobody.
const expectedActingUser = (scope, method, route) => {
  if (route.startsWith("/v1/me/")) return "required";
  if (scope === MEMBER_SCOPE) return "required";
  if (scope === "management") return WRITE_METHODS.has(method) ? "required" : "optional";
  return "none";
};

// The operations that take no credential at all, and why each one can.
//
// `security: []` is the most consequential override in either document, so it is
// spelled out here rather than inferred. A name on this list has been reasoned
// about; an operation that loses its credential without being added fails.
const PUBLIC_OPERATIONS = new Map([
  ["postOrganizationLookup",
    "It resolves an organization FROM a publishable key, so the key is the subject of the " +
    "question rather than the credential answering it and travels in the body. Requiring a " +
    "credential would mean requiring the caller to already hold what it is asking about. " +
    "Unknown, revoked and under-scoped keys answer 404 alike, so it discloses nothing a " +
    "caller did not already hold, and it is rate limited per IP."],
]);

const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

// One local `$ref` hop, which is all a bundle ever needs: the bundler has
// already inlined everything external, so a reference here points into this
// document's own components.
const dereference = (document, node) => {
  if (node === null || typeof node !== "object" || typeof node.$ref !== "string") return node;
  if (!node.$ref.startsWith("#/")) return node;
  return node.$ref
    .slice(2)
    .split("/")
    .reduce((current, key) => current?.[key.replace(/~1/g, "/").replace(/~0/g, "~")], document);
};

// A parameter's identity for grouping: where it sits and what it is called,
// taken from the reference when there is one so an inline copy and a component
// compare equal.
const parameterKey = (document, parameter) => {
  const resolved = dereference(document, parameter) ?? {};
  return `${resolved.in ?? "?"}:${resolved.name ?? "?"}`;
};

const documents = {};
for (const surface of ["api", "tiles"]) {
  documents[surface] = load(readFileSync(`openapi/${surface}.yaml`, "utf8"));
}

// --- 3a. the scopes are the enum's, and the inclusion names scopes that exist --
// The enum lives on the Map Studio surface, where keys are issued, and both
// surfaces are held to it: the Tile API issues no key of its own.
const scopeEnum = documents.api.components?.schemas?.[SCOPE_ENUM];
const KEY_SCOPES = Array.isArray(scopeEnum?.enum) ? scopeEnum.enum : [];
check(
  KEY_SCOPES.length > 0,
  `openapi/api.yaml: declares no ${SCOPE_ENUM} enum. It is the list a key's scopes are drawn ` +
    `from and the list every x-pkey-scope is held to.`,
);
for (const [name, reason] of OFF_SURFACE_SCOPES) {
  check(
    KEY_SCOPES.includes(name),
    `OFF_SURFACE_SCOPES in this script names "${name}" (${reason}), which ${SCOPE_ENUM} no ` +
      `longer declares. Drop the entry.`,
  );
}
const SCOPES = new Set([...KEY_SCOPES.filter((name) => !OFF_SURFACE_SCOPES.has(name)), NO_SCOPE]);

// `x-pkey-scope` is single-valued, so the enum's `x-pkey-scope-includes` is the
// one place that says a key carrying one scope may call an operation declaring
// another. A name in it that the enum does not declare is an inclusion nobody
// can hold, and a scope that includes itself says nothing.
const INCLUDES = scopeEnum?.["x-pkey-scope-includes"] ?? {};
for (const [name, included] of Object.entries(INCLUDES)) {
  check(
    KEY_SCOPES.includes(name),
    `${SCOPE_ENUM}: x-pkey-scope-includes is keyed by "${name}", which is not a member of the enum.`,
  );
  check(
    Array.isArray(included) && included.length > 0,
    `${SCOPE_ENUM}: x-pkey-scope-includes["${name}"] is not a non-empty list of scopes.`,
  );
  for (const entry of Array.isArray(included) ? included : []) {
    check(
      KEY_SCOPES.includes(entry) && entry !== name,
      `${SCOPE_ENUM}: x-pkey-scope-includes["${name}"] lists "${entry}", which is ` +
        `${entry === name ? "the scope itself" : "not a member of the enum"}.`,
    );
  }
}
// The enum's `x-pkey-scope-needs` says which scopes a key must carry beside
// another one, which a key create or update refuses to leave out rather than
// adds. A name the enum does not declare is a requirement nobody can meet, a
// scope that needs itself says nothing, and a scope that needs `management`
// contradicts the rule that `management` is carried alone.
const NEEDS = scopeEnum?.["x-pkey-scope-needs"] ?? {};
for (const [name, needed] of Object.entries(NEEDS)) {
  check(
    KEY_SCOPES.includes(name) && name !== "management",
    `${SCOPE_ENUM}: x-pkey-scope-needs is keyed by "${name}", which is ` +
      `${name === "management" ? "the scope carried alone" : "not a member of the enum"}.`,
  );
  check(
    Array.isArray(needed) && needed.length > 0 && new Set(needed).size === needed.length,
    `${SCOPE_ENUM}: x-pkey-scope-needs["${name}"] is not a non-empty list of distinct scopes.`,
  );
  for (const entry of Array.isArray(needed) ? needed : []) {
    check(
      KEY_SCOPES.includes(entry) && entry !== name && entry !== "management",
      `${SCOPE_ENUM}: x-pkey-scope-needs["${name}"] lists "${entry}", which is ` +
        `${entry === name ? "the scope itself" : entry === "management" ? "the scope carried alone" : "not a member of the enum"}.`,
    );
  }
}
// The Embedded Studio key draws its map under `tiles` and asks its previews under
// `data`, which MEMBER_SCOPE does not reach, and every key create and update is
// documented as refusing a MEMBER_SCOPE list without them.
check(
  Array.isArray(NEEDS[MEMBER_SCOPE]) && ["tiles", "data"].every((scope) => NEEDS[MEMBER_SCOPE].includes(scope)),
  `${SCOPE_ENUM}: x-pkey-scope-needs does not say "${MEMBER_SCOPE}" needs "tiles" and "data". ` +
    `The key create and update operations are documented as refusing a list without them.`,
);

// Every operation that takes ANONYMOUS_SCOPE says in prose that a key carrying
// MEMBER_SCOPE reaches it too. The enum is what makes that sentence true.
check(
  Array.isArray(INCLUDES[MEMBER_SCOPE]) && INCLUDES[MEMBER_SCOPE].includes(ANONYMOUS_SCOPE),
  `${SCOPE_ENUM}: x-pkey-scope-includes does not say "${MEMBER_SCOPE}" includes ` +
    `"${ANONYMOUS_SCOPE}". The operations that take "${ANONYMOUS_SCOPE}" are documented as ` +
    `open to a key carrying either.`,
);

// A bundle keeps local `$ref`s to its own components, so `X-User-Id` reaches an
// operation as `{$ref: "#/components/parameters/UserIdHeader"}` rather than as a
// parameter with a name. Following the pointer is the difference between asking
// what an operation declares and asking what it spells out inline.
const resolve = (document, node) => {
  let current = node;
  for (let hops = 0; hops < 8 && current?.$ref?.startsWith("#/"); hops += 1) {
    current = current.$ref
      .slice(2)
      .split("/")
      .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((into, segment) => into?.[segment], document);
  }
  return current;
};

// Every scheme named anywhere in a `security` requirement, document-level or
// operation-level, per surface.
const referenced = { api: new Set(), tiles: new Set() };

for (const [surface, document] of Object.entries(documents)) {
  for (const requirement of document.security ?? []) {
    for (const name of Object.keys(requirement)) referenced[surface].add(name);
  }

  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;

      const id = operation.operationId ?? `${method.toUpperCase()} ${route}`;
      const where = `openapi/${surface}.yaml: ${id}`;

      // --- 3. the scope is one a key can be given, or none -----------------
      const scope = operation["x-pkey-scope"];
      check(
        SCOPES.has(scope),
        `${where}: x-pkey-scope is ${JSON.stringify(scope)}, not one of ${[...SCOPES].join(", ")}`,
      );

      // --- 3b. a scope with a product declares the 402 ----------------------
      // A scope opens its product only while the organization holds it, and the
      // refusal is the same on every operation behind that scope. An operation
      // that declares the scope and not the status leaves a generated client
      // with no typed branch on the answer the scope itself can produce.
      if (SCOPES.has(scope) && !PRODUCTLESS_SCOPES.has(scope)) {
        check(
          operation.responses?.["402"] !== undefined,
          `${where}: carries x-pkey-scope "${scope}", a scope whose product an organization may ` +
            `not hold, and declares no 402. Declare it: the request is refused that way before ` +
            `the key's scopes are looked at.`,
        );
      }

      const security = operation.security;
      if (security !== undefined) {
        for (const requirement of security) {
          for (const name of Object.keys(requirement)) referenced[surface].add(name);
        }

        // --- 0. no requirement is empty --------------------------------------
        // `security: []` and `security: [{}]` both make an operation fully
        // public, and both are invisible to every rule below: each of them asks
        // whether some requirement names a scheme, and on an empty array or an
        // empty object the answer is no, so nothing fires and the operation
        // passes. Publication is the single most consequential thing this file
        // can be wrong about, so it is asked first and asked directly.
        //
        // The operations that are genuinely public are named rather than
        // pattern-matched. A short allowlist is the point: any other operation
        // losing its credential fails here, and adding it to this list is a
        // sentence somebody has to write and somebody else has to read.
        check(
          security.length > 0 || PUBLIC_OPERATIONS.has(operation.operationId),
          `${where}: declares "security: []", which makes it callable with no credential at ` +
            `all. Almost nothing on either surface is public. Remove the override to inherit ` +
            `the document-level requirement, or add the operationId to PUBLIC_OPERATIONS in ` +
            `this script with a sentence saying why it takes no credential.`,
        );
        check(
          security.every((requirement) => Object.keys(requirement).length > 0),
          `${where}: has an empty requirement "{}" among its security alternatives, which is ` +
            `the same as making the operation public: a client may satisfy it by sending ` +
            `nothing. Remove the empty alternative.`,
        );

        // --- 1. an override keeps the pair ---------------------------------
        // The failure this exists for: an override written to ADD the share
        // token, which then silently REMOVES the session token, on exactly the
        // operations where a session decides whether the draft or the published
        // snapshot comes back.
        // Scheme names are read with bracket access throughout this file. Dotted
        // access to a capitalized key is the exact shape check:leaks treats as a
        // Go selector, and a scanner that has to exempt its own siblings is a
        // scanner with a hole in it.
        const bareKey = security.some(
          (requirement) => Object.keys(requirement).length === 1 && requirement["ApiKey"] !== undefined,
        );
        const pair = security.some(
          (requirement) =>
            requirement["ApiKey"] !== undefined &&
            requirement["SessionToken"] !== undefined &&
            Object.keys(requirement).length === 2,
        );
        if (bareKey && !pair && !SESSION_REQUIRED_SCOPES.has(scope)) {
          const reason = PAIR_EXEMPT.get(id);
          check(
            reason !== undefined,
            `${where}: its security offers "ApiKey" alone but not the "ApiKey + SessionToken" pair. ` +
              `An operation-level security REPLACES the document-level one, so this drops the ` +
              `session-token setter from every generated client. Add the pair, or add ${id} to ` +
              `PAIR_EXEMPT with the reason it genuinely refuses a session.`,
          );
        }
      }

      // --- 1b. a management or member operation requires the session --------
      // The inverse of rule 1, and the reason rule 1 steps aside above. These
      // operations must offer the key-plus-session pair and must NOT offer the
      // bare key, so the requirement is stated positively: every alternative
      // names SessionToken. Asked of the inherited requirement too, because
      // inheriting the document-level pair is exactly how a bare key gets back
      // in without anyone writing one.
      if (SESSION_REQUIRED_SCOPES.has(scope)) {
        const effective = security ?? document.security ?? [];
        check(
          effective.length > 0 &&
            effective.every((requirement) => requirement["SessionToken"] !== undefined),
          `${where}: carries x-pkey-scope "${scope}" and accepts a credential that is not ` +
            `accompanied by a session token. A publishable key is safe to ship in a browser, ` +
            `and ${SESSION_REQUIRED_SCOPES.get(scope)}, so a bare key must not be sufficient. ` +
            `Declare "security: [{ApiKey: [], SessionToken: []}]" on the operation.`,
        );
      }

      // --- 4. no header names the user ------------------------------------
      // The session token names the user a request acts as, and nothing else
      // does. A parameter that named one would be a second answer to the same
      // question, which a caller could set to disagree with the first.
      // Path-item parameters apply to every operation under the path, so both
      // levels count.
      const parameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])];
      check(
        !parameters.some((parameter) => resolve(document, parameter)?.name === "X-User-Id"),
        `${where}: declares an X-User-Id parameter. The session token names the user a request ` +
          `acts as; no header does.`,
      );

      // --- 4b. x-acting-user follows the scope -------------------------------
      // Asked in both directions through one function, so an operation that acts as
      // a member under ANONYMOUS_SCOPE, or an anonymous read under MEMBER_SCOPE,
      // fails here, as does a `management` write that would accept a token minted
      // without `user_id`.
      const acting = operation["x-acting-user"];
      const expected = expectedActingUser(scope, method, route);
      check(
        acting === expected,
        `${where}: x-acting-user is ${JSON.stringify(acting)}, and an operation of scope ` +
          `"${scope}" by ${method.toUpperCase()} on ${route} is "${expected}".`,
      );
      if (acting === "required" || acting === "optional") {
        const effective = security ?? document.security ?? [];
        check(
          effective.length > 0 && effective.every((requirement) => requirement["SessionToken"] !== undefined),
          `${where}: x-acting-user is "${acting}" and the operation accepts a credential with no ` +
            `session token, which is the only thing that names a user.`,
        );
      }
      // --- 4c. x-pending-invitee narrows x-acting-user ----------------------
      // A pending invitee is a user a session token names, so the mark means
      // something only beside `x-acting-user: required`, and only under `/v1/me`,
      // the one place an invitee who has not joined acts. It is the bare boolean
      // `true`, like `x-sdk-ignore`: an operation no invitee may make carries no
      // mark rather than `false`.
      if (Object.hasOwn(operation, "x-pending-invitee")) {
        check(
          operation["x-pending-invitee"] === true,
          `${where}: x-pending-invitee is ${JSON.stringify(operation["x-pending-invitee"])}, where the ` +
            `mark is the bare boolean true and an operation no invitee may make carries none.`,
        );
        check(
          acting === "required",
          `${where}: carries x-pending-invitee beside x-acting-user ${JSON.stringify(acting)}. A pending ` +
            `invitee is a user the session token names, so the mark goes only beside "required".`,
        );
        check(
          route === "/v1/me" || route.startsWith("/v1/me/"),
          `${where}: carries x-pending-invitee on ${route}. A user whose invitation is still waiting acts ` +
            `under /v1/me alone, where the invitation operations are.`,
        );
      }
      if (acting === "required") {
        check(
          operation.responses?.["401"] !== undefined,
          `${where}: requires a session token naming a user and declares no 401, the answer to a ` +
            `token that names none.`,
        );
      }
      if (WRITE_METHODS.has(method) && scope !== NO_SCOPE) {
        check(
          operation.responses?.["400"] !== undefined,
          `${where}: is a write and declares no 400, the answer to a malformed body or header.`,
        );
      }
      if (scope === ANONYMOUS_SCOPE) {
        check(
          method === "get",
          `${where}: carries x-pkey-scope "${ANONYMOUS_SCOPE}" and is a ${method.toUpperCase()}. That ` +
            `scope is the reads that act as nobody. An operation that acts as a member takes ` +
            `"${MEMBER_SCOPE}".`,
        );
      }
    }
  }
}

// --- 2. no declared scheme goes unreferenced --------------------------------
// A scheme no requirement mentions is a credential an SDK has no reason to emit
// a setter for, so it is describable in the reference and unreachable from a
// client. That is how a token ends up documented in prose and impossible to
// send.
for (const [surface, document] of Object.entries(documents)) {
  for (const name of Object.keys(document.components?.securitySchemes ?? {})) {
    check(
      referenced[surface].has(name),
      `openapi/${surface}.yaml: declares the "${name}" security scheme, which no security ` +
        `requirement names. No generated client will emit a setter for it.`,
    );
  }
}

// --- 5. the schemes have not drifted between the surfaces -------------------
// The same credential described two ways is the defect this catches: an
// integrator reading one reference learns something the other one denies. The
// schemes are authored once under openapi/shared/security/ and referenced from
// both index.yaml files, so a difference here means one of them is written
// inline in a surface rather than referenced.
{
  const api = documents.api.components?.securitySchemes ?? {};
  const tiles = documents.tiles.components?.securitySchemes ?? {};
  for (const name of new Set([...Object.keys(api), ...Object.keys(tiles)])) {
    if (api[name] === undefined || tiles[name] === undefined) {
      check(
        false,
        `security scheme "${name}" is declared on ${api[name] === undefined ? "tiles" : "api"} ` +
          `only. Both surfaces take the same credentials; a scheme on one and not the ` +
          `other tells an SDK the credential does not exist there.`,
      );
      continue;
    }
    check(
      JSON.stringify(api[name]) === JSON.stringify(tiles[name]),
      `security scheme "${name}" differs between openapi/api.yaml and openapi/tiles.yaml. ` +
        `Both should reach openapi/shared/security/${name}.yaml; one of them is written inline.`,
    );
  }
}

// --- 6. two operations of one shape answer with one set of statuses --------
//
// The failure this exists for is invisible one operation at a time. Two writes
// on the same surface, under the same scope, behind the same credential, taking
// the same path parameters, can be refused in the same ways and in no others,
// because everything that decides those refusals is the same. When their
// declared sets differ, one of them is wrong, and which one is a question a
// reader can only answer by reading both. `post` and `delete` in one file, on
// one path, with one parameter set, is the sharpest version: the file is the
// comparison, and the difference is still easy to miss.
//
// Only 401, 403 and 404 are compared, and 400 only among operations that agree
// about having a request body. Those are the statuses that follow from the
// credential and the parameters and from nothing else, which is why two
// operations are compared only when they also agree about taking query
// parameters: a query parameter can be malformed, which is a 400, and one that
// names a resource can be answered about, which is a 404, so a catalog read
// that takes none and a listing that takes several are not one shape however
// alike their paths are. The rest do not: 413 needs a body large enough to
// refuse, 409 needs state to contend for, 402 needs a product the organization
// may not hold or an operation that costs money, and each of those is a
// property of what the operation DOES or of the scope it sits behind rather
// than of how it is reached. Comparing them here would report a create and a
// delete as a disagreement every time.
const SHAPE_STATUSES = ["401", "403", "404"];
{
  const groups = new Map();
  for (const [surface, document] of Object.entries(documents)) {
    for (const [route, item] of Object.entries(document.paths ?? {})) {
      const shared = (item.parameters ?? []).map((p) => parameterKey(document, p));
      for (const method of METHODS) {
        const operation = item[method];
        if (operation === undefined) continue;
        const own = (operation.parameters ?? []).map((p) => parameterKey(document, p));
        const parameters = [...shared, ...own]
          .filter((name) => name.startsWith("path:"))
          .sort()
          .join(",");
        const takesQuery = [...shared, ...own].some((name) => name.startsWith("query:"));
        const security = JSON.stringify(operation.security ?? document.security ?? []);
        const hasBody = operation.requestBody !== undefined;
        const key = [
          surface,
          operation["x-pkey-scope"],
          security,
          parameters || "(no path parameters)",
          takesQuery ? "with query parameters" : "no query parameters",
          WRITE_METHODS.has(method) ? "write" : "read",
          hasBody ? "with body" : "no body",
        ].join(" | ");
        const declared = new Set(Object.keys(operation.responses ?? {}));
        const codes = [...SHAPE_STATUSES, "400"].filter((status) => declared.has(status)).sort().join(",");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ id: operation.operationId, codes });
      }
    }
  }
  for (const [key, members] of groups) {
    if (members.length < 2) continue;
    if (new Set(members.map((m) => m.codes)).size === 1) continue;
    check(
      false,
      `operations of one shape declare different refusals. Same surface, same x-pkey-scope, ` +
        `same security, the same path parameters and the same answers about query parameters ` +
        `and a request body, so ` +
        `they are refused in the same ways and in no others; one of these leaves a client ` +
        `without a typed branch.\n` +
        `    shape: ${key}\n` +
        members.map((m) => `    ${m.id}: ${m.codes || "(none)"}`).join("\n"),
    );
  }
}

// --- 7. a parameter that promises a status gets it declared ----------------
//
// A path parameter's description can promise a status, such as a 404 for an
// identifier that belongs to another parent. That is a promise made once, in one
// component, and read by every operation that takes it, so an operation that
// does not declare the status leaves a generated client with no typed branch on
// the one answer the parameter exists to explain.
//
// Read off the parameter's own description rather than configured here, so the
// promise and the rule cannot drift: a parameter that stops naming a status
// stops being checked for it, which is the correct behaviour.
{
  const PROMISE = /\b(?:answer(?:s|ed)?|is|gets?|returns?)\s+(?:a\s+)?`?(40\d)`?\b/gi;
  for (const [surface, document] of Object.entries(documents)) {
    for (const [route, item] of Object.entries(document.paths ?? {})) {
      for (const method of METHODS) {
        const operation = item[method];
        if (operation === undefined) continue;
        const declared = new Set(Object.keys(operation.responses ?? {}));
        for (const parameter of [...(item.parameters ?? []), ...(operation.parameters ?? [])]) {
          const resolved = dereference(document, parameter);
          if (resolved?.in !== "path") continue;
          const description = resolved.description ?? "";
          for (const [, status] of description.matchAll(PROMISE)) {
            check(
              declared.has(status),
              `openapi/${surface}.yaml: ${operation.operationId}: the ${resolved.name} ` +
                `parameter's description promises a ${status}, and the operation declares no ` +
                `${status} response. Either declare it, or stop promising it on the parameter ` +
                `every other operation reads.`,
            );
          }
        }
      }
    }
  }
}

// --- 8. the share grant and the operations in it name each other -----------
//
// `ShareToken`'s description enumerates what a link reaches, and the
// enumeration is the only place a reader can learn it: nothing in the document
// gathers the operations that accept the scheme. An operation added to the
// grant and not to the prose is a capability nobody knows about; a name in the
// prose that no operation declares is a promise the contract does not keep.
// Asked in both directions, because each failure is silent on its own.
{
  const prose = documents.api.components?.securitySchemes?.ShareToken?.description ?? "";
  const granted = [];
  for (const [surface, document] of Object.entries(documents)) {
    for (const item of Object.values(document.paths ?? {})) {
      for (const method of METHODS) {
        const operation = item[method];
        if (operation === undefined) continue;
        const accepts = (operation.security ?? []).some((requirement) =>
          Object.keys(requirement).some((name) => name.startsWith("ShareToken")),
        );
        if (accepts) granted.push({ id: operation.operationId, surface });
      }
    }
  }
  for (const { id, surface } of granted) {
    check(
      prose.includes(id),
      `${id} accepts a share token (openapi/${surface}.yaml) and the ShareToken scheme does ` +
        `not name it. The scheme's description is the only place a reader can learn what a ` +
        `link reaches; an operation in the grant and not in the prose is a capability nobody ` +
        `can find.`,
    );
  }
  const names = new Set(granted.map((entry) => entry.id));
  const operationIds = new Set();
  for (const document of Object.values(documents)) {
    for (const item of Object.values(document.paths ?? {})) {
      for (const method of METHODS) {
        if (item[method]?.operationId) operationIds.add(item[method].operationId);
      }
    }
  }
  // Every operationId the prose names is either in the grant, or named as
  // something the grant does NOT reach, which is half of what the description is
  // for. The second case is recognised by the sentence it sits in rather than
  // guessed at: a name inside a paragraph that says "not", "out" or "never" is
  // being excluded on purpose.
  for (const sentence of prose.split(/(?<=\.)\s+/)) {
    const excluding = /\b(not|never|out|refused|cannot|no)\b/i.test(sentence);
    for (const id of operationIds) {
      if (!sentence.includes(id)) continue;
      if (names.has(id) || excluding) continue;
      check(
        false,
        `the ShareToken scheme names ${id} as reachable and that operation does not declare ` +
          `the scheme, so a generated client cannot send a share token to it. Either add the ` +
          `requirement or say in the prose that the grant does not reach it.`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} authentication problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}
console.log("The credentials agree with each other.");
