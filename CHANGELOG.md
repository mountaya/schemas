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
- `getItineraryExport`: an export is held to 60 a minute per calling address under a publishable
  key sent without a session token, or with one naming nobody, and under a share token, and to 60
  a minute per user under a key with a session token naming a user, the figure of the signed
  download URL `exportItinerary` returns. It is checked before the read limits, so an export it
  refuses spends nothing of them, and past it the export is a `429` with `Retry-After`, where the
  read limits alone held an export, at 600 a minute per calling address and 1,200 per user. The
  Map Studio API's rate limits list it.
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
