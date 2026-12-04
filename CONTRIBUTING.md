# Contributing

## What is authored, and what is built

Everything is authored here except four files, and knowing which four saves an edit that gets
undone:

- **`openapi/api/`, `openapi/shared/`, `openapi/tiles/` and `graphql/data/` are authored
  here.** Edit them here. That includes each surface's `index.yaml`, the barrel that lists
  its paths and declares its shared components, and on the Map Studio surface the entries of
  its `webhooks`, the task catalog `openapi/api/tasks.yaml`, which no bundle carries, and the
  signature test vectors beside the webhook entries.
- **`openapi/api.yaml` and `openapi/tiles.yaml` are built.** They are the bundles, produced
  by `npm run build` from the sources above, and they carry a DO-NOT-EDIT banner saying so.
- **`sdk/` is authored here and is neither.** It carries the behaviour every Mountaya SDK must
  reproduce identically and that no bundle can express: the retry schedule, the session-refresh
  timing, the error ladder, the geodesy, the unit vocabulary, the studio's closed sets. Its own
  `README.md` says how it is put together, and `npm run check:sdk` holds its registry and its
  fixtures to each other in both directions.
- **`sdk/model.json` is built**. It restates the two bundles and the SDL as one document for
  the SDK generators, `scripts/generate/build-sdk-model.mjs` derives it, and it carries its own
  DO-NOT-EDIT line.
- **`sdk/elements/glyphs.json` is built** too, the one file of the elements' data that is. It
  holds the glyph sets every SDK draws its markers and controls with, which
  `scripts/generate/build-sdk-elements.mjs` reads from Mountaya's names in `sdk/elements/glyph-names.yaml`,
  Mountaya's own drawings in `sdk/elements/artwork.yaml` and the SVG files it names, the
  watermark's `watermark.svg` among them, and the icons of the pinned `lucide-static`, and it
  carries its own DO-NOT-EDIT line. The words and the design tokens
  beside it are authored.

An edit to a built file is not rejected on the spot. It is overwritten by the next build, which
is a worse failure than a rejection because it happens later and to someone else. `npm run
check` is what turns that into a caught mistake.

## The layout

```
openapi/api/              Map Studio API sources: index.yaml, paths, components
openapi/api/webhooks/     one entry of the bundle's `webhooks` per public event type, and the signature vectors
openapi/api/tasks.yaml    every task: what triggers it and the webhook event types it records
openapi/shared/           schemas, enums, parameters and security schemes both OpenAPI surfaces reference
openapi/tiles/            Tile API sources
openapi/api.yaml          the built Map Studio bundle
openapi/tiles.yaml        the built Tile API bundle
graphql/data/*.graphqls   Data API: the schema, split by the domain each part answers
sdk/                      the behaviour contract every SDK implements, and its fixtures
sdk/model.json            the built SDK model: the bundles and the SDL as one document
sdk/elements/             the elements' words, tokens and glyph names, and the built glyph table
redocly.yaml              bundler configuration, and the decorators it applies
scripts/                  generate/ (the builds), check/ (the gates, check/sdk/ for the SDK contract's),
                          release/, lib/, and redocly/ (the decorators); scripts/README.md lists each
VERSION                   the contract tag these artifacts belong to
```

Inside each OpenAPI surface, every tree is split the same way:

```
openapi/api/
  index.yaml                       the barrel: every entry in it is a $ref
  paths/v1/<domain>/*.yaml         one file per path
  components/
    schemas/<domain>/*.yaml        the objects
    enums/<domain>/*.yaml          the enums, a peer tree rather than a subdirectory
    parameters/<domain>/*.yaml     the parameters an operation $refs through the barrel
```

## Where a file goes

Every authored tree is split by the domain that owns the thing, and the same domain names
are used in all of them: `paths/v1/<domain>/`, `components/schemas/<domain>/`,
`components/enums/<domain>/`, `components/parameters/<domain>/`. The domains are
`activity`, `agent`, `aiconfig`, `apikey`, `billing`, `collab`, `collection`, `itinerary`,
`layer`, `organization`, `usage`, `webhook` and `zone`, plus `common` for what belongs to
none of them. The webhook entries are split the same way, under `webhooks/<domain>/`, by the
domain of the resource the event is about.

Two consequences worth knowing before you add a file:

- **The directory is not part of any name.** A component name is global to its bundle, so
  two domains cannot both declare `Language`, and moving a schema from one domain to
  another changes no bundle and no generated client. `check:surfaces` fails a name
  declared twice, because the second one would be silently unreachable.
- **`index.yaml` holds no definitions.** Every entry in every `components` bucket is a
  `$ref`, without exception. A definition written inline there is the one component a
  reader has to look for in a second place, and the reasoning a parameter or schema
  carries belongs in the file beside it.

## Getting set up

```bash
entire repo clone /et/mountaya/schemas
cd schemas
sh .agents/setup   # mise, the Node and npm mise.toml pins, npm ci, the git hooks
```

