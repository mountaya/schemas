# AGENTS.md

This repository is the **public API contract for Mountaya**: Apache-2.0, read by
integrators, and the input every generator downstream reads. `CONTRIBUTING.md` is the
authority on what is authored, what is built, and what each gate checks; read it before
your first change here. This file is what an agent needs on top of it.

## The shape in one paragraph

`openapi/api/`, `openapi/shared/`, `openapi/tiles/` and `graphql/data/` are **authored**.
`openapi/api.yaml` and `openapi/tiles.yaml` are **built** from them by `npm run build` and
committed, so a consumer can load a bundle without checking this repository out. An edit to
a bundle is not rejected, it is overwritten by the next build, which is a worse failure
because it lands later and on someone else.

Inside a surface, every tree is split by domain, and the same names in each:
`paths/v1/<domain>/`, `components/schemas/<domain>/`, `components/enums/<domain>/`,
`components/parameters/<domain>/`. The domains are `activity`, `agent`, `aiconfig`,
`apikey`, `billing`, `collab`, `collection`, `itinerary`, `layer`, `organization`, `usage`,
`webhook` and `zone`, plus `common`. The directory is not part of any name: a component name is
global to its bundle, so moving a file between domains changes no bundle and no client, and
two domains declaring the same name is a `check:surfaces` failure rather than two
components. **`index.yaml` holds no definitions**: every entry in every
`components` bucket is a `$ref`, and the reasoning a component carries lives in its own
file.

The Map Studio surface carries two more authored things, both about the webhook events every
change records. `openapi/api/webhooks/<domain>/<type>.yaml` is one entry of the bundle's
top-level `webhooks` per public event type, `$ref`d from `index.yaml` as a path is: what
Mountaya POSTs to an endpoint. `openapi/api/tasks.yaml` defines every task, the change a write
or a schedule makes, once: what triggers it and the event types it records. No bundle carries
`tasks.yaml`; tools read it as authored. `openapi/api/webhooks/signature-vectors.json` holds the
test vectors every receiver's signature check is held to.

`sdk/` is the third tree and it is neither authored YAML nor a built bundle. It is the half of
the contract that is not a shape: what every Mountaya SDK must DO that OpenAPI cannot say, namely the
retry schedule, the session-refresh timing, the error ladder, the geodesy, the unit vocabulary,
the studio's closed sets. `sdk/SPEC.md` states it, `sdk/registry.yaml` claims each capability,
`sdk/fixtures/**.json` proves it, and `npm run check:sdk` holds the two to each other. Read
`sdk/README.md` before adding to it; the rule that matters most is that a fixture is never
edited to make a test pass.

Two files in `sdk/` ARE built. The first is `sdk/model.json`, which `scripts/generate/build-sdk-model.mjs`
derives from the two bundles and the SDL. It restates the shapes once, so the native SDK
generators settle nothing between them, and it is as hand-editable as a bundle, which is to say
not at all:
`npm run build` writes it and `npm run check` compares it byte for byte. The script refuses a
schema keyword, a format or a response shape it does not know rather than skipping it, so a
new construct in a source stops the build until the model's format can state it.

The second is in `sdk/elements/`, which holds the elements' data every SDK prints: `words.json`
and `tokens.json`, authored, and `glyphs.json`, built by `scripts/generate/build-sdk-elements.mjs` from
`glyph-names.yaml`, `artwork.yaml`, the SVG files it names, as `watermark.svg` is, and the icons
of the pinned `lucide-static` devDependency, and compared byte for byte by `npm run check` as the
model is. `NOTICE` there carries that
package's licence verbatim, and `check:sdk` fails when a pin moves without it.

## Commands

```bash
npm run build      # rebuild both bundles and the SDK model
npm run verify     # the gates that read the documents
mise run ci:quick  # npm run lint, what every commit runs: both bundles and both sources are valid OpenAPI
mise run ci        # npm run ci on the Node floor, then on the pinned Node. This is the gate
```

`mise.toml` is the only place a tool version is written. `mise run` installs what it pins
before it runs anything, so no command here depends on the Node a shell happens to have; an
`npm run` wants a shell mise is activated in, or `mise exec --` in front of it.

