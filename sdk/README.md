# `sdk/`

The half of the contract that is not a shape.

`openapi/` and `graphql/` describe what an operation takes and returns, and a generator turns
that into types and methods in any language. They cannot describe when a request is repeated,
how a session token is kept fresh, which failure maps to which class, how an elevation series is
derived, or which words a capability gate knows. All of that is contract too: every Mountaya
SDK has to do it identically, and none of it is in a bundle.

So it is here, carried by the same tag:

| File | Is |
| --- | --- |
| `SPEC.md` | the language-neutral behaviour contract, in prose |
| `registry.yaml` | one entry per capability: a stable id, one sentence, its layer, and the fixture that proves it |
| `fixtures/**.json` | golden inputs and their exact outputs |
| `PARITY.md` | capability × SDK, assembled from each SDK's conformance report |
| `model.json` | the shapes, restated once for every generator: both bundles and the SDL as one language-neutral document. Built, never authored |

## The one file here that is a shape

`model.json` is the exception to the first sentence above, and it is here because of who reads
it. A generator in each language would otherwise settle the same questions on its own: which of
three encodings says a value may be null, what an inline schema is called, whether an operation
takes a share token, what the full selection of a query is and in which order. Two generators
that settle one of them differently ship two SDKs that disagree, and no fixture sees it, because
each is consistent with itself.

So those questions are answered once. `scripts/build-sdk-model.mjs` reads the two bundles and
the SDL and writes one document that says what they say and decides nothing a language decides:
no type mapping, no identifier, no file layout. Each SDK repository owns the program that prints
its own language from it. `npm run build` writes it and `npm run check` rebuilds it and compares
bytes, exactly as they do the bundles.

### Reading it

A reader checks `modelVersion` first and refuses a number it was not written for. It refuses a
`kind` it does not know rather than skipping it, and ignores a key it does not know.

**Order lives in arrays.** Nothing is keyed by contract data. A list the sources order keeps
that order, because it is meaning: properties, enum members, parameters, media types, the SDL's
fields. A list the sources do not order is sorted by code unit.

| Key | Holds |
| --- | --- |
| `modelVersion` | the version of this format, which is not the contract's |
| `contract` | the tag in `VERSION` |
| `rest`, `tiles` | one OpenAPI surface each: `origin`, `operations`, `templates`, `schemas` |
| `data` | the Data API: `origin`, `endpoint`, `operations`, `objects`, `inputs`, `enums`, `scalars` |

**A type** is one node, and `nullable: true` may sit on any of them. All three ways a bundle
says "may be null" arrive as that one flag.

| `kind` | Also carries |
| --- | --- |
| `string`, `integer`, `number`, `boolean` | `format` as the bundle spells it; `const` for a fixed value; `name` and `enum` for an inline closed set |
| `array` | `items` |
| `map` | `values`, and `keys` where the bundle constrains them |
| `object` | an inline object: `name`, `properties`, `additional` where other keys are allowed, and `closed: true` where the bundle refuses every key it does not declare, as every object a request body reaches does |
| `union` | an inline `oneOf` with no discriminator: `name`, `members` |
| `ref` | `name`, a component of the same surface |
| `null` | nothing: a value that is always null, which a success with no payload declares at `data` |
| `any` | nothing: the bundle declares no type |

An inline schema has no name in the contract and needs one in every language, so the model
names it from where it sits, and a reader uses that name as written.

**A schema** is a component, with `usage` saying whether it is sent in a `request`, received
in a `response`, or both.

| `kind` | Is |
| --- | --- |
| `object` | `properties`, each with `name`, `required` and `type`, and `closed: true` where the component refuses every key it does not declare. A composed component is flattened, parents first: `extends` names them and an inherited property says where it is `from` |
| `enum` | `valueType`, and `members` with the wire `value` and the `name` from `x-enum-varnames`. A member of the publishable-key scope enum that reaches what other scopes do lists them under `includes`, from `x-pkey-scope-includes`, and one a key must carry other scopes beside lists them under `needs`, from `x-pkey-scope-needs` |
| `union` | a discriminated one: `discriminator` and `members`. Each member's own discriminator property carries `discriminatorValue` |
| `alias` | another `type` under this name |
| `geojson` | one of RFC 7946's shapes, named by `geometry`. An SDK declares these once by hand |

A schema with `role: "envelope"` is part of the response envelope every operation shares,
which an SDK also declares once by hand.

A property that is not `required` and is `nullable`, on a schema a request sends, has three
states: left out, a value, and `null`. Nothing else in the model marks it.

**An operation** carries `operationId`, `method`, `path`, `namespace`, `scope`, `idempotent`,
`timeoutMs`, `idempotencyKey`, `conditional`, its parameters, its `pagination`, its
`requestBody`, its `success` and its `errors`.

