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
| `registry.yaml` | one entry per capability: a stable id, one sentence, its layer, the fixture that proves it, and for a public rule of the transport, geo and map layers the names each SDK publishes it under, in that SDK's own spelling |
| `fixtures/**.json` | golden inputs and their exact outputs |
| `hot-paths.yaml` | one entry per hot path, work run per pointer frame, per camera frame or per dispatch: a stable id, the SDKs that keep a budget test of it, and the sentence saying what the budget holds. The numbers are each SDK's |
| `trail.yaml` | Trail, the sample app every native SDK ships: the settings it reads, its steps, each an id and one sentence, the accessibility ids its journey finds an element by, the journey every SDK's device test walks through it, and the placeholders its measured build is compiled with |
| `trail/itinerary.json` | Trail's demo itinerary, a published itinerary as `getItinerary` answers it, which every app ships a byte-identical copy of |
| `PARITY.md` | capability × SDK, assembled from each SDK's conformance report |
| `model.json` | the shapes, restated once for every generator: both bundles and the SDL as one language-neutral document. Built, never authored |
| `elements/words.json` | the words the elements put on screen, by language and section, and each label language's name in itself. Authored |
| `elements/tokens.json` | the colours of the elements' design tokens, light and dark, the colour of each shadow and of the waypoint line, the cursor's dash, and the measures of the panels, the readout and the watermark. Authored |
| `elements/glyph-names.yaml`, `elements/artwork.yaml` | Mountaya's glyph names mapped onto Lucide's, and Mountaya's own drawings. Authored |
| `elements/watermark.svg` | the Mountaya watermark every map draws unless its organization holds white label, the source of its drawing in `glyphs.json`. Authored |
| `elements/glyphs.json` | the marker set, the control set and the drawings, as markup. Built, never authored |
| `elements/NOTICE` | Lucide's licences, which every copy of its markup carries |

## The one file here that is a shape

`model.json` is the exception to the first sentence above, and it is here because of who reads
it. A generator in each language would otherwise settle the same questions on its own: which of
three encodings says a value may be null, what an inline schema is called, whether an operation
takes a share token, what the full selection of a query is and in which order. Two generators
that settle one of them differently ship two SDKs that disagree, and no fixture sees it, because
each is consistent with itself.

So those questions are answered once. `scripts/generate/build-sdk-model.mjs` reads the two bundles and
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
| `rest`, `tiles` | one OpenAPI surface each: `origin`, `operations`, `templates`, `schemas`, and `webhooks` where the surface sends any |
| `data` | the Data API: `origin`, `endpoint`, `operations`, `objects`, `inputs`, `enums`, `scalars` |

**What a printer read is named by `modelDigest`**, since `contract` names a tag and the files move
between two. It is the SHA-256, as 64 lowercase hexadecimal characters, of five files in this
order, `sdk/model.json`, `sdk/elements/words.json`, `sdk/elements/tokens.json`,
`sdk/elements/glyphs.json` and `sdk/elements/NOTICE`, each written as its path from the
repository's root, a line feed, its length in bytes in decimal digits, a line feed and then its
bytes as the repository holds them. Any language reproduces it with a plain SHA-256, and
`mise run sdk:digest` prints it. A printer that prints from `model.json` writes it
beside the tag it reads from `contract`, in its printed header and beside its schema version
constant, and every SDK's conformance report carries it as `modelDigest`, which `check:sdk` holds to
the digest of the files here (`SPEC.md` §11); an SDK whose client is generated from the bundles, as
TypeScript's is, records it in its report alone. The model does not carry its own digest, which would change the bytes it is
taken of.

**A type** is one node, and `nullable: true` may sit on any of them. All three ways a bundle
says "may be null" arrive as that one flag.