**`npm run build && npm run lint` is not the gate.** A document can build, lint clean and
still be wrong: a stale bundle parses, a leaked internal symbol is valid YAML, an enum that
exists on REST and not on GraphQL is two valid schemas. `verify` runs `check`, `lint`,
`check:leaks`, `check:docs`, `check:surfaces`, `check:composition`, `check:auth`,
`check:errors`, `check:fields`, `check:http`, `check:examples`, `check:events` and `check:sdk`. `npm run ci`
adds the questions about the repository, the commit messages, the raw bundles, the SDL, the Node
versions and breaking changes, and `mise run ci` runs all of it on the floor Node as well as the
pin, each from a fresh `npm ci`, so a green `verify` is necessary, not sufficient. CI runs it on
every push, and a change is not finished until `mise run ci` passes, there and where you work.

`check:breaking` compares against the highest `v*` tag the clone holds and fails a clone that
holds none, so fetch the tags before running the gate.

The leak check runs the named patterns when the maintainers' copy is checked out beside this
repository (`MAINTAINER_PATTERNS` in `scripts/check/check-no-internal-references.mjs` is the path), and
says which file it read; `MOUNTAYA_LEAK_PATTERNS` points it at another. Without either it runs
the shape rules alone and says so on stderr.

## Five things that will not announce themselves

- **A new `x-` extension needs registering.** `EXTENSIONS` in
  `scripts/check/check-schema-composition.mjs` is a closed allowlist: an extension missing from it
  fails `check:composition`, and nothing in `build` or `lint` says so. This is why the gate
  is `npm run verify`, not build-plus-lint. Registering it is half the job: the README
  documents what each one means, and an extension a generator reads but nobody documented is
  the next reader's puzzle.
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
  `PreconditionFailed` (the `412`, with the current `ETag`) and
  `IdempotencyKeyInUse` (the `409` of a key still running, with `Retry-After`, or of one
  whose first answer cannot be replayed, naming that answer) are the others;
  every operation's `429`, `412` and key-only `409` refers to them, and `CEILINGS` in
  `scripts/check/check-http-semantics.mjs` names the operations whose `429` is the one that can be
  a ceiling. The response headers every
  answer of a kind carries, `X-Request-Id`, `WWW-Authenticate`, `Allow` and
  `Idempotent-Replayed`, are declared at bundle time by
  `scripts/redocly/declare-common-headers.cjs`, never written into a path file. The bundler
  hoists the shared ones and
  `scripts/redocly/name-envelope-components.cjs` names them, so `400` is hoisted as the
  response component `BadRequest` and its body as the schema `BadRequestResponse`, however
  it was written here. A status written the long way, an explicit `description:` beside a
  `content.schema.$ref`, hoists the schema and no response component: that is the form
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
  more is safe and generates a plain array, which is why `maxItems: 10` and `maxItems: 20` are
  declared here. A bound on an array whose items are THEMSELVES arrays is wrong at any
  size, because the element type comes out one level too deep. Where the bound cannot be
  declared, the ceiling goes in the `description` and the server enforces it. The
  `prefixItems` spelling that would give longitude and latitude separate ranges is no way
  round this: the generator honours the prefix and drops the optional altitude.
- **The credential decides what is published, and no gate can ask the question.** A
  resource an API key reaches belongs here; a resource reachable only by signing in to
  Mountaya's web application does not, and is never generated into a client. It is a
  property of how a resource is reached, not of what it is about, which is why billing,
  members, keys and usage are here. A session token does not take an operation off the
  contract: `postSession` mints one from a secret key, so an operation requiring one is
  still key-reachable, and every `management` operation requires one beside the key.
  Mechanically, publication is which files exist rather than a filter: everything
  reachable from `openapi/api/index.yaml` and `openapi/tiles/index.yaml` ships, and
  nothing authored anywhere else does. Adding an operation here publishes it, and from 1.0 a
  published `operationId` cannot be taken back, so apply the test before writing the file
  rather than after.
