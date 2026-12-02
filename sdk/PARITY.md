# Parity

Which SDK implements which capability, assembled from each SDK's own conformance report.

This table is **derived, not authored**. Each SDK's suite runs the fixtures in `fixtures/`
against its own implementation and writes a report keyed on the capability ids in
`registry.yaml`; this document is those reports side by side. Editing a cell here does not make
an SDK conformant, it makes this document wrong.

**The tables below are written by `scripts/generate/generate-parity.mjs`, from the reports in
`sdk/reports/` and the registry's `published` columns.** `npm run check:sdk` fails when a report
and a cell disagree, so a suite whose answer changed and a table that did not is caught here
rather than read as a result. A report keyed on another registry version is treated as no
report at all: it can report on capabilities this registry has removed, and would fill a column
with ticks nobody earned.

| Symbol | Means |
| --- | --- |
| ✅ | every case in the fixture passes |
| 🚧 | the SDK reports, and its suite does not prove this capability |
| ➖ | deliberately out of scope for that SDK, with a sentence in its own specification, under "Deliberate divergences" |
| · | no conformance report from that SDK for this registry version |

Under "Published names", a cell lists the names the registry's `published` records for the
capability in that SDK's column, one a line, each as that SDK's own API record prints it:

| In a cell of names | Means |
| --- | --- |
| `Name` | that SDK's report verified that its public API declares the name |
| 🚧 `Name` | the registry records the name, and that SDK's report did not verify it |
| ➖ | the registry records the capability as `scoped` for that SDK |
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

## Transport

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `transport.base-urls` | ✅ | ✅ | ✅ | ✅ |
| `transport.credentials` | ✅ | ✅ | ✅ | ✅ |
| `transport.client-header` | ✅ | ✅ | ✅ | ✅ |
| `transport.dates.reviver` | ✅ | ✅ | ✅ | ✅ |
| `transport.response.envelope` | ✅ | ✅ | ✅ | ✅ |
| `transport.request.form-parts` | ✅ | ✅ | ✅ | ✅ |
| `transport.pagination.walk` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.ladder` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.retry-after` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.envelope` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.request-id` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.idempotency-key` | ✅ | ✅ | ✅ | ✅ |
| `transport.errors.structural` | ✅ | ✅ | ✅ | ✅ |
| `transport.data.selection` | ✅ | ✅ | ✅ | ✅ |
| `transport.data.apq-digest` | ✅ | ✅ | ✅ | ✅ |
| `transport.data.apq-refusal` | ✅ | ✅ | ✅ | ✅ |
| `transport.ratelimit.parse` | ✅ | ✅ | ✅ | ✅ |
| `transport.retry.eligibility` | ✅ | ✅ | ✅ | ✅ |
| `transport.retry.backoff` | ✅ | ✅ | ✅ | ✅ |
| `transport.retry.interruptible` | ✅ | ✅ | ✅ | ✅ |
| `transport.retry.timeout` | ✅ | ✅ | ✅ | ✅ |
| `transport.timeout.budget` | ✅ | ✅ | ✅ | ✅ |
| `transport.idempotency.key` | ✅ | ✅ | ✅ | ✅ |
| `transport.idempotency.answer-unavailable` | ✅ | ✅ | ✅ | ✅ |
| `transport.idempotency.key-in-use` | ✅ | ✅ | ✅ | ✅ |
| `transport.conditional.if-match` | ✅ | ✅ | ✅ | ✅ |
| `transport.session.refresh` | ✅ | ✅ | ✅ | ✅ |
| `transport.session.observable` | ✅ | ✅ | ✅ | ✅ |
| `transport.session.first-token` | ✅ | ✅ | ✅ | ✅ |
| `transport.browser.secret-key` | ✅ | ➖ | ➖ | ➖ |
| `transport.browser.cookie-mode` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.framing` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.terminal` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.open-errors` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.reconnect` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.stall` | ✅ | ✅ | ✅ | ✅ |
| `transport.events.method-refusal` | ✅ | ✅ | ✅ | ✅ |
| `transport.webhooks.verify-signature` | ✅ | ✅ | ✅ | ✅ |

