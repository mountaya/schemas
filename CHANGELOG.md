# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

What this file versions is the **contract**, not a package. `VERSION` carries the tag, the
bump rules are in the README, and every official SDK prints its client from these documents,
[`@mountaya/client`](https://github.com/mountaya/sdk-typescript) from the bundles and the Dart,
Swift and Kotlin clients from `sdk/model.json` and `sdk/elements/`, and records the tag it was
printed from in a constant, `SCHEMA_VERSION` or `schemaVersion` as its language spells one. So an
entry here is a change some caller, in some language, can observe.

An entry names the operation, field or schema that moved. "Updated the bundles" is not an
entry: the bundles are rebuilt on every change whether or not anything moved in them.

## [Unreleased]

### Changed

- `ItinerarySearchResult.score`, `ZoneSearchResult.score` and `CollectionSearchResult.score`: the
  fuzzy pass `search` runs when the full-text pass matches nothing compares the query with the
  name alone, so a match it finds is in the name and its `matchedField` is `NAME`. A description
  is matched by the full-text pass only.

## [v0.10.0] - 2026-12-01

### Added

- `UsageClientName`, and `client_name` and `client_version` on `UsageDataPoint` and
  `UsageTilePoint`, both required, `client_version` nullable: `getOrganizationUsageData` and
  `getOrganizationUsageTiles` report each figure by the SDK its requests named in
  `X-Mountaya-Client` and by that SDK's version, beside the surface. They are reported as the
  requests sent them and never change what counts: whether a request is counted, limited or invoiced
  never depends on the SDK it names. Each series of figures (one operation or kind of resource,
  surface, metric where there is one, and status class) ranks its own versions: of each SDK, the ten
  highest that carry a figure in the series over the requested window, among the requests of the key
  or the resource the request names, are reported as themselves and every lower one is summed under
  `older`, so a series carries at most twelve figures of an SDK a day whatever versions callers
  name, and the figures of any set of series added together name each of the set's ten highest
  versions whole; a version not in the form `MAJOR.MINOR.PATCH` is `null`, so is the version of a
  request refused before its operation ran, and a version is at most 29 characters. A day records
  every version of an SDK an organization's requests name when they name at most 32; past that, a
  version first named later in the day may be `null`. `unknown` is a request that named no SDK, sent
  the header more than once or longer than 64 bytes, or a figure recorded before the API read the
  header, and its version is always `null`. It is a recorded value, unlike the `unknown` v0.8.0
  removed from `UsageDataResourceType` and `UsageTileResourceType`, which named no request at all.
- `SubscriptionDiscount.covers_through`, required and nullable, and
  `PromotionCodePreview.duration_in_months` and `covers_through`: the last day of usage, in UTC,
  that a `repeating` discount covers. A discount repeating for two months or more covers the part of
  the month the Data API subscription opened in and as many full calendar months as it repeats, less
  one, the month it opened in counting as the first of them when it opened on the 1st; one repeating
  for a single month covers the month it opened in. A discount added to the subscription later
  covers the months the payment provider discounts, through the day before the latest 1st that comes
  strictly before its end. The preview says what a code would cover were the subscription opened
  now.
- `OrganizationSubscription.ended_at` and `end_reason`, both required and nullable, and
  `SubscriptionEndReason` (`requested`, `payment-failed`, `payment-disputed`): when and why a
  subscription ended, both null while it has not, and `end_reason` null too for an end the payment
  provider recorded no reason for. `ended_at` is when the subscription stopped billing, its
  `current_period_end_at` for one that ran to it and earlier for one ended inside it, as at the end
  of dunning; the last day it bills is the UTC day of the instant before it.
- `sdk/SPEC.md` §1: the API reports the SDK and the version a request names in `X-Mountaya-Client`
  in an organization's usage, and nothing it counts, limits or invoices depends on them.
- `transport.client-header` (`sdk/fixtures/transport/client-header.json`): every request the
  transport makes carries exactly one `X-Mountaya-Client`, `mountaya-<language>/<version>`, with the
  SDK's own language and its package's own version in the strict `MAJOR.MINOR.PATCH` form, each part
  one to nine ASCII digits with no leading zero but a lone `0`, at most 64 bytes in all. That covers
  each attempt of a repeated call, an operation that takes no credential, a request under a secret
  key, a Tile API and a Data API request and every event stream's open, and every request a map
  makes to the Tile API through the SDK's hook. A call by its declaration that names the header, in
  any letter case (the cases name it `x-mountaya-client` and `X-MOUNTAYA-CLIENT`), is refused with
  `ConfigurationError` before any request, and a map's request to another host carries none.
- `sdk/SPEC.md` §1 also says the version `X-Mountaya-Client` names is written `MAJOR.MINOR.PATCH`,
  and the header rides each attempt of a repeated call. A request of the map's that the hook does
  not claim carries none of it, and a call by its declaration that names it is refused with a
  configuration error. The API reads exactly one value of at most 64 bytes in that form: any other
  value reads as `unknown`, and a version in another form as the SDK it names with no version.

### Changed

- `SubscriptionStatus`: once every retry of a failed renewal has failed, the subscription reads
  `unpaid` and Mountaya ends it, `canceled` with `end_reason` `payment-failed`, with a final invoice
  for the requests made since the last invoice, charged to the payment method on file; it used to be
  canceled with no final invoice, its last requests billed nowhere. `past-due`, `unpaid` and
  `canceled` say so.
- **Breaking.** `getOrganizationUsageData` and `getOrganizationUsageTiles` carry a figure only on
  the days a combination recorded usage, and no figure is `0`. They used to carry, for every
  combination with usage in the window, a figure for every day of it, `0` on the days it had none,
  which a caller naming many versions could multiply across a window of up to 366 days. A reader
  that charts the days starts each day of the window at zero.
- **Breaking.** `getOrganizationUsageData` and `getOrganizationUsageTiles` split each figure by
  `client_name` and `client_version`: a figure is one per operation (or kind of resource), surface,
  metric where there is one, status class, SDK and version, where it was one per operation, surface,
  metric and status class, so a reader that keyed figures by those reads several under one key and
  adds them.
- **Breaking.** `SubscriptionDiscount.ends_at` of a `repeating` discount is the start of the day
  after `covers_through`, the moment the invoice for its last month is issued, where it was the
  moment the payment provider ends the discount; and a discount whose `ends_at` has passed is no
  longer answered. A subscription carrying more than one discount answers the code given at signup
  when it carries one, else the first.
- `UsageTilePoint` and the `getOrganizationUsageTiles` sample that totals what the monthly allowance
  counts leave out `terrain`, which is never counted on any surface.
- Descriptions only. Every organization's billing period is the calendar month in UTC, from the 1st
  to its last day, whether it pays by card or under an agreement. `RetryAfter` now counts a spent
  monthly allowance to the first day of the next calendar month. The Tile API's monthly allowance,
  `OrganizationSubscriptionSummary.api`, `OrganizationBillingProvisionParams`, `BillingUnitKind`
  `per-request`, `SubscriptionStatus` `active`, `getOrganizationBillingInvoices` and
  `postOrganizationBillingPaymentMethod` used to describe the period as a month counted from the day
  the subscription opened, or from the day of the month an agreement names; they now describe the
  calendar month. The day a subscription opens is billed whole: its usage reaches the first invoice,
  where it used to be left unbilled. When it opens after one cancelled inside its period, which
  raises no final invoice, the day is billed by the new one. `postOrganizationBillingPaymentMethod`
  also no longer says an amount owed outside any subscription is charged as the subscription opens:
  it waits for the first monthly invoice. The examples of `current_period_end_at` and of
  `Invoice.created_at` fall on the 1st at midnight.
- **Breaking.** `sdk/fixtures/transport/error-envelope.json`, case
  `429-carries-the-wait-it-was-sent`: the spent allowance renews when the next calendar month begins
  (`Retry-After` `1440000`, at 2027-02-01T00:00:00Z, in a 31-day `month` window), and `sdk/SPEC.md`
  uses that instant as its example.
- **Breaking.** `geo.format.locale-services`: a date in French, any tag whose language is `fr`
  whatever its region, is set in French typography. The first of a month written beside its month
  written as a word is the ordinal `1er` (`1er janv. 2027`, `vendredi 1er janvier 2027`); a day in
  two digits (`01/01/2027`) and a day beside a month in digits (`1/01/27`, Belgian French's short
  date) keep their number, and the first is the first of the zone the instant is placed in. Every
  space inside the date is a no-break space (U+00A0), the join of a date and a time included. Every
  other language reads as its locale services write it. A `dateTime` case names its instant as
  `instant`; the cases `a-month-name-and-an-order-are-the-locales` and
  `a-date-and-a-time-are-joined-as-the-locale-joins-a-date-of-that-length` now expect no-break
  spaces, and fourteen cases are new. The TypeScript column publishes `formatDate` in place of
  `dateTimeFormat`.
- `sdk/SPEC.md` §7: a French date is set in French typography, through the one home every date an
  SDK writes for a reader goes through.
- **Breaking.** `OrganizationCreateParams.terms_accepted`: `postOrganization` takes a required
  boolean, which must be `true`: the user the session token names accepts the Terms of Service on
  the new organization's behalf and confirms that it acts for business purposes, and Mountaya keeps
  a dated record of it. A create that leaves it out or sends `false` is a `400` and makes nothing.
  It is a plain boolean rather than a constant, so every SDK's caller passes it: no SDK accepts the
  terms by itself.
- `map.camera.fit-options`: a box a map is asked to frame is read in canonical form, and one that is
  not four finite numbers there, such as a box with an edge that is no number, is refused as
  `position-refused` before the camera moves. The contract said nothing of it: the Dart, Swift and
  Kotlin SDKs refused it so, and the TypeScript one let its renderer throw an error of its own. Ten
  cases are new, and no case moved. `sdk/SPEC.md` §15 states it.
- `WebhookEventActorType` `user`, the `actor_type` and `actor_user_id` filters of the events listing
  and the webhooks introduction say that a change Mountaya's support makes as a person, at their
  request, reads as that person's.
- `AgentMessageDeltaEvent`: a turn the server retries may stream only part of its text, or none. It
  used to stream its text again, which a reader saw as two answers run together until the `message`
  event replaced them.
- Descriptions only. Both specifications' `termsOfService` and
  `OrganizationCreateParams.terms_accepted` give the Terms of Service's published address,
  `https://www.mountaya.com/en/legal/terms-of-service/`, where they gave one that answered `404`.
- **Breaking.** `sdk/registry.yaml` `version` 21, since the expected values of
  `transport.errors.envelope` and `geo.format.locale-services` moved (the cases above). A
  conformance report written against version 20 reads as no report, and every SDK's report is
  written again at 21.

## [v0.9.0] - 2026-11-26

### Added

- `geo.navigation.engine-walk`: an engine following a route, played as a script: progress read on
  every position while a route is held, off the route and while a new route is awaited included, the
  arrival raised only where a position read on the route leaves progress at its end, and a new route
  asked for only by the host's `reroute`, never again on the engine's own after one fails.
- `geo.navigation.prompts`: the prompts an engine that speaks announces a route's maneuvers with,
  each from the step that leads to it 50 m before that step's end or as a shorter step begins, the
  departure as the first step begins and nothing from the last, a step of no length passing its
  prompts to a step of length; and the prompt due, the last of the current step's prompts whose
  trigger is at least the distance left less 5 m.
- `sdk/SPEC.md` §14, Navigation, also states when an engine raises the arrival, reads
  progress and asks for a new route, and when one that speaks announces a maneuver: each prompt once
  per route, only while `navigating`, read on the step `geo.navigation.progress` names.
- `sdk/elements/`, the data the elements draw with, which every SDK prints: `words.json`, the
  elements' words in English and French by section, a template holding `{name}` placeholders and
  a counted word its CLDR forms, with each label language's name in itself; `tokens.json`, the
  colours of the design tokens, light and dark, the colour of each shadow and of the waypoint line,
  and the cursor's dash; `glyph-names.yaml`, Mountaya's glyph names mapped onto Lucide's, and
  `artwork.yaml`, the compass rose and the profile marker; `glyphs.json`, the marker set, the
  control set and those drawings as markup, built from them and the icons of `lucide-static`
  1.75.0 by `scripts/build-sdk-elements.mjs`; and `NOTICE`, that package's ISC and MIT licences
  verbatim. `npm run build` writes `glyphs.json` and `npm run check` compares it byte for byte.
- `check:sdk` holds `sdk/elements/` to its rules: each file parses, every word stands in every
  language with the same placeholders, every glyph a fixture's `constants` name stands in the glyph
  table, every design token states a light value, and `NOTICE` carries the pinned `lucide-static`
  licence at its version.
- `sdk/SPEC.md` §15, The map engines, where the map layer's rules are stated as their families
  land, and §10's conventions for a `map.*` fixture (MapLibre style-spec JSON, a refusal named by
  its kind), an engine's script, an element's model, and the constants a rule reads.
- `geo.icons.glyph-paint`, `geo.icons.bundled-sets`, `geo.icons.glyph-fallback`,
  `geo.icons.glyph-set` and `geo.icons.glyph-set-chain`: how a set paints a glyph, the bundled
  marker and control sets as the glyph table holds them, what a surface draws for a glyph its set
  cannot draw, what a glyph set states and is refused for, and how a chain of sets answers.
  `sdk/SPEC.md` §7 states them.
- `map.icons.marker-sprite`, `map.icons.missing-image` and `map.icons.stripe-pattern`: the sprite
  a map draws for a waypoint or a point of interest, the `section-icon-` and `poi-icon-` images a
  map draws when its style names one it does not hold, and a restricted stretch's stripe tile.
  `sdk/SPEC.md` §15 states them.
- The map's camera, queries and events: `geo.camera.fit`, `geo.camera.content-bounds`,
  `geo.camera.zoom-limit-reached`, `geo.camera.zoom-into-range`, `geo.camera.accuracy-bounds` and
  `geo.layers.hovered-itinerary`, which `sdk/SPEC.md` §7 states; and `map.camera.pose`,
  `map.camera.fit-options`, `map.camera.zoom-window`, `map.camera.control-moves`,
  `map.camera.locate`, `map.query.layers`, `map.query.feature-shape`, `map.query.elevation-at`,
  `map.events.pointer`, `map.events.feature-hover`, `map.events.access-refused`,
  `map.events.access-standing`, `map.style.attribution`, `map.style.label-scope` and
  `map.engine.closed`, which §15 states.
- The map's content: `geo.style.map-paint`, `geo.style.itinerary-stroke`,
  `geo.data.itinerary-resource`, `geo.data.itinerary-cache`, `geo.data.itinerary-segments`,
  `geo.data.itinerary-waypoints`, `geo.data.road-access-stretches`, `geo.layers.isochrone-color`,
  `geo.layers.matrix-width`, `geo.layers.poi-style` and `geo.layers.poi-category`, which
  `sdk/SPEC.md` §7 states; and `map.specification.style`, `map.layers.rank-insertion`,
  `map.layers.keys`, `map.layers.visibility`, `map.layers.manifest`, `map.overlays.composition`,
  `map.basemap.terrain`, `map.basemap.replay`, `map.slots.latest-request`,
  `map.road-access.layers`, `map.analysis.layers`, `map.analysis.slots`, `map.analysis.edit`,
  `map.analysis.requests`, `map.geometry.slots`, `map.geometry.layers`, `map.marker.pin` and
  `map.marker.lifecycle`, which §15 states.
- `check:sdk` holds every input a fixture sends the Data API, written `{kind, input}`, to the
  members its input type requires, nested inputs included, as `sdk/model.json` states the types,
  and refuses a kind no input type is named for (`scripts/check-sdk-inputs.mjs`, proven by
  `scripts/check-sdk-inputs.test.mjs`). `geo.layers.data-geojson`'s matrix inputs now state the
  `activity` `MatrixInput` requires; what each case expects is unchanged.
- The elements' controls and panels: `geo.controls.geolocate-state`, `geo.layers.selection`,
  `geo.layers.selection-outcome`, `geo.layers.picker-rows`, `geo.layers.poi-rows`,
  `geo.units.preference-choices`, `geo.i18n.nested-scope`, `geo.i18n.counted-words` and
  `geo.style.theme-tokens`, which `sdk/SPEC.md` §7 states, with the controls' liveness, their
  stack's order and one panel open at a time.
- The elements' search: `geo.search.section-order`, `geo.search.typing-pause`,
  `geo.search.live-round`, `geo.search.broaden`, `geo.search.viewport-refresh`,
  `geo.search.focus`, `geo.search.list-state`, `geo.search.describe` and `geo.search.pick`, which
  `sdk/SPEC.md` §7 states with the search control's and the engine's default scopes; and
  `map.search.result-highlight`, which §15 states.
