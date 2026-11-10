# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

What this file versions is the **contract**, not a package. `VERSION` carries the tag, the
bump rules are in the README, and the SDK generated from these documents,
[`@mountaya/client`](https://entire.com/et/mountaya/sdk-typescript), records the tag it was
generated from in a `SCHEMA_VERSION` constant. The SDKs built on top of that one carry no
such constant, because they hold no generated code. So an entry here is a change some
caller, in some language, can observe.

An entry names the operation, field or schema that moved. "Updated the bundles" is not an
entry: the bundles are rebuilt on every change whether or not anything moved in them.

## [Unreleased]

### Added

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

### Changed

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
- Descriptions only. The Data API's introduction states the depth limit beside the complexity
  ceiling: an operation nested deeper than 15 levels is refused as a whole, before the complexity
  ceiling is asked, with `DEPTH_LIMIT_EXCEEDED`, outside `ErrorCode`, in a `200` response, and
  `ErrorCode` names the protocol's codes outside it. The Map Studio API's rate limits list the
  3,000 reads a minute per user of a person signed in to Mountaya's web application, and
  `postOrganizationLookup`'s 60 a minute per calling address, which its own description states
  too. The bound on unknown share tokens is stated as 60 refused a minute per calling address,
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
- The monthly allowances an agreement may set on the Tile API and the Data API count the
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
- A request from Mountaya's web application, from a calling address that has had 60 sessions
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