- `templates` holds the routes marked `x-sdk-ignore`, in the same shape. They are apart from
  `operations` so a generator that binds a method to each entry of that list cannot bind one.
  They are the routes a map renderer fetches on its own, the tiles and the base map's style,
  TileJSON, sprite and glyph documents, so a template's `success.kind` is always `binary`, a
  JSON document a renderer reads as it arrives included. Such a document is named under
  `success.documents`, each with its `mediaType` and its `type`, so a generator documenting the
  route can say what arrives there.
- `credentials` is six facts, each read from what the operation declares and none from its
  method: `actingUser`, the operation's `x-acting-user` (`required`, `optional` or `none`), and
  five booleans, `acceptsShareToken`, `requiresSession`, `requiresSecretKey`,
  `takesNoCredential` and `pendingInvitee`, the operation's `x-pending-invitee`, true where a
  user whose invitation is still waiting is answered as a member is. `SPEC.md` §1 says what
  each of the first five decides.
- `timeoutMs` is the operation's `x-timeout-ms`, the most the API spends on it before it answers
  a 504, which every operation but an event stream states and from which a client derives the
  time budget of an attempt (`SPEC.md` §2).
- `headerParameters` lists the headers a caller sets. Four headers are the client's and are
  never among them: `Accept-Language`, which the client sends on every request,
  `Last-Event-ID`, which a stream's reopen sends, and `Idempotency-Key` and `If-Match`, which
  ride a call's own `idempotencyKey` and `ifMatch`. `idempotencyKey` and `conditional` say
  whether the operation declares those two.
- `pagination` is on an operation that pages by cursor, which takes `cursor` and `limit`:
  `sort` lists the orders its `sort` parameter takes, and `defaultSort` the one it sorts by when
  the caller names none, an empty list and null where it takes no `sort`.
- `success.kind` is `envelope` (with `data` and `metadata` where the operation narrows them),
  `event-stream` (with the `event` type) or `binary` (with its `mediaTypes`), one shape however
  many success statuses answer it. `success.responses` lists those statuses, each with the
  `headers` it declares, by `name`, `required` and `type`: a write that sets a state or answers
  the one already set answers 201 the first time and 200 after, and only the 201 names a
  `Location`.
- `notModified: true` is on a read that answers a conditional read from the caller's copy with
  a 304.
- `errors` lists the statuses the operation declares, with the `metadata` a status adds.

**A Data API operation** carries its `input`, its `resultType`, its `scopes`, its
`timeoutMs`, the budget the SDL's introduction states once for every operation of that API,
and the two things `SPEC.md` §5 makes contract: `selection`, the ordered tree of every field,
and `document`, the exact bytes sent when a caller narrows nothing.

### What is not in it

Examples, code samples, tags, validation constraints and the security schemes themselves stay
in the bundles, which remain the description. If you are generating your own client, generate
from the bundles and the SDL: this format has its own version and is free to change from one
tag to the next.

## Why fixtures rather than a reference implementation

The alternative is to name one SDK the reference and have the others match it. That is a
dependency wearing a different word: the second SDK becomes a translation of the first's module
list, its idioms leak into languages they do not belong in, and "is this correct" becomes "does
it agree with the TypeScript", which nobody can check without running the TypeScript.

A fixture is a JSON file. A Swift test reads it, a Kotlin test reads it, and neither one knows
the other exists. That is what makes "no bridges" checkable rather than aspirational.

`sdk-typescript` implements this contract and does not define it. The expected values in
`fixtures/` are the contract, and every implementation, that one included, is a claim about
them.

## The coverage gates

Two, one in each direction, because each catches a failure the other cannot see.

**Here:** `scripts/check-sdk-registry.mjs` fails on a fixture no registry entry names (a rule
that is proven and never claimed, so no port author learns it exists) and on an entry naming a
fixture that is not on disk (a rule every SDK reports conformance against with nothing proving
it). It runs in `npm run verify`.

**In each SDK repository:** a gate that fails on a registry entry with no conformance test.
That one cannot live here, because this repository cannot see an SDK's tree, and the first one
cannot live there, because an SDK cannot see whether a fixture here is orphaned.

## Changing something

- **Adding a capability** is a minor tag: a registry entry and a fixture, together. The gate
  refuses either one alone.
- **Changing a fixture's expected values** is a breaking tag, a major one from 1.0 and a minor
  one below it. Every SDK in the field reports conformance against them, so the registry's
  `version` moves with it, and with every capability removed, and `PARITY.md` reads a report
  written against the previous registry as no report at all.
- **A capability id is never renamed**, and never reused for something else. An SDK's report is
  keyed on it.
- **A fixture is never edited to make a test pass.** A disagreement is a defect in the SDK or a
  defect in the contract, and the second is resolved here.
- **`model.json` is never where a change is made.** A wrong shape in it is a defect in a bundle,
  in the SDL, or in the script that derives it. `modelVersion` moves when a key is removed,
  renamed or changes meaning, when a `kind` is added or removed, or when a rule changes so that
  the same contract yields different facts. It does not move for an added key, or for content
  that changed because the contract did.