- **The credentials are the easiest thing here to get wrong.** An operation-level
  `security` REPLACES the document-level one, so an override written to ADD a share token
  silently DROPS the session-token alternative from every generated client. `check:auth`
  fails on exactly that, on a declared scheme no requirement references, on any parameter
  named `X-User-Id` (the session token names the user a request acts as, and nothing else
  does), and on an `x-acting-user` that does not follow from the operation's scope, method
  and path: `required` on every `studio-embedded` operation, every `management` write and
  every operation under `/v1/me`, `optional` on a `management` read, `none` elsewhere. An
  `x-pending-invitee: true`, the four operations a user still invited may make, goes only
  beside `x-acting-user: required` under `/v1/me`, and `check:auth` holds that too. The
  four schemes live once under `openapi/shared/security/` and are `$ref`d from both
  surfaces; do not inline one.

## Conventions the gates hold

Each of these fails `npm run verify` when broken, and each is here because the failure
message is the first time most people meet the rule.

- **A create never takes `null`.** Every field of a create body is optional and not
  nullable, and its description says what omitting it does. `null` belongs on the matching
  merge (PATCH), where it clears. `check:fields` fails a nullable property on any body sent
  to an operation other than a merge, with no waiver.
- **A request body is closed and bounded; a response is open.** Every object a request
  body reaches declares `additionalProperties: false`, or is an open map that bounds itself
  with `maxProperties` and `x-max-bytes`; a schema only a response reaches never closes, so
  a field the server adds breaks no client. Every string a body carries has a `maxLength`
  (unless a format, an enum or a pattern bounds it), every number a minimum and a maximum,
  and every array a `maxItems`, except the ones the TypeScript tuple pitfall below forbids,
  which state their ceiling in prose and are waived by name. `check:composition` and
  `check:fields` hold both.
- **Every write follows the HTTP conventions.** No `PUT`; no body on a `GET` or a
  `DELETE`; every `POST`, `PATCH` and `DELETE` but `postSession`,
  `postOrganizationLookup` and the collaboration signals (`postItineraryCollab`,
  `postZoneCollab`) takes `IdempotencyKeyHeader` and declares the key's `409`, with
  `Retry-After` and `ResponseMetadataIdempotentAnswer`, and each of those four is
  `x-idempotent: true`;
  a `201` always carries `Location`; a write to a resource that carries `etag` takes
  `IfMatchHeader` and declares the `412`, and every answer returning one carries `ETag`; a
  write with no payload declares `data: {type: "null"}`; a listing pages by
  `PaginationCursor` and `PaginationLimit`, and takes one `sort` with a default where its
  order is the caller's to choose, stating its order otherwise; every operation takes
  `AcceptLanguageHeader`; a `POST` ends in a resource or in an action from a closed list.
  `check:http` holds every one of them, and names the lists it keeps.
- **Every operation declares `x-acting-user` and, but a stream, `x-timeout-ms`.**
  `check:composition` asks for both on both bundles, and `check:auth` holds the first to the
  scope rule above.
- **Every REST enum member is kebab-case**, and a shared enum's REST member is its SDL
  member lowercased with each underscore turned into a hyphen, with no exception
  (`HIKING_AND_TRAIL` is `hiking-and-trail`). `check:surfaces` holds both. The few enums
  whose spelling is someone else's (dotted event names, media types, unit symbols) are
  listed there with the reason each one is.
- **Every bundled component is registered in its `index.yaml`.** The bundler hoists an
  unregistered `$ref` under its file name, so the name looks deliberate and the barrel is
  silently out of step; `check:surfaces` fails both that and a registration nothing
  references. The envelope components are the exception, and the decorators that name them
  are where their list lives.
- **No `default` on a required property, and none in a request body that is not JSON.** The
  server's request validator inserts a `default` before it checks `required`, and cannot
  write a form body back after inserting one. `check:composition` fails both.