| `kind` | Also carries |
| --- | --- |
| `string`, `integer`, `number`, `boolean` | `format` as the bundle spells it; `const` for a fixed value; `name` and `enum` for an inline closed set, and `enumNames`, each member's `x-enum-varnames` name in the order of `enum`, where the bundle names them, as every listing's `sort` does |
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
in a `response`, or both, and `unit` saying which unit of a client declares it (`SPEC.md`, "The
three layers, in every language"): `admin` where operations of the admin unit and webhook events
reach it and nothing the core holds does, and `core` everywhere else. The core holds its
operations and templates, the envelope and the GeoJSON geometries every SDK declares by hand, the
components `CORE_SCHEMAS` in `scripts/lib/sdk-units.mjs` keeps because an SDK's hand-written core
names them, and everything each of those reaches, through a reference, a parent an object
`extends` or a member of a union. So nothing in the core reaches a component of the admin unit.

| `kind` | Is |
| --- | --- |
| `object` | `properties`, each with `name`, `required` and `type`, `secret: true` where the bundle marks its value `x-secret`, a credential a printer never prints whole, and `closed: true` where the component refuses every key it does not declare. A composed component is flattened, parents first: `extends` names them and an inherited property says where it is `from` |
| `enum` | `valueType`, and `members` with the wire `value` and the `name` from `x-enum-varnames`. A member of the publishable-key scope enum that reaches what other scopes do lists them under `includes`, from `x-pkey-scope-includes`, and one a key must carry other scopes beside lists them under `needs`, from `x-pkey-scope-needs` |
| `union` | a discriminated one: `discriminator` and `members`. Each member's own discriminator property carries `discriminatorValue` |
| `alias` | another `type` under this name |
| `geojson` | one of RFC 7946's shapes, named by `geometry`. An SDK declares these once by hand |

A schema with `role: "envelope"` is part of the response envelope every operation shares,
which an SDK also declares once by hand.

A property that is not `required` and is `nullable`, on a schema a request sends, has three
states: left out, a value, and `null`. Nothing else in the model marks it.

**An operation** carries `operationId`, `method`, `path`, `namespace`, `unit`, `scope`,
`idempotent`, `timeoutMs`, `idempotencyKey`, `conditional`, its parameters, its `pagination`,
its `requestBody`, its `success`, its `errors` and, where it writes, its `tasks`.

- `unit` is the unit of a client the operation belongs to: `admin` where its `namespace` is in
  the `admin` group, and `core` for every other operation and every template, the Tile API's
  included. A printer prints each operation into its unit and decides no unit of its own.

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
  each of the first five decides, and that the sixth decides nothing locally.
- `requestBody` lists, under `content`, each media type the operation takes a body in, with its
  `type`, and on a form its `encoding` where the bundle states one: each part by its `property`, with
  the `contentType` that part carries where its caller names none, in code-unit order of the parts.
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
- `tasks` lists the tasks a write runs, each by the name its `x-task` gives it and
  `openapi/api/tasks.yaml` defines: one, or several where the request decides which, as
  `postItinerarySegment` names `itinerary.segment.create` and `itinerary.segment.insert`. It is
  absent where the operation names none, on every read and on `postOrganizationLookup`.

**A webhook** is one entry of `webhooks`, one per public event type, in the order of their
`type`: the `type` its payload is narrowed to, its `unit`, which is `admin` on every one since
receiving an event is the admin unit's, the `envelope` component every payload is, the
`object` component its `data.object` holds, `previousAttributes` where its
`data.previous_attributes` can carry fields, naming each, and its `summary` and `description`. A
generator types each event by its `type` from this list, and reads the envelope and the object as
components of the same surface, each with the `usage` `response`, since an endpoint receives them
as a client receives an answer.

**A Data API operation** carries its `input`, its `resultType`, its `scopes`, its `timeoutMs`, the
budget the SDL's introduction states once for every operation of that API, its `credentials` and its
`success`, and the two things `SPEC.md` §5 makes contract: `selection`, the ordered tree of every
field, and `document`, the exact bytes sent when a caller narrows nothing. `credentials` are the six
facts a REST operation carries, read off the SDL's introduction, which states them once for every
operation: each requires a session token beside the publishable key, acts as no user, and takes no
share token and no secret key. `success.responses` is the one status a request that runs is answered
with, 200, whatever its fields answer, with the headers it declares, none, as a REST operation's
lists its own.

### What is not in it

Examples, code samples, tags, validation constraints and the security schemes themselves stay
in the bundles, which remain the description. If you are generating your own client, generate
from the bundles and the SDL: this format has its own version and is free to change from one
tag to the next.

## The elements' data

`elements/` holds what the elements draw with and no fixture carries, so that a button says the
same words, in the same colours, with the same glyph, in every SDK. Every SDK prints `words.json`,
`tokens.json` and `glyphs.json` into its own language, and each SDK's check of its printed sources
reads them.

- **`words.json`**: `endonyms`, each label language's name in itself, which no language translates;
  and `languages`, each language's sections, each section's words by key. A word is a string, a
  template holding `{name}` placeholders the element fills with values the locale services wrote,
  or a counted word: an object of the forms CLDR's plural rules name, `other` among them, from
  which the element takes the form its language names for the count, and `other` where the word
  states none. Any other object is a group of words. Units are no words.
- **`tokens.json`**: `colors`, `shadows`, `dashes` and `layout`, by token name. A colour is `hex`,
  six lowercase hexadecimal digits, with an `opacity` between 0 and 1 where it is translucent; a
  token reads its `dark` value under the dark scheme where it states one and its `light` value
  otherwise. A shadow lists the colour of each layer in order and a dash its lengths, alternately
  drawn and skipped. A measure of `layout` is a plain number that reads alike in both schemes, a
  length in logical pixels or, where its name ends in `columns`, a count of columns: a panel's width,
  the map width at which it fills and the room it keeps under it there, its pictures' heights, its cards' sizes and columns, the
  readout's width, and the watermark's width and inset (`SPEC.md` §7 and §15). Every other size,
  radius, font, padding and shadow offset is each platform's own.
- **`glyphs.json`**, built by `npm run build` from `glyph-names.yaml`, `artwork.yaml`, the SVG files
  it names and the icons of the pinned `lucide-static`: `marker` and `control`, each a set stating
  its `paint`, `strokeWidth` and `viewBox` and its `glyphs`, each glyph its `name`, the `lucide`
  icon it borrows and its `markup`; and `artwork`, Mountaya's own drawings, each with its `viewBox`
  and its `shapes`, a shape's `fill` and `stroke` a colour or a token of `tokens.json`. A drawing
  `artwork.yaml` reads from an SVG file, as the watermark is read from `watermark.svg`, may also
  state a shape's `fill` as a `linear` gradient, its ends `from` and `to` in the drawing's units and
  its `stops`, each an `offset` from 0 to 1 and a colour; its `opacity`, at which the whole drawing,
  its shadow included, is laid over the map; and its `shadow`, the silhouette offset by `dx` and
  `dy`, blurred by a Gaussian of the standard deviation `blur`, in the drawing's units, and painted
  in a colour beneath the shapes and never over them. Every drawing is clipped to its box. So an SDK
  draws each from path data and plain numbers, with no SVG renderer, and `npm run check` holds the
  table to the file it was read from. A glyph's markup is what `geo.icons.glyph-parse` reads, and a
  set paints it in the current colour. A name is unique within its set, and the same name may
  stand in both.
- **`NOTICE`** carries the pinned package's licence verbatim, and every printed copy of the
  markup carries it too.

`check:sdk` holds the directory to these rules: each file parses, every word stands in every
language with the same placeholders, every glyph a fixture's `constants` name stands in the glyph
table, every token states a light value, and `NOTICE` carries the pinned package's licence at its
version.

## Trail

Trail is the sample app each native SDK ships, runs in its device tests and measures in its
app-size gate, and `trail.yaml` is what those apps have in common: the settings an app reads and
the scopes each needs, the steps it does, each an id and one sentence, the accessibility ids its
journey finds an element by, the journey every SDK's device test walks through it, and the
placeholder each setting is compiled in with in the build an app-size gate measures. The toolkit
and the words on screen are each SDK's own; what each step does is this file's, and an app marks
the code that does a step with a `trail: <id>` comment, which its SDK's gate holds to the list in
both directions, beside refusing a key or a session token committed under the app.
`trail/itinerary.json` is the demo an app shows and follows where no itinerary id is set, and with
no key at all: a published itinerary as `getItinerary` answers it, whose segments carry their own
steps and whose named waypoints stand where its segments meet, so the one route
`readItineraryRoute` joins from it says a waypoint on the way and arrives only at its end. Every
app ships a byte-identical copy and decodes it with its SDK's own types. `check:sdk` holds the two
files to each other and to the contract (`scripts/check/sdk/check-sdk-trail.mjs`): the scenario to its shape,
the demo to `model.json`'s `ItineraryWithDetails`, and the journey to the demo, whose route must
say the waypoint instructions the journey expects and be short enough for the replay to arrive in
the time the journey gives it. `version` moves whenever the scenario changes what an app does,
since each SDK's size baseline records the version it was measured against.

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

**Here:** `scripts/check/sdk/check-sdk-registry.mjs` fails on a fixture no registry entry names (a rule
that is proven and never claimed, so no port author learns it exists) and on an entry naming a
fixture that is not on disk (a rule every SDK reports conformance against with nothing proving
it). It also holds each entry's `published` to its shape, owed on every `api: true` entry of the
transport, geo and map layers and refused on any other: exactly the four columns, `typescript`,
`dart`, `swift` and `kotlin`, each `scoped` or a list of names written as that SDK's own API
record prints them, none twice (the forms are in `scripts/lib/sdk-columns.mjs`). And it holds
every conformance report written against the current registry to its SDK's column: the names
the report lists under `published`, those its SDK's gate found declared, must be the column's,
exactly, and a `scoped` column a capability the report says is `scoped`. A name the column lists
and the report lacks is one the SDK does not declare; a name the report lists and the column
lacks is a report written against another column, which writing the report again replaces. A
report written against the current registry also carries `modelDigest`, the digest of the model and
the elements' data its SDK printed from and ran against, and the gate fails one whose digest is
missing or is not the digest of the files here, so a contract change is finished only once every
SDK has printed its client again and written its report. A report is `sdk`, `registryVersion`,
`modelDigest`, `capabilities`, each id `pass`, `fail` or `scoped`, and `published` (`SPEC.md` §11).
It runs in `npm run verify`.

**In each SDK repository:** a gate that fails on a registry entry with no conformance test, and
on a name of its own `published` column that its public API record lacks, compared exactly.
That one cannot live here, because this repository cannot see an SDK's tree, and the first one
cannot live there, because an SDK cannot see whether a fixture here is orphaned. The report is
where the two meet: it carries what the SDK's gate found, and the gate here compares it.

`hot-paths.yaml` is read the same two ways. `scripts/check/sdk/check-sdk-hot-paths.mjs` holds each entry to
its shape, a kebab-case id listed once, the SDKs that budget it drawn from the four, and a
sentence saying what the budget holds, and refuses a budget's number, which lives beside its test
in each SDK, since a React render, a Flutter rebuild, a SwiftUI body and a Compose recomposition
are different units. Each SDK listed for an entry fails its own gate without a test titled
`hot-path budget <id>:` that runs and asserts its count against a budget constant declared beside
its subject. A language whose test names cannot hold that title, as a JVM method's name cannot hold
`:`, writes it in its identifier form, `hotPathBudget` then the id in UpperCamelCase,
`hotPathBudgetRouteMeasure…` (`SPEC.md` §10).

## Changing something

- **Adding a capability** is a minor tag: a registry entry and a fixture, together. The gate
  refuses either one alone.
- **Changing a fixture's expected values** is a breaking tag, a major one from 1.0 and a minor
  one below it. Every SDK in the field reports conformance against them, so the registry's
  `version` moves with it, and with every capability removed, and `PARITY.md` reads a report
  written against the previous registry as no report at all.
- **A family of capabilities lands when its work starts**: its registry entries, fixtures and
  prose together, never ahead of it, so each SDK's coverage gate lists only the family in flight.
- **A family that changes the expected values of capabilities already published changes them
  under one registry `version`**, so a report written against the version before reads as no
  report once, not once per amended fixture.
- **A capability id is never renamed**, and never reused for something else. An SDK's report is
  keyed on it.
- **A fixture is never edited to make a test pass.** A disagreement is a defect in the SDK or a
  defect in the contract, and the second is resolved here.
- **`model.json` is never where a change is made.** A wrong shape in it is a defect in a bundle,
  in the SDL, or in the script that derives it. `modelVersion` moves when a key is removed,
  renamed or changes meaning, when a `kind` is added or removed, or when a rule changes so that
  the same contract yields different facts. It does not move for an added key, or for content
  that changed because the contract did.