- The data elements: the profile chart's geometry, its tables and its card as models,
  `geo.profile.plot-scale`, `geo.profile.domain`, `geo.profile.chart-path`,
  `geo.profile.curve-stops`, `geo.profile.stretch-at`, `geo.profile.slope-stretches`,
  `geo.profile.grade-at`, `geo.profile.scrub-grid`, `geo.profile.window-clamp`,
  `geo.profile.curve-placement`, `geo.profile.axis-label-culling`, `geo.profile.window-spans`,
  `geo.profile.stat-strip`, `geo.profile.cursor-readout`, `geo.profile.section-chips`,
  `geo.profile.amenity-stacks`, `geo.profile.segment-rows`, `geo.profile.waypoint-rows`,
  `geo.profile.segment-table-cells`, `geo.profile.waypoint-table-cells`,
  `geo.profile.amenity-filter`, `geo.profile.waypoint-card`,
  `geo.profile.waypoint-property-value`, `geo.profile.line-between` and `geo.profile.row-match`,
  with the optional `geo.format.altitude-range` and `geo.profile.classification-colors`, which
  `sdk/SPEC.md` §7 states; and the elements' links to the map, `map.profile.cursor-marker` and
  `map.profile.emphasis`, which §15 states.
- `published` on each of the 159 `api: true` entries of `sdk/registry.yaml` in the transport,
  geo and map layers: the declarations a consumer calls for the capability in each SDK, a
  mapping of exactly `typescript`, `dart`, `swift` and `kotlin`, each a list of that SDK's types,
  top-level functions and members as its own API record prints them, or `scoped` where that SDK
  scopes the capability; 362 TypeScript names and 358 in each other column. TypeScript's are
  spelled as an entry point exports them, the `Mountaya` prefix and `MountayaMap` included,
  Dart's as `tool/api/*.txt` prints them, Swift's as its API baseline's path, argument labels
  included (`MapEngine.features(at:)`), and Kotlin's as the klib dump's path after the package,
  `Companion` left out. `sdk/SPEC.md` §9 makes each SDK's names contract and the registry the one
  place a difference between two languages' names is decided, and §10 has each SDK's coverage
  gate compare its column with its API record exactly and its conformance report list, under
  `published`, the names of its column it found declared. `check:sdk` holds each column to its
  SDK's form, refuses `published` on an `api: false` or a studio entry, and fails a report
  written against the current registry whose `published` names differ from its column, or that
  does not say `scoped` where its column does; `scripts/lib/sdk-columns.mjs` holds the four
  SDKs' keys, titles and forms for it and for `scripts/generate-parity.mjs`. `sdk/PARITY.md`
  gains "Published names", a table per layer of each SDK's names, each marked 🚧 where that
  SDK's report did not verify it. No capability and no expected value moved, so the registry's
  `version` stays 11.
- `X-Mountaya-Client: mountaya-<language>/<version>` on every request an SDK makes, `<language>`
  one of `typescript`, `dart`, `swift` and `kotlin` and `<version>` the SDK package's own: every
  request the transport makes and every Tile API request a map renderer makes through the SDK's
  hook. A call made by its declaration may not set it, and it is a header of Mountaya's own
  because a browser page cannot set `User-Agent`, so the API names it in
  `Access-Control-Allow-Headers`. `sdk/SPEC.md` §1 states it.
- `sdk/SPEC.md` §9: an enum member is printed under its words, which one rule reads off its name:
  its `x-enum-varnames` name with its type's name taken off the front, split before each capital,
  or its Data API name split at each underscore, a first word that starts with a digit keeping the
  last word of its type's name in front of it (`size512`, `class2xx`, `window24h`). Dart and Swift
  case the words in lowerCamelCase (`line`, `rasterDem`), Kotlin in UpperCamelCase (`Line`,
  `RasterDem`), and TypeScript, which types a closed set as the union of its wire values, names no
  member; a type keeps its name, a wire value is untouched and `sdk/model.json` gains no key.
  `check:surfaces` holds every name to the rule: each `x-enum-varnames` name starts with its
  type's name and leaves well-formed words after it, no two members of one enum leave the same
  words, joined and compared without regard to case, and an enum both REST and the Data API
  declare names each member alike on both. The 828 members of the 131 enums the two bundles and
  the SDL declare pass it as they stand.
- `sdk/hot-paths.yaml`: every hot path an SDK budgets, work run per pointer frame, per camera
  frame or per dispatch, each an `id`, the `sdks` that keep a count-based budget test of it,
  titled `hot-path budget <id>:`, and the sentence saying what the budget `holds`. It holds
  TypeScript's seventeen, `route-measure`, `hover-hit-test`, `profile-cursor`, `scrub-root`,
  `panel-rows` and `zoom-threshold` worded for every SDK and budgeted by all four, and three of
  the native SDKs': `source-pushes` and `pin-images`, budgeted by Dart, Swift and Kotlin, and
  `channel-queries`, by Dart. A budget's number stays beside its test in each SDK. `check:sdk`
  holds the file to its shape (`scripts/check-sdk-hot-paths.mjs`), and `sdk/SPEC.md` §10 has
  each SDK listed for an entry fail its own gate without a live budget test of it.

- `sdk/trail.yaml`: Trail, the sample app each native SDK ships, links from its README, measures in
  its app-size gate and runs its device journey on, for `dart`, `swift` and `kotlin`. It states the
  `settings` an app and the session server read, each with its scopes and its use:
  `MOUNTAYA_PUBLISHABLE_KEY` (`tiles`, `publishing` and `data`, never `management`),
  `MOUNTAYA_ITINERARY_ID`, `MOUNTAYA_SESSION_URL` and the session server's `MOUNTAYA_SECRET_KEY`; the
  `steps`, each an id an app marks its code with as `trail: <id>` and one sentence: `trail.client`,
  `trail.no-key`, `trail.map`, its layers panel offering time, `trail.search`, `trail.itinerary`,
  `trail.profile`, `trail.navigation`, one `DeviceNavigationEngine` following the whole itinerary as
  the one route `readItineraryRoute` joins, `trail.location`, in the foreground only, `trail.voice`,
  `trail.progress`, `trail.stop` and `trail.session`, a local server on `localhost:8787` answering
  `POST /session` with the `Session` `postSession` mints, so the secret key never reaches the
  device; the `accessibility` ids the journey finds an element by; the `journey`, with no key on the
  demo itinerary and a replay at 100 m/s, from the notice and the profile through Start, an
  instruction and a waypoint's instruction to the arrival within 30 s and Stop; and the placeholder
  each setting is compiled in with in the `measured` build. `sdk/trail/itinerary.json` is the demo,
  a published `ItineraryWithDetails` of three segments and four waypoints above Chamonix whose
  joined route says `Les Nants` and `Clairière des Nants` on the way. `check:sdk` holds both
  (`scripts/check-sdk-trail.mjs`, its refusals proven by `scripts/check-sdk-trail.test.mjs`): the
  scenario to its shape, the demo to `sdk/model.json`'s `ItineraryWithDetails`, and the journey to
  the demo, whose route must say the waypoint instructions the journey expects and arrive in time.
  Each SDK's own gate holds its app to the steps, to no key or token in a committed file and to a
  byte-identical copy of the demo.

- Constants the geo tables' rules read, each SDK holding its published table to them:
  `geo.profile.unit-formatting` declares CLDR 48's unit patterns of the seven languages `Locales` is
  keyed by, each unit's width, each language's minimum grouping digits and the rounding, half away
  from zero; `geo.timezone.viewport` its table, 408 zones and the 28 names a runtime may report for
  one; `geo.layers.order` the twelve rank bands every SDK publishes, from `hillshade` at 10 to
  `chrome` at 100; `geo.camera.zoom-altitude` its zoom ceiling of 16, its floor of 4 and its
  field-of-view factor of 1.5; and `geo.layers.data-geojson` the colours of a place, a point of
  interest and a suggestion, chosen or not.
- `sdk/SPEC.md` states what the SDKs answered where it was silent. §1: a header carries printable
  ASCII alone, U+0020 to U+007E, so a credential, a language, an `Idempotency-Key`, an `If-Match` or
  a cookie an SDK writes for a visitor holding any other character is refused before any request and
  never repeated; a client given no language sends `Accept-Language: *`; no SDK prints a field the
  model marks secret: a session token, a webhook endpoint's signing secret, a setup intent's client
  secret or a share link's token. §2 and §3: an HTTP date in `Retry-After` is carried in whole
  seconds rounded up. §3: a success whose body does not decode is the base `ApiError`, carrying the
  answer's status, request id and rate-limit state with the decoder's failure as its cause, and a
  webhook delivery that verifies and holds no envelope a `ConfigurationError`; an error's message
  ends on the next step its failure asks for, each listed word for word; the key a call fixes rides
  every error raised once it is fixed, before the first attempt included; a predicate recognises a
  value of a type the SDK did not make by the name it declares. §4: decoding reads forward, a member
  the contract does not declare, a value of a closed set and an object of a union the build does not
  know each read and never refused; a `format: uri` value is kept as the text the wire sent, and one
  a caller builds with no scheme is refused before any request. §6: a subscriber reads the snapshot
  it subscribed at, then each change, and one that falls behind reads the newest; a mint that fails,
  a timeout the application set included, is minted again, and one the application cancels ends that
  run of minting. §7: a measurement's unit is written in the pattern `geo.profile.unit-formatting`
  declares; a date is written in the Gregorian calendar at one of four lengths, and a zone the SDK's
  data does not hold writes no date; every value the geo layer derives compares as a route does,
  `NaN` as `NaN` and 0 apart from -0; two spellings of one text are two texts; a waypoint's web
  addresses are the text the wire sent; a control holding the keyboard's focus draws a ring 2 units
  wide in `focus-ring`; a leg's chip is pressable, hands over the id `geo.profile.row-match` answers
  to and writes nothing to the map. §10: what an observer reads of an engine is the state it
  committed last once a step settled, and a negative zero is written `-0.0`. §12: a `reconnect` is
  handed to no reader; a frame is a record that carries data, one passed over included, a snapshot
  sent again later in an open is progress, and the reader's own `presence.join` is none wherever it
  comes; the editor streams are `getItineraryEvents` and `getZoneEvents`; a reader reads a stream as
  the user its session token names before the one it is told. §13: a tag holding a character outside
  printable ASCII is refused.
- `sdk/SPEC.md` §15: a 401 or a 403 answering a request a renderer made under a credential the
  client no longer sends, a session token since replaced or minted after the request left under the
  key alone, or a visitor's cookie since changed, is told to nobody and moves no standing, each SDK
  recording the credential each of its renderer's requests left with and comparing it at the answer,
  and a style refused so is asked for again; a credential an SDK cannot read, as a browser's own
  cookies, is outside the rule and stated as a divergence.
- `sdk/SPEC.md` §15: the address a failure of one of the map's own requests names is the one the
  map asked for, not one a redirect led to.
- `sdk/SPEC.md` §15: a patch changes the members it states, merged onto the paint and the layout of
  a layer the map draws, a patch recording which members it states so that a language with no
  `undefined` tells a member never stated from one stated as null, and a patch of a layer the map
  does not draw is refused with the map left as it was; an edit's magnet reads positions through the
  renderer's own projection as the map is drawn and measures in logical pixels; a call is withdrawn
  as its language cancels one, and a request a later call replaced answers once that call can no
  longer give the content back; the empty layer key names no concept; a closed map answers the
  layers catalogue it held and refuses a load where it held none; a picked point of interest that
  states no category, or one the table styles none of, is pinned as a place.
- `sdk/SPEC.md` §7: a count below zero takes the other form in English and in French, by the
  contract's rule and never a platform's plural rules, and a template's first placeholder takes the
  value whatever it is named; a catalogue read that fails is a layers selection's refusal, a
  catalogue that lands ends one, and the map handed again asks again where its read failed; a locate
  control is blocked by `denied` alone; a search asks a branch listed twice once, refuses a typing
  pause below zero, and a round abandoned before its requests leave sends none; a picked point of
  interest that states no category is marked with none; where two lines meet at one distance and two
  altitudes a reading is the earlier line's, so the jump is climb or loss on the stretch after it;
  French writes an approximate altitude band with `≃` and a duration as `2h 35min`; a custom field's
  value reads as a number as ECMAScript's `Number` reads a text; amenity chips collate their names.
- `x-secret`, on a property whose value is a credential, which a generated type never prints whole.
  `Session`'s `token`, `WebhookEndpointWithSecret`'s `secret`, `SetupIntentSession`'s
  `client_secret` and `ShareLink`'s `share_token` carry it, `sdk/model.json` states it as `secret:
  true` on the property, `check:composition` knows it, and `README.md` documents it.
- `sdk/model.json`: each Data API operation carries its `credentials`, the six facts a REST
  operation carries, read off the SDL's introduction (a session token beside the publishable key, no
  acting user, no share token and no secret key), and its `success.responses`, the 200 a request
  that runs is answered with. The keys are added, so `modelVersion` stays 2.
- `focus-ring` in `sdk/elements/tokens.json`: the colour of the ring a control draws while it holds
  the keyboard's focus, `#1c7ed6` in both schemes, at least 3 to 1 against the panel's background in
  each.

- `geo.navigation.itinerary-route`: an itinerary's segments joined, in a stable chain order by
  `position`, into the one route a traveller follows over all of them, each segment's LineString
  laid end to end with a vertex two lines share kept once, each segment followed by its own steps
  where they tile its line and as a departure and an arrival otherwise, and every step moved on to
  where its line starts. Every arrival but the last is said as a `waypoint`, named by the nearest of
  the itinerary's named waypoints within 60 m of where its segment ends (`proximityMeters`), and a
  departure naming no way right after one is folded into it, a step carrying no heading. The
  duration is the segments' durations summed, none where one holding a line states none; a segment
  holding no line is passed over, and an itinerary holding none is no route. Published as
  `readItineraryRoute` in TypeScript, Dart and Kotlin and as `readItineraryRoute(_:waypoints:)` in
  Swift, each taking the itinerary's segments and its waypoints, and stated in `sdk/SPEC.md` §14.
- `waypoint` and `waypointPlain`, the instruction keys a waypoint an itinerary's route passes before
  its end is said with, by the two-key rule of every maneuver, the name the waypoint's, so a
  traveller is told an arrival only where the route ends. The steps vocabulary holds `waypoint`
  beside the members of `ManeuverType`, and a surface's `waypoint` reads as `unknown`.
  `geo.navigation.instruction-keys` declares both keys.
- `transport.request.form-parts`: a `multipart/form-data` body writes each part under its form
  field's name, and a file's part carries the file name and the media type its caller gives it.
  `sdk/SPEC.md` §5 states it.
- `map.profile.table-rows`: what an itinerary's two tables write to its map, a segment row pinning
  the profile's marker at its leg's end and lighting the leg, a waypoint row pinning it at the
  place's pass and lighting nothing, and a leg hovered on the map lighting its segment row unless
  the application names the row lit. `sdk/SPEC.md` §15 states it.
- `x-enum-varnames` on the `sort` parameter of the eight listings that take one,
  `getCollectionItineraries`, `getCollectionZones`, `getCollections`, `getItineraries`,
  `getOrganizationInvitations`, `getOrganizationMembers`, `getOrganizationPublishableKeys` and
  `getZones`: each key named by its words, a leading `-` read as a last word, `Descending`, so
  `-updated_at` of `getItineraries` is `GetItinerariesSortUpdatedAtDescending`. `sdk/model.json`
  carries the names as `enumNames` on the inline closed set, in the order of `enum`, an added key,
  so `modelVersion` stays 2. `check:surfaces` holds every closed set a parameter takes to naming its
  members, and each `sort` key to its words, and `sdk/SPEC.md` §9 states the rule.
- `encoding` on `postItineraryPreview`'s form: its `file` part carries `application/octet-stream`
  where its caller names no media type. `sdk/model.json` carries a form's `encoding` on its media
  type, each part by its `property` with its `contentType`, an added key. `sdk/README.md` documents
  both new keys of the model.
- Constants the new cases read, each SDK holding its table to them: `geo.format.altitude-range`
  declares `rangePatterns`, CLDR 48's range patterns of the seven languages `Locales` is keyed by as
  ICU 78.3 writes them, each language's separator, its approximate pattern and the spacing a first
  bound below zero takes; and `map.camera.locate` declares `maxFixAgeMs`, 60000, the age of a fix a
  device's seam answers at once, and `fixWaitMs`, 10000, how long it waits for a new one.