- **Every write names its task, and every task's events are described.** Every `POST`,
  `PATCH` and `DELETE` but `postOrganizationLookup` carries `x-task`: the name of a task
  `openapi/api/tasks.yaml` defines, `<resource path>.<imperative verb>`, or a list of them
  where the request decides which, and that task names the operation back among its
  `triggers`. A write that stores nothing names a task with `emits: []`. Every type a task
  `emits` is an entry of `webhooks` and a member of `WebhookEventType`, and every entry is
  emitted by some task. A trigger that is not an operation is `web-application`, `staff`,
  `schedule`, `payment-provider` or `system`, never an internal operation's name. A new write
  is therefore three edits: its `x-task`, its task, and an entry per new event type.
  `check:events` holds all of it in both directions.
- **A webhook payload is the envelope with a lean object.** Each entry of `webhooks` is a
  `POST` whose body is `allOf` of `WebhookEvent` and an object narrowing `type` to its
  constant and `data.object` to the kind's `<Kind>EventObject`, the member of
  `WebhookEventObject` its family maps to. A lean object requires an `object` constant naming
  its family, bounds every string (a `maxLength`, a UUID, date or date-time format, a closed
  set, or a pattern anchored at both ends that repeats nothing without a ceiling) and every
  array, and reaches none of the schemas `FORBIDDEN` in `scripts/check/check-events.mjs` names:
  geometry, share tokens, key values, secrets and credentials. Nor does it declare a property
  named for one: a name is read word by word against `FORBIDDEN_TOKENS` (`api_key`,
  `signing_secret` and `callback_url` are refused as `key`, `secret` and `url` are), and the
  one property so named that carries none, `credential_hint`, is on the closed
  `ALLOWED_PROPERTIES`, by its schema, with why. A `previous_attributes`
  narrowing names only fields the object carries. `check:events` holds every one,
  recomputes the signature vectors, and finds each, as it is, among the cases of
  `sdk/fixtures/transport/webhook-signature.json`.
- **Every part of a form body declares its own `type`.** The validator decodes a form part
  by its property's own `type`, so a part typed only through `$ref` or `allOf` decodes to
  null and is refused whatever it carried. `check:composition` fails it.

## Changing the contract across repositories

A contract change is finished when the code built from it agrees, and the order is fixed:

1. Here: edit the sources, `npm run build`, then
   `mise run ci`, whose leak check reads the maintainers' copy of the named patterns when it is
   checked out beside this repository. A change that moves `sdk/model.json` or `sdk/elements/`
   moves `modelDigest` (`mise run sdk:digest`), so `check:sdk` fails each SDK's
   report as written against another model, and a change that moves the registry's `version`
   fails `generate-parity --check`, until steps 3 to 5 have run: those are the failures the gate
   may show at this step, and no other.
2. The server: its repository materializes these sources, regenerates its types from them,
   and runs its suites. A type that moved here stops compiling there, which is the useful
   part.
3. `mountaya/sdk-typescript`: its client is regenerated from the bundles here, then its
   `npm run verify` and `npm run conformance` run, the second reading `sdk/` here and
   rewriting `sdk/reports/typescript.json`.
4. `mountaya/sdk-dart`, `mountaya/sdk-swift` and `mountaya/sdk-kotlin`: each prints its
   client and its elements data from `sdk/model.json` and `sdk/elements/` here with its own
   printer (`mise run generate`), runs its gate (`mise run ci`), and `mise run conformance:report`
   rewrites its report, `sdk/reports/dart.json`, `swift.json` or `kotlin.json`, at the registry
   version and the `modelDigest` on disk here.
5. Here again: `npm run generate:parity`, then `mise run ci`, whose `check:sdk` passes once every
   report carries the current registry version and `modelDigest`.

Generating before the change has landed here regenerates from the previous contract and
reports no drift, which is why the order is the one above.

## Versioning

`VERSION` is the contract tag. Removing or renaming an `operationId` is MAJOR; **adding a
required field is MAJOR** (an existing caller that omits it starts getting a 400); adding an
operation or an optional field is MINOR; description-only is PATCH. **Below 1.0 there is no
compatibility window**: a MINOR tag may remove or rename any operation, field, parameter or
enum member and change any status, the changelog names each one, and nothing is deprecated
first. From 1.0 a published `operationId` is frozen: retirement is `deprecated: true`, with
`Deprecation` and `Sunset` headers on its answers, held at least 180 days and two MINOR
releases before removal in the next MAJOR.

