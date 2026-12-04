# REVIEW.md

What a failure looks like in this repository. A reviewer, an agent's or a person's, reads it before
a diff. Style is not a finding here: `npm run lint` and the gates `npm run verify` runs own it.

## What breaks a caller

- **A breaking change under a bump too small to carry it.** Removing or renaming an operation,
  field, parameter or enum member, narrowing a type, or adding a required field, as
  `terms_accepted` was (0805215), is MAJOR from 1.0 and MINOR below it, and the changelog names
  each one (README, "Versioning"; `check:breaking`).
- **A description that promises what the API does not do.** A bound, a refusal or a status in
  prose is contract: a tile column or row past 2^z (00d497f) and a square with no tile (8beb988)
  were each corrected here once the API answered otherwise. A change to what the API does moves
  the sentence in the same tag.
- **A failure on Mountaya's side coded as the caller's.** An upstream refusal is
  `INTERNAL_ERROR`, never `VALIDATION_FAILED` carrying another service's message (03f8eeb).
- **A shared enum changed on one surface.** A REST member is its SDL member lowercased with each
  underscore a hyphen, and says the same thing on both (`check:surfaces`): making two activities
  unavailable rewrote `ActivitySlug.yaml`, `enums.graphqls` and the fixture that names one
  together (8f6c744).
- **A credential dropped or invented.** An operation-level `security` that loses the session
  token, a scheme inlined rather than `$ref`d from `openapi/shared/security/`, or an
  `x-acting-user` that does not follow from scope, method and path (`check:auth`).
- **A request body left open or unbounded, or a create that takes `null`** (`check:composition`,
  `check:fields`), and **an array bound that generates a tuple** (`CONTRIBUTING.md`, "Writing a
  source").
- **An operation published that only a signed-in web session reaches.** The credential test comes
  before the file (`CONTRIBUTING.md`, `check:auth`); from 1.0 an `operationId` is frozen.

## What breaks the SDKs

- **A capability id renamed or reused.** Every SDK's report is keyed on it (`sdk/README.md`,
  "Changing something").
- **A fixture no SDK can pass.** An input a typed SDK cannot build from `sdk/model.json`
  (`scripts/check/sdk/check-sdk-inputs.mjs`), cases that all expect one value, a tolerance kind
  `sdk/SPEC.md` §10 does not define, or expected values changed without the registry's `version`.
- **A fixture edited to make an SDK pass.** A disagreement is resolved in the contract under a new
  tag, never by bending the expected value to one implementation.
- **New cases with no runner behind them.** Ten box cases of `map.camera.fit-options` (fc089a5)
  needed a branch in each SDK's runner; a change is finished once every SDK has reported against
  it (`CONTRIBUTING.md`, "Changing the contract across repositories").
- **`sdk/PARITY.md` edited by hand.** `npm run generate:parity` writes it from the reports, and
  `generate-parity --check` fails a cell anyone typed.
- **A built file edited by hand**: a bundle, `sdk/model.json` or `sdk/elements/glyphs.json`
  (`npm run check`), or `sdk/elements/NOTICE` left behind when the `lucide-static` pin moves
  (`check:sdk`).
- **A published column out of shape.** Each `api: true` entry's four columns are written as each
  SDK's API record prints its names (`scripts/lib/sdk-columns.mjs`, `check:sdk`).

## What breaks a receiver

- **A write with no task, or a task no write names back** (`check:events`).
- **A webhook payload that carries geometry, a credential or an unbounded string**, or a property
  named for one (`FORBIDDEN`, `FORBIDDEN_TOKENS` in `scripts/check/check-events.mjs`).
- **A signature vector out of step** with `sdk/fixtures/transport/webhook-signature.json`.

## What leaks

- **Internal vocabulary in a description**: a Go symbol, a database column, a deployment
  variable, an internal component named as an actor, an upstream provider's own message
  (`check:leaks`; a maintainer runs the named list).
- **Migration framing or a count of anything that grows** (`CONTRIBUTING.md`, "Documentation").

## What drifts

- **Release notes that disagree with the tag.** Notes go under `[Unreleased]` and
  `mise run version` dates them. `scripts/check/check-version.mjs` asks only for a dated section
  or `[Unreleased]` notes, so a section made by renaming the previous tag's heading passes and the
  release ships both tags' notes.
- **A helix `$ref` on a branch**: `grep -c refs/heads openapi/` answers 0.
- **An `x-` extension unregistered or undocumented** (`EXTENSIONS` in
  `scripts/check/check-schema-composition.mjs`, the README's extension sections).
- **A tool version written outside `mise.toml`.** `check:node` holds Node's and `check:breaking`
  the `oasdiff` digest to it; anything else is the reviewer's to catch.