- `sdk/SPEC.md` states what the SDKs answered where it was silent, and settles where they differed.
  §1: the prefixes are read before anything an operation declares, a secret key is sent alone, and
  no part or a session token with no key makes no credential; a credential a map's request reads and
  that throws blocks the request and tells an error carrying the failure; a renderer claims a
  request by the client's Tile API base URL; a header an application's own map hook sets stands over
  the client's; under a share token that asks for cookies a read, any operation declared one and any
  `GET`, `HEAD` or `OPTIONS` in any letter case, is sent on the visitor's session, one requiring a
  session included; a base URL with no scheme is refused where no page reads it. §2: an HTTP date in
  `Retry-After` is any of the three formats RFC 9110 has a recipient accept, spelled exactly, and
  the wait is the whole seconds the error carries; a drawn delay is never rounded to whole
  milliseconds; a budget of zero or less is refused; a rate-limit policy named twice is listed
  twice, and a figure that is no whole number of zero or more is none. §3: the grammar a delivery's
  `Mountaya-Signature` is read by, a tolerance below zero refused, and an event type the build does
  not know read as unknown. §4: a field declared a timestamp holds an instant by RFC 3339's grammar
  written exactly or fails the decode as the base `ApiError`; a required nullable key left out reads
  null; the order of an object's members is no part of an answer; an `id:` holding U+0000 is
  ignored. §5: `true` on a field that holds fields selects its whole subtree, and a selection naming
  nothing is refused; what an attempt that sent its document beside its digest reads; a walk is owed
  for every operation the model marks with `pagination`; a query's number is written as its
  platform's shortest text; a form's parts, a file's carrying its caller's name and media type or
  `application/octet-stream`. §6: failed mints and spent tokens count in one run, each waiting twice
  as long as the last from the floor to the margin, and a failed mint keeps the token the source
  held; an abort the application makes is a cancellation whatever reason it gives. §7: no rule of
  the geo layer throws on a position that names no place, and no camera rule on what names none; a
  rule that reads past letter case folds the ASCII capitals alone; a rise of exactly the noise
  threshold counts and the steepest grade is never below 0; a thinned series' slot is computed in
  whole numbers and a climb's windows as doubles; the caller's cut-off formatter is handed an
  instant; the edges of waypoints, bands, sums, ticks, stretches, bundles, names, rows and boxes; a
  number takes its language's own minimum grouping digits and three fraction digits by default, and
  a date the fixtures hold stands before 2038; an altitude band is written in CLDR 48's range
  patterns; a web address is one a WHATWG URL parser reads; a removal is a command a map may hold
  open or refuse; a search branch's own error stays in its section; a platform that cannot tell a
  permission never asked from one refused reads both as `prompt`. §9: a listing's `sort` keys are
  named by their words. §10: a type that refuses at construction what the contract refuses is that
  refusal. §12: every member of a stream's union is an ordinary event unless the section names its
  part. §14: a maneuver is matched code point for code point; a route whose steps do not tile is
  followed as one with none; an itinerary is followed as one route, its intermediate arrivals said
  as waypoints; a `waypoint` is a maneuver as any other, with keys of its own; progress at its
  edges; a distance that is no number is on route; what an engine reports, its failures, identified
  where each is recorded, a position it refuses and what a stop keeps; a route that lands holding
  the same as the route held says nothing again. §15: a map's sizes are logical pixels, and a colour
  that is no colour fills no disc; a duration's type; whether the engine or the renderer holds the
  camera within its limits; a fix's age and the wait for one; a layer placed again; a feature's own
  id; a tap on a marker and the camera at rest; a frame on a native platform; a request that reached
  no answer and a style that is no style are errors; a style given back after a refused switch ends
  no refusal; a style refused again under a credential given up is told to nobody; one request hook
  for the whole process; the credits are a set; what a map holds compares numbers as numbers; what
  places a waypoint and how the magnet breaks a tie; a layer added by hand is carried over a switch;
  a result's id; a marker's own view; the accent a highlight is drawn in; and an itinerary's tables,
  which write to the map as its profile does.
- `sdk/SPEC.md`, "The three layers, in every language", and §9: the transport ships as two units,
  the core and the admin unit. The admin unit holds every operation of the `admin` group,
  `postSession` included, webhook receiving (the event types, the verification of a delivery's
  signature and `constructWebhookEvent`) and every component only those reach; the core holds
  everything else, the secret-key credential included, so an application that draws a map, edits
  an itinerary, queries the Data API or navigates links the core alone. The admin unit is the
  subpath `@mountaya/client/admin` in TypeScript, the package `mountaya_admin` in Dart, the product
  and target `MountayaAdmin` in Swift, and the module `mountaya-admin`, package
  `com.mountaya.admin`, in Kotlin. Once it is imported a call reads
  `mountaya.admin.<resource>.<operationId>(…)`, and
  `new MountayaAdmin(mountaya).<resource>.<operationId>(…)` in TypeScript. A declaration keeps one published
  name whichever unit declares it, and each SDK's coverage gate reads the admin unit's API record
  beside the core's.
- `sdk/model.json`: `unit`, `core` or `admin`, on every operation, template, webhook event and
  component of both OpenAPI surfaces. An operation is the admin unit's where its namespace is in
  the `admin` group, every webhook event is, and a component is where those reach it and nothing
  the core holds does. The core holds its operations and templates, the envelope, the GeoJSON
  geometries and the components an SDK's hand-written core names, which `CORE_SCHEMAS` in
  `scripts/lib/sdk-units.mjs` lists with the code naming each: `Boundaries`, `Language`, `Session`,
  `UnitLength`, `UnitPace`, `UnitSlope` and `UnitTemperature`, and the TypeScript studio's
  `EmbeddedStudioDefaultProps`, `EmbeddedStudioSafetyRules`, `SessionSurface`, `StudioEntitlement`,
  `TerrainVariant` and `Theme`. The key is added, so `modelVersion` stays 2.
- `check:surfaces` reads the units again from the model alone: every operation of the `admin`
  group and every webhook event is the admin unit's and every other operation the core's, a
  component is the admin unit's exactly where only those reach it, nothing in the core reaches
  the admin unit, and every entry of `CORE_SCHEMAS` names a component of the Map Studio bundle.
  `npm run build` refuses an entry naming none.
- `geo.layers.selection-instant`: a layers selection holds the instant a reader pins, or none for
  the clock's reading, a command like any other: given to the map at once, asked again where it is
  held, kept and reported where the map refuses it, standing through every other command and
  cleared by a replaced map. Published as `LayersSelectionEngine.setInstant` beside the state's
  `instant`, `LayersSelection.instant` in Dart, Swift and Kotlin and
  `LayersSelectionSnapshot.instant` in TypeScript, and `LayersSelectionTarget.setInstant`, the
  map's command, `setInstant(_:)` in Swift.
- `map.overlays.instant`: a map draws the classic overlay the server stamps for the instant pinned
  last, each address of its source stamped as `geo.layers.tile-timestamp` stamps it and asked again
  in place as the pin moves, keeps the stamp over a base-map switch, draws the manifest's own
  addresses with none pinned, never stamps an enrichment or a classic overlay the server does not
  stamp, and tells a refusal of a stamped tile as it tells any. Published as
  `MountayaMap.setInstant` and `MountayaMap.getInstant` in TypeScript, `MapEngine.setInstant` and
  `MapEngine.instant` in Dart and Kotlin, and `MapEngine.setInstant(_:)` and `MapEngine.instant`
  in Swift, and stated in `sdk/SPEC.md` §15.
- Time in the geo layer, so every SDK's elements draw it: `geo.layers.overlay-instant`, the moment
  a map's time-dependent surfaces show, a pinned instant or the start of the clock's minute
  (`overlayInstant`, `overlayInstant(pinned:now:)` in Swift); `geo.layers.tile-timestamp`, the
  selected classic overlay the server stamps asked for an instant through its tile addresses'
  `timestamp` parameter (`timestampedSources`, `timestampedSources(_:overlay:at:)` in Swift, and
  `TimestampedSource`); `geo.layers.time-window`, the forecast window a time slider spans, 71 hours
  back and 144 ahead at one stop an hour (`timeSliderWindow`, `timeSliderWindow(now:)` in Swift, and
  `TimeSliderWindow`); `geo.layers.time-slider`, its ticks, its labelled days, its fill from the
  clock's reading and the pin a release commits (`timeSliderTicks`, `timeSliderRelease` and
  `TimeSliderTick`, `timeSliderTicks(_:)` and `timeSliderRelease(_:at:)` in Swift); and
  `geo.layers.time-readout`, what its thumb reads, the instant and its offset in whole hours or
  days (`timeSliderReadout`, `timeSliderReadout(_:at:)` in Swift, and `TimeSliderReadout`).
  `sdk/SPEC.md` §7 states them, and the clock seam the elements read the time through.
- Words in `sdk/elements/words.json`, in English and in French, for the time of the layers panel:
  `layers.time`, its heading; `layers.timeHint`, `layers.timeKeyboard` and `layers.timeNote`, its
  caption; `layers.timeMinus2d`, `layers.timeNow`, `layers.timePlus2d` and `layers.timePlus5d`, its
  labelled ticks; `layers.timeUnavailable`, the word it is held under; and the counted words
  `layers.timeHoursAhead`, `layers.timeHoursAgo`, `layers.timeDaysAhead` and
  `layers.timeDaysAgo`, the offset its thumb reads.
- Constants the new rules read, each SDK holding its table to them: `geo.layers.picker-rows`
  declares `poisOverlay`, `pois`, the overlay its picker leaves to the points-of-interest picker;
  `geo.layers.tile-timestamp` declares `parameter`, `timestamp`; `geo.layers.time-window` declares
  `pastHours`, 71, and `futureHours`, 144; and `geo.layers.time-slider` declares `dayStops`, 24,
  and `labelledDays`, the days two back, none, two ahead and five ahead with their words.
- `modelDigest`, which names exactly the files an SDK prints from where a tag cannot, since the
  files move between two tags: the lowercase hexadecimal SHA-256 of `sdk/model.json`,
  `sdk/elements/words.json`, `sdk/elements/tokens.json`, `sdk/elements/glyphs.json` and
  `sdk/elements/NOTICE`, in that order, each written as its path, a line feed, its length in bytes
  in decimal digits, a line feed and its bytes. `sdk/SPEC.md` §11 and `sdk/README.md`, "Reading
  it", define it; `node scripts/sdk-model-digest.mjs` prints it, from
  `scripts/lib/sdk-model-digest.mjs`. An SDK records it beside the tag it speaks, in its printed
  code, and a conformance report carries it as `modelDigest` beside `sdk`, `registryVersion`,
  `capabilities` and `published`, the shape §11 now states. `check:sdk` fails a report written
  against the current registry whose `modelDigest` is missing or is not the digest of the files on
  disk, so a contract change that moves the model is finished once every SDK has printed its
  client again and written its report; `AGENTS.md` lists the native SDKs' printers and reports
  among the steps of a change across repositories.
- A map matches the hosted embed on its watermark, its readout, its panels and the controls it
  shows, `sdk/SPEC.md` §7 and §15 stating each. `map.organization.read`: a map reads its organization
  through `postOrganizationLookup` once per publishable key, shared by every map whose client holds
  that key, a read that fails or reaches the transport's budget kept by nobody and a client holding
  no publishable key reading nothing (`MapEngine.loadOrganization` and `MapEngine.organization` in
  Dart, Swift, as `loadOrganization()`, and Kotlin; `MountayaMap.loadOrganization` and
  `MountayaMap.getOrganization` in TypeScript). `geo.organization.watermark`: a map draws no
  Mountaya watermark while the read's first attempt is waiting, never for longer than one attempt's
  budget, then draws it in the top-left corner of its safe area unless an answer says `white_label`
  true, a read that fails drawing it and a client holding no publishable key drawing it at once,
  with nothing of the SDK's own laid over it, linked to `https://www.mountaya.com/en/` in English,
  `https://www.mountaya.com/fr/` in French and the site's root otherwise; in a browser alone, a
  top-level page on `https://app.mountaya.com`, `https://www.mountaya.com` or
  `https://mountaya.com` omits it, a framed page keeping it on every origin since the hosted embed
  is served from the share page's origin; and no SDK publishes a prop, an option, a parameter or a
  slot that hides, removes or replaces it. The watermark is the one thing a map reads from its
  organization. Without a word from its host, a map shows the set a new organization's embed
  shows: the zoom, the compass, the layers toggle and the preferences toggle unless the host turns
  them off, and the locate control, the points-of-interest toggle and the layers panel's time only
  where it turns them on; every SDK's `MapControls` declares `zoom`, `compass`, `layers` and
  `preferences` with a default of true and `geolocate`, `pois` and `offersTime` with a default of
  false, a plain boolean with that default value in Dart, Swift and Kotlin and an optional prop with
  that stated default in TypeScript. The preferences start at the SDK's default units in the
  reader's language, the readout writes in them, and the base map, its rendition and the label
  language are the host's, else the SDK's own. `geo.readout.rows` and `map.readout.open`: a right-click or a long press opens a readout of the
  point, on unless the host turns it off, which states the point of interest, the classic overlay's
  band at the moment the map shows, the terrain's altitude, slope and aspect read off the elevation
  tiles through the client's tile transport, with no Data API read, the coordinates with a copy
  action, a note to zoom in below zoom 13 and the zone, and holds no place link, no waypoint action
  and no street-level view. `geo.terrain.elevation-decode`: a pixel of an elevation tile reads as a
  height by its source's `encoding`, `mapbox` or `terrarium` (`decodeElevation` and
  `ElevationEncoding`, `decodeElevation(_:encoding:)` in Swift). `geo.terrain.elevation-sample`: the
  terrain at a point is read at the source's deepest zoom, the bilinear height at the point and one
  ten-thousandth of a degree around it, and the slope and aspect of `geo.terrain.slope-aspect` over
  those (`elevationTilesAt`, `terrainFromElevationTiles`, `ElevationSource`, `ElevationTile` and
  `TerrainReading`, `elevationTilesAt(_:source:)` and `terrainFromElevationTiles(_:source:tiles:)` in
  Swift); its fixture hands it pixel grids a few pixels wide, since reading a tile's image into
  pixels is each platform's own. `geo.terrain.aspect-cardinal`: an aspect names its eighth of the
  compass (`aspectCardinal` and `AspectCardinal`, `aspectCardinal(_:)` in Swift).
  `geo.panels.layout`: a panel is 340 logical pixels wide and fills the width its corner leaves on
  a map no wider than 576, its height capped at the map's less its top inset, and less 16 more on
  that narrow map, its layer pictures 52 tall and 40 on that narrow map.
- `sdk/SPEC.md` §15 completes the map's watermark and readout. The safe area the mark's frame is
  measured from is the inset the operating system reports, never one an application's layout can
  override, `View.of(context)` and never an inherited `MediaQuery` in Flutter; every part of an
  SDK's own interface, the control stack in any corner, its panels and the readout, keeps to the
  safe area and clear of the frame, which is held clear while the read is waiting and released only
  on an answer of `white_label` true; the readout's card stands at its point, flipped to stay inside
  the map and moved clear of the frame by the smallest move, a panel opens beside its toggle, and
  where nothing clears the frame the card or panel opens below it and the map's edge cuts it. Each
  SDK publishes the frame's extent so a host keeps its own interface clear of it. The organization
  read a host reads is in one of five states, waiting, answered with its `white_label`, failed,
  timed out and no key. The readout reads a point of interest's OpenMapTiles `subclass`, else
  `class`, and `name`; a zone's `name`, `description`, `level`, `start_at` and `end_at`, the times
  JSON numbers of seconds truncated to the whole second and a string read as none; and the band from
  the classic overlay's own features. §7: a failed search branch's line reads `search.error` and
  never the API's own message.
- `sdk/elements/watermark.svg`, the Mountaya watermark, as the contract's own source: the mark the
  hosted embed draws, less the link it held and an attribute no SVG reader knows, its drop shadow
  kept.
  `artwork.yaml` names it as the source of the drawing `watermark`, which
  `scripts/build-sdk-elements.mjs` reads into `glyphs.json`'s `artwork` as path data and plain
  numbers: its box, `opacity`, the group's 0.9, `shadow`, `dx`, `dy`, `blur`, the Gaussian's
  standard deviation, and a colour, and each shape's `fill`, a colour or a `linear` gradient,
  `from`, `to` and `stops`. The script refuses an element, an attribute or a filter it does not
  read rather than dropping it, and `npm run check` holds the table to the file, so no SDK needs an
  SVG renderer.
- `layout` in `sdk/elements/tokens.json`, plain numbers that read alike in both schemes:
  `panel-width`, 340; `panel-narrow-map-width`, 576; `panel-picture-height`, 52, and
  `panel-picture-height-narrow`, 40; `panel-layer-card-width`, 98, `panel-layer-card-height`, 77,
  and `panel-layer-card-columns`, 3; `panel-preference-card-width`, 152,
  `panel-preference-card-height`, 57, and `panel-preference-card-columns`, 2;
  `panel-narrow-bottom-inset`, 16; `readout-width`, 288;
  `watermark-width`, 180; and `watermark-inset`, -4. `check:sdk` holds each to a number, a count of
  columns to a whole number above 0.
- Words in `sdk/elements/words.json`, in English and in French: `watermark.label`, "Visit Mountaya"
  and "Découvrir Mountaya", the hosted embed's own; and the readout's, the studio's wording:
  `readout.altitude`, `readout.slope`, `readout.aspect` and `readout.aspects`, the eight
  directions; `readout.coordinates`, `readout.copyCoordinates` and `readout.copied`;
  `readout.overlayRange`, which takes `{min}` and `{max}`, and `readout.overlayTime`, which takes
  `{moment}`; `readout.zone`, `readout.zoneLevels`, the four levels, and `readout.zoneWindowFrom`,
  `readout.zoneWindowRange` and `readout.zoneWindowUntil`, which take `{start}` and `{end}`; and
  `readout.zoomInForDetails`.

### Changed