## Geo

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `geo.units.convert` | ✅ | ✅ | ✅ | ✅ |
| `geo.units.slope` | ✅ | ✅ | ✅ | ✅ |
| `geo.units.preference-choices` | ✅ | ✅ | ✅ | ✅ |
| `geo.geodesy.haversine` | ✅ | ✅ | ✅ | ✅ |
| `geo.terrain.slope-aspect` | ✅ | ✅ | ✅ | ✅ |
| `geo.terrain.aspect-cardinal` | ✅ | ✅ | ✅ | ✅ |
| `geo.terrain.elevation-decode` | ✅ | ✅ | ✅ | ✅ |
| `geo.terrain.elevation-sample` | ✅ | ✅ | ✅ | ✅ |
| `geo.longitude.wrap` | ✅ | ✅ | ✅ | ✅ |
| `geo.format.lnglat` | ✅ | ✅ | ✅ | ✅ |
| `geo.corridor.distance-to-segment` | ✅ | ✅ | ✅ | ✅ |
| `geo.corridor.meters-to-route` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.zoom-bounds` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.max-bounds-longitudes` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.max-bounds-refusal` | ✅ | ✅ | ✅ | ✅ |
| `geo.boundaries.select` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.zoom-altitude` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.pixel-padding` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.bounds-of` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.normalize-bounding-box` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.route-geometry` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.itinerary-route` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.route-content` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.swept-viewports` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.ground-meters` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.fit` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.content-bounds` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.zoom-limit-reached` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.zoom-into-range` | ✅ | ✅ | ✅ | ✅ |
| `geo.camera.accuracy-bounds` | ✅ | ✅ | ✅ | ✅ |
| `geo.controls.geolocate-state` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.elevation-series` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.totals` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.slope-ramp` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.unit-formatting` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.split-duration` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.waypoint-summary` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.web-address` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.climbs` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.range-totals` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.resolve-waypoints` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.info-bands` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.characteristics` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.committed-pace` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.pace-clock` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.distance-ticks` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.plot-scale` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.domain` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.chart-path` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.curve-stops` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.stretch-at` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.slope-stretches` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.grade-at` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.scrub-grid` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.window-clamp` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.curve-placement` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.axis-label-culling` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.window-spans` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.stat-strip` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.cursor-readout` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.section-chips` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.amenity-stacks` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.segment-rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.waypoint-rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.segment-table-cells` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.waypoint-table-cells` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.amenity-filter` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.waypoint-card` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.waypoint-property-value` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.line-between` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.row-match` | ✅ | ✅ | ✅ | ✅ |
| `geo.profile.classification-colors` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.segment-groups` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.road-access-kinds` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.itinerary-resource` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.itinerary-cache` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.itinerary-segments` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.itinerary-waypoints` | ✅ | ✅ | ✅ | ✅ |
| `geo.data.road-access-stretches` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.segment-colors` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.label-language` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.label-relabel` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.map-paint` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.itinerary-stroke` | ✅ | ✅ | ✅ | ✅ |
| `geo.style.theme-tokens` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.order` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.paint-zoom-range` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.data-geojson` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.overlay-lookup` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.hovered-itinerary` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.isochrone-color` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.matrix-width` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.poi-style` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.poi-category` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.selection` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.selection-outcome` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.selection-instant` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.picker-rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.poi-rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.overlay-instant` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.tile-timestamp` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.time-window` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.time-slider` | ✅ | ✅ | ✅ | ✅ |
| `geo.layers.time-readout` | ✅ | ✅ | ✅ | ✅ |
| `geo.organization.watermark` | ✅ | ✅ | ✅ | ✅ |
| `geo.readout.rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.panels.layout` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.resolution` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.glyph-parse` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.glyph-paint` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.bundled-sets` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.glyph-fallback` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.glyph-set` | ✅ | ✅ | ✅ | ✅ |
| `geo.icons.glyph-set-chain` | ✅ | ✅ | ✅ | ✅ |
| `geo.i18n.bundle-resolution` | ✅ | ✅ | ✅ | ✅ |
| `geo.i18n.localized-name` | ✅ | ✅ | ✅ | ✅ |
| `geo.i18n.nested-scope` | ✅ | ✅ | ✅ | ✅ |
| `geo.i18n.counted-words` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.highlight` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.query` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.viewport-bounds` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.rows` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.filters` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.section-order` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.typing-pause` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.live-round` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.broaden` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.viewport-refresh` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.focus` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.list-state` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.describe` | ✅ | ✅ | ✅ | ✅ |
| `geo.search.pick` | ✅ | ✅ | ✅ | ✅ |
| `geo.timezone.viewport` | ✅ | ✅ | ✅ | ✅ |
| `geo.format.locale-services` | ✅ | ✅ | ✅ | ✅ |
| `geo.format.altitude-range` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.steps` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.stepless-route` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.instruction-keys` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.progress` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.off-route` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.status` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.route-request` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.prompts` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.engine-walk` | ✅ | ✅ | ✅ | ✅ |
| `geo.navigation.itinerary-route` | ✅ | ✅ | ✅ | ✅ |

## Map

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `map.engine.patch` | ✅ | ✅ | ✅ | ✅ |
| `map.engine.closed` | ✅ | ✅ | ✅ | ✅ |
| `map.edit.snap` | ✅ | ✅ | ✅ | ✅ |
| `map.icons.marker-sprite` | ✅ | ✅ | ✅ | ✅ |
| `map.icons.missing-image` | ✅ | ✅ | ✅ | ✅ |
| `map.icons.stripe-pattern` | ✅ | ✅ | ✅ | ✅ |
| `map.camera.pose` | ✅ | ✅ | ✅ | ✅ |
| `map.camera.fit-options` | ✅ | ✅ | ✅ | ✅ |
| `map.camera.zoom-window` | ✅ | ✅ | ✅ | ✅ |
| `map.camera.control-moves` | ✅ | ✅ | ✅ | ✅ |
| `map.camera.locate` | ✅ | ✅ | ✅ | ✅ |
| `map.query.layers` | ✅ | ✅ | ✅ | ✅ |
| `map.query.feature-shape` | ✅ | ✅ | ✅ | ✅ |
| `map.query.elevation-at` | ✅ | ✅ | ✅ | ✅ |
| `map.events.pointer` | ✅ | ✅ | ✅ | ✅ |
| `map.events.feature-hover` | ✅ | ✅ | ✅ | ✅ |
| `map.events.access-refused` | ✅ | ✅ | ✅ | ✅ |
| `map.events.access-standing` | ✅ | ✅ | ✅ | ✅ |
| `map.style.attribution` | ✅ | ✅ | ✅ | ✅ |
| `map.style.label-scope` | ✅ | ✅ | ✅ | ✅ |
| `map.specification.style` | ✅ | ✅ | ✅ | ✅ |
| `map.layers.rank-insertion` | ✅ | ✅ | ✅ | ✅ |
| `map.layers.keys` | ✅ | ✅ | ✅ | ✅ |
| `map.layers.visibility` | ✅ | ✅ | ✅ | ✅ |
| `map.layers.manifest` | ✅ | ✅ | ✅ | ✅ |
| `map.overlays.composition` | ✅ | ✅ | ✅ | ✅ |
| `map.overlays.instant` | ✅ | ✅ | ✅ | ✅ |
| `map.basemap.terrain` | ✅ | ✅ | ✅ | ✅ |
| `map.basemap.replay` | ✅ | ✅ | ✅ | ✅ |
| `map.slots.latest-request` | ✅ | ✅ | ✅ | ✅ |
| `map.road-access.layers` | ✅ | ✅ | ✅ | ✅ |
| `map.analysis.layers` | ✅ | ✅ | ✅ | ✅ |
| `map.analysis.slots` | ✅ | ✅ | ✅ | ✅ |
| `map.analysis.edit` | ✅ | ✅ | ✅ | ✅ |
| `map.analysis.requests` | ✅ | ✅ | ✅ | ✅ |
| `map.geometry.slots` | ✅ | ✅ | ✅ | ✅ |
| `map.geometry.layers` | ✅ | ✅ | ✅ | ✅ |
| `map.marker.pin` | ✅ | ✅ | ✅ | ✅ |
| `map.marker.lifecycle` | ✅ | ✅ | ✅ | ✅ |
| `map.search.result-highlight` | ✅ | ✅ | ✅ | ✅ |
| `map.profile.cursor-marker` | ✅ | ✅ | ✅ | ✅ |
| `map.profile.emphasis` | ✅ | ✅ | ✅ | ✅ |
| `map.profile.table-rows` | ✅ | ✅ | ✅ | ✅ |
| `map.organization.read` | ✅ | ✅ | ✅ | ✅ |
| `map.readout.open` | ✅ | ✅ | ✅ | ✅ |

## Studio

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `studio.capabilities` | ✅ | ➖ | ➖ | ➖ |
| `studio.session-surface` | ✅ | ➖ | ➖ | ➖ |
| `studio.entitlements` | ✅ | ➖ | ➖ | ➖ |
| `studio.tool-errors` | ✅ | ➖ | ➖ | ➖ |
| `studio.tool-errors.thrown` | ✅ | ➖ | ➖ | ➖ |
| `studio.plugins.ids` | ✅ | ➖ | ➖ | ➖ |
| `studio.seams` | ✅ | ➖ | ➖ | ➖ |
| `studio.viewer.observable` | ✅ | ➖ | ➖ | ➖ |
| `studio.share.link` | ✅ | ➖ | ➖ | ➖ |
| `studio.activities.engines` | ✅ | ➖ | ➖ | ➖ |
| `studio.segments.chain` | ✅ | ➖ | ➖ | ➖ |
| `studio.segments.merge` | ✅ | ➖ | ➖ | ➖ |
| `studio.segments.group-save` | ✅ | ➖ | ➖ | ➖ |
| `studio.drafts.disposition` | ✅ | ➖ | ➖ | ➖ |
| `studio.time.solar-position` | ✅ | ➖ | ➖ | ➖ |
| `studio.stores.observable` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.preview-ownership` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.interaction-scope` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.peer-ghosts` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.enrichment-overlays` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.poi-visibility` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.zone-time-reference` | ✅ | ➖ | ➖ | ➖ |
| `studio.map.base-terrain` | ✅ | ➖ | ➖ | ➖ |
| `studio.tools.dispatch` | ✅ | ➖ | ➖ | ➖ |
| `studio.tools.output` | ✅ | ➖ | ➖ | ➖ |
| `studio.engines.lifecycle` | ✅ | ➖ | ➖ | ➖ |
| `studio.agent.replay` | ✅ | ➖ | ➖ | ➖ |
| `studio.embed.framing` | ✅ | ➖ | ➖ | ➖ |
| `studio.video.personal` | ✅ | ➖ | ➖ | ➖ |
| `studio.segments.naming` | ✅ | ➖ | ➖ | ➖ |
| `studio.edit.unsaved-work` | ✅ | ➖ | ➖ | ➖ |
| `studio.edit.shortcut-hints` | ✅ | ➖ | ➖ | ➖ |
| `studio.waypoints.naming` | ✅ | ➖ | ➖ | ➖ |
| `studio.waypoints.property-format` | ✅ | ➖ | ➖ | ➖ |
| `studio.zones.geometry` | ✅ | ➖ | ➖ | ➖ |

## Published names

### Transport

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `transport.base-urls` | `BaseUrlOverrides`<br>`defaultBaseUrls` | `BaseUrls` | `BaseURLs` | `BaseUrls` |
| `transport.credentials` | `Credential`<br>`MountayaTransport.applyAuth`<br>`RequestArgs` | `Credential`<br>`Credential.headers`<br>`CredentialDeclaration` | `Credential`<br>`Credential.headers(for:language:method:)`<br>`CredentialDeclaration` | `Credential`<br>`Credential.headers`<br>`CredentialDeclaration` |
| `transport.response.envelope` | `MountayaResponse`<br>`MountayaResponse.data` | `Response`<br>`Response.data`<br>`Response.etag` | `Response`<br>`Response.data`<br>`Response.etag` | `Response`<br>`Response.data`<br>`Response.etag` |
| `transport.pagination.walk` | `paginate` | `PageWalk` | `PageWalk` | `PageWalk` |
| `transport.errors.ladder` | `MountayaError`<br>`MountayaApiError`<br>`MountayaConnectionError` | `MountayaException`<br>`ApiException`<br>`ConnectionException` | `MountayaError`<br>`APIError`<br>`ConnectionError` | `MountayaException`<br>`ApiException`<br>`ConnectionException` |
| `transport.errors.envelope` | `MountayaApiError.status`<br>`MountayaApiError.code`<br>`MountayaApiError.errors`<br>`MountayaApiError.metadata`<br>`MountayaApiError.retryAfter`<br>`MountayaApiError.hasCode`<br>`ErrorEntry`<br>`ErrorCode` | `ApiException.status`<br>`ApiException.code`<br>`ApiException.errors`<br>`ApiException.metadata`<br>`ApiException.retryAfter`<br>`ApiException.hasCode`<br>`ErrorEntry`<br>`ApiErrorCode` | `APIError.status`<br>`APIError.code`<br>`APIError.errors`<br>`APIError.metadata`<br>`APIError.retryAfter`<br>`APIError.hasCode(_:)`<br>`ErrorEntry`<br>`APIErrorCode` | `ApiException.status`<br>`ApiException.code`<br>`ApiException.errors`<br>`ApiException.metadata`<br>`ApiException.retryAfter`<br>`ApiException.hasCode`<br>`ErrorEntry`<br>`ApiErrorCode` |
| `transport.errors.request-id` | `MountayaApiError.requestId`<br>`ResponseReport` | `ApiException.requestId`<br>`ResponseReport` | `APIError.requestId`<br>`ResponseReport` | `ApiException.requestId`<br>`ResponseReport` |
| `transport.errors.idempotency-key` | `MountayaError.idempotencyKey` | `MountayaException.idempotencyKey` | `MountayaError.idempotencyKey` | `MountayaException.idempotencyKey` |
| `transport.errors.structural` | `isMountayaError`<br>`isMountayaApiError` | `isMountayaException`<br>`isApiException` | `isMountayaError(_:)`<br>`isAPIError(_:)` | `isMountayaException`<br>`isApiException` |
| `transport.data.selection` | `Selection`<br>`MountayaSelectionError` | `FieldSelection`<br>`SelectionException` | `FieldSelection`<br>`SelectionError` | `FieldSelection`<br>`SelectionException` |
| `transport.ratelimit.parse` | `RateLimitInfo`<br>`MountayaApiError.rateLimit`<br>`ResponseReport.rateLimit` | `RateLimitState`<br>`ApiException.rateLimit`<br>`ResponseReport.rateLimit` | `RateLimitState`<br>`APIError.rateLimit`<br>`ResponseReport.rateLimit` | `RateLimitState`<br>`ApiException.rateLimit`<br>`ResponseReport.rateLimit` |
| `transport.timeout.budget` | `RequestOptions.timeoutMs`<br>`RequestArgs.serverBudgetMs` | `RequestOptions.timeout`<br>`OperationDeclaration.timeout` | `RequestOptions.timeout`<br>`OperationDeclaration.timeout` | `RequestOptions.timeout`<br>`OperationDeclaration.timeout` |
| `transport.idempotency.key` | `RequestArgs.takesIdempotencyKey` | `OperationDeclaration.declaresIdempotencyKey` | `OperationDeclaration.declaresIdempotencyKey` | `OperationDeclaration.declaresIdempotencyKey` |
| `transport.idempotency.answer-unavailable` | `MountayaIdempotentAnswerUnavailableError`<br>`IdempotentAnswer` | `IdempotentAnswerUnavailableException`<br>`IdempotentAnswer` | `APIError.Kind.idempotentAnswerUnavailable`<br>`APIError.IdempotentAnswer` | `IdempotentAnswerUnavailableException`<br>`IdempotentAnswer` |
| `transport.idempotency.key-in-use` | `MountayaIdempotencyKeyInUseError`<br>`RetryOptions.maxWaitMs` | `IdempotencyKeyInUseException`<br>`RetryPolicy.waitBudget` | `APIError.Kind.idempotencyKeyInUse`<br>`RetryPolicy.waitBudget` | `IdempotencyKeyInUseException`<br>`RetryPolicy.waitBudget` |
| `transport.conditional.if-match` | `RequestArgs.ifMatch`<br>`MountayaPreconditionFailedError` | `OperationDeclaration.isConditional`<br>`PreconditionFailedException` | `OperationDeclaration.isConditional`<br>`APIError.Kind.preconditionFailed` | `OperationDeclaration.isConditional`<br>`PreconditionFailedException` |
| `transport.session.observable` | `SessionTokenEngine`<br>`SessionTokenEngine.getSnapshot` | `SessionTokenEngine`<br>`SessionTokenEngine.snapshot` | `SessionTokenEngine`<br>`SessionTokenEngine.snapshot` | `SessionTokenEngine`<br>`SessionTokenEngine.snapshot` |
| `transport.session.first-token` | `PublishableCredential.sessionToken`<br>`SessionTokenSource` | `SessionToken`<br>`SessionTokenSource` | `SessionToken`<br>`SessionTokenSource` | `SessionToken`<br>`SessionTokenSource` |
| `transport.events.framing` | `readEventStream`<br>`SseFrame` | `EventStream`<br>`EventRecord` | `EventStream`<br>`EventRecord` | `EventStream`<br>`EventRecord` |
| `transport.events.terminal` | `createAgentTransport`<br>`createCollabTransport` | `EventStream` | `EventStream` | `EventStream` |
| `transport.events.open-errors` | `createAgentTransport`<br>`createCollabTransport` | `Mountaya.events` | `Mountaya.events(_:path:query:options:)` | `Mountaya.events` |
| `transport.events.method-refusal` | `MountayaTransport.requestRaw`<br>`MountayaConfigurationError` | `Mountaya.send`<br>`ConfigurationException` | `Mountaya.send(_:path:query:headers:body:idempotencyKey:ifMatch:options:)`<br>`ConfigurationError` | `Mountaya.send`<br>`ConfigurationException` |
| `transport.webhooks.verify-signature` | `constructWebhookEvent`<br>`MountayaWebhookSignatureError`<br>`MountayaWebhookSignatureError.reason` | `constructWebhookEvent`<br>`WebhookSignatureException`<br>`WebhookSignatureException.reason` | `constructWebhookEvent(rawBody:signatureHeader:secret:tolerance:now:)`<br>`WebhookSignatureError`<br>`WebhookSignatureError.reason` | `constructWebhookEvent`<br>`WebhookSignatureException`<br>`WebhookSignatureException.reason` |

### Geo

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `geo.units.convert` | `convertLength`<br>`convertSpeed`<br>`convertDuration`<br>`convertTemperature`<br>`DEGREES_TO_RADIANS`<br>`RADIANS_TO_DEGREES`<br>`convertDataSize`<br>`convertProportion` | `convertLength`<br>`convertSpeed`<br>`convertDuration`<br>`convertTemperature`<br>`convertAngle`<br>`convertDataSize`<br>`convertProportion` | `convertLength(_:from:to:)`<br>`convertSpeed(_:from:to:)`<br>`convertDuration(_:from:to:)`<br>`convertTemperature(_:from:to:)`<br>`convertAngle(_:from:to:)`<br>`convertDataSize(_:from:to:)`<br>`convertProportion(_:from:to:)` | `convertLength`<br>`convertSpeed`<br>`convertDuration`<br>`convertTemperature`<br>`convertAngle`<br>`convertDataSize`<br>`convertProportion` |
| `geo.units.slope` | `convertSlope`<br>`SlopeUnit` | `convertSlope`<br>`SlopeUnit` | `convertSlope(_:from:to:)`<br>`SlopeUnit` | `convertSlope`<br>`SlopeUnit` |
| `geo.geodesy.haversine` | `haversineMeters` | `haversineMeters` | `haversineMeters(from:to:)` | `haversineMeters` |
| `geo.terrain.slope-aspect` | `slopeAspectFromNeighbours`<br>`TerrainNeighbours` | `slopeAspectFromNeighbours`<br>`TerrainNeighbours` | `slopeAspectFromNeighbours(_:latitude:spacingDegrees:)`<br>`TerrainNeighbours` | `slopeAspectFromNeighbours`<br>`TerrainNeighbours` |
| `geo.terrain.aspect-cardinal` | `aspectCardinal`<br>`AspectCardinal` | `aspectCardinal`<br>`AspectCardinal` | `aspectCardinal(_:)`<br>`AspectCardinal` | `aspectCardinal`<br>`AspectCardinal` |
| `geo.terrain.elevation-decode` | `decodeElevation`<br>`ElevationEncoding` | `decodeElevation`<br>`ElevationEncoding` | `decodeElevation(_:encoding:)`<br>`ElevationEncoding` | `decodeElevation`<br>`ElevationEncoding` |
| `geo.terrain.elevation-sample` | `elevationTilesAt`<br>`terrainFromElevationTiles`<br>`ElevationSource`<br>`ElevationTile`<br>`TerrainReading` | `elevationTilesAt`<br>`terrainFromElevationTiles`<br>`ElevationSource`<br>`ElevationTile`<br>`TerrainReading` | `elevationTilesAt(_:source:)`<br>`terrainFromElevationTiles(_:source:tiles:)`<br>`ElevationSource`<br>`ElevationTile`<br>`TerrainReading` | `elevationTilesAt`<br>`terrainFromElevationTiles`<br>`ElevationSource`<br>`ElevationTile`<br>`TerrainReading` |
| `geo.longitude.wrap` | `wrapLongitude`<br>`wrapLongitudePastRange`<br>`longitudeDelta` | `wrapLongitude`<br>`wrapLongitudePastRange`<br>`longitudeDelta` | `wrapLongitude(_:)`<br>`wrapLongitudePastRange(_:)`<br>`longitudeDelta(from:to:)` | `wrapLongitude`<br>`wrapLongitudePastRange`<br>`longitudeDelta` |
| `geo.format.lnglat` | `formatLngLat` | `formatLngLat` | `formatLngLat(_:)` | `formatLngLat` |
| `geo.corridor.distance-to-segment` | `distanceToSegmentMeters` | `distanceToSegment` | `distanceToSegment(_:start:end:)` | `distanceToSegment` |
| `geo.corridor.meters-to-route` | `metersToRoute` | `metersToRoute` | `metersToRoute(_:lines:)` | `metersToRoute` |
| `geo.camera.zoom-bounds` | `effectiveZoomBounds` | `effectiveZoomBounds` | `effectiveZoomBounds(zoomMin:zoomMax:)` | `effectiveZoomBounds` |
| `geo.camera.max-bounds-longitudes` | `maxBoundsLongitudes` | `maxBoundsLongitudes` | `maxBoundsLongitudes(west:east:)` | `maxBoundsLongitudes` |
| `geo.boundaries.select` | `selectBoundary` | `selectBoundary` | `selectBoundary(_:center:)` | `selectBoundary` |
| `geo.camera.zoom-altitude` | `altitudeToZoom`<br>`zoomToAltitude`<br>`groundMetersPerPixel` | `altitudeToZoom`<br>`zoomToAltitude`<br>`groundMetersPerPixel` | `altitudeToZoom(_:latitude:viewportHeightPixels:)`<br>`zoomToAltitude(_:latitude:viewportHeightPixels:)`<br>`groundMetersPerPixel(zoom:latitude:)` | `altitudeToZoom`<br>`zoomToAltitude`<br>`groundMetersPerPixel` |
| `geo.camera.pixel-padding` | `boundsWithPixelPadding`<br>`FitBoundsPadding` | `boundsWithPixelPadding`<br>`PixelPadding` | `boundsWithPixelPadding(_:padding:zoom:centerLatitude:)`<br>`PixelPadding` | `boundsWithPixelPadding`<br>`PixelPadding` |
| `geo.camera.bounds-of` | `boundsOf` | `boundsOf` | `boundsOf(_:)` | `boundsOf` |
| `geo.camera.normalize-bounding-box` | `normalizeBoundingBox` | `normalizeBoundingBox` | `normalizeBoundingBox(_:)` | `normalizeBoundingBox` |
| `geo.camera.route-geometry` | `routeLengthMeters`<br>`cumulativeMeters`<br>`bearingDegBetween`<br>`pointAtMeters` | `routeLengthMeters`<br>`cumulativeMeters`<br>`bearingDegrees`<br>`positionAtMeters` | `routeLengthMeters(_:)`<br>`cumulativeMeters(_:)`<br>`bearingDegrees(from:to:)`<br>`positionAtMeters(_:meters:)` | `routeLengthMeters`<br>`cumulativeMeters`<br>`bearingDegrees`<br>`positionAtMeters` |
| `geo.camera.itinerary-route` | `itineraryToRouteGeometry` | `itineraryRoute` | `itineraryRoute(_:segmentId:)` | `itineraryRoute` |
| `geo.camera.route-content` | `RouteGeometry` | `RouteGeometry` | `RouteGeometry` | `RouteGeometry` |
| `geo.camera.swept-viewports` | `capturesSweptViewports`<br>`ShotCamera` | `capturesSweptViewports`<br>`CameraPose` | `capturesSweptViewports(swept:captured:)`<br>`CameraPose` | `capturesSweptViewports`<br>`CameraPose` |
| `geo.camera.fit` | `cameraForBounds` | `cameraForBounds` | `cameraForBounds(_:canvas:padding:maxZoom:window:)` | `cameraForBounds` |
| `geo.camera.content-bounds` | `itineraryGeometry`<br>`boundsOf`<br>`specificationBounds` | `itineraryBounds`<br>`specificationBounds` | `itineraryBounds(_:)`<br>`specificationBounds(_:)` | `itineraryBounds`<br>`specificationBounds` |
| `geo.camera.zoom-into-range` | `zoomIntoRange` | `zoomIntoRange` | `zoomIntoRange(_:window:)` | `zoomIntoRange` |
| `geo.profile.elevation-series` | `buildElevationSeries`<br>`ElevationSeries` | `buildElevationSeries`<br>`ElevationSeries` | `buildElevationSeries(_:maxPoints:)`<br>`ElevationSeries` | `buildElevationSeries`<br>`ElevationSeries` |
| `geo.profile.totals` | `profileTotals` | `profileTotals` | `profileTotals(_:)` | `profileTotals` |
| `geo.profile.slope-ramp` | `slopeRampColor`<br>`ASCENT_RAMP_STOPS`<br>`DESCENT_RAMP_STOPS`<br>`classifySteepness`<br>`SteepnessClass` | `slopeRampColor`<br>`ascentSlopeRamp`<br>`descentSlopeRamp`<br>`classifySteepness`<br>`SteepnessClass` | `slopeRampColor(_:)`<br>`ascentSlopeRamp`<br>`descentSlopeRamp`<br>`classifySteepness(_:)`<br>`SteepnessClass` | `slopeRampColor`<br>`ascentSlopeRamp`<br>`descentSlopeRamp`<br>`classifySteepness`<br>`SteepnessClass` |
| `geo.profile.unit-formatting` | `formatDistance`<br>`formatElevation`<br>`formatSpeed`<br>`formatSlope`<br>`formatTemperature`<br>`formatDuration`<br>`formatHumidity`<br>`formatSnowfall`<br>`UnitFormatOptions` | `formatDistance`<br>`formatElevation`<br>`formatSpeed`<br>`formatSlope`<br>`formatTemperature`<br>`formatDuration`<br>`formatHumidity`<br>`formatSnowfall`<br>`UnitPreferences` | `formatDistance(_:units:)`<br>`formatElevation(_:units:)`<br>`formatSpeed(_:units:)`<br>`formatSlope(_:units:)`<br>`formatTemperature(_:units:)`<br>`formatDuration(_:units:)`<br>`formatHumidity(_:units:)`<br>`formatSnowfall(_:units:)`<br>`UnitPreferences` | `formatDistance`<br>`formatElevation`<br>`formatSpeed`<br>`formatSlope`<br>`formatTemperature`<br>`formatDuration`<br>`formatHumidity`<br>`formatSnowfall`<br>`UnitPreferences` |
| `geo.profile.split-duration` | `splitDuration` | `splitDuration` | `splitDuration(_:)` | `splitDuration` |
| `geo.profile.waypoint-summary` | `waypointSummary`<br>`waypointHeadline`<br>`waypointDeclaresNothing` | `waypointSummary`<br>`waypointHeadline`<br>`waypointDeclaresNothing` | `waypointSummary(_:words:units:formatCutoffAt:)`<br>`waypointHeadline(_:words:units:formatCutoffAt:)`<br>`waypointDeclaresNothing(_:)` | `waypointSummary`<br>`waypointHeadline`<br>`waypointDeclaresNothing` |
| `geo.profile.web-address` | `isWebAddress` | `isWebAddress`<br>`linkedWebAddress` | `isWebAddress(_:)`<br>`linkedWebAddress(_:)` | `isWebAddress`<br>`linkedWebAddress` |
| `geo.profile.climbs` | `detectClimbs`<br>`climbCategoryFor`<br>`ClimbCategory` | `detectClimbs`<br>`climbCategoryFor`<br>`ClimbCategory` | `detectClimbs(_:)`<br>`climbCategoryFor(lengthMeters:avgGradePercent:)`<br>`ClimbCategory` | `detectClimbs`<br>`climbCategoryFor`<br>`ClimbCategory` |
| `geo.profile.range-totals` | `rangeTotals` | `rangeTotals` | `rangeTotals(_:from:to:)` | `rangeTotals` |
| `geo.profile.resolve-waypoints` | `resolveWaypoints`<br>`Waypoint` | `resolveWaypoints`<br>`ProfileWaypoint` | `resolveWaypoints(_:waypoints:)`<br>`ProfileWaypoint` | `resolveWaypoints`<br>`ProfileWaypoint` |
| `geo.profile.info-bands` | `buildInfoBands`<br>`IndexedInfo` | `buildInfoBands`<br>`InfoRange` | `buildInfoBands(_:ranges:)`<br>`InfoRange` | `buildInfoBands`<br>`InfoRange` |
| `geo.profile.characteristics` | `profileCharacteristics`<br>`trailDifficultyRank` | `profileCharacteristics`<br>`trailDifficultyRank` | `profileCharacteristics(_:waypoints:)`<br>`trailDifficultyRank(_:)` | `profileCharacteristics`<br>`trailDifficultyRank` |
| `geo.profile.committed-pace` | `committedPaceOf` | `committedPace` | `committedPace(_:)` | `committedPace` |
| `geo.profile.pace-clock` | `formatPaceClock`<br>`parsePaceClock`<br>`paceMinutesToClockNumber`<br>`paceClockNumberToMinutes` | `formatPaceClock`<br>`parsePaceClock`<br>`paceMinutesToClockNumber`<br>`paceClockNumberToMinutes` | `formatPaceClock(_:)`<br>`parsePaceClock(_:)`<br>`paceMinutesToClockNumber(_:)`<br>`paceClockNumberToMinutes(_:)` | `formatPaceClock`<br>`parsePaceClock`<br>`paceMinutesToClockNumber`<br>`paceClockNumberToMinutes` |
| `geo.profile.distance-ticks` | `distanceTicks` | `distanceTicks` | `distanceTicks(from:to:length:target:)` | `distanceTicks` |
| `geo.profile.plot-scale` | `profileX`<br>`profileY` | `profileX`<br>`profileY` | `profileX(_:totalDistance:window:)`<br>`profileY(_:domain:)` | `profileX`<br>`profileY` |
| `geo.profile.domain` | `anchoredDomain`<br>`domainTicks`<br>`ProfileAnchor` | `anchoredDomain`<br>`domainTicks`<br>`ProfileAnchor` | `anchoredDomain(_:anchor:window:)`<br>`domainTicks(_:)`<br>`ProfileAnchor` | `anchoredDomain`<br>`domainTicks`<br>`ProfileAnchor` |
| `geo.profile.chart-path` | `profilePolyline`<br>`profileAreaPath` | `profilePolyline`<br>`profileAreaPath`<br>`PlotCommand` | `profilePolyline(_:domain:window:)`<br>`profileAreaPath(_:domain:window:)`<br>`PlotCommand` | `profilePolyline`<br>`profileAreaPath`<br>`PlotCommand` |
| `geo.profile.curve-stops` | `curveStops`<br>`CurveColor` | `curveStops`<br>`CurveColor` | `curveStops(_:totalDistance:window:)`<br>`CurveColor` | `curveStops`<br>`CurveColor` |
| `geo.profile.stretch-at` | `classAt` | `stretchAt` | `stretchAt(_:distance:)` | `stretchAt` |
| `geo.profile.slope-stretches` | `slopeColors`<br>`SLOPE_COLOR_STOPS` | `slopeStretches`<br>`slopeBuckets` | `slopeStretches(_:buckets:)`<br>`slopeBuckets` | `slopeStretches`<br>`slopeBuckets` |
| `geo.profile.grade-at` | `gradeAt` | `gradeAt` | `gradeAt(_:distance:)` | `gradeAt` |
| `geo.profile.scrub-grid` | `buildSlices`<br>`distanceForSlice` | `scrubGrid`<br>`scrubDistance` | `scrubGrid(_:window:)`<br>`scrubDistance(column:window:)` | `scrubGrid`<br>`scrubDistance` |
| `geo.profile.window-clamp` | `clampRange` | `clampRange` | `clampRange(_:totalDistance:)` | `clampRange` |
| `geo.profile.curve-placement` | `placeOnCurve`<br>`Waypoint` | `placeOnCurve`<br>`ProfilePlace` | `placeOnCurve(_:geometry:domain:window:places:)`<br>`ProfilePlace` | `placeOnCurve`<br>`ProfilePlace` |
| `geo.profile.axis-label-culling` | `cullCrowdedLabels`<br>`AxisLabelBox` | `cullCrowdedLabels`<br>`AxisLabelBox` | `cullCrowdedLabels(_:gutter:)`<br>`AxisLabelBox` | `cullCrowdedLabels`<br>`AxisLabelBox` |
| `geo.profile.segment-rows` | `itinerarySegmentRows`<br>`ItinerarySegmentRowMetrics` | `itinerarySegmentRows`<br>`ItinerarySegmentRowMetrics` | `itinerarySegmentRows(_:legs:stated:)`<br>`ItinerarySegmentRowMetrics` | `itinerarySegmentRows`<br>`ItinerarySegmentRowMetrics` |
| `geo.profile.waypoint-rows` | `itineraryWaypointRows` | `itineraryWaypointRows` | `itineraryWaypointRows(_:geometry:places:)` | `itineraryWaypointRows` |
| `geo.profile.waypoint-card` | `waypointCard`<br>`WaypointCardFacts` | `waypointCard`<br>`WaypointCardFacts` | `waypointCard(_:scope:units:formatCutoffAt:)`<br>`WaypointCardFacts` | `waypointCard`<br>`WaypointCardFacts` |
| `geo.profile.waypoint-property-value` | `waypointPropertyValue`<br>`waypointPropertyIsLink` | `waypointPropertyValue`<br>`waypointPropertyLink` | `waypointPropertyValue(_:units:formatInstant:)`<br>`waypointPropertyLink(_:)` | `waypointPropertyValue`<br>`waypointPropertyLink` |
| `geo.profile.line-between` | `lineBetween` | `lineBetween` | `lineBetween(_:from:to:)` | `lineBetween` |
| `geo.profile.classification-colors` | `surfaceColors`<br>`wayTypeColors`<br>`surfaceColors.unknown` | `surfaceColor`<br>`wayTypeColor`<br>`unclassifiedColor` | `surfaceColor(_:)`<br>`wayTypeColor(_:)`<br>`unclassifiedColor` | `surfaceColor`<br>`wayTypeColor`<br>`unclassifiedColor` |
| `geo.data.segment-groups` | `applySegmentGroups` | `applySegmentGroups` | `applySegmentGroups(_:groups:)` | `applySegmentGroups` |
| `geo.data.road-access-kinds` | `roadAccessKindOf`<br>`RoadAccessKind` | `roadAccessKindOf`<br>`roadAccessValueKinds`<br>`RoadAccessKind` | `roadAccessKindOf(_:)`<br>`roadAccessValueKinds`<br>`RoadAccessKind` | `roadAccessKindOf`<br>`roadAccessValueKinds`<br>`RoadAccessKind` |
| `geo.data.itinerary-resource` | `ItineraryResourceEngine`<br>`ItineraryResourceEngine.configure`<br>`ItineraryResourceEngine.getSnapshot` | `ItineraryResourceEngine`<br>`ItineraryResourceEngine.configure`<br>`ItineraryResourceEngine.state` | `ItineraryResourceEngine`<br>`ItineraryResourceEngine.configure(cache:itineraryId:surface:)`<br>`ItineraryResourceEngine.state` | `ItineraryResourceEngine`<br>`ItineraryResourceEngine.configure`<br>`ItineraryResourceEngine.state` |
| `geo.data.itinerary-cache` | `invalidateItineraryResource` | `ItineraryResourceCache`<br>`ItineraryResourceCache.invalidate` | `ItineraryResourceCache`<br>`ItineraryResourceCache.invalidate(itineraryId:)` | `ItineraryResourceCache`<br>`ItineraryResourceCache.invalidate` |
| `geo.data.itinerary-segments` | `itinerarySegments` | `itinerarySegments` | `itinerarySegments(_:groups:)` | `itinerarySegments` |
| `geo.data.itinerary-waypoints` | `itineraryWaypoints` | `itineraryWaypoints` | `itineraryWaypoints(_:)` | `itineraryWaypoints` |
| `geo.data.road-access-stretches` | `roadAccessFeatures` | `roadAccessFeatures` | `roadAccessFeatures(_:info:)` | `roadAccessFeatures` |
| `geo.style.segment-colors` | `segmentColorAt`<br>`assignDistinctColors`<br>`LIVELY_PALETTE` | `segmentColorAt`<br>`assignDistinctColors`<br>`livelyPalette` | `segmentColorAt(_:palette:)`<br>`assignDistinctColors(_:reserved:palette:)`<br>`livelyPalette` | `segmentColorAt`<br>`assignDistinctColors`<br>`livelyPalette` |
| `geo.style.label-language` | `clampMapLanguage`<br>`MAP_LANGUAGES` | `labelLanguage`<br>`labelLanguages` | `labelLanguage(_:)`<br>`labelLanguages` | `labelLanguage`<br>`labelLanguages` |
| `geo.style.label-relabel` | `applyLanguageToStyle` | `relabelTextField` | `relabelTextField(_:language:)` | `relabelTextField` |
| `geo.style.map-paint` | `MapPaint`<br>`defaultMapPaint` | `MapPaint`<br>`MapPaint.standard` | `MapPaint`<br>`MapPaint.standard` | `MapPaint`<br>`MapPaint.standard` |
| `geo.style.itinerary-stroke` | `itineraryLineSpec`<br>`itineraryDashedLineSpec`<br>`itineraryCasingSpec` | `itineraryStrokeStyle`<br>`ItineraryStroke` | `itineraryStrokeStyle(_:paint:)`<br>`ItineraryStroke` | `itineraryStrokeStyle`<br>`ItineraryStroke` |
| `geo.style.theme-tokens` | `elementsTokens`<br>`elementTokenStyle`<br>`ElementTokens` | `themeTokenValue`<br>`ThemeToken`<br>`ThemeScheme`<br>`ElementTokens` | `themeTokenValue(_:in:)`<br>`ThemeToken`<br>`ThemeScheme`<br>`ElementTokens` | `themeTokenValue`<br>`ThemeToken`<br>`ThemeScheme`<br>`ElementTokens` |
| `geo.layers.order` | `rankForTileLayer`<br>`tileSourceLayerRanks` | `tileLayerRank`<br>`tileSourceLayerRanks` | `tileLayerRank(_:ranks:)`<br>`tileSourceLayerRanks` | `tileLayerRank`<br>`tileSourceLayerRanks` |
| `geo.layers.paint-zoom-range` | `paintZoomRange` | `paintZoomRange` | `paintZoomRange(_:)` | `paintZoomRange` |
| `geo.layers.data-geojson` | `directionsToGeoJson`<br>`isochronesToGeoJson`<br>`matrixToGeoJson`<br>`placesToGeoJson`<br>`poisToGeoJson`<br>`suggestionsToGeoJson` | `directionsGeoJson`<br>`isochronesGeoJson`<br>`matrixGeoJson`<br>`placesGeoJson`<br>`poisGeoJson`<br>`suggestionsGeoJson` | `directionsGeoJson(_:)`<br>`isochronesGeoJson(_:)`<br>`matrixGeoJson(_:result:)`<br>`placesGeoJson(_:)`<br>`poisGeoJson(_:)`<br>`suggestionsGeoJson(_:chosen:)` | `directionsGeoJson`<br>`isochronesGeoJson`<br>`matrixGeoJson`<br>`placesGeoJson`<br>`poisGeoJson`<br>`suggestionsGeoJson` |
| `geo.layers.overlay-lookup` | `findOverlay`<br>`OverlayKind` | `findOverlay`<br>`OverlayKind` | `findOverlay(_:slug:kind:)`<br>`OverlayKind` | `findOverlay`<br>`OverlayKind` |
| `geo.layers.isochrone-color` | `isochroneColor`<br>`ISOCHRONE_RAMP` | `isochroneColor`<br>`isochroneRamp` | `isochroneColor(_:)`<br>`isochroneRamp` | `isochroneColor`<br>`isochroneRamp` |
| `geo.layers.matrix-width` | `matrixLineWidth` | `matrixLineWidth` | `matrixLineWidth(_:min:max:)` | `matrixLineWidth` |
| `geo.layers.poi-style` | `poiCategoryStyles`<br>`PoiCategoryStyle` | `poiStyleOf`<br>`poiCategoryStyles`<br>`PoiStyle` | `poiStyleOf(_:)`<br>`poiCategoryStyles`<br>`POIStyle` | `poiStyleOf`<br>`poiCategoryStyles`<br>`PoiStyle` |
| `geo.layers.poi-category` | `omtCategoryToPoiEnum` | `poiCategoryOf`<br>`poiTileCategories` | `poiCategoryOf(_:)`<br>`poiTileCategories` | `poiCategoryOf`<br>`poiTileCategories` |
| `geo.layers.selection` | `LayersSelectionEngine`<br>`LayersSelectionEngine.setOverlay`<br>`LayersSelectionEngine.toggleEnrichment`<br>`LayersSelectionEngine.setTerrain` | `LayersSelectionEngine`<br>`LayersSelectionEngine.setOverlay`<br>`LayersSelectionEngine.toggleEnrichment`<br>`LayersSelectionEngine.setTerrain` | `LayersSelectionEngine`<br>`LayersSelectionEngine.setOverlay(_:)`<br>`LayersSelectionEngine.toggleEnrichment(_:)`<br>`LayersSelectionEngine.setTerrain(_:)` | `LayersSelectionEngine`<br>`LayersSelectionEngine.setOverlay`<br>`LayersSelectionEngine.toggleEnrichment`<br>`LayersSelectionEngine.setTerrain` |
| `geo.layers.selection-outcome` | `LayersSelectionEngine`<br>`LayersSelectionEngine.configure`<br>`LayersSelectionEngine.getSnapshot` | `LayersSelectionEngine`<br>`LayersSelectionEngine.configure`<br>`LayersSelectionEngine.state` | `LayersSelectionEngine`<br>`LayersSelectionEngine.configure(map:)`<br>`LayersSelectionEngine.state` | `LayersSelectionEngine`<br>`LayersSelectionEngine.configure`<br>`LayersSelectionEngine.state` |
| `geo.layers.selection-instant` | `LayersSelectionEngine.setInstant`<br>`LayersSelectionSnapshot.instant`<br>`LayersSelectionTarget.setInstant` | `LayersSelectionEngine.setInstant`<br>`LayersSelection.instant`<br>`LayersSelectionTarget.setInstant` | `LayersSelectionEngine.setInstant(_:)`<br>`LayersSelection.instant`<br>`LayersSelectionTarget.setInstant(_:)` | `LayersSelectionEngine.setInstant`<br>`LayersSelection.instant`<br>`LayersSelectionTarget.setInstant` |
| `geo.layers.overlay-instant` | `overlayInstant` | `overlayInstant` | `overlayInstant(pinned:now:)` | `overlayInstant` |
| `geo.layers.tile-timestamp` | `timestampedSources`<br>`TimestampedSource` | `timestampedSources`<br>`TimestampedSource` | `timestampedSources(_:overlay:at:)`<br>`TimestampedSource` | `timestampedSources`<br>`TimestampedSource` |
| `geo.layers.time-window` | `timeSliderWindow`<br>`TimeSliderWindow` | `timeSliderWindow`<br>`TimeSliderWindow` | `timeSliderWindow(now:)`<br>`TimeSliderWindow` | `timeSliderWindow`<br>`TimeSliderWindow` |
| `geo.layers.time-slider` | `timeSliderTicks`<br>`timeSliderRelease`<br>`TimeSliderTick` | `timeSliderTicks`<br>`timeSliderRelease`<br>`TimeSliderTick` | `timeSliderTicks(_:)`<br>`timeSliderRelease(_:at:)`<br>`TimeSliderTick` | `timeSliderTicks`<br>`timeSliderRelease`<br>`TimeSliderTick` |
| `geo.layers.time-readout` | `timeSliderReadout`<br>`TimeSliderReadout` | `timeSliderReadout`<br>`TimeSliderReadout` | `timeSliderReadout(_:at:)`<br>`TimeSliderReadout` | `timeSliderReadout`<br>`TimeSliderReadout` |
| `geo.icons.resolution` | `waypointIconImageId`<br>`amenityGlyph`<br>`activityMarkerIcon`<br>`roadAccessGlyph` | `waypointSpriteId`<br>`amenityGlyph`<br>`activityMarkerGlyph`<br>`roadAccessGlyph` | `waypointSpriteId(icon:color:)`<br>`amenityGlyph(_:)`<br>`activityMarkerGlyph(_:in:)`<br>`roadAccessGlyph(_:)` | `waypointSpriteId`<br>`amenityGlyph`<br>`activityMarkerGlyph`<br>`roadAccessGlyph` |
| `geo.icons.glyph-parse` | `parseGlyph`<br>`GlyphElement` | `parseGlyph`<br>`GlyphShape` | `parseGlyph(_:)`<br>`GlyphShape` | `parseGlyph`<br>`GlyphShape` |
| `geo.icons.glyph-paint` | `glyphPaint` | `glyphPaint` | `glyphPaint(_:in:)` | `glyphPaint` |
| `geo.icons.bundled-sets` | `lucideIconProvider`<br>`lucideUiIconProvider` | `GlyphSet.marker`<br>`GlyphSet.control` | `GlyphSet.marker`<br>`GlyphSet.control` | `GlyphSet.marker`<br>`GlyphSet.control` |
| `geo.icons.glyph-set` | `IconProvider`<br>`createIconProvider` | `GlyphSet` | `GlyphSet` | `GlyphSet` |
| `geo.icons.glyph-set-chain` | `fallbackProvider` | `GlyphSet.chaining` | `GlyphSet.init(chaining:)` | `GlyphSet.chaining` |
| `geo.i18n.bundle-resolution` | `resolveBundle`<br>`Bundle` | `resolveBundle`<br>`wordOverridesOf`<br>`WordBundle` | `resolveBundle(_:language:overrides:handedOver:)`<br>`wordOverridesOf(_:)`<br>`WordBundle` | `resolveBundle`<br>`wordOverridesOf`<br>`WordBundle` |
| `geo.i18n.localized-name` | `localizedName` | `localizedName` | `localizedName(locales:slug:language:)` | `localizedName` |
| `geo.i18n.nested-scope` | `scopeOf`<br>`ElementsScope` | `scopeOf`<br>`ElementsScope` | `scopeOf(_:stating:)`<br>`ElementsScope` | `scopeOf`<br>`ElementsScope` |
| `geo.i18n.counted-words` | `resolveElementsStrings` | `countedText`<br>`filledText` | `countedText(_:count:language:)`<br>`filledText(_:value:)` | `countedText`<br>`filledText` |
| `geo.search.highlight` | `highlightRanges`<br>`splitByRanges` | `highlightParts` | `highlightParts(_:query:)` | `highlightParts` |
| `geo.search.query` | `SearchEngine.setQuery`<br>`SEARCH_LIMIT_MAX` | `searchQueryChangeOf`<br>`SearchQueryChange`<br>`isSearchLimit` | `searchQueryChangeOf(settled:typed:)`<br>`SearchQueryChange`<br>`isSearchLimit(_:)` | `searchQueryChangeOf`<br>`SearchQueryChange`<br>`isSearchLimit` |
| `geo.search.viewport-bounds` | `viewportBoundsFrom` | `searchViewportBounds` | `searchViewportBounds(center:zoom:)` | `searchViewportBounds` |
| `geo.search.rows` | `placeRow`<br>`poiRow`<br>`wayRow`<br>`itineraryRow`<br>`zoneRow`<br>`collectionRow`<br>`SearchRow` | `placeRow`<br>`poiRow`<br>`wayRow`<br>`itineraryRow`<br>`zoneRow`<br>`collectionRow`<br>`SearchRow` | `placeRow(_:query:wording:)`<br>`poiRow(_:query:wording:)`<br>`wayRow(_:query:wording:)`<br>`itineraryRow(_:query:)`<br>`zoneRow(_:query:)`<br>`collectionRow(_:query:)`<br>`SearchRow` | `placeRow`<br>`poiRow`<br>`wayRow`<br>`itineraryRow`<br>`zoneRow`<br>`collectionRow`<br>`SearchRow` |
| `geo.search.filters` | `sectionsForFilter`<br>`SearchFilter` | `sectionsForFilter`<br>`SearchFilter` | `sectionsForFilter(_:filter:)`<br>`SearchFilter` | `sectionsForFilter`<br>`SearchFilter` |
| `geo.search.section-order` | `SECTION_ORDER` | `searchSectionOrder` | `searchSectionOrder` | `searchSectionOrder` |
| `geo.search.typing-pause` | `SEARCH_DEBOUNCE_MS`<br>`SearchEngine.setQuery` | `searchTypingPause`<br>`SearchEngine.setQuery` | `searchTypingPause`<br>`SearchEngine.setQuery(_:)` | `searchTypingPause`<br>`SearchEngine.setQuery` |
| `geo.search.live-round` | `SearchEngine`<br>`SearchEngine.setQuery`<br>`SearchEngine.configure`<br>`SearchEngine.retry` | `SearchEngine`<br>`SearchEngine.setQuery`<br>`SearchEngine.configure`<br>`SearchEngine.retry` | `SearchEngine`<br>`SearchEngine.setQuery(_:)`<br>`SearchEngine.configure(_:)`<br>`SearchEngine.retry()` | `SearchEngine`<br>`SearchEngine.setQuery`<br>`SearchEngine.configure`<br>`SearchEngine.retry` |
| `geo.search.broaden` | `SearchEngine`<br>`SearchEngine.setViewportScope` | `SearchEngine`<br>`SearchEngine.setConfined` | `SearchEngine`<br>`SearchEngine.setConfined(_:)` | `SearchEngine`<br>`SearchEngine.setConfined` |
| `geo.search.viewport-refresh` | `SEARCH_VIEWPORT_REFRESH_MS`<br>`SearchViewport` | `searchViewportRefreshPause`<br>`SearchEngine.setCamera` | `searchViewportRefreshPause`<br>`SearchEngine.setCamera(_:)` | `searchViewportRefreshPause`<br>`SearchEngine.setCamera` |
| `geo.search.describe` | `describePlace`<br>`describePoi`<br>`describeWay` | `describePlace`<br>`describePoi`<br>`describeWay` | `describePlace(_:wording:)`<br>`describePoi(_:wording:)`<br>`describeWay(_:wording:)` | `describePlace`<br>`describePoi`<br>`describeWay` |
| `geo.timezone.viewport` | `timezoneViewport` | `timeZoneViewport` | `timeZoneViewport(_:)` | `timeZoneViewport` |
| `geo.format.locale-services` | `formatNumber`<br>`formatDate` | `formatNumber`<br>`formatDateTime`<br>`DateLength`<br>`TimeLength` | `formatNumber(_:locale:maximumFractionDigits:)`<br>`formatDateTime(_:locale:timeZone:dateLength:timeLength:)`<br>`DateLength`<br>`TimeLength` | `formatNumber`<br>`formatDateTime`<br>`DateLength`<br>`TimeLength` |
| `geo.format.altitude-range` | `formatAltitudeRange` | `formatAltitudeRange` | `formatAltitudeRange(min:max:units:)` | `formatAltitudeRange` |
| `geo.navigation.steps` | `readDirectionsSteps`<br>`readItineraryDirectionsSteps` | `readDirectionsSteps`<br>`readItineraryDirectionsSteps` | `readDirectionsSteps(_:coordinateCount:)`<br>`readItineraryDirectionsSteps(_:coordinateCount:)` | `readDirectionsSteps`<br>`readItineraryDirectionsSteps` |
| `geo.navigation.stepless-route` | `followedRouteOf`<br>`NavigationRoute` | `followedRouteOf`<br>`NavigationRoute` | `followedRouteOf(_:)`<br>`NavigationRoute` | `followedRouteOf`<br>`NavigationRoute` |
| `geo.navigation.instruction-keys` | `stepInstruction`<br>`NavigationInstructionKey` | `stepInstruction`<br>`NavigationInstructionKey` | `stepInstruction(_:)`<br>`NavigationInstructionKey` | `stepInstruction`<br>`NavigationInstructionKey` |
| `geo.navigation.progress` | `navigationProgressAt`<br>`NavigationRemainder` | `navigationProgressAt`<br>`NavigationRemainder` | `navigationProgressAt(_:position:previous:)`<br>`NavigationRemainder` | `navigationProgressAt`<br>`NavigationRemainder` |
| `geo.navigation.itinerary-route` | `readItineraryRoute` | `readItineraryRoute` | `readItineraryRoute(_:waypoints:)` | `readItineraryRoute` |

### Map

| Capability | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| `map.engine.patch` | `MountayaMap.editLayer` | `MapEngine.editLayer` | `MapEngine.editLayer(_:paint:layout:)` | `MapEngine.editLayer` |
| `map.engine.closed` | `MountayaMap.destroy` | `MapEngine.close` | `MapEngine.close()` | `MapEngine.close` |
| `map.camera.pose` | `MountayaMap.jumpTo`<br>`MountayaMap.easeTo`<br>`MountayaMap.flyTo`<br>`CameraPose` | `MapEngine.jump`<br>`MapEngine.ease`<br>`MapEngine.fly`<br>`CameraTarget` | `MapEngine.jump(to:)`<br>`MapEngine.ease(to:)`<br>`MapEngine.fly(to:)`<br>`CameraTarget` | `MapEngine.jump`<br>`MapEngine.ease`<br>`MapEngine.fly`<br>`CameraTarget` |
| `map.camera.fit-options` | `FitBoundsOptions`<br>`MountayaMap.fitBounds` | `CameraFit`<br>`MapEngine.fitBounds` | `CameraFit`<br>`MapEngine.fitBounds(_:with:)` | `CameraFit`<br>`MapEngine.fitBounds` |
| `map.camera.zoom-window` | `MountayaMap.setConstraints`<br>`CameraConstraints.zoom` | `MapEngine.setZoomBounds`<br>`ZoomLimit` | `MapEngine.setZoomBounds(min:max:)`<br>`ZoomLimit` | `MapEngine.setZoomBounds`<br>`ZoomLimit` |
| `map.camera.control-moves` | `MountayaMap.zoomIn`<br>`MountayaMap.zoomOut`<br>`MountayaMap.resetNorth` | `MapEngine.zoomIn`<br>`MapEngine.zoomOut`<br>`MapEngine.resetNorth` | `MapEngine.zoomIn()`<br>`MapEngine.zoomOut()`<br>`MapEngine.resetNorth()` | `MapEngine.zoomIn`<br>`MapEngine.zoomOut`<br>`MapEngine.resetNorth` |
| `map.camera.locate` | `MountayaMap.locate`<br>`GeolocationFix` | `MapEngine.locate`<br>`GeolocationFix`<br>`GeolocationRefusal` | `MapEngine.locate()`<br>`GeolocationFix`<br>`GeolocationRefusal` | `MapEngine.locate`<br>`GeolocationFix`<br>`GeolocationRefusal` |
| `map.query.layers` | `MountayaMap.featuresAt`<br>`MountayaMap.poisAt`<br>`MountayaMap.zonesAt`<br>`MountayaMap.itinerariesAt` | `MapEngine.featuresAt`<br>`MapEngine.poisAt`<br>`MapEngine.zonesAt`<br>`MapEngine.itinerariesAt` | `MapEngine.features(at:)`<br>`MapEngine.pois(at:)`<br>`MapEngine.zones(at:)`<br>`MapEngine.itineraries(at:)` | `MapEngine.featuresAt`<br>`MapEngine.poisAt`<br>`MapEngine.zonesAt`<br>`MapEngine.itinerariesAt` |
| `map.query.feature-shape` | `QueriedFeature`<br>`MountayaMap.featuresAt` | `QueriedFeature`<br>`MapEngine.featuresAt` | `QueriedFeature`<br>`MapEngine.features(at:)` | `QueriedFeature`<br>`MapEngine.featuresAt` |
| `map.query.elevation-at` | `MountayaMap.elevationAt` | `MapEngine.elevationAt` | `MapEngine.elevation(at:)` | `MapEngine.elevationAt` |
| `map.events.pointer` | `MountayaMap.on`<br>`MountayaMapEvent`<br>`MountayaMapEvents.click` | `MapEngine.events`<br>`MapEvent`<br>`MapTap` | `MapEngine.events()`<br>`MapEvent`<br>`MapTap` | `MapEngine.events`<br>`MapEvent`<br>`MapTap` |
| `map.events.feature-hover` | `MountayaMap.on`<br>`MountayaMapEvent` | `MapEngine.events`<br>`MapEvent` | `MapEngine.events()`<br>`MapEvent` | `MapEngine.events`<br>`MapEvent` |
| `map.events.access-refused` | `MountayaMap.on`<br>`MountayaMapEvent` | `MapEngine.events`<br>`MapEvent` | `MapEngine.events()`<br>`MapEvent` | `MapEngine.events`<br>`MapEvent` |
| `map.events.access-standing` | `MountayaMap.on`<br>`MountayaMapEvent` | `MapEngine.events`<br>`MapEvent` | `MapEngine.events()`<br>`MapEvent` | `MapEngine.events`<br>`MapEvent` |
| `map.style.attribution` | `MountayaMap.getCredits`<br>`TileSource.attribution` | `MapEngine.credits`<br>`MapSource.attribution` | `MapEngine.credits`<br>`MapSource.attribution` | `MapEngine.credits`<br>`MapSource.attribution` |
| `map.style.label-scope` | `MountayaMap.setLanguage` | `MapEngine.setLabelLanguage` | `MapEngine.setLabelLanguage(_:)` | `MapEngine.setLabelLanguage` |
| `map.specification.style` | `MountayaMap.setSpecification` | `MapEngine.setSpecification` | `MapEngine.setSpecification(_:named:)` | `MapEngine.setSpecification` |
| `map.layers.rank-insertion` | `MountayaMap.addLayer`<br>`MountayaMap.removeLayer`<br>`LayerRank` | `MapEngine.addLayer`<br>`MapEngine.removeLayer`<br>`MapLayer`<br>`LayerRank` | `MapEngine.addLayer(_:)`<br>`MapEngine.removeLayer(_:)`<br>`MapLayer`<br>`LayerRank` | `MapEngine.addLayer`<br>`MapEngine.removeLayer`<br>`MapLayer`<br>`LayerRank` |
| `map.layers.keys` | `MountayaMap.drawnLayerKeys`<br>`MountayaMap.layerIdsForKey`<br>`MountayaMap.isKeyVisible` | `MapEngine.drawnLayerKeys`<br>`MapEngine.layerIds`<br>`MapEngine.isKeyVisible` | `MapEngine.drawnLayerKeys(rank:)`<br>`MapEngine.layerIds(forKey:)`<br>`MapEngine.isKeyVisible(_:)` | `MapEngine.drawnLayerKeys`<br>`MapEngine.layerIds`<br>`MapEngine.isKeyVisible` |
| `map.layers.visibility` | `MountayaMap.setLayerVisibility`<br>`MountayaMap.isLayerVisible` | `MapEngine.setLayerVisibility`<br>`MapEngine.isLayerVisible` | `MapEngine.setLayerVisibility(_:visible:)`<br>`MapEngine.isLayerVisible(_:)` | `MapEngine.setLayerVisibility`<br>`MapEngine.isLayerVisible` |
| `map.layers.manifest` | `MountayaMap.loadLayers`<br>`MountayaMap.getLayers`<br>`MountayaMap.setLayersOrganization` | `MapEngine.loadLayers`<br>`MapEngine.layersManifest`<br>`MapEngine.setLayersOrganization` | `MapEngine.loadLayers()`<br>`MapEngine.layersManifest`<br>`MapEngine.setLayersOrganization(_:)` | `MapEngine.loadLayers`<br>`MapEngine.layersManifest`<br>`MapEngine.setLayersOrganization` |
| `map.overlays.composition` | `MountayaMap.setOverlay`<br>`MountayaMap.clearOverlay`<br>`MountayaMap.addEnrichment`<br>`MountayaMap.removeEnrichment`<br>`MountayaMap.getEnrichments` | `MapEngine.setOverlay`<br>`MapEngine.clearOverlay`<br>`MapEngine.addEnrichment`<br>`MapEngine.removeEnrichment`<br>`MapEngine.enrichments` | `MapEngine.setOverlay(_:)`<br>`MapEngine.clearOverlay()`<br>`MapEngine.addEnrichment(_:)`<br>`MapEngine.removeEnrichment(_:)`<br>`MapEngine.enrichments` | `MapEngine.setOverlay`<br>`MapEngine.clearOverlay`<br>`MapEngine.addEnrichment`<br>`MapEngine.removeEnrichment`<br>`MapEngine.enrichments` |
| `map.overlays.instant` | `MountayaMap.setInstant`<br>`MountayaMap.getInstant` | `MapEngine.setInstant`<br>`MapEngine.instant` | `MapEngine.setInstant(_:)`<br>`MapEngine.instant` | `MapEngine.setInstant`<br>`MapEngine.instant` |
| `map.basemap.terrain` | `MountayaMap.setTerrain`<br>`MountayaMap.setTerrainVariant`<br>`MountayaMap.getTerrain` | `MapEngine.setTerrain`<br>`MapEngine.setTerrainVariant`<br>`MapEngine.terrain` | `MapEngine.setTerrain(_:)`<br>`MapEngine.setTerrainVariant(_:)`<br>`MapEngine.terrain` | `MapEngine.setTerrain`<br>`MapEngine.setTerrainVariant`<br>`MapEngine.terrain` |
| `map.slots.latest-request` | `MountayaMap.setItinerary`<br>`MountayaMap.setItineraries`<br>`MountayaMap.setCollection`<br>`MountayaMap.setZones`<br>`MountayaMap.clearItinerary`<br>`MountayaMap.clearCollection` | `MapEngine.setItinerary`<br>`MapEngine.setItineraries`<br>`MapEngine.setCollection`<br>`MapEngine.setZones`<br>`MapEngine.clearItinerary`<br>`MapEngine.clearCollection` | `MapEngine.setItinerary(_:fit:)`<br>`MapEngine.setItineraries(_:)`<br>`MapEngine.setCollection(_:fit:)`<br>`MapEngine.setZones(_:)`<br>`MapEngine.clearItinerary()`<br>`MapEngine.clearCollection()` | `MapEngine.setItinerary`<br>`MapEngine.setItineraries`<br>`MapEngine.setCollection`<br>`MapEngine.setZones`<br>`MapEngine.clearItinerary`<br>`MapEngine.clearCollection` |
| `map.analysis.slots` | `MountayaMap.addDirections`<br>`MountayaMap.addIsochrones`<br>`MountayaMap.addMatrix`<br>`MountayaMap.addPlaces`<br>`MountayaMap.addSuggestions`<br>`MountayaMap.setPointsOfInterest`<br>`MountayaMap.removeDirections`<br>`MountayaMap.removeIsochrones`<br>`MountayaMap.removeMatrix`<br>`MountayaMap.removePlaces`<br>`MountayaMap.removeSuggestions` | `MapEngine.addDirections`<br>`MapEngine.addIsochrones`<br>`MapEngine.addMatrix`<br>`MapEngine.addPlaces`<br>`MapEngine.addSuggestions`<br>`MapEngine.setPointsOfInterest`<br>`MapEngine.removeAnalysis` | `MapEngine.addDirections(_:fit:)`<br>`MapEngine.addIsochrones(_:fit:)`<br>`MapEngine.addMatrix(_:answered:fit:)`<br>`MapEngine.addPlaces(_:fit:)`<br>`MapEngine.addSuggestions(_:chosen:fit:)`<br>`MapEngine.setPointsOfInterest(_:fit:)`<br>`MapEngine.removeAnalysis(_:)` | `MapEngine.addDirections`<br>`MapEngine.addIsochrones`<br>`MapEngine.addMatrix`<br>`MapEngine.addPlaces`<br>`MapEngine.addSuggestions`<br>`MapEngine.setPointsOfInterest`<br>`MapEngine.removeAnalysis` |
| `map.analysis.edit` | `MountayaMap.editDirections`<br>`MountayaMap.editIsochrones`<br>`MountayaMap.editMatrix`<br>`MountayaMap.editPlaces`<br>`MountayaMap.editSuggestions`<br>`MountayaMap.editPointsOfInterest` | `MapEngine.editDirections`<br>`MapEngine.editIsochrones`<br>`MapEngine.editMatrix`<br>`MapEngine.editPlaces`<br>`MapEngine.editSuggestions`<br>`MapEngine.editPointsOfInterest` | `MapEngine.editDirections(_:patch:fit:)`<br>`MapEngine.editIsochrones(_:patch:fit:)`<br>`MapEngine.editMatrix(_:patch:fit:)`<br>`MapEngine.editPlaces(_:patch:fit:)`<br>`MapEngine.editSuggestions(_:patch:chosen:fit:)`<br>`MapEngine.editPointsOfInterest(patch:fit:)` | `MapEngine.editDirections`<br>`MapEngine.editIsochrones`<br>`MapEngine.editMatrix`<br>`MapEngine.editPlaces`<br>`MapEngine.editSuggestions`<br>`MapEngine.editPointsOfInterest` |
| `map.geometry.slots` | `MountayaMap.setPreview`<br>`MountayaMap.setHighlight`<br>`MountayaMap.setEmphasis`<br>`MountayaMap.editPreview`<br>`MountayaMap.editHighlight`<br>`MountayaMap.clearPreview`<br>`MountayaMap.clearHighlight`<br>`MountayaMap.clearEmphasis`<br>`MountayaMap.getGeometry`<br>`GeometrySlot` | `MapEngine.setGeometry`<br>`MapEngine.editGeometry`<br>`MapEngine.clearGeometry`<br>`MapEngine.geometry`<br>`GeometrySlot` | `MapEngine.setGeometry(_:in:color:)`<br>`MapEngine.editGeometry(in:geometry:color:)`<br>`MapEngine.clearGeometry(in:)`<br>`MapEngine.geometry(in:)`<br>`GeometrySlot` | `MapEngine.setGeometry`<br>`MapEngine.editGeometry`<br>`MapEngine.clearGeometry`<br>`MapEngine.geometry`<br>`GeometrySlot` |
| `map.marker.lifecycle` | `MountayaMap.addMarker`<br>`MountayaMap.editMarker`<br>`MountayaMap.removeMarker`<br>`MarkerOptions` | `MapEngine.addMarker`<br>`MapEngine.editMarker`<br>`MapEngine.removeMarker`<br>`MapMarker` | `MapEngine.addMarker(_:)`<br>`MapEngine.editMarker(_:position:color:glyph:label:)`<br>`MapEngine.removeMarker(_:)`<br>`MapMarker` | `MapEngine.addMarker`<br>`MapEngine.editMarker`<br>`MapEngine.removeMarker`<br>`MapMarker` |
| `map.search.result-highlight` | `MountayaMap.setSearchHighlight`<br>`SearchHighlight` | `MapEngine.setSearchHighlight`<br>`SearchHighlight` | `MapEngine.setSearchHighlight(_:accent:)`<br>`SearchHighlight` | `MapEngine.setSearchHighlight`<br>`SearchHighlight` |
| `map.profile.cursor-marker` | `showCursorMarker`<br>`hideCursorMarker` | `showCursorMarker`<br>`hideCursorMarker` | `showCursorMarker(on:pinned:point:)`<br>`hideCursorMarker(on:pinned:id:)` | `showCursorMarker`<br>`hideCursorMarker` |
| `map.profile.emphasis` | `writeLegEmphasis` | `writeLegEmphasis` | `writeLegEmphasis(on:isLit:stretch:color:)` | `writeLegEmphasis` |
| `map.organization.read` | `MountayaMap.loadOrganization`<br>`MountayaMap.getOrganization` | `MapEngine.loadOrganization`<br>`MapEngine.organization` | `MapEngine.loadOrganization()`<br>`MapEngine.organization` | `MapEngine.loadOrganization`<br>`MapEngine.organization` |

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
