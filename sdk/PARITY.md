# Parity

Which SDK implements which capability, assembled from each SDK's own conformance report.

This table is **derived, not authored**. Each SDK's suite runs the fixtures in `fixtures/`
against its own implementation and writes a report keyed on the capability ids in
`registry.yaml`; this document is those reports side by side. Editing a cell here does not make
an SDK conformant, it makes this document wrong.

**The tables below are written by `scripts/generate-parity.mjs`, from the reports in
`sdk/reports/`.** `npm run check:sdk` fails when a report and a cell disagree, so a suite whose
answer changed and a table that did not is caught here rather than read as a result. A report
keyed on another registry version is treated as no report at all: it can report on
capabilities this registry has removed, and would fill a column with ticks nobody earned.

| Symbol | Means |
| --- | --- |
| ✅ | every case in the fixture passes |
| 🚧 | the SDK reports, and its suite does not prove this capability |
| ➖ | deliberately out of scope for that SDK, with a sentence in its own specification, under "Deliberate divergences" |
| · | no conformance report from that SDK for this registry version |

The dot rather than a dash: contract prose here carries no em dash, and a legend symbol that is
one puts a character in every empty cell that the documents beside it never use.

`sdk-typescript` implements this contract and does not define it. A cell in its column is a
claim about the contract exactly as much as any other column is.

## Deliberate divergences

An SDK writes its departures from the contract in its own specification, under this heading
(`SPEC.md` §10). The TypeScript SDK keeps no specification of its own, so its departures are
written here, one sentence each.

- **The loop that reads an event stream lives outside the transport package.**
  `transport.events.terminal`, `transport.events.open-errors` and `transport.events.reconnect`
  are filed under the transport layer, which owns event streams. In TypeScript the open, the
  framing and the error a failed open raises are in `@mountaya/client/events`, and the loop
  that decides when a stream is over, what a failed open ends and when the stream is opened
  again is in `@mountaya/elements`, in the engines its `agent` and `collab` entries publish. A
  port takes the home of a rule from the `layer` its registry entry names, not from that
  package layout.
- **The secret-key refusal reaches React Native as well as a page.**
  `transport.browser.secret-key` states a page, a DOM `window` and `document`; TypeScript also
  refuses a secret key at construction where `navigator.product` reads `ReactNative`, since a
  React Native application ships its bundle to every device and resolves no browser entry point
  that leaves the secret key out.
- **The tiles a map library fetches for itself leave through `@mountaya/elements`, not the
  transport.** A tile, a sprite and a glyph request MapLibre makes is given the client's
  credential and language by the elements' `transformRequest`, and MapLibre's own loader makes
  it: it waits for no first session token (§1), reports nothing to `onResponse` and no
  rate-limit state (§2), and is repeated on MapLibre's schedule rather than the `Retry-After`
  schedule of §2. A tile the transport's own `requestBinary` reads is held to all three.

## Transport

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `transport.base-urls` | ✅ | · | · | · |
| `transport.credentials` | ✅ | · | · | · |
| `transport.dates.reviver` | ✅ | · | · | · |
| `transport.response.envelope` | ✅ | · | · | · |
| `transport.pagination.walk` | ✅ | · | · | · |
| `transport.errors.ladder` | ✅ | · | · | · |
| `transport.errors.retry-after` | ✅ | · | · | · |
| `transport.errors.envelope` | ✅ | · | · | · |
| `transport.errors.request-id` | ✅ | · | · | · |
| `transport.errors.idempotency-key` | ✅ | · | · | · |
| `transport.errors.structural` | ✅ | · | · | · |
| `transport.data.selection` | ✅ | · | · | · |
| `transport.data.apq-digest` | ✅ | · | · | · |
| `transport.data.apq-refusal` | ✅ | · | · | · |
| `transport.ratelimit.parse` | ✅ | · | · | · |
| `transport.retry.eligibility` | ✅ | · | · | · |
| `transport.retry.backoff` | ✅ | · | · | · |
| `transport.retry.interruptible` | ✅ | · | · | · |
| `transport.retry.timeout` | ✅ | · | · | · |
| `transport.timeout.budget` | ✅ | · | · | · |
| `transport.idempotency.key` | ✅ | · | · | · |
| `transport.idempotency.answer-unavailable` | ✅ | · | · | · |
| `transport.idempotency.key-in-use` | ✅ | · | · | · |
| `transport.conditional.if-match` | ✅ | · | · | · |
| `transport.session.refresh` | ✅ | · | · | · |
| `transport.session.observable` | ✅ | · | · | · |
| `transport.session.first-token` | ✅ | · | · | · |
| `transport.browser.secret-key` | ✅ | · | · | · |
| `transport.browser.cookie-mode` | ✅ | · | · | · |
| `transport.events.framing` | ✅ | · | · | · |
| `transport.events.terminal` | ✅ | · | · | · |
| `transport.events.open-errors` | ✅ | · | · | · |
| `transport.events.reconnect` | ✅ | · | · | · |
| `transport.events.stall` | ✅ | · | · | · |
| `transport.events.method-refusal` | ✅ | · | · | · |
| `transport.webhooks.verify-signature` | ✅ | · | · | · |