- **Breaking.** `EmbeddedStudioSafetyRules.domains`: an empty list no longer allows every page.
  A browser request made with a publishable key from a page that is neither one of Mountaya's own
  nor listed is refused with a `403` `FORBIDDEN`, an empty list included, on the Map Studio, Tile
  and Data APIs, which now read the list as the hosted embed always did. Mountaya's own pages are
  its web application and, for the APIs alone, its documentation. A page naming the `null` origin
  (a sandboxed frame, a `data:` URL, a `file:` page) is refused whatever the list holds. A
  request naming no page, from a server, a command line or a native app, is unchanged. List each
  site that uses the keys, and `localhost` with the development server's port while building.
  `OrganizationCreateParams.website`, `postOrganization`, the introductions of `api.yaml` and
  `tiles.yaml` and the Data API's `403` say the same.
- `allowed-domains` (`LimitKey`, `EmbeddedStudioSafetyRules.domains`): an entry naming the
  loopback, `localhost`, a name under `.localhost`, an address in `127.0.0.0/8` or `[::1]`, with
  or without a port, is not counted toward the limit, so an organization lists its development
  server beside its site. The 100-entry bound still counts every entry.
- `patchOrganizationSettings`: on an organization covered by an agreement, whose
  `safety_rules.domains` Mountaya sets, the owners and admins add and remove its loopback entries
  themselves. Only a change to a counted entry, a site, is the `403` at `safety_rules.domains`,
  the sites compared as a set once normalized, loopback entries left out.
- **Breaking.** The registry's `version` is 20, and a report written against an earlier version
  reads as no report. `transport.errors.envelope`'s case `429-of-a-mint-names-its-limits` expects
  a `nextStep` that names the minting limit per client IP address, as the error ladder of
  `sdk/SPEC.md` words it, and the `transport.ratelimit.parse` fixture describes `address` as the
  bound on one client IP address.
- Descriptions only. The descriptions of the three APIs, `sdk/SPEC.md` and the fixtures'
  descriptions speak of a session token minted without `user_id`, of a `user_id` that matches no
  member or no user, and of a limit per client IP address, an IPv6 address counted by its `/64`
  prefix, in the same words on every surface. No fixture's expected value changes beyond the
  `transport.errors.envelope` case above, so the registry's `version` stays 20.
- **Breaking.** The registry's `version` is 19, and a report written against an earlier version
  reads as no report. `transport.errors.envelope` types every error's and every entry's `code` by
  one open vocabulary, the union of the Map Studio API's and the Tile API's `ErrorExtensionsCode`
  and the Data API's `ErrorCode`, which keeps a code no surface declares exactly as sent, answers
  `hasCode`, whether any entry carries a given code, adds three cases, and publishes the type and
  `hasCode`: `ErrorCode` and `MountayaApiError.hasCode` in TypeScript, `ApiErrorCode` and
  `ApiException.hasCode` in Dart and Kotlin, and `APIErrorCode` and `APIError.hasCode(_:)` in Swift,
  the native SDKs writing one name that cannot be taken for the Data API's own `ErrorCode`. The
  Swift column names `formatAltitudeRange(min:max:units:)` in place of
  `formatAltitudeRange(_:_:units:)` (`geo.format.altitude-range`) and `scopeOf(_:stating:)` in place
  of `scopeOf(_:_:)` (`geo.i18n.nested-scope`), since each takes two arguments of different roles. `geo.profile.unit-formatting` writes a `humidity`, whole in the percent pattern, and a
  `snowfall`, in centimeters, whole in the metric system and to one decimal in inches in the
  imperial, declares CLDR 48's `centimeter` and `inch` patterns and `centimetersPerInch`, adds
  eight cases, and publishes `formatHumidity` and `formatSnowfall` (`formatHumidity(_:units:)` and
  `formatSnowfall(_:units:)` in Swift). `geo.i18n.counted-words` hands a template its values by the
  names of its placeholders, each taken wherever a language's words put it, and adds five cases.
- `postOrganizationLookup` is in the `studio` group, `studio.organizations`, in place of
  `admin.organizations`, so `sdk/model.json` states it in the core unit and an application reads
  the organization an embed paints by with the client alone. `Organization`,
  `OrganizationSettings`, `OrganizationLookupParams`, `EmbeddedStudioTheme` and
  `EmbeddedStudioThemeColors` move to the core with it; every other operation on an organization
  stays the admin unit's.
- `modelDigest` is recorded in an SDK's printed code where that SDK prints from `sdk/model.json`,
  and in every SDK's conformance report: an SDK whose client is generated from the bundles, as
  TypeScript's is, records it in its report alone (`sdk/SPEC.md` §11, `sdk/README.md`).

- **Breaking.** The registry's `version` is 16, and a report written against version 15 reads as no
  report. The fixtures settle what Dart, Swift and Kotlin already answered alike where a fixture
  left a question open, and no rule answers otherwise. `transport.browser.secret-key` writes each
  case's expectation as every other fixture writes a refusal, `refused`, the class or null, in
  place of `error` and `throws`. `transport.data.selection` writes its field tree as arrays, each
  field its `name` and its `fields`, as `sdk/model.json` writes a `selection`, and names the
  `operation`, `directions`, and its `inputType`, `DirectionsInput!`, its expected documents print.
  `geo.camera.itinerary-route` writes its segments as REST answers them, `id`, `position` and
  `geojson`, a bare LineString where a segment holds one line and a GeometryCollection where it
  holds more, in place of `geometries`. `geo.profile.pace-clock` and `geo.longitude.wrap` name each
  case's `operation` (`format`, `parse`, `toClockNumber`, `fromClockNumber`; `wrap`, `pastRange`,
  `delta`) and `geo.camera.route-geometry` its `measure` (`length`, `cumulative`, `bearing`,
  `position`), each read off the case's name until now. `geo.camera.zoom-bounds` spells its Web
  Mercator limit `webMercatorMaxLatitude`, as `geo.camera.pixel-padding` and
  `geo.camera.normalize-bounding-box` do, and drops `maxBoundsMinPadDeg`, `maxBoundsPadFraction`,
  `tileZoomMax` and `tileZoomMin`, which no case read; `geo.camera.zoom-altitude` drops
  `cinematicEyeHeightMeters` and `geo.profile.totals` drops `minRangeSpanMeters`, which
  `geo.profile.window-clamp` declares as `minSpanMeters`. `geo.terrain.slope-aspect` writes
  `metersPerDegreeMeanSphere` as `111194.92664455873`, the digits `geo.corridor.meters-to-route`
  writes, π × 6,371,000 / 180, and both descriptions cite it. `geo.layers.order` writes
  `poiSourceLayers`, a set, as the array of its members in place of `{}`. The descriptions of
  `geo.profile.waypoint-summary`, `geo.search.filters` and `geo.layers.overlay-lookup` name the
  spelling their inputs are in: a place's `details` as `geo.data.itinerary-waypoints` answers them
  and every profile fixture writes them; a section as the Data API's search answer names its
  field; and the layers catalogue as `getTileLayers` answers it, written with the members the rule
  reads.
  No expected answer of any rule moves.
- The registry's `published` column for Swift spells an acronym whole, as Swift's own naming does:
  `APIError` in place of `ApiError` (`transport.errors.ladder`, `transport.errors.envelope`,
  `transport.errors.request-id`, `transport.ratelimit.parse`,
  `transport.idempotency.answer-unavailable`, `transport.idempotency.key-in-use` and
  `transport.conditional.if-match`), `isAPIError(_:)` in place of `isApiError(_:)`
  (`transport.errors.structural`) and `BaseURLs` in place of `BaseUrls` (`transport.base-urls`).
  Dart and Kotlin keep `ApiException` and `BaseUrls`.
- The registry's rule of `transport.webhooks.verify-signature`, and `sdk/SPEC.md` §3: a receiver
  judges a delivery's `t` by its clock, the machine's wall clock unless the caller states one as
  `now`, which
  `constructWebhookEvent` takes in every SDK.
- `sdk/SPEC.md` states as contract what every SDK already did, each of which an SDK wrote as a
  divergence. §1: a tile, a style and the TileJSON, sprite and glyph documents a map library asks
  for itself leave through its own loader, carrying the client's credential, its language and
  `X-Mountaya-Client` and nothing else of the transport: they wait for no first session token,
  are reported to no `onResponse` hook, carry no rate-limit state and are repeated on the map
  library's schedule. §1: an app build is one for a phone, a tablet, a watch, a headset or a TV, or
  a page a browser loads, and a desktop or server process may hold the secret key and verify
  webhooks. §3: an ecosystem whose word for a failure a caller handles is not `Error` writes its
  own suffix on every class, `Exception` in Kotlin and Dart. §15: a renderer's zoom window runs
  from its own floor to its ceiling, MapLibre Native's 0 to 25.5, which is no divergence. §10, with
  `sdk/README.md` and `sdk/hot-paths.yaml`: a hot-path budget test whose language's test names
  cannot hold `hot-path budget <id>:` is titled `hotPathBudget` and the id in UpperCamelCase.
  `sdk/PARITY.md` drops TypeScript's divergence about MapLibre's loader, which §1 now states.
- `sdk/SPEC.md` settles questions the SDKs answered alike. §1: an operation carries six facts, the
  sixth, `pendingInvitee`, deciding nothing locally. §7: which zone names the zone data holds is
  the data's, a name the tz database keeps for a renamed zone among them; an hour cycle a tag names,
  `-u-hc-`, is outside the contract, Swift and TypeScript reading it while Dart, and Kotlin on the
  JVM, pass it over; and no floor an SDK admits changes how an instant is written. §10: a case of
  the transport, geo and map layers names its question in its `input`, a refusal made before
  anything leaves the process is written `refused`, one value two fixtures declare is written with
  the same digits in both, and a set is written as an array. §12: a fixture's open that stays open
  writes the 15-second comment the API writes, except in `transport.events.stall`, which lists
  every delivery.
- `sdk/SPEC.md`, "The three layers, in every language", and the README's operation extensions: the
  TypeScript admin unit exports the class `MountayaAdmin`, constructed over the client, in place of
  the function `admin` they described.
- The README, `AGENTS.md` and this file's opening name every official SDK: each prints its client
  from these documents, TypeScript's from the bundles and Dart's, Swift's and Kotlin's from
  `sdk/model.json` and `sdk/elements/`, and records the tag it was printed from.
- **Breaking.** The registry's `version` is 15, and a report written against version 14 reads as no
  report. `geo.format.locale-services` writes a time of day, and a date with a time of day, as well
  as a date: a `dateTime` case names `dateLength`, `timeLength`, `short` or `medium`, or both, and
  the fixture gains eleven cases, a time on a 24-hour clock (`de-DE`, `13:00` in Auckland) and on a
  12-hour clock (`ko-KR`, `오후 1:00`), in Devanagari digits (`ne-NP`, `०५:४५` in Kathmandu), on the
  wall clock of New York the evening before (`20:00`), at the medium length (`ja-JP`, `9:00:00` in
  Tokyo), a date with a time placed in that zone (`zh-CN`, `2026年3月13日 20:00`), on a 12-hour clock
  (`ko-KR`, `2026. 3. 14. 오후 1:00`), joined as a date of its length is (`fr-FR`,
  `14/03/2026 05:45:00`) and with the locale's own separator (`de-DE`, `13.03.2026, 20:00`), and in
  the Gregorian calendar (`th-TH-u-ca-buddhist`), and no time in a
  zone the zone data lacks. No other expected value moves. Its published names are
  `formatDateTime`, `DateLength` and `TimeLength` in Dart and Kotlin, and
  `formatDateTime(_:locale:timeZone:dateLength:timeLength:)`, `DateLength` and `TimeLength` in
  Swift, in place of `formatDate` and `formatDate(_:locale:timeZone:length:)`: the formatter writes
  a time of day alone, which a name of a date would hide, and `dateTime` is the word the fixture's
  `kind` and TypeScript's `dateTimeFormat` already use. TypeScript's stay `formatNumber` and
  `dateTimeFormat`, whose `timeStyle` writes the time.
- `sdk/SPEC.md` §7: an instant is written as a date, a time of day or both, a time of day at one of
  two lengths, short, its hour and minute, and medium, its second too, in the locale's own style and
  hour cycle, whatever clock the device is set to, and naming no zone, and a date with a time joined
  as the locale joins a date of that length and a time; an hour cycle a tag names of its own,
  `-u-hc-`, is outside the contract.
- `sdk/trail.yaml` is version 2: `trail.progress` shows the arrival as its time of day alone, short,
  and `trail.profile` writes each cut-off as its date, medium, and its time of day, short, both by
  `formatDateTime` in the device's time zone.
- **Breaking.** The registry's `version` is 14, and a report written against version 13 reads as no
  report. A layers picker lists the sections of the map studio's layers panel, in its order: the
  terrains as picture cards, the enrichments as switches with the points of interest left out, the
  classic overlays as picture cards one category at a time behind a category switch, opening on the
  reader's pick, else the category holding the selected overlay, else the first, and the time where
  the host offers it. Every expected value of `geo.layers.picker-rows` moves, each section stating
  its `category` and the overlays their `categories`, its case of a press on an enrichment presses
  the hillshade, the points of interest being no row, and the fixture reads `picked` and `time`.
  `studio.map.overlay-instant` is removed, below, and `geo.i18n.counted-words` gains eight cases, of
  the time's counted words; no other expected value moves.
- `sdk/SPEC.md` §8: a studio's time is its layers selection's instant, which its slider and
  `studio.overlay.timestamp.set` pin, read on the studio's clock seam, which it hands the elements;
  its tiles and its hillshade's light show the moment `geo.layers.overlay-instant` answers.
- **Breaking.** The registry's `version` is 13, and a report written against version 12 reads as no
  report. Expected values move in `transport.dates.reviver`, eight of whose cases state whether the
  answer `decodes`: the six whose declared field holds no timestamp fail the decode, and a null and
  a timestamp in an open object decode; and in `map.style.attribution`, whose credits compare as a
  set. `transport.session.refresh` waits a failed mint as it waits a spent token,
  `transport.timeout.budget` refuses a budget of zero or less beside the numbers it answers, and
  `map.events.access-refused`'s case of a Tile API at a path of the page's own origin names that
  origin, `pageOrigin`. `geo.navigation.instruction-keys` declares two keys more, `waypoint` and
  `waypointPlain`, so a runner holding its SDK's keys to them fails every case until the SDK names
  both. Every other fixture named below gains cases, and no other expected value moves.
- The transport's fixtures gain cases: `transport.data.selection` six, of a whole subtree selected
  and of selections refused, `transport.dates.reviver` eleven, of RFC 3339's grammar at its edges,
  `transport.errors.retry-after` eight, of the three HTTP-date formats, `transport.retry.backoff`
  five, a wait an HTTP date names played through the transport's own loop (`retryAfter`,
  `answeredAtMs`) and a fractional draw, `transport.credentials` twelve and
  `transport.browser.cookie-mode` two, of parts that make no credential and of a share token's reads
  under cookies (`read`), `transport.data.apq-refusal` six, naming the answer to an attempt that
  sent its document (`registration`), `transport.ratelimit.parse` five, `transport.timeout.budget`
  four, two refused, `transport.webhooks.verify-signature` twelve, of the header's grammar, a
  tolerance below zero and an event type the build does not know (`known`),
  `transport.response.envelope` and `transport.events.framing` one each and
  `transport.session.refresh` eight, a run of mints (`mints`) and the waits between them
  (`waitsMs`), the token a failed refresh keeps (`keepsToken`), a mint the application cancels with
  a reason of its own ending the run (`mintedAgain`), and a timeout minted again after the floor.
- The navigation fixtures gain cases: `geo.navigation.steps` ten, two of them a surface's `waypoint`
  read as `unknown`, `geo.navigation.stepless-route` two, `geo.navigation.progress` seven,
  `geo.navigation.off-route` one, `geo.navigation.engine-walk` five, an engine's script naming
  `failures` to read each state's `failure`, playing the step `stop`, and expecting a refused
  position's state `refused`, `geo.navigation.instruction-keys` two, of a `waypoint` with its name
  and with none, and `geo.navigation.prompts` one, a `waypoint` announced once from the step that
  leads to it.
- The geo tables gain cases: `geo.boundaries.select` five, `geo.camera.bounds-of` one,
  `geo.camera.itinerary-route` one, `geo.camera.max-bounds-refusal` one,
  `geo.camera.normalize-bounding-box` one, `geo.camera.pixel-padding` one,
  `geo.camera.route-geometry` two, `geo.camera.zoom-bounds` one, `geo.corridor.distance-to-segment`
  two, `geo.corridor.meters-to-route` two, `geo.data.itinerary-cache` five,
  `geo.data.itinerary-resource` two, `geo.data.itinerary-waypoints` three,
  `geo.data.road-access-kinds` three, `geo.data.road-access-stretches` five,
  `geo.format.altitude-range` eight, `geo.format.lnglat` five, `geo.format.locale-services` one,
  `geo.geodesy.haversine` two, `geo.i18n.bundle-resolution` two, `geo.i18n.localized-name` one,
  `geo.icons.resolution` six, `geo.layers.matrix-width` two, `geo.layers.poi-category` one,
  `geo.profile.amenity-filter` one, `geo.profile.characteristics` one, `geo.profile.distance-ticks`
  one, `geo.profile.elevation-series` one, `geo.profile.info-bands` two,
  `geo.profile.resolve-waypoints` two, `geo.profile.slope-ramp` one, `geo.profile.totals` three,
  `geo.profile.unit-formatting` one, `geo.profile.waypoint-summary` two, `geo.profile.web-address`
  seven, `geo.search.rows` three, `geo.style.itinerary-stroke` five, `geo.style.label-language`
  four, `geo.style.map-paint` one and `geo.style.segment-colors` five. `geo.style.segment-colors`
  hands a batch a `palette` of the caller's own, `geo.icons.resolution` leaves a sprite's colour or
  icon out to read its default, and `geo.data.itinerary-resource` names the segment and the
  waypoints it is `answered` with.