Record what moved in `CHANGELOG.md`, naming the operation, field or schema. "The bundles
were rebuilt" is not an entry: they are rebuilt on every change.

## Who reads this repository

- `mountaya/sdk-typescript` generates its published client from the bundles.
- `mountaya/sdk-dart`, `mountaya/sdk-swift` and `mountaya/sdk-kotlin` print their
  clients from `sdk/model.json`, which restates the two bundles and the SDL once, and their
  elements' words, tokens and glyphs from `sdk/elements/`, so a change here reaches every
  language at once.
- Every SDK reads `sdk/` here for its conformance suite and writes its report into
  `sdk/reports/`.

## Key rules

- **This is a public repository.** No internal vocabulary in any description: no Go symbol,
  no database column, no deployment variable, no internal component named as an actor.
  `check:leaks` catches the shapes it knows; it is not a substitute for reading what you
  wrote as an integrator would.
- **Write on the contract's own terms.** No migration framing, no "was previously", no plan
  phase numbers, and never an em dash.
- **Ask before deciding.** One clarifying question beats a wrong contract change, because
  every generated client in every language carries what lands here.

<!-- mountaya-ai:tooling:begin -->
<!-- Generated by mountaya/ai (scripts/apply.mjs). Edit .agents/manifest.json instead. -->

## Agent tooling

`entire` and `mise` are required. Every other tool here is optional, and nothing in the repository fails without it.

| Tool | What it does here | Install | Without it |
| --- | --- | --- | --- |
| `entire` (required) | Hosts every Mountaya repository and records agent sessions as checkpoints linked to commits; its git hooks record every session. Its Graph plugin answers structural questions (where a symbol is defined, what calls it, what a change breaks); its Brain plugin holds the memory of past work. | CLI 0.12.2 or newer: `brew install --cask entireio/tap/entire` (Linux: `curl -fsSL https://entire.com/install.sh \| bash`), then `entire login`. Plugins: `entire plugin install brain` (0.4.0 or newer) and `entire plugin install graph` (0.6.0 or newer), then `entire brain setup --no-backfill --no-daemon`. For recall across repositories: `entire brain workspace create mountaya`, then `entire brain workspace add mountaya <path>` for each checkout | Nothing can be cloned or pushed, sessions are not recorded and the git hooks skip Entire's steps. Without the plugins, fall back to search and reading files. |
| `mise` (required) | Installs every tool the repository's commands run, at the version its `mise.toml` pins (Node, Go, the linters, the CLIs), and the git hooks run every step on them. Docker Desktop is the one tool installed by hand. | `sh .agents/setup` installs it (`brew install mise`), then add `eval "$(mise activate zsh)"` (or bash, fish) to your shell profile so a shell in the repository uses the pinned tools | The git hooks refuse every step, and a command runs on whatever version the shell happens to have. |
| `rtk` | Rewrites shell commands so their output costs fewer tokens. A user-level hook, never a repository setting. | brew install rtk, then add the `rtk hook claude` PreToolUse hook to ~/.claude/settings.json | Nothing breaks. Command output is unfiltered. |
| `context-mode` | Runs large-output work (logs, JSON, web pages) in a sandbox so only the answer enters the conversation. | claude plugin marketplace add github:mksglu/context-mode | The `ctx_*` tools do not exist. Read files with offset and limit instead. |

`sh .agents/setup` installs or updates everything this table names, and checks the rest. It is the person's to run; an agent runs it with `--check` only, to report what is missing.

### Code structure

Ask Entire Graph before searching by hand: `entire graph query --profile full "<the task in one sentence>"` finds the code for a task, and `entire graph impact --symbol <name>` shows what a change to a symbol reaches. `entire graph agent-guide` is the reference for the installed version; the `graph-first` skill says when to use which.

<!-- entire-agent:begin -->
### Memory of past work