## Geo

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `geo.units.convert` | ✅ | · | · | · |
| `geo.units.slope` | ✅ | · | · | · |
| `geo.geodesy.haversine` | ✅ | · | · | · |
| `geo.terrain.slope-aspect` | ✅ | · | · | · |
| `geo.longitude.wrap` | ✅ | · | · | · |
| `geo.format.lnglat` | ✅ | · | · | · |
| `geo.corridor.distance-to-segment` | ✅ | · | · | · |
| `geo.corridor.meters-to-route` | ✅ | · | · | · |
| `geo.camera.zoom-bounds` | ✅ | · | · | · |
| `geo.camera.max-bounds-longitudes` | ✅ | · | · | · |
| `geo.camera.max-bounds-refusal` | ✅ | · | · | · |
| `geo.boundaries.select` | ✅ | · | · | · |
| `geo.camera.zoom-altitude` | ✅ | · | · | · |
| `geo.camera.pixel-padding` | ✅ | · | · | · |
| `geo.camera.bounds-of` | ✅ | · | · | · |
| `geo.camera.normalize-bounding-box` | ✅ | · | · | · |
| `geo.camera.route-geometry` | ✅ | · | · | · |
| `geo.camera.itinerary-route` | ✅ | · | · | · |
| `geo.camera.route-content` | ✅ | · | · | · |
| `geo.camera.swept-viewports` | ✅ | · | · | · |
| `geo.camera.ground-meters` | ✅ | · | · | · |
| `geo.profile.elevation-series` | ✅ | · | · | · |
| `geo.profile.totals` | ✅ | · | · | · |
| `geo.profile.slope-ramp` | ✅ | · | · | · |
| `geo.profile.unit-formatting` | ✅ | · | · | · |
| `geo.profile.split-duration` | ✅ | · | · | · |
| `geo.profile.waypoint-summary` | ✅ | · | · | · |
| `geo.profile.web-address` | ✅ | · | · | · |
| `geo.profile.climbs` | ✅ | · | · | · |
| `geo.profile.range-totals` | ✅ | · | · | · |
| `geo.profile.resolve-waypoints` | ✅ | · | · | · |
| `geo.profile.info-bands` | ✅ | · | · | · |
| `geo.profile.characteristics` | ✅ | · | · | · |
| `geo.profile.committed-pace` | ✅ | · | · | · |
| `geo.profile.pace-clock` | ✅ | · | · | · |
| `geo.profile.distance-ticks` | ✅ | · | · | · |
| `geo.data.segment-groups` | ✅ | · | · | · |
| `geo.data.road-access-kinds` | ✅ | · | · | · |
| `geo.style.segment-colors` | ✅ | · | · | · |
| `geo.style.label-language` | ✅ | · | · | · |
| `geo.style.label-relabel` | ✅ | · | · | · |
| `geo.layers.order` | ✅ | · | · | · |
| `geo.layers.paint-zoom-range` | ✅ | · | · | · |
| `geo.layers.data-geojson` | ✅ | · | · | · |
| `geo.layers.overlay-lookup` | ✅ | · | · | · |
| `geo.icons.resolution` | ✅ | · | · | · |
| `geo.icons.glyph-parse` | ✅ | · | · | · |
| `geo.i18n.bundle-resolution` | ✅ | · | · | · |
| `geo.i18n.localized-name` | ✅ | · | · | · |
| `geo.search.highlight` | ✅ | · | · | · |
| `geo.search.query` | ✅ | · | · | · |
| `geo.search.viewport-bounds` | ✅ | · | · | · |
| `geo.search.rows` | ✅ | · | · | · |
| `geo.search.filters` | ✅ | · | · | · |
| `geo.timezone.viewport` | ✅ | · | · | · |
| `geo.format.locale-services` | ✅ | · | · | · |
| `geo.navigation.steps` | ✅ | · | · | · |
| `geo.navigation.stepless-route` | ✅ | · | · | · |
| `geo.navigation.instruction-keys` | ✅ | · | · | · |
| `geo.navigation.progress` | ✅ | · | · | · |
| `geo.navigation.off-route` | ✅ | · | · | · |
| `geo.navigation.status` | ✅ | · | · | · |
| `geo.navigation.route-request` | ✅ | · | · | · |