- The controls', the search's and the map's fixtures gain cases: `geo.i18n.counted-words` two,
  `geo.units.preference-choices` one, `geo.layers.poi-rows` one, `geo.layers.selection-outcome` two,
  `geo.search.live-round` two, `geo.camera.fit` two, `map.analysis.slots` three,
  `map.basemap.replay` two, `map.camera.locate` three, `map.edit.snap` eight, `map.engine.patch`
  four, `map.events.access-refused` seven, `map.events.access-standing` two,
  `map.icons.marker-sprite` one, `map.query.feature-shape` two, `map.query.layers` two and
  `map.style.attribution` four. `geo.i18n.counted-words` names the `forms` a host states;
  `geo.search.live-round` builds a search with a failure `handler` and reports a branch's `code`;
  `map.engine.patch` patches members `spelled` as JSON text and expects whether it `changed` what
  the map `holds`; `map.events.access-refused` names the `credential` a failure was sent under and
  whether it came `again`; `map.events.access-standing` plays the step `givenBack` and
  `map.basemap.replay` the step `addByHand`; `map.analysis.slots` names each result's `id`;
  `map.style.attribution` reads a source's `tileJson`; and `transport.base-urls` expects a base URL
  with no scheme `refused`.
- The registry's rules of `transport.dates.reviver`, `transport.session.refresh` and
  `transport.timeout.budget` state what moved.
- A request body that names a field twice (the last one was kept) or holds text that is not
  valid UTF-8, a lone surrogate escape included (it was replaced with U+FFFD), is a `400` where it
  was accepted: on the Map Studio API, and on the Data API as `400 BAD_REQUEST`. The Map Studio
  API's `info.description` now also states that a field's name is matched exactly, which its
  validation already held. Nothing a request written from the contract sends changes.
- **Breaking.** The registry's `version` is 12, and a report written against version 11 reads as no
  report. Expected values move in `transport.credentials`, whose every projection of a client that
  names no language carries `Accept-Language: *`, in `transport.errors.envelope`, whose every case
  names the `nextStep` its error's message carries, and in `transport.events.terminal`, whose every
  case names what the reader was `handed`. Inputs move in `geo.profile.unit-formatting`, whose every
  case names its `measure`, and in `geo.format.locale-services`, whose date cases name a
  `dateLength` in place of ECMA-402's options and may name a `timeZone`; its dates are Gregorian.
  `transport.errors.structural` reads its values as values of a type the SDK did not make, five of
  its cases renamed. Every other fixture named below gains cases, and no other expected value moves.
- The transport's fixtures gain cases. `transport.response.envelope`: seven decoded through the
  `operation` they name and expecting what the answer `reads`, a member the contract does not
  declare, a value of a closed set and an object of a union the build does not know, a web address
  with no scheme and one an address type would rewrite, each read as sent, and a web address a
  caller builds with no scheme refused while one with a scheme is sent. `transport.errors.ladder`:
  `200-whose-body-does-not-decode` and its Data API twin, whose answers carry a `body`.
  `transport.webhooks.verify-signature`: `a-delivery-that-verifies-and-holds-no-envelope`.
  `transport.events.terminal`: a `reconnect` handed to no reader, on each stream.
  `transport.events.reconnect`: a record passed over is a frame, a snapshot sent again is progress,
  the reader's own join between the snapshots is none, and the user the session token names is read
  before the one the reader is told, its frames stating the `data` of an event no reader knows and a
  case naming `tokenUserId` and `toldUserId`. `transport.session.observable`: the asks `late` and
  `behind`. `transport.session.refresh`: a mint that ends in a failure, a timeout or a cancellation
  (`mintEndsWith`), expecting whether it is `mintedAgain`. `transport.errors.idempotency-key`: an
  error raised before the first attempt, its `failure` naming `before`.
  `transport.errors.retry-after`: two HTTP dates a fraction of a second off whole seconds.
  `transport.errors.envelope`: ten cases of the next steps, naming what the operation `declares` and
  when the answer arrived, `answeredAtMs`. `transport.credentials`: a share token that asks for
  cookies on a read and on a write, and three characters outside printable ASCII;
  `transport.idempotency.key` and `transport.conditional.if-match`: one each.
  `transport.data.apq-refusal`: the Data API's 422 and its next call, naming the answer's `status`.
- The geo tables gain cases. `geo.profile.unit-formatting`: one per language no case covered, and
  one outside the seven. `geo.format.locale-services`: a short date, a Thai date in the Gregorian
  calendar, a calendar the tag names, and a zone the data lacks. `geo.camera.zoom-altitude`:
  `an-altitude-whose-zoom-falls-below-the-floor`. `geo.profile.info-bands`: two slopes at no number,
  and 0 beside -0. `geo.search.query` and `geo.i18n.bundle-resolution`: a text in another spelling.
  `geo.style.label-relabel`: eleven cases of `let`, `literal`, `match`, `case`, the text operators,
  legacy `stops` functions and a format's options. `geo.layers.data-geojson`: a cell at no finite
  number, a solved cell out of the list, and a member left out.
- `geo.data.itinerary-waypoints` adds `web-addresses-are-kept-as-the-text-the-wire-sent` and
  `a-web-address-with-no-scheme-is-kept-as-sent`; `geo.profile.waypoint-card` adds
  `an-address-is-linked-as-written-and-never-as-rewritten`; `geo.style.theme-tokens` adds
  `the-focus-ring-under-the-dark-scheme` and
  `a-consumers-accent-leaves-the-focus-ring-as-the-table-states-it`; `map.search.result-highlight`
  adds `a-point-of-interest-of-no-category-is-pinned-as-a-place`.
- `map.engine.patch` adds the case `a-patch-of-a-layer-the-map-does-not-draw-is-refused`, whose
  input states `drawn` false and which expects `refused` `not-found`; `map.edit.snap`'s description
  names the renderer's own projection and the logical pixel.
- `geo.i18n.counted-words` adds `english-takes-the-other-form-below-zero`,
  `french-takes-the-other-form-below-zero` and
  `a-template-fills-its-first-placeholder-whatever-it-is-named`, whose input states `template`.
- `geo.layers.selection-outcome` adds `a-catalogue-that-lands-ends-the-refusal-standing` and
  `a-failed-read-is-reported-and-the-same-map-handed-again-reads-again`, whose script fails a read
  with the step `fail`; `geo.controls.geolocate-state` adds
  `a-read-answering-unknown-says-nothing-is-blocked`.
- `geo.search.section-order` adds
  `a-branch-listed-twice-is-asked-once-in-the-place-it-is-first-listed`; `geo.search.live-round`
  adds `a-round-abandoned-before-its-requests-leave-sends-nothing`, played with the step `together`;
  `geo.search.pick` adds `a-point-of-interest-of-no-category-is-flown-to-and-marked-with-none`;
  `geo.search.typing-pause` adds `a-pause-below-zero-is-refused`, which expects `refused`.
- `map.events.access-refused` adds five cases of a renderer's failure naming the credential its
  request left with, `sentUnder`: a 401 and a 403 under a credential the client no longer sends,
  told to nobody; a 401 under the credential it sends, told; and a 402 and a 404 under one it no
  longer sends, told as they are. `map.events.access-standing` adds two cases whose `refused` step
  names its `status` and `sentUnder`: such a refusal never stands, and keeps nothing standing.
- `map.slots.latest-request` adds
  `a-withdrawable-request-answered-behind-another-draws-once-that-one-is-withdrawn`;
  `map.layers.keys` adds `the-empty-key-names-no-concept`; `map.layers.manifest` adds
  `a-closed-map-answers-the-catalogue-it-held` and
  `a-closed-map-holding-no-catalogue-refuses-a-load`, played with the step `close`, a load a closed
  map refuses reading `closed`.
- `geo.profile.segment-rows` adds `a-jump-where-two-legs-meet-is-climbed-on-the-leg-after-it` and
  `geo.profile.waypoint-rows` adds `a-drop-where-two-lines-meet-is-lost-on-the-row-after-it`;
  `geo.format.altitude-range` adds `french-bounds-that-round-to-one-figure-read-approximately`;
  `geo.profile.waypoint-property-value` adds `a-duration-in-french` and the cases of ECMAScript's
  `Number` grammar `a-number-is-read-past-the-white-space-ecmascript-trims`,
  `an-empty-number-reads-as-zero`, `a-signed-infinity-is-no-finite-number`,
  `a-hexadecimal-integer-is-a-number`, `an-octal-integer-is-a-number`,
  `a-binary-integer-is-a-number`, `a-signed-hexadecimal-integer-is-no-number`,
  `a-trailing-d-is-no-number`, `a-trailing-f-is-no-number`, `a-hexadecimal-float-is-no-number`,
  `nan-is-no-number` and `a-next-line-is-no-white-space`; `geo.profile.amenity-filter` adds
  `an-accented-name-sorts-as-its-language-collates-it`.
- `geo.camera.zoom-altitude`: its constant `cinematicEyeHeightMeters` is 260, the height the
  cinematic camera preset flies at, in place of 300, which no implementation flew at. No case reads
  it, and no SDK but the one whose preset it is declares it.
- The registry's rules of `transport.retry.interruptible`, `map.engine.patch`,
  `geo.i18n.counted-words`, `geo.layers.selection-outcome`, `geo.search.section-order`,
  `geo.search.live-round`, `geo.search.typing-pause`, `map.layers.keys`, `map.layers.manifest` and
  `geo.profile.waypoint-property-value` state what their new cases prove.

- **Breaking.** `geo.format.locale-services`: the cases `bengali-digits` and
  `a-date-carries-the-locales-digits-too` are replaced by `devanagari-digits`, expecting `१,५३१`
  for 1531, and `a-date-carries-the-locales-digits-and-order`, expecting `२०२६ मार्च १४` for
  2026-03-14, both in Nepali as written in Nepal (`ne-NP`), a locale whose default numbering
  system is not Latin either. Each string is one the locale data of every platform writes alike,
  where some platforms' data write Bengali in Latin digits and put a comma before the year of an
  Egyptian Arabic date, which would prove that data rather than the rule; the fixture's
  description says so. The registry is version 10, so a conformance report written against
  version 9 reads as no report.
- `transport.events.reconnect` proves the parts of its rule no case held. Its `opens` tables name
  `rate-limited`, an open answered 429, and `unavailable`, one answered 503, each naming
  `retryAfterHeader` in its `Retry-After` or naming none; `constants.retryAfterJitterMs` is the
  draw above a named wait; each stream's schedule states `maxUnavailableMs`, the time an agent
  run's opens answered 503 are held to, and null on a collaboration feed; a `presence.join` frame
  names its member in `userId`, and a case names in `userId` the user the reader reads the stream
  as, null where it can name none. It adds the cases
  `agent-a-429-naming-its-wait-is-waited-out-with-the-draw-above-it`,
  `agent-a-503-naming-its-wait-is-waited-out-with-the-draw-above-it`,
  `agent-opens-answered-429-are-counted-among-the-reopens`,
  `agent-opens-answered-503-are-not-counted-and-still-double-the-ceiling`,
  `agent-an-open-answered-503-past-two-minutes-from-the-first-stops-the-reader`,
  `agent-a-drop-between-opens-answered-503-does-not-restart-the-two-minutes`,
  `agent-drops-past-the-two-minutes-are-counted-among-the-reopens`,
  `agent-progress-starts-the-two-minutes-and-the-count-again`,
  `collaboration-a-429-naming-its-wait-is-waited-out-with-the-draw-above-it`,
  `collaboration-a-503-naming-its-wait-is-waited-out-with-the-draw-above-it`,
  `collaboration-opens-answered-503-never-stop-the-reader`,
  `collaboration-the-readers-own-join-is-not-progress`,
  `collaboration-another-members-join-is-progress` and
  `collaboration-a-reader-that-cannot-name-its-user-reads-its-own-join-as-progress`, under
  registry version 10. `sdk/SPEC.md` §12 states that the reader's own member is the user it reads
  the stream as, which its session token names or which it is told as it opens the stream, and
  that a reader that can name neither reads every `presence.join` as progress.
- `transport.events.reconnect`: a `Retry-After` naming 0 seconds on a stream's open is a wait it
  names, so the reopen waits the draw of §2 alone, never the schedule's ceiling. The `opens` tables
  name `rate-limited-for-0-seconds`, and the cases
  `agent-a-429-naming-a-wait-of-0-seconds-waits-the-draw-alone` and
  `collaboration-a-429-naming-a-wait-of-0-seconds-waits-the-draw-alone` are added.
- `sdk/SPEC.md` §12: the reopen that follows a close on a `reconnect` event restarts the two
  minutes an agent run's opens answered 503 are held to, as progress does.
  `transport.events.reconnect` adds the case
  `agent-a-reconnect-starts-the-two-minutes-and-the-count-again`, and its description says so.
- `sdk/SPEC.md` §3: `WebhookSignatureError`, the refusal of `transport.webhooks.verify-signature`,
  is a row of the error ladder and a member of the family the first of the two predicates
  recognises. A receiver's verification of a webhook delivery raises it and no answer of the API
  does, so the predicate of an error the API answered never recognises it.
  `transport.errors.structural` adds the case
  `webhook-signature-error-from-another-copy-is-no-api-error`, and its description says so.
- Descriptions only. `transport.events.open-errors`: the fixture's description says an agent run's
  stream ends on a 502 because the stream declares none, so one comes from a proxy in front of the
  API, and that a run its provider's rate limit already ended is answered 409, which ends the stream
  as every 4xx but a 429 does, in place of naming the 502 as that run's answer. No expected value
  changes.
- Descriptions only. `sdk/README.md` documents two keys of `sdk/model.json`: `tasks` on an
  operation, the tasks a write runs by name, absent on a read and on `postOrganizationLookup`, and
  `webhooks` on a surface, one entry per public event type with its `type`, `envelope`, `object`,
  `previousAttributes`, `summary` and `description`.
- Descriptions only. `README.md`, `CONTRIBUTING.md`, `AGENTS.md` and `sdk/README.md` describe
  `sdk/elements/`, its built `glyphs.json` beside `sdk/model.json`, and the `lucide-static`
  devDependency `npm ci` installs; `sdk/README.md` states that a family of capabilities lands when
  its work starts and moves the registry `version` once for the expected values it changes.
- **Breaking.** The registry's `version` is 11. `geo.icons.glyph-parse` keeps a `stroke` as
  `currentColor` or `none`, a line's cap and join as SVG's keywords and a miter limit as a plain
  number of at least 1, and never a stroke's width; its fixture states the allowed tags and
  attributes as constants and gains cases for them, for a repeated attribute, for white space
  around `=` and for a namespaced tag. `geo.icons.resolution`'s fixture gains cases for an
  activity's marker and a restricted stretch's glyph, and `geo.layers.data-geojson`'s for a place,
  a point of interest or a matrix location that names no place, a choice naming no candidate, a
  band past the ramp's last stop, a grid of one pair and a metric it does not know. A report
  written against version 10 reads as no report.
- `sdk/elements/words.json`: `tooltips.geolocate.deniedDescription` says to allow location "in
  your settings", in English and French, since a native device's settings are not a browser's.
- Descriptions only. `sdk/SPEC.md` states what the SDKs already do where it was silent. §1: an app
  binary is a client distribution, as a browser bundle and a React Native application are, so
  neither a secret key nor a webhook endpoint's signing secret reaches one, and an app build leaves
  the secret-key credential and webhook verification out or refuses them; a renderer's own request
  whose session token is refused at its read never leaves the process, and a map whose library takes
  headers as values between requests refuses a client whose session token is a function, an SDK
  forced to such a hook stating it among its divergences. §3: `Error` and `Errors` are envelopes,
  which no printer reading `sdk/model.json` prints, and each SDK reads an error body through an
  envelope of its own; the components keep their names. §7: the search fold reads Unicode's
  character data from its host or from tables of an SDK's own, whatever their version, and
  `geo.search.highlight` writes a case only where every Unicode version an SDK's platform floor may
  meet reads alike. §10: a typed SDK refuses by its types a value its types cannot hold. §12: the
  two minutes an agent run's opens answered 503 are held to are measured on the client's own clock,
  and a failure a reader opens the stream again after is reported to no one. §15: a renderer that
  names no source for a refused answer reports the refusal without one. The fixture descriptions say
  so of `geo.corridor.distance-to-segment`, which answers in the unit its coordinates are written
  in, degrees in its cases and never meters, of `transport.events.open-errors` and
  `transport.events.stall`, and of `transport.retry.interruptible`, phrased as cancellation, as its
  registry rule is. No case and no expected value changes, so the registry's `version` stays 11.

### Removed