- Start a substantial task with `entire brain brief "<task>" --json`. Look for earlier work with `entire search "<topic>" --compact`, and across every Mountaya repository with `entire brain workspace query mountaya "<query>"`.
- Record a decision, gotcha or invariant the code cannot show with `entire brain remember "<fact>" --kind decision|gotcha|invariant`, and read them back with `entire brain recall "<query>"`. `--path` takes a taxonomy path (`architecture.billing.decision`), never a file; `recall --locus <file or symbol>` narrows to code. A fact about the repository goes to Brain, which every agent shares; an agent's own memory is for the person's preferences.
- Brain records into the repository the command runs in, and Entire records a session in the repository its working directory is in. So a session that changes a sibling works inside it: `cd ../<repo>` stays there for a session that lists it among its working directories, as platform's lists every sibling, Entire then records the session there too, and the commit the person makes there links its checkpoint. Read the sibling's AGENTS.md before changing it, since its rules do not load from here. A fact about a sibling is recorded from inside it (`cd ../<repo> && entire brain remember ...`), and one that holds in every repository with `--global`.
- Before changing a line you do not understand, ask `entire why <file>:<line>`: it names the commit, the checkpoint and the prompt behind it.
- Brain and checkpoints say what was decided and what went wrong before. Current source and a passing test outrank both.
- `entire brain setup` without `--no-backfill --no-daemon` installs a background service and spends model tokens distilling past sessions. Choose that deliberately: `entire brain workspace watch mountaya` keeps every brain of the workspace fresh and spends none.
<!-- entire-agent:end -->

### Review and CI

- Before you report a change done, run `sh .agents/siblings gate`. It runs the quick gate (`mise run ci:quick`) of every repository checked out beside this one that the change reaches, one at a time, with the render check of each one ai renders where ai changed and `mise run generate:check` where a sibling it reads changed; `sh .agents/siblings impact` lists them first, and why. A change to ai or schemas is done once every repository it reaches passes.
- CI runs on Depot for every push to Entire (`.depot/workflows/ci.yml`): the gate, `mise run ci` (tests and the build), each job a check on the commit. Pre-commit runs formatting and linting (`mise run ci:quick`). Run the gate yourself before you report a change done. `depot ci run list` and `depot ci logs <run>` read CI's runs, and `depot ci run --workflow .depot/workflows/ci.yml` runs CI's own gate on your uncommitted changes, with the Depot CLI `mise.toml` pins (an older one finds no repository behind an `entire://` remote).
- Every push publishes its commit as a git bundle, which the repositories that read this one fetch in CI (`sh .agents/siblings publish`, in CI only).
- A release of this repository runs with the rest of the workspace's, from ../platform (`mise run release`), and is a person's. `mise run version <X.Y.Z>` writes it into the files, and an agent may run it; `mise run release <X.Y.Z>` tags the pushed commit CI passed, publishes what a registry lacks and waits for the mirror, and run again it resumes where it stopped.
- Every push of `main` and of a release tag (`v*`) also reaches the read-only public mirror, https://github.com/mountaya/schemas, which Depot CI pushes (`.depot/workflows/mirror.yml`); where it cannot, a person runs `bash .agents/mirror` from a clone, and nothing else writes it. Published metadata and links for readers name the mirror; contributors clone, push and review here.
- Review happens on Entire trails. Read one with `entire trail show <number>` and answer its findings with `entire trail finding` (the `address-findings` skill). Creating, approving and merging a trail is the person's.
- Entire's repository, trail, login and setup commands are the person's too: suggest them, never run them.

### Shared conventions

Claude Code: model `claude-opus-5-5`, effort `xhigh`, plugins `mountaya-core@mountaya`, `entire@entire-skills`, `mountaya-typescript@mountaya`, all set in `.claude/settings.json`.

Any other agent: the same conventions are plain skills in the `mountaya/ai` repository (https://github.com/mountaya/ai), installed for your user (`-g`) rather than into this repository. `sh .agents/setup` does it for Codex and Cursor; by hand, from a checkout beside this one:

```bash
npx skills add ../ai -g --skill google-typescript-best-practices --skill graph-first --skill retrieve-via-ctx --skill typescript-conventions
```

Entire's own skills (search, explain, recall, review, address-findings and the rest) come with `entire@entire-skills` in Claude Code. Any other agent installs them with `npx skills add https://github.com/entireio/skills -g --all`.

<!-- mountaya-ai:tooling:end -->