`mise.toml` is the only place a tool version is written: [mise](https://mise.jdx.dev) installs
what it names, every run of the gate installs from the same file, and `check:node` holds
`package.json` to it. `mise run ci` and `mise run ci:quick` run on the pinned tools. Every
`npm run` below wants a shell mise is activated in, or `mise exec --` in front of it.

`mise install` also installs `oasdiff`, the OpenAPI diff the breaking-change gate runs. `npm ci`
installs [redocly](https://redocly.com/), plus `graphql` and `js-yaml` for the checks that read
the documents back, and `lucide-static`, the icons the glyph table is built from. There is no
service to run and no second repository to
check out. The build does need internet access, though: the shared response envelope and
error shapes are `$ref`d from a pinned tag of `mountaya/helix.go`, a public repository
outside this one, and resolved over HTTPS. They are inlined into the bundles, so a bundle
itself needs nothing.

## Making a change

```bash
# edit openapi/** or graphql/data/**
npm run build      # rebuild both bundles, sdk/model.json and sdk/elements/glyphs.json
npm run verify     # the gates that read the documents, while iterating
mise run ci        # every gate, on the Node floor and on the pinned Node, before every push
```

**CI runs the gate on every push.** Depot CI runs `mise run ci` for every push to Entire
(`.depot/workflows/ci.yml`), and its result shows as checks on the commit and the trail. Run it
yourself before you push: it is described under [The gates](#the-gates).

`verify` runs the gates below in order. Run them individually while iterating if you would
rather see one failure at a time:

```bash
npm run check             # the bundles and the SDK model still match what they were built from
npm run lint              # both bundles are valid OpenAPI
npm run check:leaks       # nothing internal in anything that ships
npm run check:docs        # every operation carries the documentation a client needs
npm run check:surfaces    # the three surfaces agree, and with VERSION
npm run check:composition # each schema composes the way it reads
npm run check:auth        # the credentials agree with each other
npm run check:errors      # the documents agree about what a client may be sent
npm run check:fields      # one property name means one thing everywhere it is declared
npm run check:http        # every operation uses HTTP the way the introduction says it does
npm run check:examples    # every example satisfies the schema it sits on
npm run check:events      # the writes, the tasks and the webhook events name each other, and the payloads stay lean
npm run check:sdk         # the SDK registry, its fixtures, the reports, the hot paths, Trail and the elements' data agree
```

Commit the rebuilt bundles and the rebuilt model alongside the source change. They are generated, but they are
committed: the whole point of publishing them is that a consumer can load one without
checking this repository out or installing anything.

## What the bundler does to the sources

Five decorators run during `npm run build`, registered in `redocly.yaml`. Each exists because
the thing it fixes cannot be fixed in the sources: the shared envelope and error components
are `$ref`d from another repository, and a key written beside a `$ref` is dropped by most
generators and tools, so the only moment those documents exist to be edited is after they are
inlined.

| `scripts/redocly/…` | What it does |
|---|---|
| `strip-go-extensions` | Removes the `x-go-*` keys the shared response components carry for their own generator, so a bundle carries none |
| `rewrite-upstream-descriptions` | Restates the envelope's descriptions in terms of what arrives on the wire, rather than the program that produced it |
| `name-envelope-components` | Renames the components keyed by status code, so `400` becomes `BadRequestResponse`, and exports the list of response names it assigns |
| `describe-envelope` | Documents the envelope and error shapes the sources cannot annotate, declares `extensions.code` as a closed enum, and exports the list of envelope schemas it documents |
| `declare-common-headers` | Declares the headers every answer of a kind carries on every such response: `X-Request-Id` on every answer, `WWW-Authenticate` on every `401`, `Allow` on every `405`, and `Idempotent-Replayed` on every answer of an operation that takes `Idempotency-Key` that a repeat of its key can be answered with, each pointing at the header component the surface's barrel registers |

`name-envelope-components` is the one worth knowing about if you generate a client. A schema
name is a type name in every language, and none of them has a type called `400`, so each
generator invents its own escape and the same contract ends up with a differently named error
type in each SDK. Naming them once here means every language agrees. The two lists the last
two export are what `check:surfaces` reads to tell an envelope component from one the barrel
forgot to register.

None of the five is a license to let something wrong into a source, and they are not all held
to that by the same gate. The three that remove or rewrite are covered by `check:leaks`, which
scans for the internal vocabulary they exist to keep out, so one that silently stops matching
fails `npm run verify` rather than shipping. `describe-envelope` and `declare-common-headers`
remove nothing: they only add, and they never overwrite what a source already declares, so
there is no leaked vocabulary for that check to find; `check:http` asks that every response
carries the headers the second one declares. What holds it is `npm run check`, which rebuilds the bundles and compares
them byte for byte against the committed ones, and `check:docs`, the documentation floor those
descriptions exist to clear.

## Writing a source

Six things that will not announce themselves: a build, a lint and a bundle all pass on each.

- **Publication is which files exist.** Everything reachable from `openapi/api/index.yaml` and
  `openapi/tiles/index.yaml` ships, and nothing authored anywhere else does. Adding an operation
  publishes it, and from 1.0 a published `operationId` cannot be taken back, so apply the
  credential test under `check:auth` below before writing the file rather than after.
- **A new `x-` extension needs registering.** `EXTENSIONS` in
  `scripts/check/check-schema-composition.mjs` is a closed allowlist: an extension missing from it
  fails `check:composition`, and nothing in `build` or `lint` says so. Registering it is half the
  job: the README documents what each one means, and an extension a generator reads but nobody
  documented is the next reader's puzzle.
- **The credentials are written once.** An operation-level `security` REPLACES the
  document-level one, so an override written to ADD a share token silently DROPS the
  session-token alternative from every generated client; `check:auth` fails on it. The four
  schemes live once under `openapi/shared/security/` and are `$ref`d from both surfaces; do not
  inline one.
- **helix `$ref`s are pinned to a TAG, and every status is written the same way.** Every
  one of them points at `helix.go/refs/tags/<tag>/...`. Never a branch: a branch ref makes
  the bundles rebuild differently on a day nobody changed anything here, and
  `grep -c refs/heads openapi/` is how you check. Every shared error response is `$ref`d
  from that URL at the operation that declares it, `504` included: an alias in `index.yaml`
  for a single shared status would give it an indirection the others do not have without
  shortening a tag bump, which is a sweep over every use of every status either way. The
  `responses` components a barrel declares are not aliases: each declares a header the
  shared response cannot carry around the shared body. Both surfaces' `TooManyRequests`
  declares the required `Retry-After` (and the rate-limit fields on the Tile API), and the
  Map Studio API's `TooManyRequestsOrLimitReached` (the `429` of an operation that can also
  meet a ceiling, coded `LIMIT_REACHED`, whose `Retry-After` is therefore not required),
  `PreconditionFailed` (the `412`, with the current `ETag`) and `IdempotencyKeyInUse` (the
  `409` of a key still running, with `Retry-After`, or of one whose first answer cannot be
  replayed, naming that answer) are the others; every operation's `429`, `412` and key-only
  `409` refers to them, and `CEILINGS` in `scripts/check/check-http-semantics.mjs` names the
  operations whose `429` is the one that can be a ceiling. The response headers every answer
  of a kind carries are declared at bundle time by `declare-common-headers` (above), never
  written into a path file. A status written the long way, an explicit `description:` beside
  a `content.schema.$ref`, hoists the schema and no response component: that is the form
  every 402, 403, 404, 405, 409 and 503 uses, because most generators and tools drop a
  `description` written beside a `$ref` and those six carry one.
- **An array bound can generate a tuple in place of the array.** The TypeScript generator
  reads `minItems` and `maxItems` as tuple lengths whenever the result is small, which is
  when `maxItems * (maxItems + 1) - minItems * (minItems - 1)` comes to less than 60. Two
  forms come out of that right: a `minItems` EQUAL to its `maxItems` is the fixed tuple it
  says it is, which is how `Boundaries.bbox` generates `[number, number, number, number]`,
  and a `minItems` with no `maxItems` generates `[T, T, ...T[]]`. Every other small
  combination comes out wrong or unusable. A `minItems: 2` beside a `maxItems: 3` generates
  `[] | [number]`, which the schema's own example does not satisfy, so a GeoJSON position
  declares its floor of two and states its ceiling of three in prose. A bare `maxItems: 6`
  generates a seven-member union of tuples no ordinary array operation type-checks against,
  which is why `ZoneSource.ranges` states its ceiling in prose. A bare `maxItems` of 8 or
  more is safe and generates a plain array. A bound on an array whose items are THEMSELVES
  arrays is wrong at any size, because the element type comes out one level too deep. Where
  the bound cannot be declared, the ceiling goes in the `description` and the server enforces
  it. The `prefixItems` spelling that would give longitude and latitude separate ranges is no
  way round this: the generator honours the prefix and drops the optional altitude.
- **The SDK model refuses what it cannot state.** `scripts/generate/build-sdk-model.mjs` refuses
  a schema keyword, a format or a response shape it does not know rather than skipping it, so a
  new construct in a source stops the build until the model's format can state it.

## The gates

`npm run check` is the one that matters, and it is the one nothing else can stand in for. A
bundle is a build artifact, so a path or component edited and merged without a rebuild
leaves `openapi/api.yaml` parsing fine, linting clean, and describing the previous contract
and every other check passes. The check rebuilds both bundles into a temporary directory and
compares bytes, so a stale path file fails as loudly as a stale schema. It then rebuilds
`sdk/model.json` from those bundles and the SDL and compares it the same way: the model is what
the native SDKs are generated from, so a stale one is a stale client in every language at once.
Last, it rebuilds `sdk/elements/glyphs.json` from its names, its drawings and the pinned
`lucide-static`, so a mapping edited or a pin moved without a rebuild fails the same way.

`mise run ci` is the whole gate, and CI runs it on every push. It runs `npm run ci` twice, each
from a fresh `npm ci`: first on the floor `engines.node` advertises, through
`mise exec node@<floor>`, then on the version `mise.toml` pins. The floor is written in the task
as well as in `engines.node`, because a task that read it from `package.json` would need a
template mise asks to trust, and `check:node` holds the two to each other. The floor runs first
and a failure there stops the gate, since a change that breaks the floor is not ready on the pin
either. Within a run the gates go in the order a failure is cheapest to read: questions about the
repository first, then the committed artifacts read as they are, then `verify`, then the
comparison with the previous tag. `mise run ci:quick`, what the pre-commit hook runs, is
`npm run lint` alone.

```bash
npm run check:repository  # LICENSE is present; .DS_Store and local agent state are not tracked
npm run check:version     # VERSION is a contract tag, and CHANGELOG.md has a dated section or [Unreleased] entries for it
npm run check:node        # mise.toml, its ci task, engines.node and packageManager agree, and this is the floor or the pin
npm run check:commits     # no commit this branch would push carries an unfinished note in its message
npm run check:extensions  # both bundles parse and declare OpenAPI; x-pkey-scope, x-sdk-namespace and x-sdk-ignore are well formed
npm run check:graphql     # the GraphQL files build into one schema with a Query root
npm run verify            # check, lint and the gates listed under "Making a change"
npm run check:breaking    # nothing breaks a caller under a bump too small to carry it
```

Three of them read something outside the working tree, and each says which in its header.
`check:commits` asks about `@{upstream}..HEAD`, the commits the next push would carry, read
from the last fetch; with no upstream configured it asks about the head commit alone.
`check:breaking` compares the bundles and the SDL with the highest `v*` tag the clone holds,
so fetch tags before you rely on it; with none it fails and names the tag CHANGELOG.md says
should exist. There is no first release left to excuse: `v0.7.0` is behind this repository,
so a clone without its tag fetches it. It also reaches the network for the
GraphQL diff tool, and it refuses an `oasdiff` binary whose digest is not the one it records for
the version `mise.toml` pins. `check:node` fails on any Node but the floor and the pin, which is
why the gate is run through mise rather than on whatever Node a shell has.

The checks past `lint` are there because a document can be well formed and still wrong:

- **`check:leaks`**: this repository is the reference an integrator reads, so a
  description that explains the contract in terms of the service implementing it, a Go
  symbol, a database column, a deployment variable, an internal component named as an
  actor, is a defect in the same way a wrong type is. It checks the built bundles as well as the sources,
  because some descriptions arrive from the shared response components at bundle time.
  Prose wraps, so it matches against whitespace-collapsed text rather than line by line.
  A plain grep for a two-word phrase misses the copies where the line break fell between
  the two words.

  It runs two sets of rules. **Shape** rules live in the script and always run: they
  describe the *form* of a leak (a Go selector, storage vocabulary, a component named as
  an actor, an unfinished note) so they catch the next leak rather than the last one, and
  they name nothing. **Named** rules are a list of specific words that must not ship, and
  that list is deliberately *not* in this repository: a deny-list published in a public
  repository is a published inventory of what it denies. It is a JSON file of
  `[{ "pattern", "flags", "why", "specsOnly" }]` that the maintainers keep in a private
  checkout beside this one, and the script reads it from there when it is present
  (`MAINTAINER_PATTERNS` in the script is the path) and says which file it read.
  `MOUNTAYA_LEAK_PATTERNS`, a path to such a file, takes its place when it is set.

  Without either, which is the normal case for an outside contributor, the script says so on
  stderr and runs the shape rules alone. You are not expected to have the named list, and
  you cannot leak a word you were never given; a maintainer runs the named rules before the
  change reaches `main`. A copy of the list never belongs in this tree: one that is pointed at
  here is skipped by the scan and still publishes everything it names the moment it is
  committed.

  The Go-selector rule skips two spans, and only those: the registry's `published:` blocks and
  the "Published names" section of `sdk/PARITY.md`. Each name there is an SDK's own spelling of
  a public declaration, which `check:sdk` holds to its SDK's form, and a Swift member of a
  nested type is written through the type's path, which has a Go selector's shape. Everywhere
  else in both files the rule reads as it does in any other, and every other rule reads the two
  spans too; `scripts/check/check-no-internal-references.test.mjs` proves both, and `check:leaks` runs
  it.
- **`check:docs`**: an undescribed parameter generates a bare argument, and a 2xx
  described only as `OK` tells a reader nothing the status line did not. Both lint clean.
- **`check:surfaces`**: a set of enums exists on both the REST and GraphQL surfaces. A value
  added to one and not the other is a valid document and a schema that builds, so nothing
  else sees it. The two are compared through the one transform a caller writes: an SDL member
  lowercased, with each underscore turned into a hyphen, is its REST member, exactly and with
  no exception. It also holds every REST enum member to kebab-case, inline enums included,
  except the few whose spelling belongs to someone else (a dotted event name, a media type, a
  unit symbol, a GeoJSON type, a listing's `sort` key), each listed with its reason.
  It checks that every component a bundle publishes is registered in its surface's
  `index.yaml`, and that every registration is referenced: the bundler hoists an
  unregistered `$ref` under its file name, so a name nobody chose looks like one somebody
  did, and it drops a registration nothing references without a word. The envelope
  components are the exception, and the list of them is read from the decorators that name
  and document them. And it checks that `info.version` tracks `VERSION`, that nothing under
  `shared/` has been copied into one surface's tree rather than `$ref`d from both, and that
  no operation invented a fourth SDK namespace group. On the Data API, a field answering
  GeoJSON that sends its reader to a query taking `coordinates` of exactly two numbers has
  to say which LineString to take and that its positions are reduced to
  `[longitude, latitude]`: the value may be a collection and its positions may carry an
  altitude, and that query refuses both.

  It also holds every enum member's name to the rule each SDK prints a member by
  (`sdk/SPEC.md` §9): a member is printed under its words, its `x-enum-varnames` name less its
  type's name or its Data API name split at each underscore, never under the whole name, which
  repeats the type at every use. So each `x-enum-varnames` name starts with its type's name and
  leaves well-formed words after it, no two members of one enum leave the same words once joined
  and compared without regard to case, which every SDK would print as one name, and an enum both
  REST and the Data API declare names each member alike on both. It reads the enums of both
  bundles and of the SDL, as `sdk/model.json` carries them. Every closed set a parameter takes
  names its members too, which the model carries as `enumNames`, and each key of a listing's `sort`
  is named by its own words, its snake_case words joined and a leading `-` read as `Descending`.
- **`check:composition`**: two shapes that lint clean and still mislead every generated
  client: a `$ref` with a sibling `description`, which most generators and tools drop
  without a word, and a
  `nullable: true` over an `allOf` whose target is not nullable, which reads as "may be null"
  and validates as "may not be". It also holds the `x-` extensions to a closed allowlist, so
  an extension a generator reads cannot arrive unregistered. And it catches the other half
  of the dropped-description defect: a property written as a bare `$ref` can carry no
  description at all, so where the same property name is documented on a sibling schema, its
  absence here is drift rather than a decision.

  It holds request bodies closed and responses open: every object a request body reaches
  declares `additionalProperties: false`, or is an open map bounded by `maxProperties` and
  `x-max-bytes`, so a field the server does not take is a `400` naming it; a schema only a
  response reaches never closes, so a field the server adds breaks no generated client. And
  it asks every operation of both bundles for `x-acting-user`, one of `required`,
  `optional` and `none`, and every operation but a stream for `x-timeout-ms`, an integer
  between 1000 and 60000.

  It also refuses a `default` in two places where the server would read it as an
  instruction nobody gave. The server validates every request against these documents, and
  its validator writes a property's `default` into a request that omitted it BEFORE it checks
  `required`: on a required property that turns an omission into the default instead of the
  promised `400`, which for a switch like `require_session_token` turns enforcement off. In a
  request body that is not JSON the validator can insert the value and cannot write the body
  back, so the request the server acts on is not the one that was checked. A form field's
  default is stated in its description instead.

  And it refuses a property of a request body that is not JSON without a `type` of its own.
  The validator decodes each form part by the `type` its property declares, so a part that
  reaches its type only through a `$ref` or an `allOf` decodes to null and its enum refuses
  it: every such request fails whatever it carried. The `type` goes beside the composition.
- **`check:auth`**: the half of authentication nothing else can see. An operation-level
  `security` REPLACES the document-level one, so an override written to ADD a share token
  silently DROPS the session-token alternative from every generated client, on exactly the
  operations where a session decides whether the draft or the published snapshot comes back.
  `redocly lint`'s `security-defined` rule passes on that: it only asks whether a
  requirement names a scheme that exists. It also refuses a declared scheme no requirement
  references, which is a credential describable in prose and unreachable from an SDK; any
  parameter named `X-User-Id`, since the session token names the user a request acts as; an
  `x-acting-user` that does not follow from the operation's scope, method and path
  (`required` on every `studio-embedded` operation, every `management` write and every
  operation under `/v1/me`, `optional` on a `management` read, `none` elsewhere), or one
  other than `none` on an operation that accepts a credential without a session token; an
  `x-pending-invitee` other than the bare `true`, or beside anything but
  `x-acting-user: required` on an operation under `/v1/me`; a
  write that declares no `400`; an `x-pkey-scope` that is neither `none` nor a member of
  `PublishableKeyScope` a REST operation can take, the set being read from the enum rather
  than written a second time; a `publishing` operation that is not a `GET`, since the user a
  request acts as is what divides the two scopes; an operation behind a scope that has a
  product and
  declares no `402`; a name in the enum's `x-pkey-scope-includes` or `x-pkey-scope-needs`
  that is not a member of it, or an `x-pkey-scope-needs` that does not say `studio-embedded`
  needs `tiles` and `data`; a `security: []` or an empty requirement, either of which makes an operation callable
  with no credential at all, outside the operations the script names with the reason each
  can be; a `management` operation that accepts a bare publishable key; and a security
  scheme that has drifted between the two bundles.

  No gate can ask the question that comes before all of those, which is whether the
  operation belongs here at all. The test is the credential: **a resource an API key
  reaches is published here, and a resource reachable only by signing in to Mountaya's web
  application is not.** It is a property of how the resource is reached rather than of what
  it is about, which is why billing, members, keys and usage are on this contract and why
  nothing reachable only through that sign-in is, whatever it is about. `check:auth`
  enforces the consequence for the operations that pass the test, not the test itself:
  every `management` operation requires a session token beside the key, and a session
  token is minted by `postSession` from a secret key rather than by signing in, so
  requiring one does not take an operation off the contract.
- **`check:errors`**: `errors[].extensions.code` is the one value a client branches on, and
  it is declared three times: as an enum in each REST bundle and as `ErrorCode` in the SDL.
  The REST enums exist only in the BUNDLES, injected by a decorator, so `check:surfaces`
  cannot see them. It also asks the one question no OpenAPI tool asks: that every
  `operationId` a description mentions is an operation that exists, and that each surface's
  published code table matches the enum beside it.
- **`check:fields`**: a property name is a promise, and nothing else here asks whether it is
  kept. `redocly lint` reads each schema on its own; `check:surfaces` and `check:composition`
  compare documents rather than fields. So a `description` that picks up a different ceiling in
  a new domain is valid YAML, a clean lint, and a generated client with two types wearing one
  word. It groups every property written as a bare string, number or array of them, ignoring
  `$ref`s (whose constraints live on the type) and ignoring required-ness and nullability
  (which differ between create, update and read by design), and fails on a name with two sets of
  constraints. Most collisions are one word over two genuinely different things; those are
  waived by name in the script, each with a sentence saying which two, and the waiver records
  how many shapes were reasoned about so a NEW divergence on a waived name still fails. It
  recurses into nested properties, array items and compositions rather than reading only the
  top level of a file, it counts `enum`, `default` and `const` as constraints (a closed set is
  the strongest one a field can carry), and it asks the same question of parameters, where a
  name bounded on the read and unbounded on the write is the same defect one position over. It
  also fails a parameter written out IDENTICALLY in two or more path files: a parameter that
  says the same thing in more than one place is a component nobody has made, and the next
  hand to improve one copy improves one of several.

  A second pass asks the same question one level up: whether each resource kind answers
  the core fields the way every other kind does. A `name` is 2 to 30 characters and never
  null, required on a read, a create and a replacement and optional on a merge; a
  `description` is at most 100 characters with no floor, nullable where it is read or
  cleared and not nullable where it is created; a timestamp is always present. A caller
  who has created an itinerary then knows how to name, describe and clear a zone, and a
  kind that drifts from the template fails rather than teaching a second rule.

  A third pass asks one question of every create: whether it takes `null`. On a create there
  is nothing to clear, so leaving a field out already says "none" or "the default", and a
  nullable property would be a second spelling of that instruction which a generated client
  types as a distinct value. Every body sent to an operation other than a merge, and the
  create of every resource kind the second pass knows (which reaches the ones nested inside
  another body),
  therefore carries no nullable property. A field where `null` were itself the instruction
  would be waived by name with its reason; there is none, and a waiver nothing needs fails.

  Two more passes close it. Every read of a resource a write can be made conditional on
  carries a required `etag`, the value a client sends back as `If-Match`. And every value a
  request body carries is bounded: a string by a `maxLength`, a format, an enum or a
  pattern; a number by a minimum and a maximum; an array by a `maxItems`, or by being a set
  of a closed vocabulary that may not repeat. A list of positions, and the numbers inside a
  position, state their ceiling in prose, because a declared bound generates the wrong type;
  so does an array whose ceiling is below eight, waived by name with the ceiling it states.
- **`check:composition`** also asks that every operation declares `x-idempotent`, `false`
  included. `sdk/SPEC.md` has an SDK repeat a 502, a 503, a 504 or a dropped socket only
  where the operation says repeating is safe or the request carries an `Idempotency-Key`,
  and never infer it from the method, so an
  operation that declares nothing lands in whichever branch a given SDK's `undefined`
  happens to take. Nothing about a missing extension fails to build, lint or bundle, which
  is why it is asked here.
- **`check:examples`**: an example is the part of a reference people copy. `redocly lint`
  fails on a schema, parameter or named media-type example its schema rejects; this gate
  fails on every singular `example` in both built bundles that its schema rejects, payloads
  included, which lint reads through a different path. The failure this exists for arrives with a
  narrowing: a slug that gains a pattern, a status that becomes an enum, a coordinate that
  gains a bound. Each makes some example wrong, and a document contradicting itself in the
  two places a reader looks first is worse than one that constrains nothing.
- **`check:http`**: the rules the Map Studio introduction states once for every operation,
  each of which an operation can break while bundling and linting clean. No `PUT`, and no
  body on a `GET` or a `DELETE`; a `201` only on a `POST`, always with `Location`, and
  `Location` nowhere else; a `202` only on the agent operations that start work going on
  after the answer; every `DELETE` answering `200` and declaring `404`; two success statuses
  of one operation answering one body; typed `data: null` on a write with no payload;
  `ETag` on every answer returning a resource that carries `etag`, and `If-Match` with its
  `412` exactly on the writes to those resources; `Idempotency-Key` on every write but the
  four it names with a reason, each `x-idempotent: true`, optional, and on no read, and a
  `409` on every write that takes it, declaring `Retry-After` and admitting
  `ResponseMetadataIdempotentAnswer` at `extensions.metadata`; `Retry-After` required on every
  `429` but that of an operation it names as meeting a ceiling, which declares it optional,
  absent on the ceiling, admits `ResponseMetadataLimitReached` and names each ceiling in its
  own text, and that metadata on no other answer; the rate-limit fields on every Tile API
  `200` and `429`, `X-Request-Id` on every
  answer, `WWW-Authenticate` on every `401`, `Allow` on every `405`; `Accept-Language` on
  every operation, and `Last-Event-ID` only on a stream; a `POST` ending in a resource or in
  an action, each from a closed list with what it is; and paging only by the shared
  `cursor` and `limit`, reporting `pagination`, with a `sort`, where a listing takes one,
  that is an enum of keys with a default and belongs to a listing that pages.
- **`check:events`**: a change Mountaya keeps is described from three sides, and each can
  be edited alone and still build, lint and pass every other gate. An operation's `x-task`
  names the task a write runs; `openapi/api/tasks.yaml` defines each task, what triggers it
  and the event types it records; the `webhooks` of the Map Studio bundle describe each type's
  payload. It asks every question in both directions: every write but `postOrganizationLookup`
  names a task that exists and whose triggers name the write back, no read names one, every
  type a task records has an entry and is a member of `WebhookEventType`, and every entry is
  recorded by some task. It then asks what a payload may carry, because a webhook event leaves
  the organization's control the moment it is delivered: every entry is the `WebhookEvent`
  envelope narrowed to its type and to the lean object `WebhookEventObject` maps its family
  to, and no lean object reaches a schema that carries geometry or a credential, which
  `FORBIDDEN` in the script names one by one, declares a property named for one, or carries a
  string or an array without a bound. A property's name is read word by word
  (`FORBIDDEN_TOKENS`: a key, a token, a secret, a password, a credential, a hash, a URL,
  geometry, coordinates, a bounding box, a position), so `api_key`, `key_hash` and
  `signing_secret` are refused as `key` is; a property so named that carries none of it is
  allowed by its schema and name alone, on the closed `ALLOWED_PROPERTIES`, with why
  (`credential_hint` today), and an entry naming a property no lean object declares fails. The
  refusals check themselves on every run: a copy of a lean object is planted with a property of
  every kind refused, and a refusal that lets one by fails the check.
  Its example names a task that records its type. Last, it recomputes every signature in
  `openapi/api/webhooks/signature-vectors.json` and runs a reference verifier over every case,
  since a vector that drifted would pass a wrong implementation in every receiver at once, and
  finds every case, under its name and as it is, in `sdk/fixtures/transport/webhook-signature.json`,
  so the SDKs are held to the same secrets, headers, bodies and outcomes as every other receiver.

  Adding a write, then, is three edits: its `x-task`, its task in `tasks.yaml`, and for each
  event type it records that no task recorded before, a member of `WebhookEventType` and an
  entry of `webhooks` with its payload and example. A new kind of object is a lean schema under
  `components/schemas/webhook/`, named `<Kind>EventObject`, and a member of
  `WebhookEventObject`'s `oneOf` and mapping.
- **`check:sdk`**: `sdk/` is the half of the contract no bundle can express, and it is two
  documents that have to agree: `registry.yaml` claims each capability and `fixtures/**.json`
  proves it. A fixture no entry names is a rule that is proven and never claimed, so no port
  author learns it exists; an entry naming a fixture that is not on disk is a rule every SDK
  reports conformance against with nothing proving it. Each direction is a
  failure the other cannot see. It also refuses a file under `sdk/fixtures/` that is not a
  fixture at all, and a fixture whose cases all expect the same value, which an
  implementation returning that value unconditionally passes in full.

  It holds each entry's `published` to its shape, owed on every `api: true` entry of the
  transport, geo and map layers and refused on any other: exactly four columns, `typescript`,
  `dart`, `swift` and `kotlin`, each `scoped` or a list of that SDK's names, none twice, written
  as its own API record prints them. TypeScript's are spelled as an entry point exports them,
  Dart's as `tool/api/*.txt` prints them, Swift's as its API baseline's path, argument labels
  included, and Kotlin's as the klib dump's path after the package, `Companion` left out;
  `scripts/lib/sdk-columns.mjs` holds the four forms, and `scripts/generate/generate-parity.mjs` reads
  the same file. Then it holds every conformance report under `sdk/reports/` written against the
  current registry to its SDK's column, since a report is the one place this repository can see
  what an SDK declares: the names a report lists under `published`, those its SDK's gate found
  declared, must be the column's, exactly. A name the column lists and the report lacks is one
  the SDK does not declare; a name the report lists and the column lacks is a report written
  against another column, which that SDK's report run writes again; and a `scoped` column is a
  capability the report says is `scoped`, listing none of its names. Such a report also carries
  `modelDigest`, the digest of the model and the elements' data its SDK printed from and ran
  against (`sdk/SPEC.md` §11, `mise run sdk:digest`), and one whose digest is
  missing or is not the digest of the files on disk fails, so a change that moves the model is
  finished once every SDK has written its report again. A report keyed on another registry
  version is skipped, as `sdk/PARITY.md` reads it as no report, and so is an SDK with none on
  file.

  It holds `sdk/hot-paths.yaml`, the hot paths each SDK keeps a count-based budget test of, to
  its shape (`scripts/check/sdk/check-sdk-hot-paths.mjs`): a kebab-case id listed once, the SDKs that
  budget it drawn from the four, a sentence of at least 40 characters ending in a full stop
  saying what the budget holds, and no other field, since a budget's number lives beside its
  test in each SDK, where a render, a rebuild, a body and a recomposition are different units.

  It holds `sdk/trail.yaml`, the scenario of Trail, the sample app each native SDK ships, and its
  demo itinerary `sdk/trail/itinerary.json` (`scripts/check/sdk/check-sdk-trail.mjs`): each step and
  accessibility id `trail.` and a kebab-case name, listed once, and every one a sentence names
  declared; each setting's scopes the publishable key's; each placeholder of the measured build
  shaped as no key, and an address under it naming a host under `.invalid`; the demo an
  `ItineraryWithDetails` as `sdk/model.json` states the type, every member it requires present,
  none it does not declare, and every closed set, format and geometry as the type says; the demo
  the itinerary the API would answer, published, public and one connected chain whose stated
  distances its lines measure; and the journey to the demo: its segments' steps tile their lines,
  the waypoint instructions the journey expects are the ones `geo.navigation.itinerary-route` reads
  off its segments and waypoints, and its route is short enough for the replay to arrive in the
  time the journey gives it. `scripts/check/sdk/check-sdk-trail.test.mjs` proves the refusals, and
  `check:sdk` runs it.

  It then asks five questions of `sdk/elements/`, the words, tokens and glyphs every SDK prints,
  since a defect there is a defect in every language at once and most pass a parse: that each
  file parses; that every word stands in every language, with the same placeholders; that every
  glyph a fixture's `constants` name stands in the glyph table; that every design token states a
  light value; and that `sdk/elements/NOTICE` carries the pinned `lucide-static`'s licence
  verbatim, at that version.

  And it holds every input a fixture sends the Data API, written `{kind, input}` with `kind`
  naming the query it goes to, to the members its input type requires, nested inputs included,
  as `sdk/model.json` states the types (`scripts/check/sdk/check-sdk-inputs.mjs`, whose `INPUT_TYPES` names
  the type each kind is sent with). A typed SDK builds an input from those types, so one that
  leaves a required member out is an input no typed SDK can build and the API would refuse; a
  kind the table does not name is refused as well. `scripts/check/sdk/check-sdk-inputs.test.mjs` proves
  the refusals, and `check:sdk` runs it.

## Changing the contract across repositories

A contract change is finished when the code built from it agrees, and the order is fixed:

1. Here: edit the sources, `npm run build`, then `mise run ci`, whose leak check reads the
   maintainers' copy of the named patterns when it is checked out beside this repository. A
   change that moves `sdk/model.json` or `sdk/elements/` moves `modelDigest`
   (`mise run sdk:digest`), so `check:sdk` fails each SDK's report as written against another
   model, and a change that moves the registry's `version` fails `generate-parity --check`,
   until steps 3 to 5 have run: those are the failures the gate may show at this step, and no
   other.
2. The server: its repository materializes these sources, regenerates its types from them, and
   runs its suites. A type that moved here stops compiling there, which is the useful part.
3. `mountaya/sdk-typescript`: its client is regenerated from the bundles here, then its
   `npm run verify` and `npm run conformance` run, the second reading `sdk/` here and rewriting
   `sdk/reports/typescript.json`.
4. `mountaya/sdk-dart`, `mountaya/sdk-swift` and `mountaya/sdk-kotlin`: each prints its client
   and its elements data from `sdk/model.json` and `sdk/elements/` here with its own printer
   (`mise run generate`), runs its gate (`mise run ci`), and `mise run conformance:report`
   rewrites its report, `sdk/reports/dart.json`, `swift.json` or `kotlin.json`, at the registry
   version and the `modelDigest` on disk here.
5. Here again: `npm run generate:parity`, then `mise run ci`, whose `check:sdk` passes once every
   report carries the current registry version and `modelDigest`.

Generating before the change has landed here regenerates from the previous contract and reports
no drift, which is why the order is the one above.

## Versioning a change

The tag in `VERSION` versions the contract, and the bump rules are in the
[README](README.md#versioning). The one people expect to be minor and is not: **adding a
required field is MAJOR**, because an existing caller that omits it starts getting a 400.

From 1.0, a published `operationId` is frozen. It is a method name in every language an SDK
is generated for, so renaming it breaks every caller in all of them at once. Retirement is
`deprecated: true` here, with `Deprecation` and `Sunset` headers on its answers, held for at
least 180 days and two MINOR releases before removal in the next MAJOR. Below 1.0 there is
no compatibility window: a MINOR tag may remove or rename anything, and the changelog names
each change.

Record what moved in [CHANGELOG.md](CHANGELOG.md). Name the operation, field or schema; "the
bundles were rebuilt" is not an entry, because they are rebuilt on every change.

## Before you push

Nothing reviews a change after it is pushed unless a person does, so the commit that carries
it has to say what a reviewer needs, and the list below is what a reviewer checks first.

The commit message says three things:

- **What moved.** Name the operation, field or schema. "Updated the bundles" is not a
  description: they are rebuilt on every change.
- **Why.**
- **The version bump**, MAJOR, MINOR or PATCH, by the [rules in the README](README.md#versioning).
  The one people expect to be minor and is not: adding a required field is MAJOR, because an
  existing caller that omits it starts getting a 400.

And before the push:

- `npm run build` ran, and the rebuilt bundles and model are committed with the source
  change. `check` fails without them, but only on a run of the gate.
- `mise run ci` passes. CI runs it again on every push (`.depot/workflows/ci.yml`), against the commits
  `siblings.lock` pins, so a red gate shows there too.
- [CHANGELOG.md](CHANGELOG.md) names what moved.
- If the change touches the wire, the bump in `VERSION` reflects it. `check:breaking` fails a
  breaking change under a bump too small to carry it, and it cannot tell a MINOR from a PATCH.

## Reporting a contract defect

A document here that describes the API wrongly, a wrong type, a missing `required`, a
nullable that never is, is reported by email to **support@mountaya.com**. There is no issue
tracker. A useful report says:

- **Which operation, field or schema**, named as the document names it: an `operationId`, a
  schema name, a field path.
- **What the contract says.** Quote the line.
- **What the API actually does.** A request and the response you got back, with the
  credential redacted.
- **Which surface.** Map Studio (`openapi/api.yaml`), Tile (`openapi/tiles.yaml`), or Data
  (`graphql/data/`).

Report it here rather than against an SDK. Every client is generated from these documents, so
a fix made in an SDK is overwritten on its next release; the defect is almost always in these
files, and fixing it here fixes it in every language at once. A defect in a generated client
whose shape is right in these documents belongs to that SDK's repository.

## Documentation

The README carries **no count of anything that grows**. Not how many operations a surface
has, not how many component files a directory holds, not how many query fields the Data API
answers. Every one of those is right on the day it is written and wrong forever afterwards,
and it is exactly the kind of wrong nobody notices: the documents themselves are the list.
Describe what is there and why, and let the reader count if they need a number.

A number that names a **closed set the same sentence defines** is the exception, because
changing it rewrites the sentence around it rather than leaving a stale digit behind: the
six operation extensions, the five tile-coordinate routes. If you cannot point at the gate
that fails when the number goes wrong, do not write the number.

Every description, here and in the sources, is written on the contract's own terms: what the
API does today, with no migration framing, no "was previously", no plan phase numbers, and never
an em dash.

## Reporting a security issue

Not in a commit, a public message or anything else a reader of this repository can see; see
[SECURITY.md](SECURITY.md). It goes to the same address as a contract defect, and a report
that is public is a disclosure.

<!-- mountaya-ai:contributing:begin -->
<!-- Generated by mountaya/ai (scripts/apply.mjs). Edit .agents/manifest.json instead. -->

## Working with an AI agent

Any coding agent is welcome here. `AGENTS.md` is the entry point for all of them: read it, or have your agent read it, before the first change.

| Agent | What it picks up from this repository |
| --- | --- |
| Claude Code | `CLAUDE.md`, which imports `AGENTS.md`; `.claude/settings.json` (model, permissions, plugins, MCP servers); rules and skills under `.claude/` |
| Codex | `AGENTS.md`; skills under `.agents/skills/`; Entire's hooks in `.codex/hooks.json` |
| Cursor | `AGENTS.md`; skills under `.agents/skills/`; Entire's hooks in `.cursor/hooks.json` |
| Any other | `AGENTS.md` and `.agents/` |

**Getting the code.** Every Mountaya repository lives on Entire. Install the Entire CLI and log in once per machine, clone this repository, and let `.agents/setup` do the rest. It clones what this repository builds against beside it, `mountaya/ai` included, installs the git hooks, turns Entire's recording on for every agent, gives Codex and Cursor Entire's skills, sets Brain up and installs the toolchain. It asks before each step and does only what is missing, so it is also what to run to update; `--check` reports without changing anything.

```bash
brew install --cask entireio/tap/entire && entire login   # once per machine (Linux: curl -fsSL https://entire.com/install.sh | bash)
entire repo clone /et/mountaya/schemas
cd schemas && sh .agents/setup
```

**Tools.** `entire` and `mise` are required. Every other tool here is optional, and nothing in the repository fails without it.

| Tool | What it does here | Install | Without it |
| --- | --- | --- | --- |
| `entire` (required) | Hosts every Mountaya repository and records agent sessions as checkpoints linked to commits; its git hooks record every session. Its Graph plugin answers structural questions (where a symbol is defined, what calls it, what a change breaks); its Brain plugin holds the memory of past work. | CLI 0.12.2 or newer: `brew install --cask entireio/tap/entire` (Linux: `curl -fsSL https://entire.com/install.sh \| bash`), then `entire login`. Plugins: `entire plugin install brain` (0.4.0 or newer) and `entire plugin install graph` (0.6.0 or newer), then `entire brain setup --no-backfill --no-daemon`. For recall across repositories: `entire brain workspace create mountaya`, then `entire brain workspace add mountaya <path>` for each checkout | Nothing can be cloned or pushed, sessions are not recorded and the git hooks skip Entire's steps. Without the plugins, fall back to search and reading files. |
| `mise` (required) | Installs every tool the repository's commands run, at the version its `mise.toml` pins (Node, Go, the linters, the CLIs), and the git hooks run every step on them. Docker Desktop is the one tool installed by hand. | `sh .agents/setup` installs it (`brew install mise`), then add `eval "$(mise activate zsh)"` (or bash, fish) to your shell profile so a shell in the repository uses the pinned tools | The git hooks refuse every step, and a command runs on whatever version the shell happens to have. |
| `rtk` | Rewrites shell commands so their output costs fewer tokens. A user-level hook, never a repository setting. | brew install rtk, then add the `rtk hook claude` PreToolUse hook to ~/.claude/settings.json | Nothing breaks. Command output is unfiltered. |
| `context-mode` | Runs large-output work (logs, JSON, web pages) in a sandbox so only the answer enters the conversation. | claude plugin marketplace add github:mksglu/context-mode | The `ctx_*` tools do not exist. Read files with offset and limit instead. |

`entire brain setup` without `--no-backfill --no-daemon` installs a background service and spends model tokens distilling past sessions: choose that deliberately. `entire brain workspace watch mountaya` keeps every brain of the workspace fresh and spends none.

**CI runs on Depot.** Every push to Entire runs the gate, `mise run ci` (tests and the build), on Depot CI, and each job shows as a check on the commit in Entire. Run `depot login` once, and `depot ci run list` and `depot ci logs <run>` read its runs from your terminal; `depot ci run --workflow .depot/workflows/ci.yml`, with the Depot CLI `mise.toml` pins, runs it on your uncommitted changes, without a push. Every push publishes its commit as a git bundle, which the repositories that read this one fetch in CI: a commit can be pinned there once its run has passed its publish step. A push of `main` or of a release tag also reaches the read-only public mirror on GitHub, https://github.com/mountaya/schemas, from Depot CI: the mirror takes no change of its own, so clone, push and open trails here. `pre-commit` runs `mise run ci:quick`: formatting and linting, and `git commit --no-verify` skips it.

**Review happens on trails.** Push a branch and open a trail with `entire trail create --branch <branch>`; `entire review` runs a multi-agent review of the branch first, if you want one. Merge on entire.com or by merging into `main` and pushing it: CI runs the gate either way.

**Rules every agent follows here.**

- Git is read-only for an agent: it reads diffs, logs and status, and a person commits and pushes.
- Entire's repository, trail, login and setup commands are yours. An agent reads trails, checkpoints and Brain, answers trail findings and records facts with `entire brain remember`; it suggests everything else.
- `.claude/settings.json`, `.githooks/`, `.depot/workflows/ci.yml`, `.depot/workflows/mirror.yml`, `.agents/mirror`, `.agents/siblings` and `.agents/setup` are rendered from `.agents/manifest.json`. Change the manifest and run `node ../ai/scripts/apply.mjs`, never the files themselves.
- Personal settings go in `.claude/settings.local.json`, which is never committed.

**Recorded sessions.** Entire records your agent sessions as checkpoints and pushes them with your commits, where everyone who can read this repository can read them: that is what lets `entire search`, `entire experts` and a trail's resume work from any machine. Secrets and personal data are redacted on a best-effort basis. To keep yours on your machine, run `entire configure --local --skip-push-sessions` once.

<!-- mountaya-ai:contributing:end -->