- `studio.map.overlay-instant` and `sdk/fixtures/studio/map-overlay-instant.json`: the rule is the
  geo layer's, `geo.layers.overlay-instant`, whose fixture holds its twelve cases as they stood and
  two more, so every SDK implements it and a studio reads it there.

## [v0.8.0] - 2026-11-18

### Added

- Webhook events: every change Mountaya keeps in an organization is recorded as a webhook event,
  and the bundle's top-level `webhooks` carries one entry per public type, 78 of them, each a
  `POST` of the event with its headers, its payload and an example. Every payload is the envelope
  `WebhookEvent` (`id`, `object`, `type`, `api_version`, `created_at`, `organization_id`, `task`,
  `related_object`, `data` with `object` and `previous_attributes`, `request` and `actor`), with
  `WebhookEventData`, `WebhookEventRelatedObject`, `WebhookEventRequest` and `WebhookEventActor`.
  `data.object` is `WebhookEventObject`, a union discriminated by `object` of one lean object per
  kind: `OrganizationEventObject`, `OrganizationMemberEventObject`,
  `OrganizationInvitationEventObject`, `CollectionEventObject`, `CollectionItineraryEventObject`,
  `CollectionZoneEventObject`, `CollectionShareLinkEventObject`, `ItineraryEventObject`,
  `ItinerarySegmentEventObject`, `ItinerarySegmentGroupEventObject`,
  `ItineraryWaypointEventObject`, `ItineraryShareLinkEventObject`, `ZoneEventObject`,
  `PublishableKeyEventObject`, `SecretKeyEventObject`, `AiProviderConfigEventObject`,
  `OrganizationSettingsEventObject`, `OrganizationEntitlementsEventObject`,
  `OrganizationSubscriptionEventObject`, `InvoiceEventObject`, `PaymentMethodEventObject`,
  `BillingInfoEventObject` and `WebhookEndpointEventObject`. A lean object carries identifiers and
  bounded figures, a `version` where the resource has one, and never geometry, a file or a
  credential: a share link carries no token, a key only its `suffix`, the AI provider
  configuration only its `credential_hint`, an endpoint neither its secret nor its URL, only the
  URL's `host`, since a receiver's URL is often a credential of its own. `BillingInfoEventObject`
  names the parts of the billing information a change wrote (`fields`, `BillingInfoField`).
  A delete is a resource's last version change: `itinerary.deleted`, `collection.deleted`,
  `zone.deleted` and `organization.ai_provider_config.deleted` carry a `version` past the last
  the resource held, so a receiver that applies an event only when its `version` is newer applies
  the delete too, and never an event that arrives after it. `zone.updated` reports a former
  `mode`. The actor of `organization.invitation.declined` is the person invited, a `user` with
  no `user_id`: an organization is not told which account answers an invitation it made to an
  address. `credential_hint` is empty for a credential shorter than 12 characters, on the read
  of the AI provider configuration as on its events. A request naming only the values a
  publishable key, a secret key, a collection, an organization's name or the AI provider
  configuration already holds writes nothing, moves no `etag` and records no event; the tasks
  whose every accepted change is recorded (an itinerary, its segments, segment groups and
  waypoints, a zone, an organization's settings) say so in their `when`.
  `organization.webhook_endpoint.recovered` reports an endpoint reported failing that succeeded
  again.
- `WebhookEventType`, the public types, its members dotted and snake_case, with
  `WebhookEventActorType`; `ItineraryOrigin` and `OrganizationMemberDeletionReason`, the
  `origin` of `itinerary.created` and the `reason` of `organization.member.deleted`.
- `x-task` on every write but `postOrganizationLookup`: the task it runs, or the tasks where the
  request decides, as `postItinerarySegment` names `itinerary.segment.create` and
  `itinerary.segment.insert`. `openapi/api/tasks.yaml` defines each of the 88 tasks once: its
  summary, its triggers, an operation of this surface, a change made in Mountaya's web
  application, Mountaya's staff, a schedule or the payment provider's report, and each event type
  it records, with when.
- `getOrganizationWebhookEndpoints`, `postOrganizationWebhookEndpoint`,
  `getOrganizationWebhookEndpoint`, `patchOrganizationWebhookEndpoint` and
  `deleteOrganizationWebhookEndpoint`, on `/v1/organizations/{organization_id}/webhook-endpoints`,
  under `admin.webhooks`: `WebhookEndpoint`, which carries an `etag` its health never moves and a
  `created_by` null once its creator's account is deleted, `WebhookEndpointWithSecret`,
  the create's answer and the one that carries the `whsk_` secret, `WebhookEndpointCreateParams`
  and `WebhookEndpointUpdateParams`, with `WebhookEndpointStatus` and
  `WebhookEndpointDisabledReason`. An organization holds 2 unless its agreement says otherwise, 6
  at most: one more is a `429` coded `LIMIT_REACHED` at the new `LimitKey` member
  `webhook-endpoints`. The three writes are limited together to 30 a minute per user and 300 per
  organization, a `429` carrying `Retry-After` past either.
- `getOrganizationWebhookEvents` and `getOrganizationWebhookEvent`, on
  `/v1/organizations/{organization_id}/webhook-events`: every public event of the last 13 months,
  filtered by `type`, `family`, `related_object_id`, `request_id`, `actor_type`,
  `actor_user_id`, `delivery_outcome`, `start_at` and `end_at`; the read answers
  `WebhookEventWithDeliveries`, whose `delivery_count` is how many deliveries were made of the
  event and whose `deliveries` carries them all up to 100, the 100 most recently started past
  that.
- `getOrganizationWebhookDeliveries`, `postOrganizationWebhookDelivery` and
  `getOrganizationWebhookDelivery`, on `/v1/organizations/{organization_id}/webhook-deliveries`:
  every delivery, to an endpoint or as a notification email (`WebhookDeliveryRecipient`, never the
  content), filtered by `webhook_endpoint_id`, which an endpoint deleted since still narrows to,
  `event_id`, `destination`, `outcome`, `failure_class`, `failure_kind`, `event_type`,
  `trigger_id`, and `start_at` and `end_at`, the range a delivery started in; the read answers
  `WebhookDeliveryWithAttempts`. The create answers `202` with a `WebhookDeliveryTrigger` and
  takes `WebhookDeliveryCreateParams`: a resend (`event_id`), a test (`test`,
  `WebhookDeliveryTestParams`) or a redelivery (`since`), 30 days back at most and never from an
  instant still to come, limited to 30 a
  minute per user and 300 per organization, a redelivery to 10 an hour per user and 30 per
  organization besides. One redelivery runs at a time for an endpoint: another asked meanwhile is
  a `409` coded `REDELIVERY_IN_PROGRESS`, its metadata the `WebhookDeliveryTrigger` running. A
  member recipient is named by their account, its `email` the address the account holds when
  read, answered only while that account is still a member of the organization. With `WebhookDelivery`, `WebhookDeliveryAttempt`,
  `WebhookDestinationKind`, `WebhookDeliveryOutcome`, `WebhookAttemptOutcome`,
  `WebhookFailureKind`, `WebhookFailureClass` and `WebhookDeliveryTriggerKind`.
- `getOrganizationWebhookHealth`, on `/v1/organizations/{organization_id}/webhook-health`: the
  reliability of the organization's webhooks or of one endpoint, over a `window` (`24h`, `7d`,
  `30d`) or a range, as `WebhookHealth` with `WebhookHealthFigures`, `WebhookHealthPoint`,
  `WebhookHealthFailure`, `WebhookHealthDestination`, `WebhookHealthWindow` and
  `WebhookHealthGranularity`. Mountaya's service availability is reported apart from each
  endpoint's success rates.
- `REDELIVERY_IN_PROGRESS` and `SECRET_ROTATION_IN_OVERLAP` in the error vocabulary, each
  refining the `409` of a webhook endpoint's redelivery asked while another runs, and of its
  signing secret's rotation asked while the secret an earlier rotation replaced still signs.
- `getWebhookEventTypes`, on `/v1/webhook-event-types`: the public types with their families, as
  `WebhookEventCatalogEntry`.
- `getMyOrganizationNotificationPreferences` and `patchMyOrganizationNotificationPreferences`, on
  `/v1/me/organizations/{organization_id}/notification-preferences`: which notification emails the
  acting user receives about the organization, as `NotificationPreferences` and
  `NotificationPreference`, set with `NotificationPreferencesUpdateParams` and
  `NotificationPreferenceUpdate`, the notifications being `NotificationType`. The security
  notifications are locked, and naming one is a `400`.
- `MountayaSignatureHeader`, `MountayaEventIdHeader`, `MountayaEventTypeHeader` and
  `MountayaDeliveryAttemptHeader`, the headers of a delivery, and
  `openapi/api/webhooks/signature-vectors.json`, the test vectors of `Mountaya-Signature`.
- The Map Studio introduction's Webhooks section, and the tags `Webhooks` and `Webhook Events`.
- `sdk/model.json`: `tasks` on every operation that writes, and `webhooks` on the Map Studio
  surface, one entry per event type naming its envelope, its object and its previous attributes.
- `npm run check:events`, in `verify`: the writes, the tasks and the webhook events name each
  other in both directions, every payload is the envelope with a lean object that reaches no
  geometry and no credential and bounds every string, and every signature vector is recomputed
  and found, as it is, in the SDK fixture `sdk/fixtures/transport/webhook-signature.json`.
  `check:examples` reads the examples of `webhooks` as well.
- `transport.webhooks.verify-signature`: a webhook delivery read as its event only once a `v1` of
  its `Mountaya-Signature` matches the HMAC-SHA256 of `<t>.<body>` under the endpoint's whole
  secret, compared in constant time, and its `t` is within the receiver's tolerance either way,
  300 seconds by default, a missing header, a malformed one, a signature no `v1` matches and a
  timestamp outside the tolerance each refused by its reason, in that order. Its fixture,
  `sdk/fixtures/transport/webhook-signature.json`, holds the cases of the signature vectors under
  their names, beside those of the header, the order and the tolerance.
- `geo.navigation.steps`: a route's turn-by-turn steps, from the Data API's `DirectionsStep` or
  REST's `ItineraryDirectionsStep`, read into REST's kebab-case vocabulary, a list whose ranges do
  not tile the route's geometry refused whole.
- `geo.navigation.stepless-route`: a route with no steps followed as a departure over its whole
  geometry and an arrival on its last vertex.
- `geo.navigation.instruction-keys`: a step's instruction resolved to a copy key and its
  arguments, a `Plain` twin where no way is named and the `roundaboutExit` pair at a roundabout
  naming an exit.
- `geo.navigation.progress`: the distance and time left, to the next maneuver and to the arrival,
  from the traveller's foot on the route, never moving back.
- `geo.navigation.off-route`: off route past one threshold, 50 m from the route.
- `geo.navigation.status`: the closed set of navigation statuses and the status each event moves
  it to.
- `geo.navigation.route-request`: at most one route request in flight, the newest waiting in place
  of any other.
- `sdk/SPEC.md` §14, Navigation, states these rules.
- `Elevation.id`, required: the elevation raster's identifier in the layer catalog of
  `getTileLayers` and `getLayers`, the same across releases. A `terrain` figure of
  `getOrganizationUsageTiles` drawn from the raster is recorded under it.
- `getItinerariesTile` and `getZonesTile`: the optional `organization_id` (`OrganizationIdQuery`),
  the studio scope the tile is drawn in, read as the overlay routes read it. Under a publishable
  key or a share token it may name only the credential's own organization, any other being a
  `403` whether or not it exists, and it changes nothing. From Mountaya's web application it
  chooses which itineraries and zones are drawn: the person's own, which belong to no
  organization, when it is omitted, and those of an organization the person is a member of when
  it names one. Any other identifier is the new `404` both operations declare, so the parameter
  cannot be used to learn which organizations exist.
- `ItinerarySegment.road_access_info`, required and nullable: the stretches of the segment's line
  that follow a way carrying an access restriction, each a `RoadAccessInfo` (`from_index`,
  `to_index`, inclusive, and `values`, every `RoadAccessRestrictionType` tagged there). An empty
  array when the line was analysed and found none, null when it was never analysed. It is answered
  to every reader, terrain analysis entitlement or not. `RoadAccessRestrictionType` is the REST
  twin of the Data API enum of the same name.
- `getItinerariesTile`, `getItineraryTile` and `getCollectionTile`: the `itinerary_restrictions`
  source layer, from zoom 9, the zoom the itinerary tiles start drawing waypoints at, one line
  feature per restricted stretch of a segment, carrying
  `segment_id`, `itinerary_id` and `kind` (`forbidden`, `private`, `permit`, `service`,
  `local-access` or `restricted`). No specification declares a layer for it.
- `geo.data.road-access-kinds`: a stretch's access restrictions read as the most severe kind among
  them, permissive, agricultural and forestry naming none and an unknown value reading as
  restricted. `sdk/SPEC.md` §7 states it.
- `EmbeddedStudioDefaultProps.with_access_restrictions`, required: whether an embed draws the
  restricted stretches of an itinerary's route, as stripes and a warning icon per kind. An
  organization's default is `true`, and an embed overrides it with the same-named query parameter.
  No safety rule governs it.

### Changed

- **Breaking.** `patchOrganizationSettings`: an organization's allowed domains,
  `EmbeddedStudioSafetyRules.domains`, hold as many entries as its agreement allows, 1 unless it
  says otherwise, any number, none included, or no limit at all. A request that would leave more,
  and more than the list holds now, is a `429` coded `LIMIT_REACHED` at the new `LimitKey` member
  `allowed-domains`, with no `Retry-After`, and nothing is changed; the operation's `429` is
  `TooManyRequestsOrLimitReached`. A list holding more than a lowered limit is kept, and its
  entries may be edited or removed. The fixed bound of 30 entries is gone: `domains` declares
  `maxItems: 100`, a bound on any one list whatever the agreement allows. The descriptions of
  `EmbeddedStudioSafetyRules`, `LimitKey`, the Map Studio API's introduction and its error
  vocabulary, the Data API's `ErrorCode` and `sdk/SPEC.md` §2 say so.
- `ActivitySlug`, on REST and the Data API: the values are listed by foot first, then cycling
  (`road-cycling`, `gravel-bike`, `mountain-bike`), then winter sports, the order the activity
  catalog groups them in. No value is added, removed or renamed; a generated client lists them in
  this order.
- `geo.layers.order` ranks the `itinerary_restrictions` source layer at 55, between the itinerary
  lines and their direction indicator, with the case `itinerary_restrictions`.
  `geo.data.segment-groups` expects a collapsed group to carry `road_access_info`, its members'
  ranges moved on by the coordinates before them, null where no member states one, and adds the
  case `road-access-ranges-move-on-and-a-member-stating-none-is-left-out`. The registry is
  version 9, so a conformance report written against version 8 reads as no report.
- `getItinerariesTile` and `getZonesTile`, from Mountaya's web application: a request naming no
  `organization_id` draws the person's own itineraries and zones alone, where it drew those of
  every organization the person is a member of beside them. The `Cache-Control` of both says such
  an answer is `private`.
- `getTileLayers` and `getLayers`: when the request names an `organization_id`, the URL templates
  of the itinerary and zone layers carry it, as the overlays' do, so the tiles a map fetches from
  the catalog are drawn in the scope it was served for. The descriptions of
  `OrganizationIdQuery`, `Layers`, `TileSource` and the Tile API's introduction say so.
- Descriptions only. An organization's monthly allowances apply by default rather than only where
  its agreement sets one: 300,000 root fields a billing period on the Data API and 2,000,000 tiles
  on the Tile API, unless the agreement sets another figure or leaves the allowance unlimited. The
  per-minute limits are unchanged. The `"month"` entry of `RateLimit-Policy` and `RateLimit` is
  therefore sent unless an agreement leaves the allowance unlimited. The descriptions of
  `RateLimitPolicy`, `ShareToken`, the Tile API's introduction, the Data API's
  `TOO_MANY_REQUESTS` and introduction, the Map Studio API's introduction, `sdk/SPEC.md` §2 and the
  `transport.ratelimit-headers` fixture say so.
- **Breaking.** Every ceiling is refused with `429`, its entry still coded `LIMIT_REACHED` and its
  `extensions.metadata` still the `ResponseMetadataLimitReached` naming the `LimitKey`, `allowed`
  and `used`, and with no `Retry-After`, since no wait lifts a ceiling: `postItineraryPublication`
  at `published-itineraries`, `postZonePublication` at `published-zones` and
  `postOrganizationInvitation` at `seats`, each a `402` before, and `postOrganizationInvitation` at
  `pending-invitations` and `postItinerary`, `postItineraryImport`, `postItineraryPreview` and
  `postItineraryDuplicate` at `personal-itineraries`, each a `403` before. The `429` of those seven
  operations is the new response `TooManyRequestsOrLimitReached`, whose `Retry-After`, the new
  header `LimitReachedRetryAfter`, is not required: it is sent on a limit counted over a window and
  absent on a ceiling. Every other operation's `429` keeps the required `Retry-After`. A ceiling's
  refusal is not kept for its `Idempotency-Key`, as no `429` is, so the same request sent again
  with its key runs once a place is free, where the `402` or `403` was given again.
  `postOrganizationInvitation` declares no `402`, the `402` of `postItineraryPublication` and
  `postZonePublication` and the `403` of `postItinerary`, `postItineraryImport`,
  `postItineraryPreview`, `postItineraryDuplicate` and `postOrganizationInvitation` no longer carry
  `ResponseMetadataLimitReached`, and a `402` is only a product not held or the organization's
  billing. `LimitKey`, `ResponseMetadataLimitReached`, the error vocabulary's `LIMIT_REACHED`, the
  Data API's `ErrorCode` and the order of refusals say so.