## Map

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `map.engine.patch` | ✅ | · | · | · |
| `map.edit.snap` | ✅ | · | · | · |

## Studio

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `studio.capabilities` | ✅ | · | · | · |
| `studio.session-surface` | ✅ | · | · | · |
| `studio.entitlements` | ✅ | · | · | · |
| `studio.tool-errors` | ✅ | · | · | · |
| `studio.tool-errors.thrown` | ✅ | · | · | · |
| `studio.plugins.ids` | ✅ | · | · | · |
| `studio.seams` | ✅ | · | · | · |
| `studio.viewer.observable` | ✅ | · | · | · |
| `studio.share.link` | ✅ | · | · | · |
| `studio.activities.engines` | ✅ | · | · | · |
| `studio.segments.chain` | ✅ | · | · | · |
| `studio.segments.merge` | ✅ | · | · | · |
| `studio.segments.group-save` | ✅ | · | · | · |
| `studio.drafts.disposition` | ✅ | · | · | · |
| `studio.time.solar-position` | ✅ | · | · | · |
| `studio.stores.observable` | ✅ | · | · | · |
| `studio.map.preview-ownership` | ✅ | · | · | · |
| `studio.map.interaction-scope` | ✅ | · | · | · |
| `studio.map.peer-ghosts` | ✅ | · | · | · |
| `studio.map.enrichment-overlays` | ✅ | · | · | · |
| `studio.map.poi-visibility` | ✅ | · | · | · |
| `studio.map.zone-time-reference` | ✅ | · | · | · |
| `studio.map.overlay-instant` | ✅ | · | · | · |
| `studio.map.base-terrain` | ✅ | · | · | · |
| `studio.tools.dispatch` | ✅ | · | · | · |
| `studio.tools.output` | ✅ | · | · | · |
| `studio.engines.lifecycle` | ✅ | · | · | · |
| `studio.agent.replay` | ✅ | · | · | · |
| `studio.embed.framing` | ✅ | · | · | · |
| `studio.video.personal` | ✅ | · | · | · |
| `studio.segments.naming` | ✅ | · | · | · |
| `studio.edit.unsaved-work` | ✅ | · | · | · |
| `studio.edit.shortcut-hints` | ✅ | · | · | · |
| `studio.waypoints.naming` | ✅ | · | · | · |
| `studio.waypoints.property-format` | ✅ | · | · | · |
| `studio.zones.geometry` | ✅ | · | · | · |

## Reading a 🚧

A 🚧 is a capability the contract declares and that SDK's suite does not prove. It is not read
off a source tree: a capability whose code exists and whose suite has no runner for it is a 🚧,
because "somebody wrote it" and "a fixture holds it to the file" are two different claims and
only the second is checkable from here.

The fixtures are a gate every implementation has to keep passing, `sdk-typescript` included,
rather than a record of what one implementation answered: a green cell in its column is the
implementation agreeing with a file it cannot quietly move.

A column of dots is an SDK with no conformance report on file for this registry version. Its
first report turns each of its cells into ✅, 🚧 or ➖.