- **Breaking.** `sdk/SPEC.md` §2, §3 and §8: a `429` coded `LIMIT_REACHED` is a `RateLimitError`
  carrying no `retryAfter`, never repeated, and `limit-reached` for the studio, which reads a `429`
  not so coded with a wait of a minute or less, or none, as `rate-limited`. `transport.errors.ladder`
  replaces its case `402-limit-reached` with `429-limit-reached`, expecting `RateLimitError`;
  `studio.tool-errors.thrown` replaces `a-ceiling-on-a-402` and `a-ceiling-on-a-403` with
  `a-ceiling-on-a-429-naming-no-wait`, expecting `limit-reached`; and
  `transport.retry.eligibility` adds `429-limit-reached-idempotent` and
  `429-limit-reached-keyed-write`, both expecting no repeat. The registry is version 7.
- `sdk/SPEC.md` §2 and §12, and the rule of `transport.events.reconnect`: the `503` a stream's
  open is answered while its events, or what the reader's access is checked against, cannot be
  reached for a moment carries `Retry-After`, and a reopen after a `429` or a `503` naming its
  wait waits that, on an agent run's stream and on a collaboration feed alike. An agent run's
  opens answered `503` are not counted among its six reopens without progress: they are held to
  two minutes from the first since the last progress, a different failure in between neither
  restarting nor counting toward that time, past which the reader stops and reports the `503`;
  progress resets both. On a collaboration editor stream the member's own `presence.join`, sent
  as their first stream opens, is no progress, so a stream that delivers its snapshots and that
  join and drops waits before it is opened again. The reason an agent run's stream ends on a
  `502` is that the stream declares none, in place of the rate-limited run it no longer answers
  with one. The fixtures are unchanged, and the registry stays at version 7.
- **Breaking.** `sdk/SPEC.md` §8 and `studio.zones.geometry`: a built ring keeps every part of
  itself a clearance of 1e-5 of a degree, about a meter, from every other, so that it neither
  crosses, retraces nor touches itself and repeats no position, which the API refuses of a zone's
  outline. The slit of a full-turn sensor has a width, its two edges two clearances apart at the
  inner radius and each circle in nine positions at least, where the ring ran in and out along
  one radius; a full-turn sensor whose inner circle is too small to cut a slit beside is the
  circle of its outer radius; a sweep that stops short of the turn by less than the clearance is
  the whole turn; positions sampled nearer than the clearance are one position; and a shape too
  small to enclose an area is refused as invalid input. The fixture's case
  `a-full-turn-sensor-is-one-ring-slit-along-its-start-bearing` expects the ring with the slit,
  and it adds `a-sweep-short-of-the-turn-by-less-than-the-clearance-is-the-whole-turn`,
  `arc-samples-nearer-than-the-clearance-are-one-position` and
  `a-full-turn-sensor-whose-inner-circle-is-too-small-to-go-round-is-the-circle`. The registry
  is version 8, so a conformance report written against version 7 reads as no report.
- Descriptions only. The Data API's introduction states the depth limit beside the complexity
  ceiling: an operation nested deeper than 15 levels is refused as a whole, before the complexity
  ceiling is asked, with `DEPTH_LIMIT_EXCEEDED`, outside `ErrorCode`, in a `200` response, and
  `ErrorCode` names the protocol's codes outside it. The Map Studio API's rate limits list the
  3,000 reads a minute per user of a person signed in to Mountaya's web application, and
  `postOrganizationLookup`'s 60 a minute per client IP address, which its own description states
  too. The bound on unknown share tokens is stated as 60 refused a minute per client IP address,
  in place of "too many", by the Map Studio API's rate limits and order of refusals, every read
  that takes a share token, and the Tile API's order of refusals, `TOO_MANY_REQUESTS` and
  `TooManyRequests`. The signed download URL `exportItinerary` mints states its bound of 3,000 a
  minute per person across the URLs minted signed in to Mountaya's web application, on the Map
  Studio API's introduction and on `exportItinerary`. `postSession` states that a request
  Mountaya's MCP server forwards is counted against the address of the person it acts for, which
  may fail 6,000 times a minute. `getZoneEvents` and `getOrganizationEvents` state their 60 opens
  a minute per user and 1,200 per organization as a minute's. `sdk/SPEC.md`, the Tile API's
  `TooManyRequestsResponse` and the fixtures of `transport.errors.retry-after` and
  `studio.tool-errors.thrown` state that a spent monthly allowance lifts at the start of the
  organization's next billing period, in place of the next month in UTC.
- `getAiProviders`: the models offered are the current generation, `claude-opus-5-5` and
  `claude-sonnet-5-5` for Anthropic, `claude-sonnet-5-5` the default, and `mistral-large-4` for
  Mistral, in place of `claude-opus-5`, `claude-sonnet-5` and `mistral-large-latest`, which
  `postOrganizationAiProviderConfig` and `patchOrganizationAiProviderConfig` now refuse with
  `VALIDATION_FAILED` at `["request", "body", "model"]`. A configuration naming one of them is moved
  to its successor in the same order, with a new `version`, so `getOrganizationAiProviderConfig`
  answers the new model and a write sending the old `ETag` in `If-Match` is the `412`. The examples
  name the new models.
- `getTerrainSourceTile` is addressed under the terrain rendition, as `getTerrainSprite` is:
  `/v1/terrains/{terrain}/{variant}/sources/{terrain_source}/{z}/{x}/{y}`, in place of
  `/v1/terrain-sources/{terrain_source}/{z}/{x}/{y}`, which is removed. The glyphs are too:
  `/v1/terrains/{terrain}/{variant}/glyphs/{fontstack}/{glyph_range}`, named `getTerrainGlyph` as
  the naming rule derives it from that path, in place of `/v1/glyphs/{fontstack}/{glyph_range}`,
  which is removed with its operation. Neither binds an SDK method (`x-sdk-ignore`). Every style
  `getTerrainStyle` answers names the new addresses, so a renderer that loads a style follows them
  unchanged. A source, or a font of the stack, must be one the rendition's own style names, the
  fonts a renderer asks for a text layer naming none excepted, and is otherwise the `404`, even
  when another terrain's style names it.
- `getOrganizationUsageTiles`: a `terrain` figure is recorded under the `id` of the terrain its
  address names, or the elevation raster's, which `resource_id` filters on. A request naming a
  terrain the catalog does not list is not recorded, served or refused.
- `getOrganizationUsageTiles` and `getOrganizationUsageData`: the `studio-online` and `share`
  figures arrive on a key of Mountaya's web application rather than on none, so a
  `used_publishable_key` naming one of the organization's own keys still leaves them out.
- `getOrganizationUsageTiles` and `getOrganizationUsageData`: a request whose caller went away
  before the server began to answer it, by closing its connection or cancelling the request, is
  counted nowhere, however long it had waited, in place of the `5xx` its interrupted work was
  counted as, so the tiles a map stops waiting for as it moves lower no availability. A caller that
  leaves once its answer has begun does not change how it is counted. A request too slow is the
  server's to fail: a Data API request answered `504` because its time budget ran out is still
  counted as a `5xx`.
- `getOrganizationUsageTiles` and `getOrganizationUsageData`: a request the server could not finish
  checking once it knew the organization (its entitlements, the membership a session names, the
  organization a key or a share link names) is counted as the `5xx` it is answered with, in place of
  nowhere, on the surface its session token was minted for (`mcp`, `studio-embedded`) rather than
  `api`. A Data API root field that fails once its operation has run, its answer included, is
  counted as the failure it was answered with, in place of the `2xx` its work recorded first, which
  counted toward the monthly allowance and the invoice. A call through Mountaya's MCP server past a
  bound, naming no member of an enum, or holding a value of the wrong type, is counted as the `4xx`
  the Data API answers it with, as the same call made directly is, in place of nowhere, and one the
  MCP server could not deliver to the Data API once it held a session for it (the Data API
  unreachable, or what stands in front of it answering, a `3xx` or `4xx` as much as a `5xx`) is
  counted as a `5xx` on the `mcp` surface, in place of nowhere. A call it could get no session for
  names no organization, and is counted nowhere.
- `GeoJSON`: a geometry the Data API cannot write as JSON, a coordinate that is not a finite number,
  fails its field with `INTERNAL_ERROR`, counted as a `5xx`, in place of the `null` the field's
  non-null type forbids, which was counted as a success.
- `UsageDataResourceType`: a request refused before its operation ran whose operation cannot be
  selected, an `operationName` the document does not hold or several operations and none named, is
  counted nowhere, as the other requests naming no operation are.
- `UsageDataResourceType`: a refusal of an operation the server parsed and validated is named from
  it whatever its size, its variables not matching what it declares and an operation nested
  deeper than the server admits included, beside the complexity ceiling and an enum value spelled
  in another case.
- `getTileLayers` and `getLayers`, from Mountaya's web application: `overlays` lists every overlay
  in the person's own space and in an organization they are a member of, the ones the scope does
  not draw included. What the Tile API draws in each scope is unchanged.
- `ActivitySlug`: `gravel-bike` and `mountain-bike` (`GRAVEL_BIKE` and `MOUNTAIN_BIKE` in the Data
  API) are unavailable. The members stay, and their descriptions say so: `getActivities`
  no longer lists them, and a request naming either is refused, the Data API's `analyzeGeometry`
  included, with `VALIDATION_FAILED` at `["input", "activity"]`. The `directions`, `matrix` and
  `isochrones` descriptions name them as unavailable, and the speed caps and the `surfaceInfo`
  description in `geometry.graphqls` no longer name them.
- `getOrganizationBillingInvoices`: for an organization billed by its agreement with Mountaya, or
  awaiting one, the history holds the invoices issued to it and never a draft, so `status=draft`
  lists none for it, and no invoice carries `hosted_invoice_url`: it settles them as its agreement
  says, never online, and downloads each as a PDF. A self-serve organization's history is
  unchanged, its drafts and its links to pay included. No history lists a void invoice any more,
  so `status=void` lists none.
- `postOrganization`: creating an organization also opens its billing account, normally within
  seconds and otherwise by the next weekly check, whether it is self-serve or billed by an
  agreement with Mountaya, charging nothing and opening no subscription. From then on the billing
  operations that need a billing account find one, whether or not
  `postOrganizationBillingProvision` was called. The billing operations that need one now say that
  creating the organization opens it.
- The monthly allowances of the Tile API and the Data API count the
  organization's billing period in place of the calendar month in UTC: the days the current invoice
  of its Data API subscription bills, the month from the day of the month its agreement names, or,
  for an organization with neither, the calendar month as before. The `429` of a spent allowance
  carries `Retry-After` until the next billing period begins, and the `"month"` entry of
  `RateLimit-Policy` and `RateLimit` reports that period's window and reset. The descriptions of
  `RetryAfter`, `RateLimitPolicy`, the Tile API's `TooManyRequests` and introduction, the Data
  API's `TOO_MANY_REQUESTS` and introduction, and `AgentToolErrorCode` say so.
- `getOverlayTile`, `getZonesTile`, `getItinerariesTile`, `getItineraryTile`, `getCollectionTile`,
  `getTerrainTile`, `getTerrainSourceTile` and `getElevationTile`: a column `x` or a row `y` at or
  past 2^z addresses no tile and is refused with `400` `VALIDATION_FAILED` at
  `["request", "params", "x"]` or `["request", "params", "y"]`, before anything is drawn or
  fetched, where the overlay and zone tiles answered `500` and the base map and the elevation
  raster `404`. `XPath` and `YPath` say so.
- The base map's documents, `getTerrainStyle`, `getTerrainTileJson`, `getTerrainSprite`,
  `getTerrainGlyph` and `getElevationTileJson`: the provider answering that it holds nothing at a
  document whose address the base map built is the opaque `500` `INTERNAL_ERROR`, in place of the
  `404`. The `404` stays for what the base map does not publish: a terrain or a source, a font or a
  sprite its catalog or its style does not name, and a square outside the range its documents
  declare. `getTerrainSprite`'s `404` names a style that names no sprite.
- `getTerrainTile`, `getTerrainSourceTile`, `getElevationTile` and `getOverlayTile`: a square inside
  the declared range that the provider holds no tile on is a `200` with a zero-length vector tile
  for a vector source or overlay, and a `404` for a raster one, so a renderer draws the parent tile
  in its place. The base map answered such a square `404` or `500`, by how its provider said it held
  none, and an overlay always `500`. The descriptions of the four operations and the Tile API's
  `NOT_FOUND` and `INTERNAL_ERROR` say so.
- `postAgentRunInput` and `getAgentRunEvents`: a run the rate limit of the organization's AI
  provider ended answers `409` `CONFLICT`, as a run that ended any other way does, in place of
  `502` `BAD_GATEWAY`. `getAgentRunEvents` declares the `409`, and neither declares `502`.
- A share token whose organization's agreement cannot be read at that moment is the opaque `500`,
  as every credential that could not be checked is, in place of the `401` a disabled link gets.
  The introductions of the Map Studio API and the Tile API say so.
- A request from Mountaya's web application, from a client IP address that has had 60 sessions
  refused within the minute, is answered `429` `TOO_MANY_REQUESTS` with `Retry-After`, in place of
  `503` `SERVICE_UNAVAILABLE`, on the Map Studio API, the Tile API and the Data API. The Map Studio
  API's rate limits and the Tile API's `TOO_MANY_REQUESTS` say so, and none of the three answers
  `SERVICE_UNAVAILABLE` for it.
- The Map Studio API's introduction names the seven billing operations that answer `503`
  `SERVICE_UNAVAILABLE` while another billing change of the organization runs,
  `deleteOrganizationBillingPaymentMethod` and `patchOrganizationBillingInfo` among them, as each
  of the seven already declared.
- The Data API's `isochrones`: `locations` holds one or two locations, the routing engine's own
  limit, in place of one to five; three or more is `VALIDATION_FAILED` at `["input", "locations"]`.
  Each location is placed on the activity's network before any polygon is computed, as a
  `directions` waypoint is, on the ways the activity routes on (a ferry line never places one), so
  one no such way lies near (a point in a lake, out at sea) is `VALIDATION_FAILED` at
  `["input", "locations", i]`, one entry per such location, where it was `INTERNAL_ERROR`. Any failure of the
  routing engine after that, a ceiling of its own set below the published bounds included, is
  `INTERNAL_ERROR`, in place of `VALIDATION_FAILED` at `["input"]` carrying the engine's message.
- The Data API's `matrix`: no two `locations` may lie more than 20 km apart in a straight line,
  and a matrix two of whose locations do is `VALIDATION_FAILED` at `["input", "locations"]`, where
  the routing engine could not search between them and the request was `INTERNAL_ERROR`. A request
  the engine refuses or cannot compute within the published bounds is `INTERNAL_ERROR`, in place of
  `VALIDATION_FAILED` at `["input"]`. A matrix within the bounds whose search the engine cannot
  hold at once, many locations over a dense network, is computed one source at a time and answered
  exactly as the whole matrix, recorded as one request, where it was `INTERNAL_ERROR`. A location
  on ways no other location connects to answers its pairs with the rest of the network null, as a
  location the engine cannot place does, and the pairs between two locations on the same enclosed
  site are answered, where the request was `INTERNAL_ERROR`. The description states that the costs
  are the engine's over its whole network, which may cross a ferry, a ford or steps an activity
  avoids, and points to `directions` for a route exact to the activity. The example of `locations`
  is three points around Chamonix.
- The Data API's `directions`: of the routing engine's answers, only a point no routable way
  reaches, waypoints no route connects (both `VALIDATION_FAILED` at `["input", "waypoints"]`) and
  the engine measuring waypoints within the 100 km bound past it (`VALIDATION_FAILED` at `["input"]`
  with the engine's message) are the caller's. Every other answer is `INTERNAL_ERROR`, where any
  `4xx` was `VALIDATION_FAILED`: the engine refusing a parameter Mountaya built, and a proxy's
  answer in its place, whose `404` read as a waypoint no routable way reaches.
- The Data API's `directions`: an `avoid` re-route that fails on Mountaya's side answers the first
  route with `avoidance` `NO_ROUTE` and an `INTERNAL_ERROR` entry in `errors` at the field, and the
  request is recorded as a failure (`5xx`), where it was answered and recorded as served.
  `AvoidanceOutcome`'s `NO_ROUTE` says so.
- The Data API's `analyzeGeometry`: a stretch the routing engine fails to classify on Mountaya's
  side is the UNKNOWN segment it was, and the field now carries an `INTERNAL_ERROR` entry in
  `errors` beside the analysis and is recorded as a failure (`5xx`), where it was answered and
  recorded as served. `GeometryAnalysis` states what an UNKNOWN segment of `analyzeGeometry` means.
- The Data API's `analyzeGeometry`, `directions` and `suggestions`: a vertex beyond 85.0511 degrees
  of latitude, past the elevation source's coverage, reads `0` in `elevations`, where the whole
  request was `INTERNAL_ERROR`, and is left out of the ascent, descent, altitude, gradient and
  slope figures, which describe the covered part alone.
- The Data API's `geocode`, `reverseGeocode`, `pois` and `search`: a refusal by the geocoder is
  `INTERNAL_ERROR`, in place of `VALIDATION_FAILED` at `["input"]` carrying the geocoder's message,
  since every parameter it is asked with is checked or built by the Data API. `SearchTargetError`'s
  `message` carries none of the geocoder's text.
- The Data API's `pois`: a search naming categories with no `query` answers the POIs of those
  categories, within the bounding box or the buffered area when one is given, where it failed. The
  description states that a buffered area is asked as its bounding box, capped at `limit` before
  the buffer applies, so a long or diagonal line can return fewer POIs than the area holds.
- The Data API's `search`: a request one of whose targets failed on Mountaya's side keeps every
  section that answered and is recorded as a failure (`5xx`), so it counts toward neither the
  monthly allowance nor an invoice, where it was recorded as served. A `ways` target asked to
  verify (`verifyWays`) whose verification fails on Mountaya's side keeps its section, each
  activity it could not check kept, and reports an `INTERNAL_ERROR` entry in `errors`. A request
  every target refused with a `4xx` answers the refusal of the first target in the order the
  sections are listed, whatever its code, where any refusal but `VALIDATION_FAILED` made it
  `INTERNAL_ERROR`.
- The Data API's `suggestions`: a request no candidate survives is `VALIDATION_FAILED` at
  `["input", "start"]` only when the routing engine found no routable point or no route for every
  candidate, and `INTERNAL_ERROR` as soon as one failed on Mountaya's side, whichever finished
  first; the same request could be answered either way. A request left with fewer candidates than
  `candidates` because one failed on Mountaya's side, or whose `seeds.include` seed failed there,
  keeps the candidates that survived, carries an `INTERNAL_ERROR` entry in `errors` beside them and
  is recorded as a failure (`5xx`), where it was answered and recorded as served; an answer holding
  every candidate asked for is served as before. One whose surviving candidates all cross a hazard
  or miss the `ascent` target is `INTERNAL_ERROR` in that case, in place of `VALIDATION_FAILED` or
  an empty answer. Before either, a candidate that failed on Mountaya's side is asked for once more
  when the request's time budget leaves room, and one that answers then leaves the answer the
  caller's filters give.
- The Data API: a request reaching a field without the organization its credential resolves to
  is `INTERNAL_ERROR`, in place of `FORBIDDEN`.
- `postZone` and `patchZone`, a zone computed from a `ZoneSource`: an origin no way of the activity
  lies near, placed as a waypoint of the activity is, is the `400` naming `locations` and the
  origin's index, `0`, decided before the polygon is computed. Any
  other failure of the computation, a limit of the routing engine and a polygon it answers
  malformed included, is a `500` recorded as a failed `requests` with no `polygons`, where a limit
  was a `400` naming no field and a malformed polygon was recorded as served.
- `postItineraryPreview`: `ImportRecommendationReason`'s `route-failed` covers a part the routing
  engine failed to route on Mountaya's side, each failed routing call recorded as a failed
  `directions` request on the preview's surface, and the preview spends no search for the
  boundaries of such a part. A preview none of whose parts could be routed because routing failed
  on Mountaya's side answers `500`, where it proposed every part as its recording.
- `postItinerarySegment`, `patchItinerarySegment`, the segment conversion, merge, split and
  insertion, and the import of an itinerary: a freehand segment whose surface analysis the routing
  engine fails on Mountaya's side answers `500` and stores nothing, where it was stored with the
  failed stretches read as unknown for as long as it lasted.
- `ItineraryWithDetails.has_unpublished_changes` is set by every edit of a published itinerary's
  draft: a change to a segment group, a deleted waypoint and a deleted last segment set it, where
  each of the three left it false. `Itinerary.updated_at` moves with those three edits, as it
  does with every other write to the itinerary, its segments, its segment groups and its
  waypoints, so a listing ordered by `updated_at` places an itinerary edited that way where its
  last change puts it.
- `postItineraryImport`, `postZone` and `postCollection`: a repeat of the `Idempotency-Key` of a
  request that failed with a `5xx` once its write was made is told what was made, at
  `extensions.metadata.location` of its `409` coded `IDEMPOTENCY_ANSWER_UNAVAILABLE`:
  `/v1/itineraries/{itinerary_id}`, `/v1/zones/{zone_id}` and `/v1/collections/{collection_id}`,
  as `postItinerary` and `postItineraryDuplicate` tell it, where that `409` named nothing.
- `getItineraryExport`: an export is held to 60 a minute per client IP address under a
  publishable key sent without a session token, or with one minted without `user_id`, and under a
  share token, and to 60 a minute per user under a key with a session token naming a user, the
  figure of the signed download URL `exportItinerary` returns. It is checked before the read
  limits, so an export it refuses spends nothing of them, and past it the export is a `429` with
  `Retry-After`, where the read limits alone held an export, at 600 a minute per client IP
  address and 1,200 per user. The Map Studio API's rate limits list it.
- `postItineraryDuplicate`: a source holding more than 500,000 positions is refused with a `413`
  whose entry names no field, as `getItineraryExport` refuses one, where a source of any size was
  copied. The positions are counted over the whole source, for a partial copy as well, before any
  of it is loaded: once the source is known to be one the credential reads, and before the
  selection is held to it and the organization of the copy is looked at. Its `413` and
  `ItineraryDuplicateParams` say so.
- `postItineraryDuplicate`: copies are limited to 30 a minute per user and 300 a minute per
  organization, a `429` with `Retry-After` past either, where no limit of its own held a copy.
  The Map Studio API's rate limits list it.
- `getAgentRunEvents`, `getItineraryEvents`, `getZoneEvents` and `getOrganizationEvents`: a
  stream that cannot be opened because its events, or what the caller's access is checked against,
  cannot be reached for a moment on Mountaya's side, as while they fail over or do not answer, is a
  `503` `SERVICE_UNAVAILABLE` carrying `Retry-After`, the new header `StreamRetryAfter`, `1`,
  answered before any stream header and within seconds, while the client still waits: open the
  stream again from the last event received, and nothing is missed. Each operation declares the
  `503`. `getAgentRunEvents` answered a `500` when the run's owner could not be checked, or no
  answer at all while the store did not answer, and opened the stream and ended it with nothing
  written when the run could not be followed live; a collaboration stream opened, sent the
  session's snapshots, broadcast the user's arrival and ended; `getOrganizationEvents` opened the
  stream and wrote nothing. Any other failure is answered as it was.
- `getItineraryEvents` and `getZoneEvents`: the `presence.join` broadcast as a user's first
  stream opens reaches that stream too, as every signal of the user's own does.
- `patchMyPreferences`: a change that could not be stored on Mountaya's side is the opaque `500`
  `INTERNAL_ERROR`, as every other failure of ours is, in place of `502` `BAD_GATEWAY`, and the
  operation declares no `502`. Before answering it, Mountaya sends the change once more, after a
  short pause, when the first attempt failed for a moment, so a `500` here means both attempts
  failed. A generated client repeats a `502` and never a `500`, so it no longer repeats this
  failure itself: the change names the same values however often it is sent, and a caller may
  send it again. An account deleted after its session token was minted is still the `404`. No
  operation of the Map Studio API declares a `502` any more, so the response `BadGateway` and the
  schema `BadGatewayResponse` are gone from its bundle; `BAD_GATEWAY` stays a member of its error
  codes.
- `getItineraryEvents` and `getOrganizationEvents`: a segment deleted is reported as
  `itinerary.changed` with `action` `updated`, as a segment merged, split, converted or inserted
  before another already was, in place of a `segment.changed` with `action` `deleted`, so
  `segment.changed` carries `created` or `updated` alone. A write that reshapes an itinerary's
  chain or its groups, or makes or withdraws its publication, is announced once it is made, the
  request it answers failing after it included, where such a request announced nothing; its
  `revision` is then `0`. `segment.changed` is announced the same way when the segment it updated
  cannot be read back, with `revision` `0`. `CollabItineraryChangedEvent`,
  `CollabSegmentChangedEvent` and `CollabStreamEventType` say so, and that a frame whose
  `revision` is `0` is refetched, never skipped for a revision not above the one held.
  `getZoneEvents` and `getOrganizationEvents`: a zone's publication made or withdrawn is
  announced the same way, as `zone.changed` `updated` with `revision` `0` when the zone cannot be
  read back after it, where such a request announced nothing; `CollabZoneChangedEvent` says so.
- `deleteOrganizationMember`: removing a member, or a member leaving, ends the person's MCP
  connectors only when they joined the organization signed in to Mountaya's web application, by
  creating it or by accepting its invitation there. A membership accepted under a publishable key,
  with a session token naming the person, ends none of their consents when it is removed, where
  every removal ended them; a connector bound to the organization's own key still stops, since it
  is refused while the person is not a member. A membership accepted before this release counts as
  accepted in Mountaya's web application.
- A name, a label, a waypoint property's key and value, a color, an agent message and the `q` of a
  listing are normalized before they are checked, compared and stored: control characters but a
  tab and a line break are dropped, the text is put in Unicode's composed normal form (NFC), and
  the invisible characters at its ends (a zero-width space or joiner, a soft hyphen, a byte-order
  mark) are trimmed with its whitespace, where only the whitespace was. A minimum length is
  counted after that, and a name holding nothing to read, only spaces, invisible characters or
  combining marks, is a `400`. A name sent composed and the same name sent decomposed are one name
  to the `409` of a name already taken, between names written from this release on. A
  `description` holding a NUL is a `400` naming it, where it was the opaque `500`. The Map Studio
  API's introduction states it under "Text".
- **Breaking.** A name is one line, and every name a request body carries declares it as a
  `pattern`: the `name` of `OrganizationCreateParams`, `OrganizationUpdateParams`,
  `CollectionCreateParams`, `CollectionUpdateParams`, `ZoneCreateParams`, `ZoneUpdateParams`,
  `PublishableKeyCreateParams`, `PublishableKeyUpdateParams`, `ItineraryCreateParams`,
  `ItineraryUpdateParams`, `ItineraryDuplicateParams`, `ItineraryImportConfirmParams`,
  `ItineraryImportConfirmSegment`, `ItineraryImportConfirmWaypoint`, `SegmentCreateParams`,
  `SegmentUpdateParams`, `SegmentGroupCreateParams`, `SegmentGroupUpdateParams`,
  `WaypointCreateParams` and `WaypointUpdateParams`, and the `first_name` and `second_name` of
  `SegmentSplitParams`. A tab, a line feed, a carriage return, or a line or paragraph separator
  (U+2028, U+2029) between two characters of a name is a `400` naming the field, given with the
  request's other `400`s for what it sends, before the operation's `403` and `402`. One at either
  end is trimmed with the whitespace there, so `Alps` followed by a line break is still the name
  `Alps`. The pattern names each character past U+00FF as the character itself, so every
  regular-expression dialect reads it alike.
- Descriptions only. The Map Studio API's introduction states that no operation answers
  `BAD_GATEWAY`, as none answers `NOT_IMPLEMENTED`, and that the four event streams answer
  `SERVICE_UNAVAILABLE` with `Retry-After` when their events, or what the caller's access is
  checked against, cannot be reached for a moment.
- A `400` refusing a request that does not match its operation's declared parameters or body is
  bounded in size, whatever the request holds: past the bound it lists the first entries, in
  order, and one last entry with no `path` says how many problems it leaves out, where every
  problem had an entry. An ordinary refusal is answered as it was. The Errors section of the Map
  Studio API's introduction and the Tile API's `VALIDATION_FAILED` say so.
- `getAgentRunEvents`: the `message` of an `AgentErrorEvent` coded `run-failed` is written in the
  language of the run's conversation, English or French, where it was the English sentence
  whatever that language.
- `getZonesTile` and `getCollectionTile`: in the `fills` layer, a zone is one feature for each of
  its polygons, and a feature's geometry is that polygon clipped exactly to a window around the
  tile, however intricate it is, from two tiles' width before its square to one past it, -8192 to
  8191 in the tile's 4,096-unit coordinates, where it was cut at the tile's edge. A feature may
  extend past the tile's square and is not the zone's whole outline: draw it clipped to the tile,
  as a map library does. A zone no longer shows seams along tile edges, nor a symbol repeated in
  every tile it crosses. A zone stored before outlines were checked on write is checked by Mountaya
  shortly after the release; until it has been, and for good when its outline breaks a rule a
  write now holds it to (a valid polygon, at most 10,000 positions, no meridian or parallel
  crossing it more than 512 times, which a zone computed from a source was not held to), it is
  carried as it is stored, and approximated where it passes through that window many times. The work of one tile is bounded, and a tile whose zones take longer than that to draw
  is the `504` of a spent budget. `getZonesSpecification` says so.
- `postZone` and `patchZone`: a Polygon whose outline one meridian or one parallel crosses more
  than 512 times, every ring counted, is too intricate to be stored, a `400` naming
  `geojson.geometry` with the body's other `400`s; and a Polygon that is not a valid polygon, in
  degrees as sent or once projected to Web Mercator, as a map draws it (a ring that crosses itself
  or another ring, a ring that touches itself, or a hole outside its shell), is a `400` naming
  `geojson.geometry` too, the operation's own `400`, after the organization's and the zone's
  `404`, `403` and `402` and before a name's or a lock's `409` and a stale `If-Match`'s `412`.
  Both were stored. Neither says where the outline fails. When the check of the outline cannot
  finish in time on Mountaya's side, under load, the write answers `503 SERVICE_UNAVAILABLE` with
  `Retry-After` (`OutlineTestRetryAfter`, 5 seconds) and writes nothing: the outline was neither
  accepted nor refused. An area
  computed from a `source` is held to every rule a drawn one is, its 10,000 positions included,
  which it was not: one that breaks any is a `400` naming `source`, found once it is computed, so
  after the `412` on `patchZone`. A `patchZone` that sends no area keeps the one the zone has, as
  it is.
- `postItineraryPreview` and `postItineraryImport`: the requests they send the routing engine
  are limited to 4,000 a minute per user and 24,000 per organization, one allowance for the two,
  every request counted: a route, an analysis of a freehand line, and each half of an analysis the
  engine could not make whole. While it runs, a preview holds 1,188, the most it may send, and a
  confirm one for each segment of its draft and 120 more; once it ends, whatever its answer, it is
  charged the ones it sent, so a preview of a recording that follows mapped ways is charged a few
  dozen and a confirm refused before it routes none. A preview and the confirm of a draft at its
  1,000 segments fit in one minute. It is checked after the 10 requests a minute per user and 60 per
  organization that hold the two already, and past it the request is a `429` with `Retry-After`,
  nothing routed or created, where those requests alone held an import, up to 28,680 requests to the
  engine a minute for one user. Each sends at most 120 requests to analyse in parts a line the
  engine could not analyse whole, where an analysis was split up to 31 requests whatever the
  request held, in rounds: every line it could not analyse whole is split in two before any half
  is split again, and where the 120 run out within a round, the lines first in the file or the
  draft are split. Past them, a stretch left unanalysed is reported with an unknown surface, way
  type and difficulty. `postItineraryImport` no longer says nothing else counts against an
  import. The Map Studio API's rate limits list it.
- `postAgentRun` and `postAgentRunInput`: their bodies are limited together to 8 MiB a minute per
  user and 80 MiB per organization, a request counting the bytes of its body, at most the 1 MiB
  either takes. It is checked after the starts and inputs a minute that hold each already, and
  past it the request is a `429` with `Retry-After`, nothing started or delivered, where those
  counts alone held them, up to 130 MiB a minute for one user. The Map Studio API's rate limits
  list it, and its introduction states how a limit counting a weight counts a request: a body's
  bytes in full when it arrives, an import the most it may send while it runs and the ones it sent
  once it ends, a refused request what it weighed or held, and that no request weighs or holds more
  than its limit allows in a minute.

### Removed

- `UsageDataResourceType` and `UsageTileResourceType`: the `unknown` member. Every figure of
  `getOrganizationUsageData` and `getOrganizationUsageTiles` names what its request asked for, a
  request refused before its operation or its route ran included: on the Data API it is counted
  once under each root field its document names, at most four, and on the Tile API under the
  resource its address names. A request that names nothing is not recorded: on the Data API a body
  that is not a JSON object, one over 32 MiB, and, for a refusal before any operation or of a
  document that does not validate, a body over 16 KiB, a document that does not parse or holds
  more than 1,000 tokens, or root fields that are no operation (a field left out by a literal
  `@skip` or `@include` names nothing); on the Tile API an address no route serves, an
  identifier that does not parse, or an overlay or a terrain the catalog does not list. A request
  refused for its key, its session token or its calling page is not recorded either, the Data
  API's session token included, which was. A client switching on either enum drops `unknown`.

## [v0.7.0] - 2026-11-02

Initial public release.
