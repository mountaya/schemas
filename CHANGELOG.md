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

### Breaking

Below 1.0 a MINOR tag may break without a window, and 0.7.0 does: there is no compatibility
layer and nothing is deprecated first. Every client generated from v0.6.0 has to be
regenerated. In short:

- **The session token names the user a request acts as; `X-User-Id` is gone.** No header
  names a user any more on any operation. Every operation declares `x-acting-user`: `required`
  on every `studio-embedded` operation, every `management` write and every operation under
  `/v1/me`, where a token naming no user is a `401`; `optional` on the `management` reads;
  `none` everywhere else. `Session` answers `user_id`.
- **A key's scopes are a list, and `studio-embedded` is the scope that acts as a member.**
  `scopes` is a list of `PublishableKeyScope` where it was the object `PublishableKeyScopes`,
  and the `resources` scope is gone: what it read takes `publishing`, and what it wrote takes
  `studio-embedded`, which also requires a session token minted for `studio-embedded` naming a
  user. A key carrying `publishing` alone reads and no longer writes.
- **Every product but the Data API is granted by an organization's agreement.** An operation
  whose scope belongs to a product the organization does not hold is a `402`, a plain
  `PAYMENT_REQUIRED`, and a refusal for a ceiling carries `LIMIT_REACHED` on its entry;
  `CARD_REQUIRED` and `SUBSCRIPTION_REQUIRED` are gone, and so are the operations that turned
  an API product on and off and put a promotion code on a running subscription. `Organization`
  no longer carries `entitlements`, `subscription`, `can_manage_billing`, `status`,
  `rate_limit_data` or `rate_limit_tiles`.
- **Paths for the acting user are `/v1/me/...`.** `getUserOrganizations` and
  `patchUserPreferences` are replaced by `getMyOrganizations`, `getMyPreferences` and
  `patchMyPreferences`, and `UserOrganization` by `Membership`; an invited person answers an
  invitation under `/v1/me/invitations`.
- **No PUT.** `putOrganization` is `patchOrganization`, `putOrganizationMember` is
  `patchOrganizationMember`, and `putOrganizationAiConfig` is split into
  `postOrganizationAiProviderConfig` and `patchOrganizationAiProviderConfig`. A toggled state is
  a sub-resource: `publish` is `publication`, `share` is `share-link`.
- **Members one at a time, and invitations a resource of their own.** `postOrganizationMembers`,
  `deleteOrganizationMembers` and `putOrganizationMemberInvitation` give way to
  `deleteOrganizationMember` and to the invitation operations, under the organization and under
  `/v1/me`.
- **Every listing of created resources pages by cursor.** `offset` and `total` are removed;
  `PaginationMetadata` is `{limit, next_cursor}`, `limit` runs from 1 to 100 and defaults to 50.
  The four listings of the collections an itinerary, a zone, an organization or a user is in are
  one `getCollections`.
- **Request bodies are closed.** A field an object does not declare is a `400` naming it.
- **No Map Studio query carries a key or a session token.** `getItineraryExport` reads both from
  the headers, and a share token is the one credential a query may carry there.
- **Writes answer the resource whose read they changed**, `201` with `Location` on a creation;
  every write but `postSession`, `postOrganizationLookup` and the two collaboration signals
  takes `Idempotency-Key`; the
  resources a write can be made conditional on carry `etag`, and their writes take `If-Match`
  and declare `412`.
- **Every `429` carries `Retry-After`**, and new limits hold the Map Studio API's costliest
  operations, its reads per user and per calling address, and `postOrganization`.
- **The owner's own acts are not made under a key.** A session governs an organization's
  members with at most an admin's say, whoever it names, the owner included: granting, taking
  away or removing `admin`, inviting an admin and an admin leaving are a `403` under a key, and
  handing the organization to another member is not an operation of this contract. The owner
  makes all of them signed in to Mountaya's web application.
- **A state of an itinerary's chain that forbids a write is a `409`, not a `400`**: merging the
  last segment, or two segments of different modes or groups, deleting an interior segment, and
  grouping a segment that belongs to another group.
- **A session token is minted for a surface, and only the organization's own clients count.**
  `postSession` takes `surface`, a `SessionSurface`: `api`, the default, `mcp`, minted for
  Mountaya's MCP server alone, or `studio-embedded`, minted only for a key reaching the
  `studio-embedded` scope, with or without a user. Every `studio-embedded` operation requires a
  token minted for `studio-embedded`, any other being a `401` there, so every Embedded Studio
  host, its read-only viewer included, mints one. Data API and Tile API requests are recorded
  under the surface they come from, and only the organization's own clients count toward the
  per-minute limits, the monthly allowances and the invoice: `api` and `mcp` on the Data API,
  and on the Tile API `api` and `embedding`, the tiles Mountaya's hosted embed draws, which are
  counted as before and now recorded apart. The tiles share links draw no longer count toward
  the Tile API's per-minute limit or its monthly allowance, and are held to 600 a minute per
  calling address, then 60,000 a minute per organization that owns the link, instead.
- **The vocabulary follows the surfaces.** `Capability`'s `studio` is `studio-online`,
  `UsageTileSurface`'s `embed` is `embedding`, and `UsageDataResourceType`'s members are kebab
  case like every other enum: `analyze-geometry`, `export-itinerary`, `reverse-geocode`,
  `terrain-grid`, `terrain-profile` and `terrain-samples`.
- **Map Publishing is one capability and one key scope, `publishing`.** `Capability`'s and
  `PublishableKeyScope`'s `embedding` is `publishing`, and the product, Map Embedding until now,
  is Map Publishing: publishing a map, which is publishing an itinerary within the
  `published-itineraries` limit or a zone within the `published-zones` limit, Mountaya's hosted
  embed, share links, downloading an itinerary as a file such as GPX, and video export. It takes over what Map Studio held of those.
  `postItineraryPublication` asks for Map Publishing beside Map Studio; what an organization has
  published, its share links, its hosted embed and its published snapshots, is served only while
  it holds Map Publishing; `getItineraryExport` and the Data API's `exportItinerary` refuse a
  draft for Map Publishing where they refused it for Map Studio; and `StudioEntitlement`'s
  `embed`, `publish`, `video-export` and `video-organization-modes` take Map Publishing, so a
  studio offers publishing, the draft download and the ways into an embed only to a member
  holding `publish`. Map Studio keeps
  the editor, live collaboration and the agent, and its description no longer names video
  export. The thirteen operations that took `embedding` take `publishing`, `studio-embedded`
  includes `publishing` as it included `embedding`, and a tile Mountaya's hosted embed draws is
  checked against `publishing`. Unchanged: `UsageTileSurface`'s `embedding`, under which the
  hosted embed's tiles are still recorded, the studio host's `embedding` grant,
  `StudioEntitlement`'s `embed` and the `published-itineraries` limit. Stored entitlements and
  keys move with it: an organization that held Map Embedding or Map Studio holds Map
  Publishing, and a key that carried `embedding` carries `publishing`. The retired product names
  Outdoor Tiles and Outdoor Intelligence are gone from the documents, which say the Tile API and
  the Data API, and `BillingProduct`'s example `label` is `Data API`.
- **A session naming nobody reads as the public.** A publishable key with a session token
  minted without a user, for `api` or for `studio-embedded`, is served exactly what the key
  alone is, where it was served the organization's drafts and private resources: `getItinerary`,
  `getItineraryPace`, `getItineraryExport` and `getZone` serve the last published snapshot and
  never a draft; `getItineraries`, `getCollections`, `getCollectionItineraries`,
  `getCollectionZones` and `getZones` list public resources only, the published ones of them as
  last published; the Tile API draws tiles cut from published content, with no private
  itinerary or zone in an aggregate; and the Data API's `itinerary` and `exportItinerary` serve
  the published snapshot, and its `search` lists public itineraries and zones, as last
  published, and public collections. Such a token satisfies
  `require_session_token` and reads no more than the key alone. Each read-tier table gains the
  row for this token. The `management` reads answer one minted for `studio-embedded` `401`, as
  they answer a key alone, and still answer one minted for `api`, asked for no member role. A
  token naming a member, and the `mcp` token Mountaya's MCP server holds, read drafts as before,
  so a backend or a viewer that must read drafts mints its token for a member. How such a
  request is recorded, counted and bounded is unchanged.
- **A key that administers carries nothing else.** A publishable key carrying `management`
  carries no other scope, so a key either ships to pages, with product scopes, or administers,
  with `management` alone. `postOrganizationPublishableKey` and
  `patchOrganizationPublishableKey` answer a `scopes` list naming `management` beside another
  scope with a `400`, one `VALIDATION_FAILED` entry per scope listed beside it, its `path`
  ending in that scope's position in `scopes`; nothing is created or changed, and the list is
  asked before any scope's product, so it is never the `402`. Existing keys carrying
  `management` beside another scope are narrowed to `management` alone, and their `etag`
  moves; a page still sending such a key is refused its product operations with `403`.
- **A key carrying `studio-embedded` carries `tiles` and `data`.** `postOrganizationPublishableKey`
  and `patchOrganizationPublishableKey` refuse a `scopes` list naming `studio-embedded` without
  either with a `400`, one `VALIDATION_FAILED` entry per missing scope naming `scopes`, judged
  with the rest of the body and before any scope's product; neither is added to the list a
  request sends. Existing keys carrying `studio-embedded` gain whichever of the two they lack, and their `etag`
  moves. `PublishableKeyScope`, `PublishableKeyCreateParams`, `PublishableKeyUpdateParams`, the
  README and `sdk/SPEC.md` §8 say so.
- **A zone is published as an itinerary is.** `postZonePublication` and `deleteZonePublication`
  (`/v1/zones/{zone_id}/publication`) publish a zone's draft and take it down, as
  `postItineraryPublication` and `deleteItineraryPublication` do for an itinerary: the
  `studio-embedded` scope, a session token naming a member with a write role, `If-Match` and
  `Idempotency-Key`, and the same refusals in the same order, a zone having no empty case: a
  plain `402` for Embedded Studio, Map Studio and Map Publishing, a `403` for a personal zone,
  a `409` for a held lock, a `402` coded `LIMIT_REACHED` at `published-zones` for a first
  publish past the organization's limit, which is none until its agreement names a number, and
  last a stale `If-Match`, `412`. Taking a zone down asks for Embedded Studio alone and answers
  `200` whether or not the zone was published. `Zone` carries `status`, a **`ZoneStatus`**,
  `published_at` and `has_unpublished_changes`, and its `etag` moves on a publish and an
  unpublish. A zone tile drawn from a publication carries what a published itinerary's does
  (`id`, `name`, `level`, `mode`, and `description`, `start_at`, `end_at` when set), never
  `created_by`, `organization_id`, `is_private` or `revision`. A zone is served as an itinerary is: every credential but a session token naming
  a member of its organization, a collection's share token included, is served its last
  published snapshot, and a zone never published, or taken down, is a `404` on `getZone`,
  which takes `surface`, absent from `getZones` and `getCollectionZones`, and drawn by no tile
  outside its organization; Mountaya's hosted embed draws a collection's published public
  zones. `is_private` on `ZoneCreateParams` and `ZoneUpdateParams` is a plain boolean where it
  was `const: true`, independent of publication: a public zone is readable by id by any
  publishable key, as last published, and listed only in its own organization's listings, and
  a private one is reached by id alone under every credential but a session naming a member.
  The published read of a public zone answers
  `public, max-age=300, stale-while-revalidate=60`, and the zone tile and its specification
  `public, max-age=300` when they hold published public zones alone. A zone has no share link
  and no tile of its own.
- **Bare geometry on the wire.** `ItineraryWaypoint.geojson` is a bare Point and a `linestring`
  `ItinerarySegment.geojson` a bare LineString unless resampling added positions between the
  vertices drawn and those vertices number fewer than the line's sample budget (one position
  per 50 m of its `distance`, plus two, between 400 and 4,000), never a collection of one
  member: a dense recorded track is the bare resampled LineString. `SegmentCreateParams`,
  `ItineraryImportConfirmSegment` and `ProposedCandidate` state the same rule. The Data API's
  `ItinerarySegment.geometry` states both shapes and says to send its LineString's positions
  reduced to `[longitude, latitude]` to `terrainProfile` or `analyzeGeometry`, which take two
  numbers per position, and the `itinerary` query says so too. `SegmentCreateParams` and `SegmentUpdateParams` state what each mode
  reads: a MultiPoint, bare or inside a GeometryCollection, for `directions`; a LineString, bare
  or inside a GeometryCollection, for `linestring`, a MultiPoint beside it being read as the
  vertices drawn; and the 10,000 positions a write takes, counted across every member for
  `linestring` and over the MultiPoint alone for `directions`. A routed segment's routed
  LineString is therefore not counted, whatever its length, and `ItinerarySegment.geojson` states
  it is stored at the full length the route was computed at and accepted back as read, bounded
  only by the 32 MiB a JSON body may weigh; `GeoJSONGeometryCollection` and `GeoJSONLineString`
  state the same exception. The longitude and latitude ranges, and the three numbers a position
  carries at most, are held on those positions alone, each fault named through the member
  holding it, for example `geojson.geometries[1].coordinates[0]`: the routed LineString beside
  a `directions` MultiPoint is ignored, its positions included, and is refused only for
  positions whose counts differ or a position of fewer than two numbers, as any member is, with
  a `400` naming `geojson`. `ItineraryImportConfirmSegment` states the same count, and the 500 km
  a `linestring` path measures at most, for `postItineraryImport`, the third write that applies
  them: either one past its ceiling is a `400` naming that segment's `geojson`, for example
  `segments[2].geojson`, before any segment is routed, and nothing is created. Its ranges are
  held on the same positions, and a draft names at most 10,000 positions at fault across its
  segments, the first in draft order. So
  `postItineraryPreview` proposes a routed candidate whatever the length of its routed line, which
  the confirm takes back as proposed, and refuses with `413` a source holding a stretch the
  confirm could not take back: a freehand one longer than 500 km or of more than 10,000
  positions, or one whose duration at the activity's pace cannot be stored.
  `postItinerarySegmentConvert` states that a routed line converted to
  freehand is simplified and resampled as a drawn line is, and, when that simplification leaves
  it past the 10,000 positions a write takes, simplified further at a coarser tolerance until it
  fits them, keeping both its ends. `WaypointCreateParams`,
  `WaypointUpdateParams` and `ItineraryImportConfirmWaypoint` take a bare Point alone.
  `postItinerarySegmentMerge` states the 500 km refusal of a freehand merge, and states that a
  freehand merge joins the two stored lines and simplifies the joined line at 3 m as every
  freehand line is, which removes the positions resampling added and any vertex drawn within
  3 m of the straight line between the vertices kept on either side of it; the MultiPoint of
  vertices drawn beside either line is not read. It answers a new `400`, naming no field and
  stating the 10,000-position limit, when the vertices that simplification keeps number more
  than 10,000: it is refused before anything is analysed, and nothing is merged.
- **`gravel-bike` and `mountain-bike` cannot be routed or surface-analysed.** `ActivitySlug` and
  the SDL's `ActivitySlug` say both are drawn freehand alone; `directions`, `matrix`,
  `isochrones` and `suggestions` refuse them at `["input", "activity"]` as they refuse
  `BACKCOUNTRY_SKIING`, and `GeometryAnalysis` carries no surface, way type or trail difficulty
  analysis for them. Road cycling routes.
- Operations renamed, merged or removed, and schemas renamed, are each listed under Changed and
  Removed below.

### Added

- **`x-acting-user`** on every operation of both bundles (`required`, `optional` or `none`), and
  **`x-timeout-ms`** on every operation but the four event streams: 30000, and 55000 on
  `postItineraryPreview` and `postItineraryImport`. Both are registered extensions, and
  `check:composition` asks for them on every operation.
- **`Idempotency-Key`** (`IdempotencyKeyHeader`, `^[!-~]{1,255}$`) on every `POST`, `PATCH`
  and `DELETE` but `postSession`, `postOrganizationLookup` and the collaboration signals,
  `postItineraryCollab` and `postZoneCollab`, which a repeat restates. A repeat with the same key
  and request replays the first answer with `Idempotent-Replayed: true`; the same key with
  another request is a `400` at `["request", "headers", "Idempotency-Key"]`; the same key still
  running is a `409` coded `IDEMPOTENCY_KEY_IN_USE` with `Retry-After: 1`, the shared response
  `IdempotencyKeyInUse`; a different request with a key still running is the `400`, not the
  `409`. A request is the same when its method, path, query, body and the media type of its
  `Content-Type`, with its `charset`, are; `If-Match` is not compared, so a write retried with
  a fresh tag after a `412` takes a new key. Held 12 hours; a `429` is not stored, and a `5xx`
  answered before anything was written releases the key. A `5xx` answered after the write was
  made, a first answer too large to keep whole, and a first answer carrying a credential shown
  only once, which is never kept, keep the key: a repeat of it is a `409`
  coded `IDEMPOTENCY_ANSWER_UNAVAILABLE`, with no `Location`, whose `extensions.metadata` is
  **`ResponseMetadataIdempotentAnswer`** `{status, location?, etag?}`, the status, from `200` to
  `599`, and the `Location` and `ETag` that answer carried. Its `location` is the path of what
  the write created: the `Location` a `201` carried, or, for `postOrganization`,
  `postOrganizationInvitation`, `postOrganizationPublishableKey`, `postItinerary` and
  `postItineraryDuplicate`, the organization, invitation, key, itinerary or copy made, after a
  `5xx` as well, so a client carries on with it rather than making a second one. Each of the
  five says so. `IdempotencyKeyInUse` and the own
  `409` of every write that takes the key declare both codes and admit that metadata. Keys are
  best-effort: while Mountaya cannot record one, a write runs as if it carried none.
- **`If-Match`** (`IfMatchHeader`) and **`412`** (`PreconditionFailed`, coded
  `PRECONDITION_FAILED`, carrying the current `ETag`) on the `PATCH` and `DELETE` of an
  itinerary, a zone, a collection, a publishable key and the AI provider configuration, on the
  `PATCH` of an organization and of its settings, on every write to an itinerary's segments,
  segment groups, waypoints and publication, and on every write to what a collection holds.
- **`etag`**, required, on `Itinerary`, `ItineraryWithDetails`, `Zone`, `Collection`,
  `Organization`, `OrganizationSettings`, `PublishableKey` and `AiProviderConfig`, equal to the
  **`ETag`** header every answer returning one carries. An itinerary's moves on every write that
  changes its read; an organization's settings carry their own, apart from the organization's.
- **Response headers**: `X-Request-Id` on every answer of both REST surfaces (`XRequestId`),
  `WWW-Authenticate` on every `401`, `Allow` on every `405`, `Location` on every `201`, and
  `Idempotent-Replayed` (its one value an enum of its own, `IdempotentReplayed`) on every answer
  of an operation that takes `Idempotency-Key` that a repeat of the key can be given, the stored
  `4xx` as well as the `2xx`, declared on the responses by the new bundle decorator
  `declare-common-headers`. A keyed operation answers its `400` with a response of its own
  carrying it, since the shared `BadRequest` is a read's answer too; a `401`, a `413`, a `429`
  and the key's own `409` never carry it.
- **`Accept-Language`** (`AcceptLanguageHeader`) declared on every operation of both REST
  surfaces; `getZonesSpecification` and `getItinerariesSpecification`, which took no parameter a
  request could get wrong before it, declare `400` for one over its 255 characters.
- **`PaginationCursor`** (`cursor`, opaque, at most 1024 characters) beside `PaginationLimit` on
  every listing of created resources, and the listing filters `OrganizationFilterQuery`, `UpdatedSinceQuery`
  (`updated_since`), `NameSearchQuery` (`q`) and `IsPrivateQuery` (`is_private`). A listing
  whose order is the caller's to choose takes one `sort`, an enum of keys with a default; the
  four whose order is not, `getMyOrganizations`, `getMyInvitations`,
  `getOrganizationBillingInvoices` and `getOrganizationBillingPaymentMethods`, take none and
  state the order they answer in.
- **`getItineraries` filters** `status`, `is_private`, `activity_id`, `in_collection`,
  `updated_since` and `q`, and `sort`.
- **`getZones`** (`GET /v1/zones`), the paged listing of an organization's zones, filtered by
  `organization_id`, `status`, `is_private`, `level`, `mode`, `active_at`, `updated_since` and
  `q`. `status` and `is_private` read each zone as it is served, as `getItineraries` reads each
  itinerary, so under a key alone, and under a session token naming nobody, `status=draft` and
  `is_private=true` list nothing.
- **`postZonePublication`** and **`deleteZonePublication`** (`POST` and
  `DELETE /v1/zones/{zone_id}/publication`), **`ZoneStatus`**, `Zone.status`,
  `Zone.published_at`, `Zone.has_unpublished_changes`, `getZone`'s `surface` and the zone
  tile's, and `LimitKey`'s `published-zones`, as the Breaking entry on zone publication sets
  out.
- **`getCollections`** (`GET /v1/collections`), the paged listing of collections, filtered by
  `organization_id`, `itinerary_id`, `zone_id`, `is_private`, `updated_since` and `q`.
- **`deleteCollectionItinerary`** and **`deleteCollectionZone`**, one removal per item, each
  answering the `Collection`.
- **`getItineraryShareLink`** and **`getCollectionShareLink`**, reading a share link, or
  `null` when there is none, to a member with a write role. **`ShareLink`** `{share_token,
  created_at}`.
- **`patchOrganizationMember`** and **`deleteOrganizationMember`**, one member at a time; a
  member removing themself is leaving. Under a key, granting, changing or taking away `admin`,
  removing an admin, and an admin or the owner leaving are a `403`, the owner's own session
  included: only the owner makes them, signed in to Mountaya's web application, where ownership
  is handed on as well. `postSession`'s `user_id` says the session acts with at most an admin's
  say over the members.
- **Invitations by email.** `getOrganizationInvitations`, `postOrganizationInvitation`,
  `getOrganizationInvitation` and `deleteOrganizationInvitation` on the organization's side,
  `getMyInvitations`, `postMyInvitationAccept` and `deleteMyInvitation` on the invited person's,
  with `InvitationIdPath`. An invitation is held by an address, matched to an account by a
  verified address, holds a seat, and expires after thirty days. Every well-formed address is
  answered alike; one that already belongs to a member or has an invitation waiting is a `409`
  with `ResponseMetadataPostOrganizationInvitation`. An invitation that would take the
  organization's seats, its members and the invitations waiting for an answer, past what its
  agreement allows is a `402` coded `LIMIT_REACHED` at `seats`, and invites nobody; invitations
  sent at the same moment cannot both take the last seat. `OrganizationInvitationCreateParams`
  and `UserInvitation` are new, and `OrganizationInvitation`, which was the `{email, role}` item
  of the removed `OrganizationMembersInviteParams`, is the invitation read: `id`, `email`,
  `role`, `invited_by`, `created_at` and `expires_at`.
- **`getMyOrganizations`**, **`getMyPreferences`** and **`patchMyPreferences`** under
  `/v1/me`, and **`Membership`**, which replaces `UserOrganization`: `user_id`,
  `organization_id`, `organization_name`, `organization_capabilities`, `studio_entitlements`,
  `role` and `joined_at`, all required. `organization_capabilities` lists the products the
  organization holds, as `Capability` members sorted alphabetically and each at most once, so a
  client tells whether the organization holds Map Studio without reading it.
  `studio_entitlements` lists what the person may use of Map Studio there, as
  **`StudioEntitlement`** members, which Mountaya resolves from the organization's agreement and
  the member's role, so an Embedded Studio builds its viewer from the membership it already
  reads. `StudioEntitlement` names ten features, kebab-case as every REST enum member is:
  `context-menu-insights`, `copilot`, `embed`, `map-overlays`, `map-pois`, `profile-insights`,
  `publish`, `video-export`, `video-organization-modes` and `white-label`. A member of an
  organization holding Map Studio holds every one but `copilot`, which a `viewer` does not hold,
  `embed`, `publish`, `video-export` and `video-organization-modes`, which take Map Publishing as
  well, since each is part of publishing a map, and `white-label`, which takes White
  label as well; a member of one without Map Studio holds `map-pois` alone. Read with a publishable key, the list follows the organization's safety
  rules, as the key is served: `profile-insights` needs `with_profile_analysis`, `map-pois`
  needs `with_overlays` to admit the points of interest, and `map-overlays` needs it to admit
  another overlay.
- **`postOrganizationAiProviderConfig`** and **`patchOrganizationAiProviderConfig`**, with
  `AiProviderConfigCreateParams` and `AiProviderConfigUpdateParams`.
- **`getOrganizationPublishableKey`**, reading one key.
- **`LIMIT_REACHED`, `PRECONDITION_FAILED`, `IDEMPOTENCY_KEY_IN_USE` and
  `IDEMPOTENCY_ANSWER_UNAVAILABLE`** in the Map Studio API's `extensions.code` vocabulary. `LIMIT_REACHED` is the per-entry code of a refusal for a
  ceiling, and every such refusal names its ceiling at `extensions.metadata` as
  **`ResponseMetadataLimitReached`** `{limit, allowed, used}`, its `limit` a **`LimitKey`**
  (`pending-invitations`, `personal-itineraries`, `published-itineraries`, `published-zones`,
  `seats`): the `402` of `postItineraryPublication` at `published-itineraries`, the `402` of
  `postZonePublication` at `published-zones`, the `402` of
  `postOrganizationInvitation` at `seats`, the `403` of `postOrganizationInvitation` at
  `pending-invitations`, past 500 invitations waiting, and the `403` of `postItinerary`,
  `postItineraryImport` and `postItineraryDuplicate` at `personal-itineraries`, the personal
  space's three itineraries. The Tile API and the Data API carry none of the three, and their
  prose says why.
- **`ResponseMetadataCreatedPart`**: a write that creates a part of an itinerary answers the
  whole `ItineraryWithDetails` and names the part at `extensions.metadata.created.id`.
- **`AgentRun`** `{id, organization_id, profile, created_at}`, the `data` of `postAgentRun`.
- **`UsageDataSurface`** (`api`, `mcp`, `studio-online`, `studio-embedded`) and `surface` on
  `UsageDataPoint`, with a `surface` filter on `getOrganizationUsageData`. Only `api` and `mcp`
  count. `studio-embedded` is what an Embedded Studio does under a key, the routing a Map Studio
  write does and every Data API request made with a token minted for `studio-embedded`, and
  `studio-online` what Map Studio in Mountaya's web application does for a member of the
  organization; both are recorded and never counted toward the Data API's limit, allowance or
  invoice.
- **`SessionSurface`** (`api`, `mcp`, `studio-embedded`) and `surface` on
  `SessionCreateParams`: the surface a session token is minted for, signed into it, which
  decides where it is accepted and what its requests are recorded as.
- **`402` on `postSession`**: a session for the `studio-embedded` surface is minted only for an
  organization that holds Embedded Studio, one that does not being the plain
  `PAYMENT_REQUIRED` every `studio-embedded` operation answers it, asked before the key's
  scope. A token minted for `studio-embedded` is recorded as `studio-embedded` while the
  organization holds Embedded Studio; while it does not, what the token reaches on the Data
  API and the Tile API is recorded and counted as `api`.
- **`postSession` counts a refusal for `surface` apart**: the `403` of `mcp`, and the `402`
  and `403` of `studio-embedded`, count toward 10 a minute per secret key and surface rather
  than toward the secret key's own 10 failures, as a `403` for `user_id` counts toward its own
  bound, so a studio still asking for a session it cannot have never locks out the key's other
  sessions.
- **Bounds on Mountaya's own surfaces**, each a `429` with `Retry-After`: a session token
  minted for `studio-embedded` is held on the Data API to 300 requests a minute per member it
  names, or per calling address for a token naming nobody, then 3,000 per organization, and on
  the Tile API to 6,000 and 60,000; a share link's tiles to 600 a minute per calling address,
  then 60,000 a minute per organization that owns the link, across all of its links.
  `RateLimit-Policy` names them `"member"`, `"address"`, `"studio-embedded"` and `"share"`.
  The hosted embed's tiles are not among them: they count toward the organization's limits as
  its own clients' do.
- **`studio.session-surface`**, with `studio/session-surface.json`: a studio host, the editor
  and its read-only viewer alike, takes only a session token whose payload names the
  `studio-embedded` surface, and refuses any other, and a publishable key given no session
  token, before it sends a request. The hosts Mountaya runs itself are exempt: a share-token
  host, a browser-session host with no key, and a host declaring the hosted embed
  (`data.surface: "embedding"`). `sdk/SPEC.md` §8 names them, with the token's payload, §2 the
  surface a token is minted for, and the fixture holds a credential case for each.
- `sdk/SPEC.md` §2 and `transport/ratelimit-headers.json` name the `share` policy, the bound
  every share link of one organization shares, and count the hosted embed's tiles under
  `minute` and `month`.
- **The `reconnect` stream event**, `CollabReconnectEvent` and `AgentReconnectEvent` with
  `StreamReconnectReason` (`credential-expired`, `credential-revoked`): a stream ends when the
  session token it was opened with expires or its key is revoked, and the client reopens with a
  fresh token and `Last-Event-ID`. `credential-revoked` also covers an organization that lost
  Embedded Studio, or the Map Studio a collaboration or organization stream needs
  beside it, and both reasons name the sign-in session a stream of Mountaya's web application
  was opened under.
- **Rate limits on the Map Studio API**, each a `429` with `Retry-After`: every read, import and
  preview, routed segment writes, zone writes, agent run starts, agent run inputs
  (`postAgentRunInput`, 120 a minute per user and 1,200 per organization), collaboration
  signals, stream opens, invitations and `postOrganization` (10 a minute and 50 a day per user,
  its `429` declared). A read is held to 600 a minute per calling address under a key without a
  session token or under a share token, and to 1,200 a minute per user with a session token,
  each before 6,000 a minute per organization, the reads with a session token counted apart.
  The three reads the payment provider answers as they are asked,
  `getOrganizationBillingPaymentMethods`, `getOrganizationBillingInvoices` and
  `getOrganizationBillingPromotionCode`, are also held together to 60 a minute per user and
  300 per organization.
  A calling address is one client address, an IPv6 address counted by its `/64` prefix.
  `TooManyRequests`, the Map Studio API's 429 response, requires `Retry-After`. `postSession`
  gains a ceiling on the tokens a secret key mints.
- **`RateLimit` and `RateLimit-Policy`** on every Tile API answer the limits weighed under a key
  or a share token, a success, a `429` and a refusal made after the limits, and on none made
  before them; `"address"` is the bound on one calling address, `"member"` and
  `"studio-embedded"` the bounds of a session token minted for `studio-embedded`, and
  `"share"` the bound every share link of one organization shares. The Data API's prose says
  the same of every answer it makes under a key.
- **Per-address bounds on the Tile API**: a key sent without a session token, from one of the
  organization's own pages or from Mountaya's hosted embed, is held to the larger of 120 a
  minute and a quarter of the organization's per-minute limit for each calling address, and to
  none while that limit is unlimited, before the organization's own limit, which a request it
  refuses spends nothing of; a share token is held to 600 a minute for each. All are the policy
  `"address"`.
- **`HEAD`** on every path that takes `GET`, and the `308` that answers a path not in its
  canonical form.
- **Input bounds** on every request body: an agent run's `context` and a client tool's
  `parameters` and a tool result's `result` bound by `maxProperties` and `x-max-bytes`;
  `client_tools` and `server_tools` at most 256 each (above the whole routed tool set), a
  server tool name at most 64 characters;
  `tool_call_id` at most 128; `error` and `recovery` at most 2000; an AI `credential` at most
  eight fields of at most 4096 characters; every email at most 254; `setup_intent_id`
  `^seti_[A-Za-z0-9_]+$`; `promotion_code` and the promotion code path `^[A-Za-z0-9_-]{1,64}$`;
  `ZoneSource.speed` 0.5 to 100 and `range` at most 25,000; a waypoint's and a collection
  itinerary's `position` at most 9999; a billing address's lines and city at most 200, its
  postal code at most 20 and its country `^([A-Z]{2})?$`; a tax identifier at most 64.
- **`SegmentCreateParams.before_segment_id`**: `postItinerarySegment` inserts before that
  segment, or appends when it is omitted.
- **`check:http`** (`scripts/check-http-semantics.mjs`), in `verify`: no `PUT`, no body on a
  `GET` or a `DELETE`, `201` only on a `POST` and always with `Location`, `202` only on the agent
  operations, every `DELETE` answering `200` and declaring `404`, `ETag`, `If-Match` and `412`
  exactly where a resource carries `etag`, typed `null` data, `Retry-After` on every `429`,
  `X-Request-Id` on every answer, `Accept-Language` on every operation, action segments from a
  closed list, and paging only by cursor, with a `sort`, where a listing takes one, that is an
  enum of keys with a default.
- **`user_id` on `SessionCreateParams`**, optional, so `postSession` mints a session token for
  one user: a member of the publishable key's organization, or a user whose invitation to it is
  pending, as the integrator's backend asserts. The token carries that user for its whole life,
  and every operation whose `x-acting-user` is `required` requires a token naming one (see
  Changed). A `user_id` naming nobody who is a member of the organization or invited to it is a
  `403`, the same answer whether or not the user exists, and nothing is minted; a malformed one
  is a `400`. That `403` counts toward a limit of its own, ten a minute per secret key and
  `user_id`, not toward the secret key's own lockout. Omitted, the token names no user: minted
  for `api`, it reaches the `management` reads, asked for no member role; minted for
  `studio-embedded`, it does not; and on every surface but `mcp` it reads what the key alone
  does. A token minted
  moments earlier is returned again only for the same key and the same user.
- **A `404` on `postAgentRun`**, never answered for `organization_id` under a publishable key,
  as on `postItinerary`, `postItineraryImport`, `postItineraryPreview`, `postZone` and
  `postCollection`, the creates whose credentials it now shares.
- **`access-revoked` on `AgentErrorCode`**: the member who started a run holds no write role in
  the organization it acts in any more (they left it, were removed, or their role changed), or the
  organization does not hold Map Studio, so the run stopped before its next turn.
- **`deleteOrganizationBillingSubscription` and `postOrganizationBillingSubscription`**, on
  `billing/subscription` beside `getOrganizationBillingSubscription`. The first ends the
  organization's Data API subscription at the end of its period: the organization keeps `data`
  and the period is invoiced as usual, and an organization holding none, or only one that has
  ended, is answered `200` with nothing changed. The second runs it: it takes a scheduled end
  back, charges the outstanding invoices of a past-due or unpaid subscription to the default
  payment method on every call, answering as the charge left it, returns a paused or running
  subscription as it is, and where none is held opens one on the default payment method, a
  `402` when there is none. Its `400` list names the refusals an open can meet: a billing
  address to add, the default payment method refused, which is remembered for a day while
  another method, or a card saved again, is an attempt of its own, and the promotion code
  recorded by `postOrganizationBillingProvision` refused as it is redeemed, an entry naming no
  field. Both return `OrganizationSubscriptionSummary`, answer `403` for an organization whose
  billing its agreement settles and `503` while another billing change runs, and are
  `x-idempotent`.
- **`studio.tool-errors.thrown`**, with `studio/thrown-classification.json`: an API error a tool's
  handler throws is classified by its entry code before its status, an entry coded
  `LIMIT_REACHED` and a `429` waiting longer than a minute both reading as `limit-reached`, and a
  `412` reading as `conflict` as a `409` does. A `402` coded `LIMIT_REACHED` joins
  `transport.errors.ladder` as a `BillingError`.
- **`mode` on `ZoneUpdateParams`**: the mode the area sent beside it was drawn or computed with,
  so a saved zone reshaped into a shape of another kind reopens in that kind's editor. It is sent
  with an area: beside `geojson` any mode, beside a `source` only `polygon`, and alone it is a
  `400` naming `mode`.
- **`canceled` and `unavailable` on `AgentToolErrorCode`**: a client tool's run its reader
  stopped, and a tool whose device or page does not give what it needs, which a model read as
  `internal` before. `studio/tool-error-codes.json` lists both.
- **`x-max-bytes` on `postItineraryPreview`'s `file` part**, 26,214,400: the upload ceiling the
  sentence beside it states, as data an SDK holds its own file limit to.
- **A fourth registry layer, `map`**, for the rendering engines' own behaviour, with
  `map.engine.patch` (a patch member stated as undefined leaves the held one) and `map.edit.snap`
  (an edit's magnet lands on the nearest edge within 40 pixels). An SDK that drives no renderer
  scopes it.
- **New capabilities, each with its fixture**: `transport.session.first-token` (a request waits
  for a session token on its way, bounded by its timeout), `transport.browser.cookie-mode` (only a
  share token that asks sends cookies), `transport.events.method-refusal` (a request for
  `text/event-stream` is refused as a buffered call), `geo.boundaries.select`,
  `geo.camera.itinerary-route`, `geo.camera.ground-meters`, `geo.camera.route-content`,
  `geo.camera.swept-viewports`, `geo.icons.glyph-parse`, `geo.profile.committed-pace`,
  `geo.profile.web-address` (an address a place records is a link only where it is an absolute
  http or https address), `geo.search.query`, `studio.tools.output`, `studio.segments.naming`,
  `studio.segments.group-save` (a group's save sends its membership before its display fields,
  each only where it moved), `studio.video.personal` (no video is made of a personal
  itinerary), `studio.waypoints.naming` and `studio.waypoints.property-format`.
- **`transport.idempotency.key`**, with `transport/idempotency-key.json`: an operation that
  declares `Idempotency-Key` sends one key on every attempt of a call, the caller's as given or
  a version 4 UUID drawn once per call from a cryptographic random source and none where the
  runtime has no such source, while an operation that declares none sends none, and a key no
  header can carry is refused before any request.
- **`transport.idempotency.answer-unavailable`**, with
  `transport/idempotency-answer-unavailable.json`, and **`IdempotentAnswerUnavailableError`** in
  `sdk/SPEC.md` §3: a `409` coded `IDEMPOTENCY_ANSWER_UNAVAILABLE` is never repeated and raises
  that subclass of `ConflictError`, carrying the status, `Location` and `ETag` its
  `extensions.metadata` names, while a `409` coded `IDEMPOTENCY_KEY_IN_USE` is repeated and
  raises the other subclass once the call stops asking. `transport.errors.ladder` names both
  subclasses as its exceptions.
- **`transport.idempotency.key-in-use`**, with `transport/idempotency-key-in-use.json`, and
  **`IdempotencyKeyInUseError`** in `sdk/SPEC.md` §3: a `409` coded `IDEMPOTENCY_KEY_IN_USE` is
  repeated with the same key after the seconds its `Retry-After` names and never less than one
  second, counted against no ceiling of attempts, for as long as the call's wait budget lasts,
  after which the call raises that subclass of `ConflictError`, carrying the key its caller sends
  the same call again with. `transport/error-ladder.json` raises it for its
  `409-idempotency-key-in-use` case, `transport/error-envelope.json` for its
  `409-key-in-use-carries-no-wait` case, and `transport/idempotency-answer-unavailable.json` for its
  `key-in-use-is-repeated` case, which states a budget and a draw so its count of attempts is
  reproducible.
- **`transport.errors.idempotency-key`**, with `transport/error-idempotency-key.json`, and
  `sdk/SPEC.md` §3: every error a call that sent an `Idempotency-Key` raises carries that key,
  the caller's or the one the client drew, whatever the error, and an error from a call that sent
  none carries none.
- **`sdk/SPEC.md` §2 and `transport/idempotency-key.json`**: a call to an operation that declares
  no `Idempotency-Key` sends none, the key its caller passes included, which is not read at all.
- **`sdk/SPEC.md` §1 and `transport/credentials.json`**: the client's language rides an event
  stream's open as `Accept-Language`, as it rides every request, and the fixture's `stream` cases
  open an agent run's stream and a collaboration feed. A credential a renderer attaches to the
  requests its map library makes is held to the local checks, a secret key in a publishable key's
  place among them, and TypeScript holds a React Native application to the secret-key refusal a
  page meets.
- **`sdk/SPEC.md` §3 and `transport/error-envelope.json`**: every error carries the whole seconds
  its answer's `Retry-After` named, whatever its status, where only a `RateLimitError` did: the
  `409-key-in-use-carries-its-wait` and `503-carries-the-wait-it-names` cases carry it.
- **`transport/event-open.json`** gains a `401` on either stream's open and a `403` on a
  collaboration feed's, each ending the stream with the class the same answer raises on a
  request.
- **`sdk/SPEC.md` §2 and §13**: the `onResponse` hook is told whether an answer carries
  `Idempotent-Replayed: true`, and a `PreconditionFailedError` carries the tag the `412` names
  in its `ETag`.
- **`sdk/SPEC.md` §13, conditional writes**, with `transport.conditional.if-match` and
  `transport/if-match.json`: a caller's tag is sent as `If-Match` exactly as given on every
  attempt of a write that declares the header, a client never writes one the caller did not
  pass, a tag no header can carry is refused before any request, and a `412` settles at once as
  a `PreconditionFailedError`. The section comes after §12, so no existing section number moves.
- **`transport.errors.request-id`**, with `transport/request-id.json`: the `X-Request-Id` an
  answer sends is carried exactly as sent by the error raised from it on every surface, a
  stream's failed open included, and reported to the `onResponse` hook once for every attempt an
  answer came back to, while a request that never arrived carries and reports none.
- **`transport.ratelimit.parse`**, with `transport/ratelimit-headers.json`: the
  `RateLimit-Policy` and `RateLimit` fields of an answer are read as Structured Field Lists into
  one policy per listed String member, with its quota, window, remaining figure and reset, and
  the state is reported on every error the API answered and to the `onResponse` hook, never
  counted against.
- **`transport.timeout.budget`**, with `transport/timeout-budget.json`: an attempt's budget is
  the call's own where it names one, and otherwise the larger of the client's, 30 seconds by
  default, and the operation's `x-timeout-ms` plus 5 seconds, so the API's own `504` arrives
  before the client gives up on it.
- **`sdk/SPEC.md` §10 spells a number JSON cannot carry**, `{ "$number": "NaN" }`,
  `"Infinity"` or `"-Infinity"`, and defines an `angular` tolerance, taken the short way round
  360 degrees. A fixture spells a non-finite value that way wherever a case needs one;
  `geo/zoom-altitude.json` and `geo/segment-colors.json` are the fixtures v0.6.0 carried that
  gain such cases.
- **New cases on fixtures v0.6.0 carried**: blank keys, members no header carries and the
  client's language on `transport.credentials` (the acting-user cases are under Changed); both
  persisted-query refusals in one answer on `transport.data.apq-refusal`; a thinning tie on
  `geo.profile.elevation-series`; reported and merged names, Antarctica and links on
  `geo.timezone.viewport`; values that round to zero on `geo.profile.unit-formatting`; and
  positions and palettes on `geo.style.segment-colors`.
- **`share`, `studio-online` and `studio-embedded` on `UsageTileSurface`**: a tile drawn
  through a share link, recorded under the organization that owns the link, by Map Studio in
  Mountaya's web application for a member of the organization, and by an Embedded Studio on its
  `studio-embedded` session. None of them is counted.
- **`getLayers` and `getActivities` take a share token** (`ShareToken`, `ShareTokenQuery`), so a
  share view draws its terrain and overlays and names its activities from the catalogs an embed
  reads, where a visitor holding only the token was answered `401`.
- **`getTileLayers`** (`GET /v1/tile-layers` on the Tile API), the layer catalog under the
  `tiles` scope: the terrains, the elevation raster, the overlay groups and the itinerary and
  zone layers, in the shape `getLayers` answers at `/v1/layers`, so a map drawn with the Tile API
  alone finds its layers without Map Publishing. Its path is `tile-layers` because an
  operationId is derived from the path and is one name across the three APIs: `/v1/layers` on
  this API would derive `getLayers`, the Map Studio API's. Under a publishable key or a share token it
  lists only the overlays the organization's overlay allowlist admits, dropping a group left with
  none, so a picker built from it offers no overlay the Tile API refuses. It takes
  `organization_id` and a share token as the overlay routes do, is never recorded, counts toward
  the per-minute bounds like a specification, and answers `public, max-age=300` with the
  credential `Vary`. `getLayers` stays under `publishing` and lists every overlay. `Layers` and
  the schemas and enums it reaches (`CategoryOverlays`, `Elevation`, `ElevationTileSize`,
  `Overlay`, `OverlayCapabilities`, `OverlayContentType`, `OverlaySupportedCapabilities`,
  `Terrain`, `TerrainTileSize`, `TerrainVariantConfig`, `TerrainVariantAsStyle`,
  `TerrainVariantAsTiles`, `TerrainVariants`) move to `openapi/shared/`, and both bundles publish
  them under the same names.
- **`sdk/model.json`**, the SDK model: the two bundles and the SDL restated as one
  language-neutral document, from which the Swift and Kotlin SDKs print their generated surface.
  `npm run build` writes it and `npm run check` compares it byte for byte, as they do the
  bundles, and it changes nothing on the wire. It states each operation's credential facts, each
  Data API operation's ordered selection tree and full document, every description as a string,
  and a `modelVersion` of its own; the model builder refuses a description that is not one.
- **`sdk/SPEC.md` §12, event streams.** When a stream is over, what a failed open raises,
  which answers end a stream and which reopen it, how long a reader waits before it opens one
  again and where it resumes from, and the heartbeat the four stream descriptions state: the
  server writes a comment every 15 seconds on an open stream, and a comment dispatches nothing.
  The section comes after §11, so no existing section number moves.
- **`transport.events.framing`**, with `transport/event-stream-framing.json`: an event stream
  is framed by the Server-Sent Events rules, a line ending at CRLF, LF or a lone CR, one leading
  byte-order mark dropped, the bytes decoded as UTF-8 across reads, an `id:` moving the
  resume position even in a record that carries no data, a record that names no `id:` or
  no `event:` reporting none, and a record whose data is `[DONE]` dispatched like any other.
- **`transport.events.terminal`**, with `transport/event-terminal.json`: an agent run's stream
  ends on `done` and only on `done`, an `error` or a `budget-exhausted` is surfaced and read
  past, a stream that closes without a `done` is opened again from the last event id, one that
  delivered nothing included as an open without progress, and a collaboration feed is opened
  again after every close. A record its reader passes over, and an id on a live frame of a
  collaboration feed, each leave the resume position where it was, and a failure the reader's
  own handler raises on a record of a collaboration feed ends the feed, since a reopen would
  hand the same record to the same handler (the `handlerFailsAt` input).
- **`transport.events.open-errors`**, with `transport/event-open.json`: a failed open raises
  the error the same answer raises on a request, a 4xx other than 429 and a local refusal end
  the stream, a 429, a 503, a 504 and a dropped connection reopen it, and every other 5xx ends
  an agent run's stream and reopens a collaboration feed. Its `402` cases,
  `agent-402-payment-required` and `collaboration-402-payment-required`, are a `BillingError`.
- **`transport.events.reconnect`**, with `transport/event-reconnect.json`: the wait before a
  reopen is a uniform draw below a ceiling that doubles per consecutive open without progress,
  from 500 ms to 8 s and six reopens for an agent run and to 15 s without limit for a
  collaboration feed, an open that made progress, one that ended on a `reconnect` event and one
  that closed at or after its session token's expiry reset the count and are followed at once,
  every reopen resumes from the last event id, and an agent run's reader that stops reports the
  failure its last open failed with, or nothing where that open closed having delivered nothing.
- **`transport.events.stall`**, with `transport/event-stream-stall.json`: the wait for an
  event stream's answer is one attempt's time budget, an open stream that delivers nothing, not
  an event and not a comment, for 45 seconds, three missed heartbeats, is given up, each of the
  two is a `ConnectionError`, and anything the stream delivers restarts the window.
  `sdk/SPEC.md` §12 states both bounds.
- **`transport.response.envelope`**, with `transport/response-envelope.json`: a REST method
  returns its success envelope whole, payload at `data`, a resource's `etag` as sent and a typed
  null where the answer has no payload, and a Data API method returns the value of the
  operation's own field and refuses an answer without it.
- **`transport.errors.envelope`**, with `transport/error-envelope.json`: an error carries the
  answer's status, its entries, its first entry's code, the response's `extensions.metadata`
  exactly as sent, which tells a 409 refused by a lock from one refused by a concurrent write,
  its `X-Request-Id` and the rate-limit state its headers describe; a 429 alone carries the whole
  seconds its `Retry-After` named, so a 503 that names one is a `ServerError` carrying no wait;
  and a 402 is one class whatever its first entry's code, which it still reports. Its cases
  include entries that are no entry and Data API successes carrying errors.
- **`transport.errors.structural`**, with `transport/error-structural.json`: an SDK publishes
  one predicate for every error of the family and one for an error the API answered, each
  reading the name the error's type declares as data, a `DataError` from another copy of the
  SDK included.
- **`transport.retry.timeout`**, with `transport/attempt-timeout.json`: each attempt has its
  own time budget, 30 s by default, and an attempt that exhausts it is a `ConnectionError`
  repeated only where the operation declares itself idempotent or the request carries an
  `Idempotency-Key`.
- **`transport.session.observable`**, with `transport/session-observable.json`: the session
  engine is read as subscribe plus a snapshot.
- **`transport.pagination.walk`**, with `transport/pagination-walk.json`: a paged listing is
  walked by sending `limit` and the cursor reached under `query`, the caller's own `cursor`
  first and then each page's `next_cursor`, the rest of the caller's `query` sent on every
  request, until a page names no cursor or a ceiling on requests the caller states has been
  reached (there is none by default, so a listing is read to its last page); a page that holds
  no row and names a cursor is followed; a `next_cursor` the walk has already sent is refused with an `ApiError`, a page size
  outside 1 to 100 (50 by default) or a ceiling under one request is refused before any
  request, and a caller's cancellation settles the walk with the caller's own reason.
- **`sdk/SPEC.md` §4, paged listings.** How a paged listing is walked by cursor: what each
  request carries, the three ways a walk stops, its page size default and ceiling, and what a
  cancellation does.
- **`geo.units.convert`**, with `geo/units-convert.json`: a value converts between two units of
  one quantity through the exact factors that define them, a rate to a pace as its reciprocal,
  an angle through pi over 180, and an amount of data through decimal prefixes under the kilo
  and mega names and binary ones under the kibi and mebi names.
- **`geo.units.slope`**, with `geo/units-slope.json`: a slope converts between degrees, a
  percentage grade and a rise-over-run ratio through the tangent, and a descent keeps its sign.
- **`geo.camera.max-bounds-longitudes`**, with `geo/max-bounds-longitudes.json`: a pan lock
  narrower than a turn keeps its width with its west edge within one world, and a lock a turn
  or more wide is the whole world a hair under a turn around its centre.
- **`geo.camera.max-bounds-refusal`**, with `geo/max-bounds-refusal.json`: a pan lock that
  encloses no area, its west and east edges on one meridian or its south and north edges on one
  parallel, is refused before it reaches the renderer.
- **`geo.camera.pixel-padding`**, with `geo/pixel-padding.json`: a box grows by a screen
  padding through the ground resolution of 512-pixel tiles, with the centre latitude held
  within the latitudes the projection draws.
- **`geo.profile.split-duration`**, with `geo/split-duration.json`: a duration splits into
  whole hours and minutes rounded to the nearest minute, a remainder that rounds to sixty rolls
  into the hours, and a missing, zero or negative duration is none.
- **`geo.style.label-language`**, with `geo/label-language.json`: a label language is read
  from a language tag by its primary subtag, compared whole and without regard to case, an
  underscore separating subtags as a hyphen does, and a tag naming no supported language, or no
  tag, labels in English.
- **`geo.search.highlight`**, with `geo/search-highlight.json`: a query matches a title without
  regard to case or accents, a sharp s reading as the two letters it stands for and a Latin
  letter written with a stroke as the letter under the stroke, in the title and in the query,
  and the parts a title is drawn in are runs of the title as written, each made of code points
  with their combining marks. `sdk/SPEC.md` §7 states it.
- **`geo.longitude.wrap`**, with `geo/longitude.json`: a longitude is brought into [-180, 180)
  by whole turns, kept as written where it is already within [-180, 180], and the way from one
  to another is the signed short way round.
- **`geo.corridor.meters-to-route`**, with `geo/meters-to-route.json`: the distance from a point
  to an itinerary is the shortest distance to any of its segments in a local plane on the mean
  sphere, each segment kept in one piece the short way round the antimeridian and bridged across
  a vertex that names no place.
- **`geo.camera.bounds-of`**, with `geo/bounds-of.json`: the box around a set of positions is
  the narrower of its readings as written and across the antimeridian.
- **`geo.camera.normalize-bounding-box`**, with `geo/normalize-bounding-box.json`: a canonical
  box has each axis ordered, its west edge within one world, a box a turn wide written as the
  whole world, and its latitudes within the Web Mercator limit.
- **`geo.search.viewport-bounds`**, with `geo/viewport-bounds.json`: the box a
  viewport-restricted search sends is the camera's centre widened by 360 / 2^zoom degrees,
  capped at 90, and clamped so it never crosses the antimeridian or a pole.
- **`geo.search.rows`**, with `geo/search-rows.json`: a search result renders as a row
  identified by its kind and its own id, titled by its name, emphasizing what the query matched,
  and no row where its point names no position; its cases include POI distances.
- **`geo.search.filters`**, with `geo/search-filters.json`: a search filter shows a fixed set of
  result sections in render order.
- **`geo.profile.climbs`**, with `geo/climbs.json`: a climb opens at a 3 % grade over 300 m,
  closes once the grade has stayed under 1 % for 500 m, and is categorized by its length times
  its average grade.
- **`geo.profile.range-totals`**, with `geo/range-totals.json`: a stretch's ascent and descent
  are differences of one cumulative scan of the whole series, so an itinerary's stretches sum to
  its totals.
- **`geo.profile.resolve-waypoints`**, with `geo/resolve-waypoints.json`: a forward sweep in the
  order the waypoints are listed gives each its primary pass, so a loop's start and finish stand
  at zero and at the total.
- **`geo.profile.info-bands`**, with `geo/info-bands.json`: an analysis entry's vertex range is
  placed on the distance axis the elevation series walks, bands of no length dropped and
  touching bands of one value merged.
- **`geo.profile.characteristics`**, with `geo/profile-characteristics.json`: an itinerary's
  summary folds its segments' stored metrics and states what is missing.
- **`geo.profile.pace-clock`**, with `geo/pace-clock.json`: a pace in decimal minutes reads as
  an m:ss clock rounded to whole seconds before it is split, parses back, and travels through a
  numeric input as minutes plus seconds over 100.
- **`geo.profile.distance-ticks`**, with `geo/distance-ticks.json`: a distance axis is labelled
  on the 1, 2, 5 lattice of the reader's distance unit.
- **`geo.data.segment-groups`**, with `geo/segment-groups.json`: a segment group collapses at
  its first member into one leg carrying every member's lines, analysis ranges and figures.
- **`geo.style.label-relabel`**, with `geo/label-relabel.json`: a label that reads a name field
  reads the language's name with the default name as its fallback, and a label the walk cannot
  rewrite without changing what it says is left as it is, past a depth limit included.
- **`geo.i18n.bundle-resolution`**, with `geo/i18n-bundle.json`: a bundle of words resolves for
  a language in three layers, the base translation, the bundle's partial layer and the
  consumer's override, a handed-over translation included.
- **`geo.i18n.localized-name`**, with `geo/localized-name.json`: a catalogue entry is named in
  the reader's language, else in English, else by its slug.
- **`geo.layers.paint-zoom-range`**, with `geo/paint-zoom-range.json`: a tile specification
  paints from the lowest layer `zoom_min` to the highest `zoom_max`.
- **`geo.layers.data-geojson`**, with `geo/data-geojson.json`: a Data API answer draws as one
  GeoJSON feature per band, route, suggestion, place or POI, and a matrix as a weighted
  connector per solved pair of distinct locations, then a point per location.
- **`geo.layers.overlay-lookup`**, with `geo/overlay-lookup.json`: an overlay slug names the
  first overlay that carries it in the layers manifest's order, among the kind asked for.
- **`geo.terrain.slope-aspect`**, with `geo/terrain-slope-aspect.json`: the slope and aspect at
  a point are a central-difference gradient over the elevations one spacing to its north, south,
  east and west on the mean sphere; the aspect is the bearing of the descent, and none on flat
  ground.
- **`settled` on `AgentToolCallEvent` and `AgentConfirmRequiredEvent`**, an optional boolean,
  omitted when false. An agent run's stream (`getAgentRunEvents`) sets it on a replayed
  `tool-call` or `confirm-required` whose outcome the same replay holds, a `tool-result` or a
  `tool-abandoned` for the same `tool_call_id`. A client that reads a run again, after a page
  reload or a reconnect, neither runs a settled call nor asks about a settled confirmation; a
  replayed event without the marker has no outcome on the stream yet and is answered as a live
  one. A live event never carries it. Additive: a client that does not read the member behaves
  as before.
- **`sdk/PARITY.md`, deliberate divergences.** The TypeScript SDK keeps no specification of its
  own, so its departures from the contract are written there. The first: the loop that reads
  an event stream is implemented in `@mountaya/elements`, while the registry files the stream
  capabilities under the transport layer.
- **Cases on fixtures v0.6.0 carried that reach a rule the fixture stated and no case
  drove.** These add cases; the expected values that move are each named under Changed.
  - `transport/base-urls.json`: an override of one surface, and of two, leaves the others on
    their defaults, and an override moves its own surface, with an `overrides` input.
    `npm run check` holds a case to the default origin of its surface unless the case overrides
    that surface.
  - `transport/error-ladder.json`: a Data API answer that carries errors under a success status
    is a `DataError`, with a `surface` input.
  - `transport/date-decoding.json`: fractions of six and nine digits, read to the millisecond
    with the rest dropped, and a declared field's name inside an object the contract leaves
    open, with a `within` input.
  - `transport/apq-refusal.json`: a refusal by code alone, a refusal among other entries, and
    what the next operation on the same transport sends after a declined protocol, after a
    registration, and after a digest that could not be computed, with `ask` and `digest` inputs.
  - `transport/session-refresh.json`: a machine that sleeps past its deadline refreshes at the
    hop it was in, with `sleepsAtMs` and `sleepsForMs` inputs.
  - `geo/elevation-series.json`: a series thinned to a ceiling the case names, with a
    `maxPoints` input, and the declared ceiling of 500 as `constants.maxPoints`.
  - `geo/waypoint-summary.json`: a cut-off the caller can print, a cut-off over a stop, opening
    hours over both, a stop alone, and a description over the summary, with a `cutoffMoment`
    input; `copy` states the word and the clause templates as data, and `units` the reader's.
  - `studio/plugin-ids.json`: a tool that carries its plugin's id, one named as the id and a
    dot with nothing after it, tools that do not carry it, and a contribution id inside and
    outside its grammar, with `tool` and `contribution` inputs; and whether a tool has a name of
    its own past that prefix, which a name that ends at the dot has not, with an `ask` input.
  - `studio/share-link.json`: a read made with the token a link carries sends it as the
    `X-Share-Token` header and in no query parameter, and the rule of `studio.share.link` names
    each of the three verbs a write to the shared resource's `share-link`.
- **`studio.activities.engines`**, with `studio/activity-engines.json`: what an activity offers
  is read from its catalog capabilities alone, directions where `directions` is true and a
  freehand line where `linestring` is true, directions first, no engine where both are false,
  and a line alone while the catalog has not resolved.
- **`studio.segments.chain`**, with `studio/segment-chain.json`: a group's members and a
  duplication's selection are one contiguous run of the chain, in any order and never repeating
  an id, an id the chain does not hold fails the whole selection, the ids a surface may toggle
  are the two ends of a run of more than one segment and the segment either side of it, a
  selection that repeats an id is no run to the toggle either, and a member leaving a group of
  two dissolves it.
- **`studio.segments.merge`**, with `studio/segment-merge.json`: two adjacent segments merge
  unless they are drawn by different engines, sit on either side of a group boundary, would ask
  the router for more than 45 waypoints with their shared junction counted once, or are held by
  a collaborator, and the first of those that holds is the reason given.
- **`studio.drafts.disposition`**, with `studio/draft-disposition.json`: a change a map reports
  to a draft is previewed when it is programmatic, dropped when a person makes it while the
  co-pilot drives, and recorded otherwise.
- **`studio.time.solar-position`**, with `studio/solar-position.json`: solar position is the
  sun's airless altitude above the horizon at every instant, with no refraction added and the
  sun counted as set under -0.8333 degrees, and its azimuth clockwise from north, in degrees,
  for a point written longitude first, within the `angular` tolerance of a tenth of a degree.
  The expected values are computed from Meeus and checked against JPL Horizons airless, a sun
  on north included.
- **`studio.stores.observable`**, with `studio/store-observable.json`: a store is a read of the
  current value and a subscription that returns its own release, a write tells each subscriber
  once, and a released subscriber is told nothing.
- **`studio.map.preview-ownership`**, with `studio/map-preview-ownership.json`: the map's one
  preview overlay belongs to the first source that has something to show, in the order zone
  bands, draft, suggestion, untiled itinerary, a zone preview with no band shows nothing, a
  draft or a suggest session that holds nothing shows nothing either, an untiled itinerary's
  tile copy is suppressed while the overlay stands in for it, and only a draft is framed.
- **`studio.map.peer-ghosts`**, with `studio/map-peer-ghosts.json`: a collaborator's in-flight
  edit is drawn as a ghost, in the order the drafts are held, unless its author is not present,
  the local user is editing that segment or that zone, an id the two kinds share naming one of
  them alone, or a segment draft holds no line of two positions, and a zone's id is the part
  of its draft's key after `zone/`.
- **`studio.map.enrichment-overlays`**, with `studio/map-enrichment-overlays.json`: an active
  enrichment is drawn when the viewer holds `map-overlays`, which an organization member holds,
  and the manifest holds its slug, in the order the slugs are active and once where a slug is
  active twice, so an overlay the viewer may not draw is dropped before any tile is asked for.
- **`studio.map.poi-visibility`**, with `studio/map-poi-visibility.json`: a points-of-interest
  layer shows when the group that gathers its key is active, a layer whose key no group gathers
  shows always, and the fixture states the overlay's slug and the table of groups.
- **`studio.map.zone-time-reference`**, with `studio/map-zone-time-reference.json`: zone
  layers read a zone's time window against a pinned instant's own second, or against the start
  of the clock's minute when none is pinned, and a pin that names no instant is read as none.
- **`studio.map.overlay-instant`**, with `studio/map-overlay-instant.json`: a studio's
  time-dependent surfaces show a pinned instant as it is, or the start of the clock's minute
  when none is pinned, and nothing under a clock that reads no instant, which the fixture
  spells `{ "$number": "NaN" }`.
- **`studio.map.base-terrain`**, with `studio/map-base-terrain.json`: a studio's base terrain
  is the manifest's terrain for the stored slug, or its first terrain for a slug the manifest
  does not hold, drawn in the variant asked for, or in one the terrain publishes when it lacks
  that one, the light before the dark, with the elevation raster beside it only when one is
  named.
- **`studio.tools.dispatch`**, with `studio/tool-dispatch.json`: a dispatch answers the first
  refusal in a fixed order, a tool it does not know, a capability the context lacks, an input
  the schema rejects, a precondition the tool states, a confirmation declined, absent or
  failed, it runs the tool's function only past all five, and every outcome, a precondition or
  a function that throws included, is a result.
- **`studio.engines.lifecycle`**, with `studio/engine-lifecycle.json`: an engine asks for
  nothing until it has a subscriber, parks on the last release, abandoning the request on its
  way, and resumes on the next subscription by asking again, shows no answer to a question it
  has moved on from, one that lands late included, and is inert once it is disposed, keeping
  the answer it showed.
- **`studio.agent.replay`**, with `studio/agent-replay.json`: a replayed tool call or
  confirmation the stream marks `settled` is neither run nor asked about again, the same id sent
  again without the marker included, and no tool call id is run or asked about twice in one
  session.
- **`studio.embed.framing`**, with `studio/embed-framing.json`: an embed's pan lock covers the
  wider and the taller of the canvas its renderer holds and the canvas the page has laid out, a
  size with no area measures nothing, as one not measured yet does, a fit waits while the two
  differ and one that paints meanwhile settles nothing, a settled view
  is not framed again when its canvas grows, each content switch settles exactly once, a changed
  configured itinerary with none active and none expected settles the base map once more, and an
  expectation that rises in a later configuration is owed a settle of its own.
- **`studio.zones.geometry`**, with `studio/zone-geometry.json`: a circle, a sector and a sensor
  zone are each one closed ring of positions offset from a center on the sphere of the declared
  radius, a ring's longitudes are counted on from its center's, past 180 or below -180 where it
  crosses the antimeridian, and a full-turn sector is the circle. `sdk/SPEC.md` §8 states it.
- **`PublishableKeyScope`**, the enum a publishable key's scopes are drawn from: `publishing`,
  `studio-embedded`, `tiles`, `data`, `mcp` and `management`. Each names a product, except
  `management`, which names the organization's own account. `studio-embedded` is the new one:
  Embedded Studio, the editor mounted inside an integrator's own product, and the scope a key
  needs on every operation that acts as a member.
- **`studio-embedded` on `Capability`**, between `data` and `white-label`: the capability the
  `studio-embedded` scope opens. It is granted by the organization's agreement, as every
  product but the Data API is.
- **`x-pkey-scope-includes`**, a schema extension declared once, on `PublishableKeyScope`. It
  maps a scope to the scopes it includes and states one inclusion, `studio-embedded` over
  `publishing`: an operation whose `x-pkey-scope` is `publishing` accepts a key carrying either,
  and on the Map Studio API such an operation passes for a key carrying `studio-embedded` when
  the organization holds Map Publishing, or Embedded Studio and Map Studio. `x-pkey-scope`
  itself stays a single value. `check:composition` admits the extension, `check:auth` holds its
  names to the enum, and `sdk/model.json` states it as `includes` on the member that includes.
  The README documents it under the enum extensions.
- **`503` on the five operations that change what an organization is billed**:
  `postOrganizationBillingProvision`, `postOrganizationBillingPaymentMethod`,
  `postOrganizationBillingPaymentMethodSetDefault`, `deleteOrganizationBillingSubscription` and
  `postOrganizationBillingSubscription`. They run one at a time for an organization, and one
  that finds another still running answers `SERVICE_UNAVAILABLE` with the change not made, so
  the same request can be sent again. Each declares `x-idempotent: true`, so an SDK repeats it.
- **`awaiting_agreement` on `Organization`**, required: whether the organization was created to
  be covered by an agreement with Mountaya and none has been set yet. It grants nothing, and
  tells a client to wait for the agreement rather than to ask for a card.
- **`agreement_requested` on `OrganizationCreateParams`**, optional and false by default: the
  creator chose to be covered by an agreement rather than by a card. `postOrganization` records
  it, and the organization holds no product until its agreement grants the ones it names.
- **`organization_id` on `getLayers`, `getOverlaySpecification` and `getOverlayTile`**, the
  shared parameter `OrganizationIdQuery`: the studio scope a map draws its overlays for. A
  malformed value is a `400`. Under a publishable key or a share token it may name only the
  credential's own organization, any other being a `403`, and changes nothing but being echoed.
  From Mountaya's web application, omitted, it is the person's own space, which draws the points
  of interest alone; an organization the person is a member of draws every overlay when it
  holds Map Studio and the points of interest alone when it does not; any other identifier is a
  `404`. A specification carries the same `organization_id` in every overlay URL template under
  `sources[].tiles`. `getLayers` declares `400` and `404` for it.
- **A monthly allowance on the Data API and on the Tile API.** An organization's agreement may
  set one, and none is set unless it does. On the Data API it counts the root fields its own
  clients (`api`, `mcp`) have answered without an error over the current calendar month in UTC;
  on the Tile API, the tiles its own clients (`api`) and its hosted embed (`embedding`) draw,
  never a share link's or an Embedded Studio's.
  Once it is spent a request is a `429` carrying `Retry-After`, the whole seconds until the next
  month begins in UTC. It is checked before the per-minute limit, and a request it refuses is
  not counted against that limit. No error code is added.
- **`maxItems` on `ItineraryImportConfirmParams.segments`, 1,000, and `.waypoints`, 5,000**: a
  bound on the size of one request, not on what an itinerary may hold. A preview proposes at
  most 60 segments, and a confirm over either bound is a `400` naming the field.
- **`waypoints-truncated` on `ImportWarning`, and `maxItems` 5,000 on
  `ItineraryImportPreview.waypoints`**: a preview proposes at most the 5,000 waypoints a confirm
  takes, the first 5,000 of a source carrying more, and reports `waypoints-truncated` once in
  `warnings`, so the draft confirms as it stands. `postItineraryPreview` and
  `ItineraryImportConfirmParams.waypoints` say so.
- **A Tile API `429` for share-token probing**: a share token not resolved moments earlier,
  from an address that has presented too many unknown share tokens within the minute, is a
  `429` whose `Retry-After` is the seconds left in that minute. A share token resolved moments
  earlier is never refused this way. The Tile API's `TooManyRequests` response and its
  `Retry-After` header, the README's rate limits, the Map Studio API's introduction and
  `sdk/SPEC.md` §2 and §3 say so, and the description of `transport/retry-after-header.json`
  names the answers that carry the header.
- **"Which refusal you get first"**, in the introductions of the Map Studio API, the Tile API
  and the Data API: the order in which the checks answer a request that fails several, step by
  step, each with its status, its code and what fixes it, under a publishable key with or
  without a session token, under a share token, and through Mountaya's MCP server. On the Map
  Studio API a body over its ceiling is a `413` first, then the path and the method, then the
  credential, the key, the organization's standing, the calling page (`403`) and the session
  token (`401`), so the body of a request whose credential is refused is never read; then the
  request is validated (`400`); then the organization in the path (`403`), the product (`402`),
  the scope (`403`) and the user the request acts as (`403`); then the `Idempotency-Key`; then
  the operation's limits (`429`); then the operation's own checks. The README points to it,
  and `sdk/SPEC.md` §3 says an SDK raises the class of the first check a request fails.
- **`x-pending-invitee: true`**, a registered operation extension, on `getMyInvitations`,
  `postMyInvitationAccept`, `deleteMyInvitation` and `getMyOrganizations`: the four operations
  a user whose invitation is still waiting is answered by, as a member is. `check:auth` holds
  it to the bare boolean `true`, beside `x-acting-user: required`, under `/v1/me`, and the SDK
  model carries it as `credentials.pendingInvitee`.
- **A Data API time budget**: every operation is answered within 30 seconds, or with a `504`
  coded **`GATEWAY_TIMEOUT`**, which the SDL's `ErrorCode` now declares. The SDK model carries
  the budget on every Data API operation as `timeoutMs`, so a client waits 35 seconds by
  default, as `sdk/SPEC.md` §2 and `transport/timeout-budget.json` state.
- **`404` on `getMyPreferences` and `patchMyPreferences`**, the account the session token names
  not existing, answered opaquely. `getMyPreferences` no longer declares a `502`.
- **`402` on `postOrganizationBillingPaymentMethod`**, and a second cause of the `402` of
  `postOrganizationBillingSubscription`: before either opens a Data API subscription, every
  invoice the organization still owes, open or uncollectible, those of an ended subscription
  included, is collected, on the card being saved or the default payment method, and one that
  cannot be collected refuses the opening. The same `402` refuses the opening while another
  organization owes an invoice (uncollectible, or open after an attempt) that a payment on the
  same card, recognized by its number, failed to pay; a card merely on file there, or an
  invoice whose payment is still processing, refuses nothing, and nothing of that
  organization's is charged. Nothing is opened, and a card being saved is kept without
  becoming the default.
- **`bbox` on `TileSpecification`**, optional and nullable, carried by `getCollectionSpecification`
  alone and left out by every other specification: `[west, south, east, north]` in WGS 84
  degrees, the four-tuple of `Boundaries.bbox`, the narrower of the box as written and the box
  across the antimeridian, which has west greater than east as RFC 7946 §5.2 writes it (a client
  hands MapLibre's `fitBounds()` east plus 360 for one), spanning every line and point
  of the collection's itineraries its tiles draw for the same credential, the same `surface` and
  the same resolved `with_itineraries`, each as it is drawn (the published snapshot under a key
  alone, a session token naming nobody, a collection share token and `surface=published`, the
  draft under a session token naming a member). Zones never count toward it, it is not clipped to
  the organization's geographic boundaries, and it is null when the tiles draw no itinerary. A
  client fits its camera to it, so an embedded collection opens on the whole collection.
  `getCollectionSpecification` takes **`surface`** (`SurfaceQuery`) for it, as the collection
  tile does.
- **The base map through the Tile API.** `getTerrainStyle`
  (`/v1/terrains/{terrain}/{variant}/style`), `getTerrainTileJson`
  (`/v1/terrains/{terrain}/{variant}/tiles.json`), `getTerrainTile`
  (`/v1/terrains/{terrain}/{variant}/{z}/{x}/{y}`), `getTerrainSprite`
  (`/v1/terrains/{terrain}/{variant}/sprites/{sprite_file}`), `getTerrainSourceTile`
  (`/v1/terrain-sources/{terrain_source}/{z}/{x}/{y}`), `getGlyph`
  (`/v1/glyphs/{fontstack}/{glyph_range}`), `getElevationTileJson` (`/v1/elevation/tiles.json`)
  and `getElevationTile` (`/v1/elevation/{z}/{x}/{y}`), under the `Terrains` tag, with the path
  parameters `TerrainPath`, `TerrainVariantPath`, `TerrainSpriteFilePath`, `TerrainSourcePath`,
  `GlyphFontstackPath` and `GlyphRangePath`. They take the credentials an overlay tile takes,
  share tokens included, carry `x-sdk-ignore`, and answer the base-map provider's documents with
  every address rewritten to this API: the style as **`TerrainStyle`**, a TileJSON document as
  **`TileJson`** and a sprite index as **`TerrainSpriteIndex`**, outside the envelope, the bytes
  of every tile, sprite sheet and glyph range, and the provider's `Cache-Control`. A `TileJson`
  declares its version in its `tilejson` member, the version the provider's document carries,
  which Mountaya does not set. A style source that fetches tiles carries its `tiles` template on
  `getTerrainSourceTile`, and one naming no address, such as the provider's attribution-only
  source, is left as the provider wrote it. What they
  serve, and what the checks before their routes refuse, is recorded under the new
  **`terrain`** member of `UsageTileResourceType`, never under `unknown`, and never counted
  toward the per-minute limit or the monthly allowance, so a spent allowance never refuses
  them; `unknown` and the `resource_type` filter of `getOrganizationUsageTiles` say so. Each
  is held on every surface to one bound of its own, 6,000 a minute per calling address,
  reported as policy `"address"` under a key or a share token, and to none of the surface's
  other bounds; the Tile API introduction's "What is counted", its `TOO_MANY_REQUESTS` row and
  its refusal order say so. The zoom bounds and geographic boundaries do not apply to them. `TerrainVariant` is shared by both surfaces.
- **`x-pkey-scope-needs`** on `PublishableKeyScope`, `{studio-embedded: [tiles, data]}`: the
  scopes a key must carry beside another one. `check:auth`, `check:composition` and the SDK
  model read it, and a scope member carries them under `needs` in `sdk/model.json`.
- **`duration` and `ends_at` on `SubscriptionDiscount`**, both required: how long the discount
  lasts (`once`, `repeating` or `forever`, the promotion-code preview's vocabulary), and when a
  `repeating` one stops applying, null for the other two.
- **The proof of `transport.data.selection` widened.** `field-selection.json` selects fields out
  of the tree's order, `two-scalars-named-out-of-tree-order` and
  `nested-named-out-of-tree-order`, and expects the document in the tree's order, so an SDK
  that prints in the caller's order fails. No expected value changed.
- **`interrupted` on `StreamReconnectReason`**: the server could not keep delivering a
  stream's events, its reader having fallen behind or its subscription having been lost. The
  stream writes a last `reconnect` event naming it and closes; reopen at once with
  `Last-Event-ID`, and the durable events written in between are replayed. Every event
  stream, `getItineraryEvents`, `getZoneEvents`, `getOrganizationEvents` and
  `getAgentRunEvents`, says so, and `sdk/SPEC.md` §12 reads it as the other reasons are read.
- **`413` on `getItineraryExport`**, and `PAYLOAD_TOO_LARGE` on the Data API's `itinerary` and
  `exportItinerary`: an itinerary of more than 500,000 positions, every position of its
  segments' geometry, the vias of its routed lines included, plus one per waypoint, is more
  than one answer carries. It is counted over the whole itinerary, a single segment's export
  included, and answered after every other refusal, the `404` of a surface not served
  included. `PAYLOAD_TOO_LARGE` in `ErrorCode` says so.

### Changed

- **Data API bounds**: `IsochronesInput.locations` one to five and `range` one to six values,
  each above zero and at most 7,200 seconds or 25,000 meters; `MatrixInput.locations` 2 to 50,
  and `sources` and `destinations` at most 50 each; `SuggestionSeedsInput.exclude` at most 100.
  Every `429` carries `Retry-After`; the per-minute limit counts requests, of up to four root
  fields each, and the monthly allowance root fields answered without an error.
- **`getItineraries`** answers a flat page of `Itinerary`, not groups.
- **`postItinerarySegmentMerge`** answers `409` `CONFLICT` for the last segment of a chain, and
  for two segments of different modes or of different groups; **`deleteItinerarySegment`**
  answers `409` for an interior segment; **`postItinerarySegmentGroup`** and
  **`patchItinerarySegmentGroup`** answer `409` for a segment that belongs to another group,
  naming its position in `segment_ids`. Each was a `400`. Every write to an itinerary's parts,
  and `patchZone`, states that a body it refuses is a `400` before any peer's lock is looked at.
- **`postOrganizationBillingPaymentMethod`** answers a setup intent of another organization
  with the `404` an unknown one gets, where it answered `403`, and an unknown one with that
  `404` where it answered `400`. A setup intent of the organization that has not succeeded and
  is not processing, or that carries no payment method, is a `409` at `setup_intent_id`, where
  it was a `400`. The `400` at `setup_intent_id` is left to a card with no address to tax and to
  a card refused as the subscription opens.
- **`ResponseMetadataIdempotentAnswer.status`** runs to `599`, the `5xx` a request answered
  after its write was made being one of the answers `IDEMPOTENCY_ANSWER_UNAVAILABLE` names.
- **`PaginationCursor`** is bound to the operation, the scope it listed and the tier of the
  credential it was issued to, besides its filters and `sort`, and is never longer than 1024
  characters. `sdk/SPEC.md` §4 and `transport/pagination-walk.json` follow an empty page that
  names a cursor, the case `follows-an-empty-page-that-still-names-a-cursor`: only a null
  `next_cursor` ends a walk. `getItineraries` says an itinerary edited during a walk ordered by
  `updated_at` moves in that order.
- **What a shared cache may still serve** is stated wherever a change governs the next
  request: revoking a key, narrowing its scopes, taking an itinerary's publication down and
  removing or rotating a share link have Mountaya answer the next request accordingly, while
  an answer a shared cache already holds is served until its `Cache-Control` lifetime runs
  out, at most 5 minutes for a public tile, 6 for a published itinerary read or its pace and
  25 hours for the layer catalog.
- **`SubscriptionStatus`'s `active`, `BillingUnitKind`'s `per-request` and
  `deleteOrganizationBillingSubscription`** state the billing period: metered from the first
  whole UTC day after the subscription opens, invoiced at the end of each period, a month
  counted from the day it opened, and, for a subscription ended, its last period's usage
  invoiced then, its last day included.
- **The Tile API** counts no `HEAD` and no specification as usage, served or refused; the
  Data API's `search` fails as a whole, uncounted, when every enabled target fails.
- **`ApiKey`** and the README say a secret key also authenticates the MCP server's key mode,
  with `X-Secret-Key` beside `X-API-Key`, and that the MCP server takes an OAuth bearer token of
  scope `mcp`; the README, `SessionToken` and the Tile API say the query forms of the key and
  the session token are read on the Tile API and the Data API, where a value present without
  its prefix is a `401`.
- **`EmbeddedStudioSafetyRules.domains`** says the allowlist is checked against the page a
  browser names, and is no access control on the key: a request naming no page is not checked.
- **The SDL** no longer says the REST `limit` ceiling is 50 on `GeocodeInput`,
  `ReverseGeocodeInput`, `PoisInput` and `SearchInput`.
- **`check:breaking`** fails in a clone holding no `v*` tag, naming the tag CHANGELOG.md says
  should exist.
- **`postItinerarySegment`** answers `201` with the `ItineraryWithDetails` and
  `extensions.metadata.created.id`, and inserts with `before_segment_id`.
  `patchItinerarySegment`, `deleteItinerarySegment`, `postItinerarySegmentMerge`,
  `postItinerarySegmentSplit` (`201`, the new second segment), `postItinerarySegmentGroup`,
  `patchItinerarySegmentGroup`, `deleteItinerarySegmentGroup`, `postItineraryWaypoint`,
  `patchItineraryWaypoint` and `deleteItineraryWaypoint` answer the `ItineraryWithDetails`.
- **`patchItinerarySegmentMode`** is **`postItinerarySegmentConvert`**
  (`POST .../segments/{segment_id}/convert`), and `SegmentModeParams` is
  **`SegmentConvertParams`**.
- **`postItineraryPublish`** and **`deleteItineraryPublish`** are
  **`postItineraryPublication`** and **`deleteItineraryPublication`**
  (`/v1/itineraries/{itinerary_id}/publication`). Unpublishing what is not published answers
  `200`.
- **`postItineraryShare`**, **`deleteItineraryShare`** and **`postItineraryShareRotate`** are
  **`postItineraryShareLink`**, **`deleteItineraryShareLink`** and
  **`postItineraryShareLinkRotate`** (`.../share-link`), and the collection's the same:
  **`postCollectionShare`**, **`deleteCollectionShare`** and **`postCollectionShareRotate`** are
  **`postCollectionShareLink`**, **`deleteCollectionShareLink`** and
  **`postCollectionShareLinkRotate`**. Minting answers `201` the first time and `200` after;
  removing a link that is not there answers `200`; rotating one that is not there is a `409`.
- **`postCollectionItineraries`**, **`postCollectionZones`** and **`patchCollectionItinerary`**
  answer `200` with the `Collection`.
- **`patchZone`** is refused `409` with `ResponseMetadataLockConflict` while another member holds
  the zone's lock.
- **`getOrganizationItinerariesEvents`** is **`getOrganizationEvents`**
  (`/v1/organizations/{organization_id}/events`), and carries zone and collection changes as
  well.
- **`getAiProviders`** is at `/v1/ai-providers`, and **`getOrganizationAiConfig`** and
  **`deleteOrganizationAiConfig`** are **`getOrganizationAiProviderConfig`** and
  **`deleteOrganizationAiProviderConfig`** at `/v1/organizations/{organization_id}/ai-provider-config`.
  The read answers the configuration or `null`; deleting one that is not set answers `200`.
- **`putOrganization`** is **`patchOrganization`**, a merge; `OrganizationUpdateParams.name` is
  optional.
- **`getOrganizationMembers`** lists members who have joined, with a `role` filter.
  `OrganizationMember.id` is **`user_id`**, `status` is removed, and it gains `joined_at`.
- **`postAgentRun`** answers its `202` with an `AgentRun` in `data`; a start is made once per
  `Idempotency-Key`. Under a publishable key a non-empty `server_tools` is a `400`.
  `postAgentRunFeedback` is `x-idempotent: true`.
- **`postSession`** answers **`200`**, `x-idempotent: true`. Only refused requests count per
  calling address.
- **`getOrganizationPublishableKeys`** takes a `scope` filter; `deleteOrganizationPublishableKey`
  answers `200` with the revoked `PublishableKey` and its `ETag`, for a key already revoked as
  well, where it answered `data: null`.
- **`getOrganizationUsageTiles`** answers `UsageTilePoint` (was `UsageTilesPoint`); on both
  usage reads, `start_at` after `end_at` and a range of more than 366 calendar days, an `end_at`
  more than 365 days after `start_at`, are a `400`, the second at both parameters. A lone
  `start_at` reaches 365 days after it at most, and a lone `end_at` starts 365 days before it.
  A lone `start_at` after the last day of the current month opens no range: a `400` with one
  entry, at `start_at`.
- **`postOrganizationBillingProvision`** answers the `BillingInfo`;
  **`postOrganizationBillingSetupIntent`** is **`postOrganizationBillingPaymentMethodSetup`**
  (`POST .../billing/payment-methods/setup`); **`postOrganizationBillingPaymentMethod`** answers
  `201` with the `PaymentMethod` the first time and `200` after;
  **`postOrganizationBillingPaymentMethodDefault`** is
  **`postOrganizationBillingPaymentMethodSetDefault`** (`.../set-default`), answering the
  `PaymentMethod`; `getOrganizationBillingInfo` answers `null` with no billing account.
- **`deleteOrganizationBillingPaymentMethod`** and
  **`postOrganizationBillingPaymentMethodSetDefault`** answer `404` for an identifier naming none
  of the organization's payment methods, another organization's and one already detached included,
  as for an identifier naming nothing, where they answered `403`; a second detach is that `404`
  unless it repeats the first one's `Idempotency-Key`, which replays the first answer.
  `deleteOrganizationBillingPaymentMethod` runs alone for its organization, like every billing
  change, and answers `503` while another one runs.
- **`Organization`** carries `white_label` on every read, and `etag`.
- **`AiProviderConfig`** is the configuration, or `null` where none is set; `configured` is
  removed.
- **`ZoneSource`** routing under a key is `studio-embedded` usage, never counted as a Data API
  request.
- **Every no-payload `2xx`** declares `data: {type: "null"}`.
- **The Tile API** answers `HEAD` beside `GET`, sends `308` for a path not in its canonical form
  before the credential is read, and carries `Retry-After` on every `429`. Any other method on such
  a path is answered as it is on the canonical path, never `404`: a write `405` before the
  credential is read, and an `OPTIONS` that is not a preflight `405` after it.
- **Versioning**: below 1.0 a MINOR tag may break without a window; from 1.0 an `operationId` is
  frozen and retired with `deprecated: true`, `Deprecation` and `Sunset`, over at least 180 days
  and two MINOR tags.
- **An itinerary this credential reads as published, and is served nothing of, answers `404` on
  every operation that names it.** On every itinerary write (`patchItinerary`,
  `deleteItinerary`, `postItineraryPublication`, `deleteItineraryPublication`,
  `postItineraryShareLink`, `deleteItineraryShareLink`, `postItineraryShareLinkRotate`,
  `postItinerarySegment`, `patchItinerarySegment`, `deleteItinerarySegment`,
  `postItinerarySegmentMerge`, `postItinerarySegmentSplit`, `postItinerarySegmentConvert`,
  `postItinerarySegmentGroup`, `patchItinerarySegmentGroup`, `deleteItinerarySegmentGroup`,
  `postItineraryWaypoint`, `patchItineraryWaypoint`, `deleteItineraryWaypoint`), another
  organization's public itinerary that has never been published, has been taken down, or whose
  organization's agreement does not include Map Publishing is a `404`, the answer `getItinerary` gives
  it, where it was a `403`; the `403` stays while its publication is served.
  `postCollectionItineraries` answers it `404` rather than the containment `400`,
  `getItinerarySpecification` `404` rather than a specification, and `getItineraryExport` `404`
  before the personal `403` and before `format` and `variant` are checked. A personal itinerary, which is never
  published, is a `404` to every caller but the person whose itinerary it is on
  `getItineraryExport` and on the `surface=published` reads of `getItinerary`,
  `getItineraryPace` and `getItineraryTile`, where it was a `403`; `exportItinerary` answers it
  NOT_FOUND rather than FORBIDDEN.
- **The three operations on an agent run already started leave the member to the run.** Under a
  publishable key, `postAgentRunInput`, `getAgentRunEvents` and `postAgentRunFeedback` act as the
  user the session token names and ask nothing else of that user, and they ask for Embedded
  Studio alone. A member who left the organization, was removed from it or holds a role that
  reads only, sending to or connecting to the run they started, is answered the `404` an
  unknown run gets, and the run is closed, where it was a `403` that left the run going. The
  organization the run acts in not holding Map Studio is the run's own `402`, which closes it,
  where the scope gate answered it and the run went on. A rating is accepted whatever role the
  member who started the run holds, and asks for no product beyond Embedded Studio. No status is
  added or removed. The three descriptions with their `402`, `403` and `404`, the
  `studio-embedded` member of `PublishableKeyScope`, the Map Studio API's introduction and the
  README say so.
- **Every `studio-embedded` operation requires a session token naming the member it acts as**, a
  breaking change: its `security` is the publishable key and the session token together, with no
  bare-key alternative, and the user the request acts as is the one the token names, which
  `postSession` mints with `user_id`. A publishable key without a token naming a user is a
  `401`, answered before the product, the scope and the acting user. So a key that ships in a
  page acts as nobody on its own. The operations: `deleteCollection`,
  `deleteCollectionItinerary`, `deleteCollectionShareLink`, `deleteCollectionZone`,
  `deleteItinerary`, `deleteItineraryPublication`, `deleteItinerarySegment`,
  `deleteItinerarySegmentGroup`, `deleteItineraryShareLink`, `deleteItineraryWaypoint`,
  `deleteMyInvitation`, `deleteZone`, `deleteZonePublication`, `getAgentRunEvents`,
  `getCollectionShareLink`, `getItineraryEvents`, `getItineraryShareLink`, `getMyInvitations`,
  `getMyOrganizations`, `getMyPreferences`, `getOrganizationEvents`, `getZoneEvents`,
  `patchCollection`, `patchCollectionItinerary`, `patchItinerary`, `patchItinerarySegment`,
  `patchItinerarySegmentGroup`, `patchItineraryWaypoint`, `patchMyPreferences`, `patchZone`,
  `postAgentRun`, `postAgentRunFeedback`, `postAgentRunInput`, `postCollection`,
  `postCollectionItineraries`, `postCollectionShareLink`, `postCollectionShareLinkRotate`,
  `postCollectionZones`, `postItinerary`, `postItineraryCollab`, `postItineraryDuplicate`,
  `postItineraryImport`, `postItineraryPreview`, `postItineraryPublication`,
  `postItinerarySegment`, `postItinerarySegmentConvert`, `postItinerarySegmentGroup`,
  `postItinerarySegmentMerge`, `postItinerarySegmentSplit`, `postItineraryShareLink`,
  `postItineraryShareLinkRotate`, `postItineraryWaypoint`, `postMyInvitationAccept`, `postZone`,
  `postZoneCollab` and `postZonePublication`. Every one of them states the rule in its
  description, and `check:auth` holds every `studio-embedded` operation to the key-and-session
  pair, as it holds every `management` one. A `management` write requires a token naming a
  user too, while a `management` read keeps accepting a token minted without one.
  `require_session_token` therefore governs the `publishing` reads and the Tile API alone.
  `ApiKey`, `SessionToken`, `PublishableKeyScope`,
  `EmbeddedStudioSafetyRules.require_session_token`, `ShareToken`, both introductions, the
  README and `sdk/SPEC.md` §1, §3 and §6 say so.
- **`transport.credentials` reads the acting user from the session token.** The cases that sent
  `X-User-Id` are removed (`publishable-key-session-token-and-user`,
  `publishable-key-with-an-acting-user`, `acting-user-read-with-a-user`,
  `acting-user-read-without-a-user-is-refused-locally`,
  `write-without-a-user-is-refused-locally` and `session-write-with-a-session-and-an-acting-user`).
  A case's `actingUser` input is the operation's `x-acting-user`, and a `sessionToken` written as
  an object is a session source reporting the user its token was minted for: an operation
  declaring `required` is refused with a `ConfigurationError` before a request leaves the process
  under a source reporting a token minted for no user
  (`a-required-user-under-a-session-naming-none-is-refused-locally`) or with no session token at
  all (`a-required-user-with-no-session-is-refused-locally`), and sent where the client is not
  told whom its token names; no header names the user
  (`a-session-naming-a-user-sends-no-header-for-the-user`). `secret-key` expects a
  `ConfigurationError`: a secret key is refused locally on every operation it does not
  authenticate, and cases are added for `postSession` and for an operation that takes no
  credential.
- **A `management` read under a session token that names a user asks that user's role.** It is
  answered only while that user holds the role the read asks of a member of the organization,
  and is otherwise the `403` a member without that role gets, where it was served alike whoever
  the token named. A user who has left the organization, or whose invitation is still pending,
  holds no role. Any role reads `getOrganizationMembers`, `getOrganizationInvitations`,
  `getOrganizationInvitation`, `getOrganizationSettings` and `getOrganizationAiProviderConfig`;
  the owner or admin role reads `getOrganizationPublishableKeys`,
  `getOrganizationPublishableKey`, `getOrganizationUsageTiles`, `getOrganizationUsageData`,
  `getOrganizationBillingInfo`, `getOrganizationBillingInvoices`,
  `getOrganizationBillingPaymentMethods`, `getOrganizationBillingSubscription` and
  `getOrganizationBillingPromotionCode`. The two catalogs, `getAiProviders` and
  `getBillingProducts`, ask no role of anyone. A token minted for `api` without a user is still
  answered whatever role anyone holds, so one minted for a key carrying `management` stays on
  the integrator's backend; one minted for `studio-embedded` without a user is the `401` a key
  alone gets. Each of those
  operations states its role in its description and its `403`, and `SessionToken`, the
  `management` member of `PublishableKeyScope`, `SessionCreateParams.user_id`, `postSession`, the
  Map Studio API's introduction and the README say so.
- **A `publishing` read reached through the `studio-embedded` scope passes on either product
  set**: the organization holds Map Publishing, or it holds Embedded Studio and Map Studio, so an
  organization that edits in an Embedded Studio reads its work back without Map Publishing. A key
  carrying `publishing` alone is still asked for Map Publishing, and on the Tile API the tiles of
  Mountaya's hosted embed are asked for Map Publishing whichever scope the key carries. The `402`
  of `getActivities`, `getLayers`, `getItineraries`, `getItinerary`, `getItineraryExport`,
  `getItineraryPace`, `getZones`, `getZone`, `getCollections`, `getCollection`,
  `getCollectionItineraries`, `getCollectionZones` and `getOrganization` says so, as do
  `PublishableKeyScope`, `x-pkey-scope-includes` in the README and the errors section of the Map
  Studio API's introduction.
- **Some `studio-embedded` operations ask for Embedded Studio alone**, and not for Map Studio,
  so they answer when the organization's agreement does not include Map Studio: the nine acts
  that take something down, `deleteItinerary`, `deleteItineraryPublication`,
  `deleteItineraryShareLink`, `deleteCollection`, `deleteCollectionItinerary`,
  `deleteCollectionZone`, `deleteCollectionShareLink`, `deleteZone` and
  `deleteZonePublication`; every operation under
  `/v1/me`, `getMyOrganizations`, `getMyInvitations`, `postMyInvitationAccept`,
  `deleteMyInvitation`, `getMyPreferences` and `patchMyPreferences`, which concern the person
  alone; and the three operations on an agent run already started, which leave Map Studio to the
  run. Their `402` texts say so, and so does the `studio-embedded` member of
  `PublishableKeyScope`.
- **`speed` takes `maximum: 999.99`** on `SegmentCreateParams`, `SegmentUpdateParams`,
  `ItineraryImportConfirmSegment`, `SegmentGroupCreateParams` and `SegmentGroupUpdateParams`,
  where a larger value is a `400` naming it, and on what is read back or proposed,
  `ItinerarySegment`, `ItinerarySegmentGroup` and `ProposedSegment`, whose speed is null when the
  source file describes one outside the bounds the confirm step accepts.
- **`getItineraryTile`'s `Cache-Control` sends `immutable` on a draft alone**: a published
  snapshot is `public, max-age=300`, or `private` for a private itinerary, whether or not the
  request carries a `revision` token, and the `revision` parameter says so. A draft tile is
  `immutable` only when it was cut from the version of the itinerary's tiles the server holds;
  one it could not tie to that version is `private`, token or not.
- **`postCollectionZones`** answers a zone from another organization whose publication the
  credential is served with a `400` naming its position in `zone_ids`, as
  `postCollectionItineraries` does for an itinerary, and one it is served nothing of with the
  `404`, as that zone's own read answers it.
- **What decides the hosted embed's tiles is stated**: a Tile API request is taken for
  Mountaya's hosted embed, and checked against `publishing`, when its `Origin`, or failing that
  its `Referer`, names a page on Mountaya's own domain, which only a browser guarantees. The
  Tile API's introduction and the `tiles` member of `PublishableKeyScope` say so. Nothing moves
  on the wire.
- **`domains` on `EmbeddedStudioSafetyRules` says what an entry is and what an empty list
  frames.** An entry is `host[:port]`: a host name of letters, digits, hyphens and underscores,
  `localhost`, an IPv4 address or a bracketed IPv6 address, optionally with a port. A scheme, a
  path, a query, a wildcard or `null` is a `400` naming the entry on `patchOrganizationSettings`.
  An empty list lets every page call the API with the organization's keys, as it did, while
  Mountaya's hosted embed is framed only by a site the list names, so with none listed no site
  but Mountaya's own frames it. A listed host with an underscore, or an IPv6 address, passes the
  API but cannot frame the hosted embed, since no browser accepts either in a `frame-ancestors`
  policy. `OrganizationCreateParams`, `postOrganization` and the calling-page refusal in both
  introductions say so.
- **A request from Mountaya's web application is neither counted nor held to the Data API's and
  the Tile API's limits**, held instead to bounds of its own per person: 300 Data API requests,
  6,000 tiles and 3,000 Map Studio API reads a minute. The README's rate limits and the SDL's
  `429` now state it. The SDL
  also states the unit of the Data API's monthly allowance, one request for each root field
  answered without an error, the `BACKCOUNTRY_SKIING` refusal of `isochrones` and `matrix` at
  `["input", "activity"]`, and the `BAD_REQUEST` under status 200 a persisted-query request is
  answered when its extension cannot be read, names another protocol version or carries a hash
  that does not match its document. Nothing moves on the wire.
- **Descriptions that disagreed with the contract**, with nothing moving on the wire:
  `EmbeddedStudioSafetyRules` holds a share token to `with_overlays` as well as
  `with_overlays_control`; the Map Studio API's introduction says a share token is answered
  `401` when its organization's agreement cannot be read, and the Tile API's introduction says
  it too; a share link spends no per-minute limit of the organization's keys (`ShareToken`, the
  Tile API's introduction); `PaymentRequiredResponse`, `Errors` and `BadRequestResponse` are
  described per surface, so the Tile API's speak of no card and no request body, and its
  `UNAUTHORIZED` row and `SessionToken` name the token Mountaya's MCP server holds for its own
  requests; the tile code samples join `publishable_key` to a template that already carries a
  query with `&`; `UsageTileResourceType`, `UsageDataResourceType`, `UsageStatusClass`,
  `UsageMetric` and `UsageDataPoint` speak of what counts rather than of a plan or an invoiced
  tile; `OrganizationSubscriptionSummary.api` points at `organization_capabilities` on
  `getMyOrganizations` and says a Data API subscription Mountaya arranged separately is reported
  there, which is where `trialing`, `incomplete`, `incomplete-expired`, `send-invoice` and a
  `tiles` line are read; `getOrganizationBillingSubscription` says a `403` from the billing
  writes means the organization's billing is settled by its agreement, and its sample branches
  on it; `Organization`'s example carries only what a response carries; `ShareLink` names
  everything a link reaches; and `Retry-After` is rounded up, so it is at least 1, in
  `TooManyRequests`, the SDL, the README and `sdk/SPEC.md` §2.
- **`getItineraryEvents`, `getZoneEvents` and `getOrganizationEvents`** check the member's
  access again about every ten seconds while the stream is open, and end it once the member no
  longer reaches the resource or belongs to the organization; a member whose write role is taken
  away keeps watching an editor stream, and their soft locks are released and their draft
  cleared for the other members.
- **`postAgentRunInput` and `getAgentRunEvents`** answer `404` once the member who started the
  run no longer holds a write role in the organization it acts in, and that answer closes the run.
- **`with_overlays` on `EmbeddedStudioSafetyRules`** says every entry is an overlay slug of
  `GET /v1/layers`, spelled as it is there, or `"*"`: Mountaya sets no other, and an overlay later
  withdrawn from the catalog is denied by its entry.
- **`postOrganizationBillingProvision` names `postOrganizationBillingSubscription`** beside
  `postOrganizationBillingPaymentMethod` as a call that answers the recorded promotion code
  refused as it is redeemed.
- **`promotion_code` on `postOrganizationBillingProvision` is refused for an organization that
  has already held a Data API subscription**, with a `400` naming the field, where it was checked
  and silently not recorded. A call carrying no code is unaffected.
- **`cancel_at_period_end` and `current_period_end_at` on `OrganizationSubscription`** say that
  the end is one an owner scheduled with `deleteOrganizationBillingSubscription`, or the
  organization's agreement scheduled, and that `postOrganizationBillingSubscription` takes it
  back.
- **`postOrganizationBillingPaymentMethod` documents the card it opens the Data API subscription
  on**: an amount the organization owes outside any subscription is collected on that card as the
  subscription opens, and a refused card is a `400` naming `setup_intent_id`, with nothing opened.
- **`sdk/SPEC.md` §3: a `402`'s `code` reads `LIMIT_REACHED` for a ceiling**, and the `403` row
  names the personal space's ceiling and the pending invitations by the same code; both keep
  their class. A `412` is a `PreconditionFailedError`, and a `409` is a `ConflictError` whatever
  its code, a `409` coded `IDEMPOTENCY_KEY_IN_USE` raising the subclass `IdempotencyKeyInUseError`
  once its client stops asking. The registry
  rule of `transport.errors.ladder` says so, and `transport/error-ladder.json` gains
  `402-limit-reached`, `409-idempotency-key-in-use` and `412-precondition-failed`.
- **`contact_sales_only` on `BillingProduct`** says the product is granted by the organization's
  agreement, and speaks of no quantity, which no product has.
- **`rate-limited` and `limit-reached` on `AgentToolErrorCode`** tell a minute from a month:
  `rate-limited` is the per-minute limit, which a call may retry shortly, and a spent monthly
  allowance is `limit-reached`, beside every other ceiling, since it lifts only when the next
  calendar month begins in UTC and a call does not retry before then. That is the line
  `studio.tool-errors.thrown` draws for a client tool, at a wait of a minute.
- **`studio.entitlements` names the members of `StudioEntitlement`, kebab-case**, an expected
  value that moves: `context-menu-insights`, `copilot`, `embed`, `map-overlays`, `map-pois`,
  `profile-insights`, `publish`, `video-export`, `video-organization-modes` and `white-label`,
  where it named `contextMenu.insights`, `map.proOverlays`, `profile.insights`, `video.export`,
  `video.organizationModes` and `whiteLabel`. The points of interest are an entitlement of their
  own, `map-pois`, beside `map-overlays`, which is held through an organization the viewer
  belongs to and names no tier. `studio/entitlements.json` says the studio reads the entitlements
  from its host's viewer and decides none of them, and a viewer on Mountaya answers them from
  `Membership.studio_entitlements`. `studio.viewer.observable` states no segment limit, since
  segments are unlimited everywhere: the viewer seam's segment-limit member leaves the members
  `studio/viewer-observable.json` expects. An SDK whose viewer seam still carries the member, or
  whose entitlement list is spelled the old way, fails those two fixtures.
- **A `402` names the organization's agreement**: the response descriptions of every operation
  whose scope belongs to a product, and the errors section of the API's introduction, say that
  the refusal clears when the organization's agreement changes, where they spoke of a plan and
  of self-serve checkout. No code or status moves.
- **`POIsInput` and `POIsResult` are `PoisInput` and `PoisResult`**, so the pair reads one way in
  every generated client, beside the `pois` operation's selection. The `pois` document's variable
  type changes with it, and so does its persisted-query digest.
- **A `distance` or a `duration` waypoint property is zero or more**: `WaypointProperty.value`
  and `WaypointPropertyFormat` state that a negative length or span is refused.
- **A `DataError` is an error the API answered, with the success status its envelope came
  under** (§3), and an answer carrying both persisted-query refusals reads as the declined
  protocol (§5).
- **`check:sdk` refuses** a registry rule of more than one sentence, a tolerance kind §10 does
  not define, and a misspelt `$number`. `geo.format.lnglat`, `studio.plugins.ids` and
  `studio.zones.geometry` are each one sentence.
- **Agreement wording**: the README's rate-limit, scope and embed-billing sentences, the
  registry's `studio.entitlements` rule and SPEC §2 and §3 speak of an organization's agreement,
  with no plan, pricing table or card-adding screen.
- **`getItinerary`**, **`getItineraryPace`** and **`getItineraryTile`** refuse `surface=published`
  with a `403` when the itinerary is personal, owned by no organization: the published surface is
  what the studio's video and embed previews read, and a personal itinerary makes neither. A
  request without the opt-in is not refused this way, and a caller who cannot view the itinerary
  is answered `404` first. **`getZone`** refuses it the same way for a personal zone, one an
  older rule left in the personal space, to the person whose zone it is, where it answered the
  `404` of a zone never published; every other caller is still answered that `404`.
  `SurfaceQuery` states it for both.
- **`transport.base-urls`** gains a case per overridden surface in `transport/base-urls.json`:
  a client built with two or three overrides sends each surface to its own override, so one
  that sent an override to another surface's origin fails the fixture in every SDK. No existing
  case moves.
- **`geo.camera.route-geometry`** gains two cases in `geo/route-geometry.json` for a leg that
  crosses the antimeridian, eastward and westward: the position at a distance along it is
  interpolated the short way round, and its longitude continues from the leg's first vertex,
  past 180 or below -180. `sdk/SPEC.md` §7 states it. No existing case moves.
- **`geo.format.lnglat`** gains cases in `geo/format-lnglat.json` for a longitude a map counted
  past the antimeridian, east or west, which is stated as the meridian it names, and for a
  coordinate that prints as zero, which takes the positive hemisphere, the hemisphere being
  chosen after rounding. `sdk/SPEC.md` §7 states both. No existing case moves.
- **`sdk/SPEC.md` §7, the label language of a map given none.** A map built with no label
  language takes its client's, the language the client sends as `Accept-Language`, before the
  environment's. No case is added and no expected value moves.
- **`sdk/SPEC.md` §9, naming.** The law says what it reads: every hand-written name another
  file can name, with the component, accessor, controlled-pair and handler rules reading the
  published surface. A machine is what an SDK files under its engines kind, and only there do
  Controller, Manager, Session, Service and Coordinator mean Engine. The words a null object is
  refused are listed, and a type never ends in Helper or Util.
- **`sdk/SPEC.md` §1 and §5.** The facts read per operation are five, the two added being
  whether a secret key authenticates it and whether it takes no credential at all; and the rule
  that derives a Data API operation's full selection is stated, since its bytes decide the
  persisted-query digest.
- **`sdk/SPEC.md`, the studio layer.** The studio is TypeScript-only: it is the editor, a
  product the TypeScript SDK ships, and an SDK in any other language reports every `studio.*`
  capability as `scoped` in its conformance report rather than implements it.
- **`sdk/SPEC.md`, the elements binding.** The binding's map is MapLibre Native's, reached
  through the ecosystem's own MapLibre binding, the one renderer core in every SDK; a binding
  never links a platform map framework or a second map engine.
- **`sdk/SPEC.md` §10, conformance.** A gate accepts `scoped` only for an entry the SDK's
  deliberate-divergences section names with the sentence that says so; a scope is reported in
  the conformance report, never a skip.
- **`sdk/SPEC.md` §1, credentials.** The local refusals name a secret key sent where the
  operation is not authenticated by one, which the server answers with a 401 indistinguishable
  from sending nothing.
- **`sdk/SPEC.md` §2, the retry schedule.** A `409` coded `IDEMPOTENCY_KEY_IN_USE` is repeated
  where the request carried a key, counted against no ceiling of attempts and bounded by the
  call's wait budget alone, and a `502`, a `503`, a `504` and a network failure where the
  operation declares itself idempotent or the request carried a key; a `412` never is.
  `Retry-After`, which the API sends on every `429` of every surface and on a `409` whose key is
  still in use, is read as whole seconds in digits alone or as an HTTP date and ignored where it
  is neither, and replaces the schedule with the seconds it names plus a uniform draw of up to
  one second. Every wait of a call comes out of one budget, 60 seconds by default, and a wait
  that does not fit is not taken: the attempt settles with the error its status maps to, a
  spent monthly allowance at once as a `RateLimitError` carrying it.
  `transport.retry.eligibility`, `transport.retry.backoff` and `transport.errors.retry-after`
  keep their ids and state it. `transport/retry-eligibility.json` gains `-keyed-write` cases,
  in place of the `-unsafe` cases of a 4xx and a 500, the `409` cases of a key in use, one past
  the ceiling of attempts among them, and of a conflict, `412` cases, and a `429` and a `503`
  whose wait fits the budget or does not;
  `transport/retry-backoff.json` gains `maxWaitMs` and `retryAfterJitterMs` and the cases of the
  budget; and `transport/retry-after-header.json` gains a blank value, `0x10`, `1e3`, `1.5`,
  `+30` and an ISO 8601 timestamp, each ignored, and `030`, read as 30, while `-5`, which read
  as 0, is ignored.
- **`sdk/SPEC.md` §2, the attempt budget.** Each attempt has its own time budget, and one that
  exhausts it is repeated only where the operation declares itself idempotent or the request
  carried a key.
- **`sdk/SPEC.md` §2, rate limits.** The API sends `Retry-After` on every `429`: the seconds
  left in the minute on a per-minute limit, the seconds until the next month begins in UTC on a
  spent monthly allowance, and on the Tile API's refusal of an address presenting too many
  unknown share tokens the seconds left in its minute. The `RateLimit-Policy` and `RateLimit`
  fields are read and reported, never counted against.
- **`sdk/SPEC.md` §3, the error ladder.** A 402 is one class whatever its first entry's code, an error
  carries the response's `extensions.metadata`, a `RateLimitError` carries the seconds its
  `Retry-After` named, and an SDK publishes the predicates that read an error's declared name.
- **`sdk/SPEC.md` §4, decoding.** A timestamp decodes to an instant only in a field the
  contract declares a date-time, so a name or a customer-defined value that happens to be a
  timestamp stays a string, and a declared value outside the calendar stays one too.
  `transport.dates.reviver` keeps its id and states the rule. Every case of
  `transport/date-decoding.json` gains a `declared` input and no expected value moves; the new
  cases are a name and a property value that are timestamps, two values outside the calendar,
  a leap day, a timestamp with no zone, and a duration and a sentence in a declared field. The
  section also states what a method returns from a success and how an event stream is framed.
- **`sdk/SPEC.md`, the transport layer.** Event streams are the transport's to own.
- **`sdk/SPEC.md` §7, the geo layer.** The section states how a unit converts, how a duration
  splits, how a label language is read from a language tag, how a query's match is emphasized,
  the ground resolution of 512-pixel tiles with the padding a box grows by, and how a pan
  lock's longitudes are written. `geo/zoom-altitude.json` gains zoom 0 on the equator, and
  `geo/unit-formatting.json` gains a duration whose minutes round to sixty; no expected value
  moves in either. The constants of `geo/unit-formatting.json` state a foot as the exact
  0.3048 m, `metersPerFoot`, where they stated the rounded `feetPerMeter`.
- **`geo/waypoint-summary.json`, the case `amenities-and-timing`.** The case's input spells the
  stop `stopDuration`, as a place records it, where it spelled it `stopSeconds`, a field nothing
  reads, and it expects `Services · stop 15m`, the two clauses the fixture's own description
  states, where it expected `Services` alone.
- **`sdk/SPEC.md` §3, the error ladder.** The `ConfigurationError` row says the error is raised
  before a request leaves the process, a refused credential and a refused call included, and
  the section says which rows `transport.errors.ladder` holds a case for.
- **`sdk/SPEC.md` §4 and §12, the resume position.** A reader resumes from the last record it
  took: one it handed on as an event, or one that carried an `id:` and no `data:`. A record it
  passes over leaves the position where it was, and on a collaboration feed only a change
  frame carries one.
- **`sdk/SPEC.md` §4, fractions of a second.** A fraction runs to any number of digits, an
  instant keeps at least millisecond precision, and digits a language's instant cannot hold are
  dropped rather than rounded.
- **`sdk/SPEC.md` §7, the geo layer.** The section states the ceiling an elevation series is
  thinned to and how, what a place with no description says about itself, and that a pan lock
  enclosing no area is refused before it reaches the renderer.
- **`sdk/SPEC.md` §10, conformance.** A tolerance is `absolute` or `relative`, a relative one
  scaling by the expected magnitude, so an expected zero accepts only zero, and a kind a
  harness does not know fails the fixture. A divergence is written in the SDK's own
  specification under "Deliberate divergences", the TypeScript SDK's in `sdk/PARITY.md`, whose
  legend names that section where it named a section number.
- **`transport.errors.ladder`** keeps its id and states the `DataError` row.
- **The registry's `version` is 6**: fixtures v0.6.0 carried expect other values or lose cases
  (`studio/entitlements.json`, which gains `publish`, `transport/apq-refusal.json`, which reads
  the Data API's own refusal, `studio/viewer-observable.json`, `studio/tool-error-codes.json`,
  `transport/credentials.json`, `transport/error-ladder.json`, `transport/error-envelope.json`,
  `transport/retry-eligibility.json`, `transport/retry-after-header.json`,
  `geo/waypoint-summary.json`, `transport/pagination-walk.json`, which follows an empty page
  that names a cursor, `studio/capabilities.json`, where the studio's own capability `embed` is
  `embedding`, spelled as the usage surface it stands for, and
  `transport/ratelimit-headers.json`, whose policies are the ones the APIs send) and a
  capability is removed, so a conformance report written against an earlier version reads as
  no report.
- **`search`'s description is shorter**: how a failed target, a refused `query` or `limit` and
  a request whose every target failed are answered is stated on `SearchResult`.
- **`Last-Event-ID`** (`LastEventIdHeader`) states that a replayed event is written as it was
  first sent, with the `settled` marker on an agent run's stream as the one exception.
- **`getAgentRunEvents`** describes the `settled` marker beside its replay rules, and its
  JavaScript sample skips a settled confirmation.
- **`AgentConfirmRequiredEvent`** states what a repeated decision does: a confirmation approved
  while its tool is still running replays without the marker, and a second `confirm` for that
  call is accepted and ignored, the first decision standing.
- **The heartbeat of every event stream** (`getAgentRunEvents`, `getItineraryEvents`,
  `getZoneEvents`, `getOrganizationEvents`): while a stream is open the server writes a comment,
  a line beginning with a colon, every 15 seconds. It carries no event, no `id:` and no `data:`,
  and a client discards it. This documents what the API already sends; nothing moves on the
  wire. An agent run's stream starts it once its replay is written, and the stream of a run that
  has ended closes after the replay without one.
- **`sdk/SPEC.md` §8, the studio layer.** The section states the order a dispatch answers its
  refusals in, an unknown tool, a missing capability, a rejected input, a precondition the tool
  states, then a confirmation, where it stated the input first; that a tool call is answered
  once across a replay; an engine's lifecycle beside the store's; what an activity offers, the
  segment chain, the merge refusals and what becomes of a change a map reports to a draft; what
  a studio's state puts on its map; and how an embed frames. Solar position names the
  algorithms of Jean Meeus's *Astronomical Algorithms*, its two angles and its tolerance, where
  the section named no algorithm and spoke of a lunar position no SDK computes. A studio verb's
  contract states the data its answer holds, in a schema beside its input's, and the bus parses
  no answer.
- **`ProposedSegment.speed`** states the bound the import confirm step holds a speed to:
  `minimum: 0.01` where it read `exclusiveMinimum: 0`. An import preview proposes a speed of at
  least 0.01 km/h or none, so a proposed segment is sent back to the confirm step unchanged, as
  `ItineraryImportConfirmSegment.speed` takes it.
- **`ZoneFeature.geometry`** takes a longitude from -360 to 360, where it took one from -180 to
  180: a ring that crosses the antimeridian is written with its longitudes counted on past 180,
  or below -180, and stays one Polygon, stored and returned as written. `postZone` and
  `patchZone` answer `400` for a longitude outside the wider range, and a latitude runs from -90
  to 90 as before. Every other geometry keeps the range of -180 to 180.
- **`scopes` on `PublishableKey`, `PublishableKeyCreateParams` and
  `PublishableKeyUpdateParams`** is a list of `PublishableKeyScope`, each scope at most once,
  where it was an object of six booleans: `"scopes": ["publishing", "tiles"]`. A key carries at
  least one scope, so the create and the update declare `minItems: 1` and an empty list is a
  `400` naming `scopes`, and an update that sends the list replaces it whole. A read returns the
  scopes in the order the enum declares them; a revoked key lists what it carried when it was
  revoked, which can be none. A scope added in a later release is a new member of the enum, and
  no field moves.
- **`x-pkey-scope` on every operation that declared `resources` or `embedding`** follows one
  rule: `studio-embedded` where the operation acts as a member, its `x-acting-user` `required`,
  and `publishing` where it acts as nobody, which `npm run check:auth` holds every operation to.
  `publishing` is now the reads a published map makes and nothing else. From `resources` to
  `publishing`: `getCollection`, `getCollectionItineraries`, `getCollectionZones`,
  `getItineraries`, `getItinerary`, `getItineraryExport`, `getItineraryPace`, `getOrganization`
  and `getZone`; `getActivities` and `getLayers` take it as they took `embedding`. From
  `embedding` to `studio-embedded`: `postAgentRun`, `getAgentRunEvents`, `postAgentRunFeedback`,
  `postAgentRunInput`, `postItineraryCollab`, `getItineraryEvents`, `getOrganizationEvents`,
  `postZoneCollab` and `getZoneEvents`. From `resources` to `studio-embedded`: `postCollection`,
  `patchCollection`, `deleteCollection`, `postCollectionItineraries`, `patchCollectionItinerary`,
  `postCollectionShareLink`, `deleteCollectionShareLink`, `postCollectionShareLinkRotate`,
  `postCollectionZones`, `postItinerary`, `postItineraryImport`, `patchItinerary`,
  `deleteItinerary`, `postItineraryDuplicate`, `postItineraryPublication`,
  `deleteItineraryPublication`, `postItinerarySegmentGroup`, `patchItinerarySegmentGroup`,
  `deleteItinerarySegmentGroup`, `postItinerarySegment`, `patchItinerarySegment`,
  `deleteItinerarySegment`, `postItinerarySegmentMerge`, `postItinerarySegmentConvert`,
  `postItinerarySegmentSplit`, `postItineraryShareLink`, `deleteItineraryShareLink`,
  `postItineraryShareLinkRotate`, `postItineraryWaypoint`, `patchItineraryWaypoint`,
  `deleteItineraryWaypoint`, `postItineraryPreview`, `getMyOrganizations`, `patchMyPreferences`,
  `postZone`, `patchZone` and `deleteZone`, each under the name it now carries. A key carrying
  `studio-embedded` reaches the `publishing` operations as well, so an editor's key needs that one
  scope on the Map Studio API; a key carrying `publishing` alone reads and no longer writes.
- **Every product but the Data API is granted by an organization's agreement with Mountaya.**
  `Capability` and `PublishableKeyScope` state it. Map Studio, Map Publishing, the Tile API,
  Embedded Studio and White label are held exactly as the organization's agreement names them,
  whatever a subscription it also holds says. The Data API, and the MCP server through the `mcp`
  scope, is the one product an organization obtains on its own: its first card opens the metered
  Data API subscription, and `data` is held while that subscription is in force, or by
  agreement. A new organization holds no product. `studio-online`, Map Studio, is what every
  change to an organization's itineraries, collections and zones needs, and `studio-embedded` asks for Map
  Studio as well as Embedded Studio. An agreement's figures default where it names none: seats
  unlimited, no published itinerary, no published zone, no monthly allowance, and 60 Data API and 600 Tile API
  requests a minute. Segments, waypoints and drafts are never limited.
- **Every operation whose `x-pkey-scope` is `publishing` or `studio-embedded` declares a `402`**:
  a plain `PAYMENT_REQUIRED` when the organization does not hold the product the scope belongs
  to, Map Publishing for `publishing`, and Embedded Studio with Map Studio for `studio-embedded`.
  The product is checked before the key's scopes and before the user the request acts as, so a
  key that lacks the scope as well is answered `402` rather than `403`, and a share token is
  never refused this way. Every one of those products is granted by the organization's
  agreement, so the refusal clears when the agreement changes, and a new organization is
  answered it until then. `postItineraryPublication`, `postItineraryCollab`,
  `getItineraryEvents`, `postZoneCollab`, `getZoneEvents` and `getOrganizationEvents` state this
  reason beside their own; `deleteItineraryPublication` declares one for this reason alone.
- **`postOrganizationPublishableKey` and `patchOrganizationPublishableKey`** grant a scope only
  while the organization holds its product, where any scope could be set on any key. Granting
  one it does not hold is a `402` both now declare, with one `PAYMENT_REQUIRED` entry per
  refused scope, each naming that scope's position in `scopes`, and no key is created or
  changed. `publishing`, `studio-embedded` and `tiles` need products the organization's agreement
  grants, `studio-embedded` both Embedded Studio and Map Studio, and `data` and `mcp` need the
  Data API, held once the first card has opened the Data API subscription, or by agreement. A
  scope a key already carries is kept when its product is later switched off, and answers `402`
  where it is used until the product returns. Neither operation adds a scope to the list it was
  sent: `publishing` brings no `tiles` with it. A key for Mountaya's hosted embed carries
  `publishing` alone, and a map drawn from an integrator's own pages needs `tiles` beside whatever
  else its key carries.
- **`postOrganizationLookup`** resolves a key that carries `publishing`, or `studio-embedded`,
  and asks for no other scope. Any other key answers the same `404` as before.
- **`postOrganization`**: a new organization holds no product and no subscription, so every
  operation that needs a product answers `402` until it holds one. Self-serve, its first card
  opens the metered Data API subscription, and it holds `data` from then. Covered by an
  agreement, which `agreement_requested` asks for, it holds the products the agreement names once
  it is set, and `awaiting_agreement` reads true until then.
- **Every change to an organization's itineraries, collections and zones needs Map Studio**,
  which the organization's agreement grants. An organization that does not hold it is refused
  with a plain `PAYMENT_REQUIRED`, beside the Embedded Studio reason, and the refusal clears when
  the agreement changes. The operations: `postItinerary`, `postItineraryImport`,
  `postItineraryPreview`, `postItineraryDuplicate`, `patchItinerary`, `postItineraryPublication`,
  `postItinerarySegment`, `patchItinerarySegment`, `deleteItinerarySegment`,
  `postItinerarySegmentMerge`, `postItinerarySegmentConvert`, `postItinerarySegmentSplit`,
  `postItinerarySegmentGroup`, `patchItinerarySegmentGroup`, `deleteItinerarySegmentGroup`,
  `postItineraryWaypoint`, `patchItineraryWaypoint`, `deleteItineraryWaypoint`,
  `postItineraryShareLink`, `postItineraryShareLinkRotate`, `postCollection`, `patchCollection`,
  `postCollectionItineraries`, `patchCollectionItinerary`, `postCollectionZones`,
  `postCollectionShareLink`, `postCollectionShareLinkRotate`, `postZone`, `patchZone` and
  `postAgentRun`, and `postAgentRunInput`, which the run itself refuses and then closes. Reading
  a share link, `getItineraryShareLink` and `getCollectionShareLink`, asks for it too. The acts
  that take something down are never refused this way: `deleteItinerary`,
  `deleteItineraryPublication`, `deleteItineraryShareLink`, `deleteCollection`,
  `deleteCollectionItinerary`, `deleteCollectionZone`, `deleteCollectionShareLink` and
  `deleteZone`. The collaboration operations name Map Studio as the second reason of their `402`,
  and say that reading the same resources outside a session is unaffected, where they said
  writing was too.
- **`postItineraryPublication`** is refused with a `402` for four reasons: the
  organization does not hold Embedded Studio, it does not hold Map Studio, it does not hold Map
  Publishing, or a first publish would take it past the published itineraries its agreement allows, which is none until the
  agreement names a number. That limit refuses only a first publish, holds for publishes sent at
  the same moment, and clears by unpublishing something or by agreeing a higher limit. The
  limit's entry carries the code `LIMIT_REACHED` and a `path`,
  `["request", "params", "itinerary_id"]`, and `extensions.metadata` names the ceiling,
  `published-itineraries`, so a client tells it from a missing product by its code, without
  reading the message. Publishing charges nothing and raises no invoice, and
  **`deleteItineraryPublication`** frees the itinerary's place under the limit at once. A
  personal itinerary is refused with a `403`, as before. An itinerary with no segments is a
  `409`, where it was a `400`: a state of the itinerary, answered after the three products and
  before a held lock and the limit, so an itinerary with nothing to publish is told so before it
  is refused a place. Its `409` names three causes, and the entry of this one names no field.
- **`getItineraryExport`** refuses the draft with a plain `PAYMENT_REQUIRED` when the
  organization does not hold Map Publishing, and a request served the published snapshot is never
  refused this way. On the Data API, **`exportItinerary`** refuses the same draft with a plain
  `PAYMENT_REQUIRED` and mints no URL, and the signed URL it returns answers `403` for a personal
  itinerary and a plain `402` for such a draft as they are, where its description named `429`
  and `404` alone. Another organization's itinerary whose agreement does not include Map
  Publishing is `NOT_FOUND` there.
- **An organization whose agreement does not include Map Publishing has its published
  content withdrawn rather than refused**, so a link handed to a visitor never discloses its owner's
  agreement: its share tokens answer `401`, its published snapshot answers `404` on
  `getItinerary`, `getItineraryPace` and `getItineraryExport` and as the source of
  `postItineraryDuplicate`, `getItineraries` under a bare key lists none of it, and its tiles
  drawn from published snapshots are empty. Its drafts, read with a session token naming a
  member, are unaffected. The Map Studio API's introduction, the Tile API's introduction, `ShareToken` and
  `ShareLink` state it.
- **The personal space keeps at most three itineraries per person.** A fourth, made from
  Mountaya's web application through `postItinerary`, `postItineraryImport` or
  `postItineraryDuplicate`, is a `403` coded `LIMIT_REACHED` at `personal-itineraries`; an
  organization keeps any number.
- **No zone is personal.** `postZone` refuses a zone owned by no organization with a `403`,
  `patchZone` refuses to update a personal zone with a `403`, though it stays readable and can
  be deleted, and `postCollectionZones` refuses to add a zone to a personal collection with a
  `403`.
- **`postItineraryPreview`** states that a source is split into at most 60 proposed segments,
  a bound on routing rather than on what an itinerary may hold.
- **`postOrganizationBillingProvision`** and **`OrganizationBillingProvisionParams`**: opening
  billing opens the billing account and no subscription, and records `promotion_code` for the
  organization's first Data API subscription. Until the first card opens it, a key carrying
  `data` or `mcp` answers `402`.
- **`postOrganizationBillingPaymentMethod`** and **`postOrganizationBillingPaymentMethodSetup`**:
  where the organization holds no Data API subscription, or only one that has ended, the saved
  card opens the metered one, once every invoice the organization still owes has been collected
  on it (else the `402`, nothing opened). Nothing else is charged as it opens, the organization
  holds `data` from
  then, and usage is invoiced with tax at the end of each billing period, a month counted from
  the day it opened, the opening day unbilled. Where one has not ended, its
  outstanding invoices are charged to the card. An organization whose billing is settled by its
  agreement opens nothing. The two `400` causes stay: no tax location, naming
  `setup_intent_id`, and a refused promotion code, naming no field. A refused charge leaves the
  card saved and the invoice open.
- **`postOrganizationBillingPaymentMethodSetDefault`** opens no subscription: an organization
  with no Data API subscription in force still needs `postOrganizationBillingPaymentMethod`, or
  `postOrganizationBillingSubscription` on its default payment method, to open one.
  **`deleteOrganizationBillingPaymentMethod`**: detaching the only method means a key's Data API
  request answers `402` until another card is saved.
- **`getOrganizationBillingSubscription`** and **`OrganizationSubscriptionSummary`** report the
  Data API subscription in `api`, and `data` is null until the first card opens it. What an
  agreement grants is never reported there. `has_payment_method` is what the metered use of the
  Data API needs.
- **`getOrganizationBillingPromotionCode`**, **`PromotionCodePreview`**, **`SubscriptionDiscount`**
  and **`OrganizationSubscription.discount`**: a promotion code is given to
  `postOrganizationBillingProvision` and discounts the organization's first Data API
  subscription, opened by its first card. The preview tells a client what a code is worth
  before it is given there, and no operation puts a code on a subscription already running.
- **`getOrganizationBillingInvoices`**: the history starts once the first card opens the Data
  API subscription, and grows by one invoice per month of usage, plus a closing invoice when the
  subscription ends.
- **`getBillingProducts`** and **`BillingProduct`**: the catalog sells the Data API alone, on
  one metered monthly price, labelled `Data API`. **`BillingPricing`**'s example is that price.
- **`OrganizationSubscription`**: `current_period_end_at` is the end of the current month of
  usage, and `discount` is the one on the Data API subscription. **`OrganizationSubscriptionItem`**,
  **`BillingUnitKind`**, **`MeterDimension`**, **`SubscriptionStatus`** and
  **`SubscriptionCollectionMethod`** describe the Data API subscription, which opens `active` and
  is charged automatically; `past-due` keeps what it grants in force only for a subscription
  that has paid an invoice, and the subscription is canceled once its renewal still fails seven
  days on; one that has never paid loses `data` on its first failed payment; and no line a self-serve
  subscription carries is counted per unit or on the `tiles` dimension. The billing writes'
  `403` names an organization whose billing is settled by its agreement with Mountaya.
- **`patchOrganizationMember`**: a change of role changes nothing about seats, since a member or
  an invitation holds one seat whatever its role.
- **`patchOrganizationSettings`**, **`EmbeddedStudioSafetyRules`** and
  **`OrganizationSettingsPatchParams`**: three safety rules are set by Mountaya, and a request
  sends them as they stand: `safety_rules.with_overlays` and `safety_rules.with_overlays_control`
  on every organization, and `safety_rules.domains` on an organization covered by an agreement. A
  `safety_rules` group that changes any of them is a `403` whose entry names that field, and
  nothing is changed;
  `with_overlays` is compared as a set and `domains` once normalized. A self-serve organization's
  administrators set its `domains`. The organization's limits are not settings: they are its
  agreement's.
- **`getOrganization`** returns the organization's name, `awaiting_agreement`, `white_label` and
  settings, and **`patchOrganization`** says the products follow from the agreement or the Data
  API subscription, and the limits from the agreement or the defaults.
- **The settings of an organization's embeds** are described as Map Publishing settings, where
  the prose called the hosted embed the Embedded Studio, a name that now belongs to the product
  behind the `studio-embedded` scope: the summaries of `getOrganizationSettings` and
  `patchOrganizationSettings`, and the descriptions of `OrganizationSettings`,
  `OrganizationSettingsPatchParams`, `EmbeddedStudioDefaultProps`, `EmbeddedStudioSafetyRules`,
  `EmbeddedStudioTheme` and `EmbeddedStudioThemeColors`. No schema is renamed and nothing moves
  on the wire.
- **A share link is recorded as its organization's Tile API usage, and never counted.** Every
  tile a share token draws is recorded under the `share` surface of `getOrganizationUsageTiles`
  as Tile API usage of the organization that owns the link, toward neither its per-minute limit
  nor its monthly allowance; a specification is not recorded. Share-token requests are held to
  600 a minute per calling address, and one over it is a `429`. A share-token request is never
  answered `402`. `ShareToken` and the Tile API's introduction state it, and its
  `TOO_MANY_REQUESTS` row names the bound.
- **Only the tiles of the organization's own clients are counted, and none is charged to a
  card.** The Tile API's "What is billed" section is "What is counted", and it states the
  bounds of each surface: a tile is recorded under the surface it comes from, and only `api`
  and `embedding`, the tiles Mountaya's hosted embed draws, count toward the per-minute limit
  and the monthly allowance. A share link's (`share`), an Embedded Studio's (`studio-embedded`)
  and those of Map Studio in Mountaya's web application (`studio-online`) are recorded apart and
  never counted. `UsageTilePoint` and `getOrganizationUsageTiles` name the `2xx` figures of the
  `api` and `embedding` surfaces as what the monthly allowance counts. The hosted embed needs `publishing`
  alone.
- **Every Tile API operation's `402`**: `tiles` and `publishing` are granted by the
  organization's agreement, and no Tile API request is refused for a card.
- **Every Tile API operation's `429`**, the Tile API's `TooManyRequests`, carries `Retry-After`,
  `RateLimit-Policy` and `RateLimit`: `Retry-After` names the seconds left in the minute for a
  per-minute limit, the whole seconds until the next calendar month begins in UTC for a spent
  monthly allowance, and the seconds left in the minute for an address refused for unknown share
  tokens. The Map Studio API's `TooManyRequests` requires `Retry-After` as well.
- **Per-minute limits are 60 on the Data API and 600 on the Tile API** unless the organization's
  agreement sets another figure. The Tile API's introduction and `TOO_MANY_REQUESTS` row,
  `ShareToken`, the SDL's `TOO_MANY_REQUESTS` and the status list of its schema description, the
  README and `sdk/SPEC.md` §2 state it, with the monthly allowance beside it.
- **The overlay allowlist is set by Mountaya**, as the organization's agreement states: the Tile
  API's introduction, the overlay routes' `403` and `OverlayPath` say so, and `OverlayPath` says
  a share token is held to it. **`getLayers`** and **`Layers.overlays`** describe the catalog in
  terms of the scope `organization_id` names rather than of the caller.
- **SDL `PAYMENT_REQUIRED`** means the organization does not hold the Data API, held while the
  metered subscription its first card opens is in force, or by agreement, or is billed by card
  with no payment method on file.
- **`sdk/SPEC.md` §3**: a `402` is one class, `BillingError`, whatever its entries carry: a
  product not held, a call past the arrangement, or billed by card with no payment method on
  file, which the Data API and `postOrganizationBillingSubscription` answer. The `429` row reads
  "a per-minute limit or a monthly allowance spent, a Map Studio operation's own limit, or, on
  the Tile API, too many unknown share tokens from one address".
- **A share link is held to the overlay allowlist.** `getOverlayTile` and
  `getOverlaySpecification` answer a share token as they answer the organization's embed: every
  visitor is served the overlays `EmbeddedStudioSafetyRules.with_overlays` admits and refused
  the others with a `403`, under the overlay time control as before.
- **Descriptions that said less, or other, than the API does.** `ZoneSource.range` states its
  floor of 1, as its `minimum` does. `unknown` on `UsageDataResourceType` names every request it
  counts: a body over 32 MiB, one that is not a JSON object, and a refusal by the GraphQL
  protocol, a `PERSISTED_QUERY_NOT_FOUND` miss excepted. `resource_type` on
  `getOrganizationUsageTiles` no longer counts a missing payment method among what `unknown`
  groups, since no Tile API request asks for one, and names the products of the organization's
  agreement where it said its plan, as `UsageTileResourceType` does. The `404` of `getItineraries`,
  `getZones`, `getCollections` and `deleteOrganizationBillingSubscription` says when it is
  answered, from Mountaya's web application alone. The SDL's `ErrorCode` names every code the
  REST surfaces send and it does not, and the pending invitations among the ceilings
  `LIMIT_REACHED` refines. `sdk/SPEC.md` spells the reconnect reasons as `StreamReconnectReason`
  does, `credential-expired` and `credential-revoked`. The README says what holds a request from
  Mountaya's web application: no per-minute limit or monthly allowance of the organization, but
  its own per-person bounds (300 Data API requests, 6,000 tiles and 3,000 Map Studio API reads a
  minute), the per-person limits on the costliest operations and the organization's daily bound
  on invitations.
- **Descriptions corrected against what the API answers.** `SessionCreateParams.surface` says a
  session naming nobody reaches the organization's private resources by their id, never in a
  listing, as the read-tier table does. `WWW-Authenticate` names the `Bearer realm="mountaya"`
  challenge a request answers when it carries an `Authorization: Bearer` header, or is made
  signed in to Mountaya's web application, and no key or share token. The `Cache-Control` of
  `getItinerariesTile`, `getItinerariesSpecification`, `getZonesTile` and
  `getZonesSpecification` is public for a session token naming nobody as for a key alone, and
  `private` once the token names a member. `deleteItineraryPublication` and
  `deleteZonePublication` say Mountaya's own caches stop serving the published tiles, which
  are left to age out rather than evicted. The SDL's `SERVICE_UNAVAILABLE` is sent to Mountaya's
  web application alone, when too many sessions from its address were refused within the
  minute, with `Retry-After`. `GeocodeInput.layers` and `ReverseGeocodeInput.layers`, like
  `categories`, can leave fewer places than `limit`, or none. The `413` of
  `postItineraryPreview` declares `Idempotent-Replayed`, since a refusal of the source it has
  read is stored for its key, and `Idempotency-Key` says a `401`, and a `413` refusing a body
  over the operation's ceiling, store nothing. The README says publishing a zone, like an
  itinerary, asks for Map Publishing.
- **A collaboration session refuses an entity kind it does not guard.** A lock or draft signal
  naming a `zone` on `postItineraryCollab`, or any kind but `zone` on `postZoneCollab`, is a
  `400` at `["entity", "kind"]` and takes no lock, where it was accepted, guarded no write and
  refused the resource's publication until it lapsed. `CollabEntityKind` names the session that
  guards each kind, and both operations' `400` and descriptions say so.
- **More descriptions corrected against what the API answers.** `ResponseMetadataLockConflict`
  lists `patchZone` and `postZonePublication` among the writes that answer it, and says a lock
  of the caller's own refuses both publications. `SessionToken` says another organization's
  itinerary never published answers `404` on both surfaces, its own tile and specification
  included, where it said the Tile API draws an empty tile; the Tile API introduction says so
  too. The `timestamp` and the `403` of `getOverlayTile` hold a publishable key and a share token
  to the overlay time control, and a request from Mountaya's web application to none. The
  `etag` example of `OrganizationSettings`, and of `Organization.settings`, is the draft tag
  `"d3"` the server answers, and `check:examples` refuses an entity tag in an example that the
  server never answers. `sdk/SPEC.md` §7 says a collection specification's `bbox` with west
  greater than east is read with its east edge past 180 before it is made canonical.
- **Ceilings, waits, rate-limit fields and cursors described as the API answers them.** The
  Map Studio API's error vocabulary, the SDL's `ErrorCode`, the `limit-reached` of
  `AgentToolErrorCode` and `sdk/SPEC.md` §3 name the published zones among the ceilings
  `LIMIT_REACHED` refines, a `402` like the published itineraries, and an agreement that names
  no figure allows no published zone. The Tile API's `FORBIDDEN` row names the `403` of
  `getItineraryTile` for `surface=published` on a personal itinerary. `Retry-After` and
  `sdk/SPEC.md` name the daily bounds, the organizations one user creates and the invitations
  one organization sends, whose wait runs to the next day in UTC, up to 86,400 seconds, and
  the tool-error classification reads a wait over a minute as a spent daily bound or monthly
  allowance. The SDL and `RateLimit-Policy` send the rate-limit fields under a key or a share
  token, never to Mountaya's web application, whose `429` carries `Retry-After` alone.
  `cursor` and the pagination introduction bind a cursor to its credential's read tier on
  `getItineraries`, `getZones` and `getCollections` alone; every other listing binds it to the
  scope it listed, and every page applies the tier of the credential asking for it.
  `postOrganizationLookup` says it does not ask whether the organization holds Map Publishing:
  it answers `200`, and the reads the embed then makes, `getOrganization` among them, answer
  `402` while it does not.
- **A new AI base URL needs the credential beside it.** `patchOrganizationAiProviderConfig`
  answers a `base_url` other than the one stored, sent without `credential`, with a `400` at
  `["credential"]` and changes nothing, so the stored credential is never sent to a host it was
  not stored for. A null `base_url`, which returns completions to the provider's own endpoint,
  and the URL already stored keep it. `AiProviderConfigUpdateParams` says so.
- **A rating of an agent's message is appended.** `postAgentRunFeedback` records every press,
  a repeat for the same message beside the earlier ones, and the latest press is the rating that
  counts, where its description said a repeat replaced the one recorded. It declares
  `x-idempotent: false`, since a repeat sent without the first one's `Idempotency-Key` is a
  second press. Ratings are limited to 60 a minute per user and 600 per organization, a `429`
  with `Retry-After` past either, which the limits tables of the README and of the API's
  introduction list.
- **A speed is a finite number.** `speed` on `directions`, `suggestions`, `isochrones` and
  `analyzeGeometry`, and `ascent` on `suggestions`, refuse NaN and Infinity, which a string
  variable can carry, with `VALIDATION_FAILED` at the field. `isochrones` holds the time budget a
  `speed` stretches to the 7,200 seconds a range is held to, refusing at `["input", "speed"]` a
  `speed` that takes any range value past it, and names the engine's own paces the stretch is
  measured against: 5 km/h on foot and on skis, 20 km/h for road cycling.
- **A revoked key ends the export URLs it minted.** `exportItinerary` says a URL names the key
  that minted it and answers `404` once that key is revoked or is no longer of the organization,
  as every download already did, where it said revoking the key did not end it.
- **`with_overlays_control` governs the time cursor alone.** On
  `EmbeddedStudioDefaultProps` and on `EmbeddedStudioSafetyRules` it neither offers nor hides the
  layers control: which overlays a visitor may switch on is `with_overlays`, and which terrains
  `with_terrains`, so an organization denied forecast and history still offers every overlay its
  allowlist admits.
- **An agreement grants what each product needs.** `Capability` states that Embedded Studio is
  granted with Map Studio, the Tile API and the Data API, and Map Publishing with the
  `published-itineraries` and `published-zones` limits.
- **A whole copy names nothing.** `segment_ids` on `ItineraryDuplicateParams` is optional: an
  omitted `segment_ids` copies every segment, and an omitted `waypoint_ids` every waypoint,
  where it copied none, however many the source holds; an empty `waypoint_ids` copies none. A
  list for a partial copy takes at most 1,000 segments and 5,000 waypoints, where both took 256.
- **The embed controls are described as they draw.** On `EmbeddedStudioDefaultProps`,
  `terrain` has a same-named embed parameter, `with_navigation_control` is the zoom and compass
  buttons (an embed never offers geolocation), `with_directions_control` the stored turn-by-turn
  directions to read, print or download as a PDF, `with_preferences_control` the units and the
  language and never the theme, `with_profile_analysis` the bars under the chart and the hover
  readout's terrain readings, and `with_download_control` names the seven export formats.
- **`label` on `SubscriptionDiscount` is never empty**: an unnamed discount applied without a
  code is labelled by its identifier at the payment provider.
- **`transport.data.apq-refusal` reads the Data API's answer with the extension off**,
  `GRAPHQL_VALIDATION_FAILED` with the message `no operation provided` on a digest-only attempt
  (`unsupportedEntries`), as the declined protocol, where it read `GRAPHQL_PARSE_FAILED`, which
  is now an ordinary failure. `sdk/SPEC.md` §5 says so.
- **An unknown publishable key is bounded per calling address.** A calling address that has
  had 60 unknown publishable keys refused within a minute is answered `429` with
  `Retry-After` for any key not resolved moments earlier, until the minute ends; a key
  refused again within seconds is counted once, and a key resolved moments earlier is never
  refused for it. Every operation that takes a publishable key declares `429`, the 52 writes
  of the Map Studio API that declared none included. The refusal-order step of the key, on
  the Map Studio API, the Tile API and the Data API, the Map Studio API's rate-limit table,
  `TOO_MANY_REQUESTS` and the Tile API's `TooManyRequests`, which carries no
  `RateLimit-Policy` or `RateLimit` field on that refusal, say so.
- **A session token naming nobody is bounded as a bare key.** On the Map Studio API's reads it
  is held to 600 a minute per calling address and then the bare key's 6,000 a minute per
  organization, never the allowance of a session token naming a user, 1,200 a minute per
  user and then 6,000. On the Tile API a key sent with a session token naming a user is not
  held per address, and one naming nobody is held per address as a bare key is.
- **A session token reads drafts only while it names a member.** On every read, every tile and
  the Data API, a session token naming a user whose invitation is still pending, or a member
  removed since the token was minted, reads published content only, as the key alone does,
  where `x-acting-user: none` answered every token naming a user alike. Membership is checked
  again on every request, so a removal takes effect on the next one. The API's introduction,
  `SessionToken`, `getItineraries`, `deleteOrganizationMember`, the Tile API's read tiers and
  the Data API's introduction say so.
- **Removing a member ends their MCP connectors in every organization.**
  `deleteOrganizationMember` says that removing a member, or a member leaving, ends every MCP
  connector that person authorized through Mountaya's OAuth consent, whichever organization's
  key it was bound to: one bound to this organization's key stops within a minute, one bound to
  another organization's key at its first renewal once the consents are ended, and the person
  authorizes it again. The removal answers `200` once the membership is removed: ending the
  consents never fails that answer, waits on the provider for at most five seconds, and is
  retried until it is done. A connector the person authorizes again before it is done, for
  another organization or for this one once invited back, is ended with the rest, and they
  authorize it once more.
- **An Embedded Studio's tiles are never the hosted embed's.** A Tile API request carrying a
  session token minted for `studio-embedded` is checked against `tiles` and the Tile API
  whatever page sends it, Mountaya's own included, and recorded under `studio-embedded`, or
  under `api` while the organization does not hold Embedded Studio.
- **Open streams are capped.** At most 20 event streams are held open at once per user, 50 per
  calling address and 1,000 per organization, across `getItineraryEvents`, `getZoneEvents`,
  `getOrganizationEvents` and `getAgentRunEvents`; an open past any of them is a `429` with
  `Retry-After`, and a stream gives its place back when it ends.
- **`postOrganizationBillingProvision` is held to the billing reads' allowance.** It checks its
  promotion code with the payment provider as the code's preview does, so it shares the 60 a
  minute per user and 300 a minute per organization of `getOrganizationBillingPaymentMethods`,
  `getOrganizationBillingInvoices` and `getOrganizationBillingPromotionCode`, each of which
  says so, and declares `429` with `Retry-After`.
- **`getOrganizationBillingInfo` is held to the billing reads' allowance.** The payment provider
  answers it as it is asked, as it answers the saved payment methods and the invoices, so it
  shares their 60 a minute per user and 300 a minute per organization beside the read limit.
- **The billing writes are limited.** `postOrganizationBillingPaymentMethodSetup`,
  `postOrganizationBillingPaymentMethod`, `postOrganizationBillingPaymentMethodSetDefault`,
  `deleteOrganizationBillingPaymentMethod`, `postOrganizationBillingSubscription`,
  `deleteOrganizationBillingSubscription` and `patchOrganizationBillingInfo`, each a request to
  the payment provider, share 30 a minute per user and then 300 a minute per organization, an
  allowance apart from the billing reads'. Each says so and declares `429` with `Retry-After`,
  and the rate-limit tables of the API's introduction and of the README list them.
- **`patchOrganizationBillingInfo` declares `503`**, answered while another billing change for
  the organization runs, with nothing written, and refuses with a `400` at `address` an
  address that would leave a running Data API subscription without a location its tax can be
  computed from: the address cleared, its country removed, or one the payment provider cannot
  place.
- **Body ceilings.** The agent operations, `postAgentRun`, `postAgentRunInput` and
  `postAgentRunFeedback`, hold a body to 1 MiB, where they held it to 4 MiB, since a run carries
  it for as long as it lasts. `postSession` bodies are held to 2 KiB and `postOrganizationLookup`
  bodies to 1 KiB, both answered `413` past that.
- **The agent and its streams.** `postAgentRun` says the run stops before a turn once its
  estimated spend has reached $5.00, so the turn that reached it can pass that figure.
  `getAgentRunEvents` names the stream's other end: a member who loses their hold on the run
  while it is open has the stream closed after a `: session-ended` comment, with no
  `reconnect` event.
- **Data API ceilings.** `analyzeGeometry` and `terrainProfile` hold a line to 500 km measured
  along its positions, refused at `["input", "coordinates"]` before any elevation or routing
  work. Every terrain query is held to 256 distinct elevation tiles at zoom 14, counted before
  any is fetched and refused at the field that set the extent: `coordinates`, `bbox` or
  `locations`. A full 64 by 64 grid fits up to about 70 degrees of latitude. `suggestions`
  holds `distance` to 100 km, the routing engine's own ceiling for a route and for a loop,
  where it said 200 km. An assistant connected over OAuth is refused a key without `MCP`
  with a `403` when it connects, whether or not the organization holds the Data API. A client
  sending its own publishable and secret keys of two organizations is refused with a `403`
  `FORBIDDEN` when Mountaya's MCP server obtains its session, before any of the SDL's checks.
- **`CollectionSearchResult.bounds`** covers the collection's itineraries alone, measured as
  the caller sees them and in the form of the collection's tile specification `bbox`, west
  greater than east across the antimeridian; null when none is drawn for the caller.
- **Exports.** A CSV name beginning with `=`, `+`, `-`, `@`, a tab or a carriage return, or with
  the full-width `=`, `+`, `-` or `@`, is prefixed with a single quote. A TCX course point's
  name is cut to 10 characters, as a course's is to 15. An `activity` export's timeline only
  moves forward: a segment's planned start is used when it comes after the previous segment's
  end, and otherwise the segment starts one second after it.
- **Segment writes.** The `409` without a holder on `patchItinerarySegment`,
  `postItinerarySegment`, `postItinerarySegmentSplit`, `postItinerarySegmentMerge` and
  `postItinerarySegmentConvert` also covers a segment the write was computed from that changed
  since it was read: a peer's edit, a segment inserted beside it, a neighbour's drag.
  `patchItinerarySegment`'s `409` with a holder also covers a peer's lock on a neighbouring
  segment whose shared point the update moves. A routed segment is pinned onto the junctions
  it meets, a short straight connector joining it to one off the routable network.
- **Collection tiles from Mountaya's web application.** `with_zones` and `with_itineraries` on
  `getCollectionSpecification` and `getCollectionTile` say an absent value is Mountaya's own
  organization's default, unclamped, for a request from Mountaya's web application.
- **`sdk/SPEC.md`** says a session token naming nobody reads what the key alone does (§6), and
  that a position is exempt from the locale services, its digits and decimal point the same
  in every language (§7).
- **An enum value spelled in another case.** The Data API's introduction says an enum value sent
  in the variables in another case than the schema's, such as `city` for `CITY`, is refused as
  a whole with `GRAPHQL_VALIDATION_FAILED` at its place under its variable, in a `200`
  response, after the complexity ceiling. It used to be read as no member, with no error.
- **The agent operations' second `413`.** `postAgentRun` and `postAgentRunInput` describe their
  `413`: beside the 1 MiB body ceiling, a body whose content, with `<`, `>`, `&`, U+2028 and
  U+2029 each encoded as a six-byte escape, would make the run's start or the input's delivery
  weigh more than 1 MiB and 16 KiB, answered after the operation's other checks and stored for
  its `Idempotency-Key`, so a repeat of the key replays it with `Idempotent-Replayed: true`.
- **`patchOrganizationAiProviderConfig`** says its `409` `AI_PROVIDER_NOT_CONFIGURED` comes
  before any `400` it judges of the body, since the body is judged against the configured
  provider.
- **`postSession`** names the `402` of `mcp`, answered to Mountaya's MCP server for an
  organization whose agreement does not include the Data API, among the refusals counted toward
  the limit of a secret key and a surface, and its `402` says a session for `api` is never
  refused that way.
- **`exportItinerary`** says a URL minted under a session token naming a member is downloaded
  as that member only while they remain one, and is served what a URL naming nobody is once they
  are removed, and that the downloads of the URLs one organization's keys minted are held to
  6,000 a minute, counted once a link is known to be genuine. The Map Studio API's
  introduction states that bound beside the 60 a minute from one address.

### Removed

Below 1.0 a MINOR tag carries what a MAJOR carries from 1.0 on, as the README's versioning
section states, so nothing below was marked `deprecated` before it was removed.

- **`X-User-Id`** and the `UserIdHeader` parameter.
- **`publishable_key` and `session_token` in the query of `getItineraryExport`**, a breaking
  removal. A download link carried the key and its session token there, where a page can set no
  header; the export reads them from `X-API-Key` and `X-Session-Token` alone, as every Map Studio
  operation does, and its query carries no credential but `share_token`. Either one sent in the
  query is refused as any credential the operation does not read: a `401` when it is the only one
  sent, a `400` naming it beside the headers. A link a page can hand to a browser is the signed
  URL the Data API's `exportItinerary` answers.
- **`postItinerarySegmentInsert`** and `SegmentInsertParams`: `postItinerarySegment` takes
  `before_segment_id`.
- **`getItineraryCollections`**, **`getZoneCollections`**, **`getOrganizationCollections`** and
  **`getUserCollections`**: `getCollections` filters by `itinerary_id`, `zone_id` and
  `organization_id`.
- **`deleteCollectionItineraries`** and **`deleteCollectionZones`**, with
  `CollectionItinerariesRemoveParams` and `CollectionZonesRemoveParams`: one `DELETE` per item.
- **`postOrganizationMembers`**, **`deleteOrganizationMembers`** and
  **`putOrganizationMemberInvitation`**, with `OrganizationMembersInviteParams`,
  `OrganizationMembersRemoveParams`, `OrganizationMemberUpdateInvitationParams`,
  `InvitationStatus` and `InvitationAnswer`: invitations are their own resource.
- **`putOrganizationAiConfig`** and `AiProviderConfigParams`.
- **`ItineraryGroup`**, **`ItineraryUsage`**, **`ItineraryShare`**, **`CollectionShare`**,
  **`CollectionIncludesItinerary`** and **`CollectionIncludesZone`**.
- **`UserOrganization`**: `Membership` has no `id`, `status` or `organization_status`, and its
  `created_at` is `joined_at`.
- **`Organization.entitlements`**, **`subscription`**, **`can_manage_billing`** and
  **`status`**, with `OrganizationEntitlements`, `OrganizationStatus`, `EntitlementsSource` and
  `SupportTier`. What an organization holds is read as `organization_capabilities` on
  `getMyOrganizations`, and its limits are its agreement's, which no read returns.
- **`Itinerary.segment_count`**: `count.segments` carries it.
- **`ResponseMetadataPostAgentRun`** and **`WorkflowMetadata`**, and
  **`AgentRunCreateParams.idempotency_key`**: `Idempotency-Key` replaces it.
- **`PaginationOffset`** (`offset`) and `PaginationMetadata.offset` and `total`.
- **`OrganizationMemberUpdateRoleParams`**: `OrganizationMemberUpdateParams` replaces it.
- **The two operations that put a promotion code on an organization's running Data API
  subscription and took it off, `putOrganizationBillingPromotionCode` and
  `deleteOrganizationBillingPromotionCode` at `billing/promotion-code`, and
  `PromotionCodeApplyParams`**, a breaking removal. A promotion code is given once, to
  `postOrganizationBillingProvision`, and discounts the first Data API subscription; nothing
  applies, replaces or removes one on a subscription already running.
  `getOrganizationBillingPromotionCode` stays, to show a code's worth before it is given.
- **`per-unit` on `BillingUnitKind`, and `self_serve_quantity_max` on `BillingProduct`.** The
  catalog sells one product, metered per request, and no quantity is ever held or bought.
- **`PublishableKeyScopes`**, the object of six booleans. `PublishableKeyScope` and a list
  replace it.
- **The `resources` scope**, as a scope a key carries and as a value of `x-pkey-scope`. What it
  read takes `publishing`, and what it wrote takes `studio-embedded`.
- **`interval` on `OrganizationBillingProvisionParams` and on `OrganizationSubscriptionItem`.**
  The Data API subscription bills by the month and nothing else is sold by card, so no request
  chooses a cadence and no subscription line states one.
- **The two operations that turned a metered API product on and off,
  `postOrganizationBillingApiAccess` and `deleteOrganizationBillingApiAccess`, and
  `ApiProduct`**, a breaking removal. The Tile API is granted by the organization's agreement
  and the Data API by its first card or its agreement, and no key reaches either switch, so it
  is not on the contract. A key still carries `tiles`, `data` and `mcp`, and answers `402` while
  the organization does not hold the product.
- **`requires_organization` on `Overlay`.** No overlay is drawn by a caller outside an
  organization, so no overlay carries a mark saying which ones are.
- **`SUBSCRIPTION_REQUIRED`**, from the Map Studio API's `extensions.code` vocabulary, from
  `postItineraryPublish` and `getItineraryExport`, from the SDL's prose, from `sdk/SPEC.md` §3
  and §12 with `SubscriptionRequiredError`, and from the `402-subscription-required` case of
  `transport.errors.ladder`. No operation is refused for a subscription.
- **`CARD_REQUIRED`**, a breaking removal: from the Map Studio API's and the Tile API's
  `extensions.code` vocabularies and the tables and lists that publish them, from every Tile API
  operation's `402`, from `postItineraryPublish` with publish-time invoicing and the yearly
  per-itinerary billing it belonged to, and from the SDL's `ErrorCode` prose. Only the Data API
  asks for a card, and it answers a missing one with a plain `PAYMENT_REQUIRED`, so a `402` on
  every surface carries `PAYMENT_REQUIRED`, or, on the Map Studio API, `LIMIT_REACHED` on the
  entry of a refusal for a ceiling. With it go `CardRequiredError` from `sdk/SPEC.md` §3 and the
  `402-card-required` case of `transport.errors.ladder`.
- **`card-required` on `AgentToolErrorCode`**, and from the `studio.tool-errors` fixture. No tool
  is refused for a card, so the code has no failure to name.
- **`rate_limit_data` and `rate_limit_tiles` on `Organization`**, and every description that
  pointed at them. An organization's per-minute limits are its agreement's, and no read on this
  contract returns them.
- **`studio` on `OrganizationSubscriptionSummary`.** No operation opens or reports a Map Studio
  subscription, and no description speaks of published-itinerary pricing, a yearly renewal or an
  invoice per publish.
- **The segment ceiling**, from `postItinerarySegment`, `postItinerarySegmentInsert`,
  `postItinerarySegmentSplit`, `postItineraryImport`, `postItineraryPreview`,
  `postItineraryDuplicate`, `ItineraryImportPreviewOnlineParams.organization_id` and the preview's
  `organization_id` form part, with its `403`. No segment or waypoint is limited anywhere.
- **The tiles line of the metered subscription**, and the card a shared or embedded map's tiles
  asked for: a tile is counted, never charged to a card.
- **`502` on `getZonesTile` and `getCollectionTile`, and `BAD_GATEWAY` from the Tile API's
  `extensions.code` vocabulary** and the table that publishes it. A tile that cannot read what it
  draws, zones included, answers `500` `INTERNAL_ERROR`, as every other tile does, so no Tile API
  operation answers `502`.
- **`transport.quotas`** and `transport/quotas.json`, which published the per-surface quota
  defaults as documentation. A limit is reported through `Retry-After` and the rate-limit
  fields and never counted against, as `sdk/SPEC.md` §2 states and `transport.ratelimit.parse`
  proves.
- **Online imports**, a breaking removal. The `outdooractive` member of `ImportProvider`, the `application/json`
  body of `postItineraryPreview` with its schema `ItineraryImportPreviewOnlineParams`, the
  `preferred_language` part of its form body, `external_source` on `ItineraryImportPreview` and
  `ItineraryImportConfirmParams`, and the schemas `ItineraryProvider` and
  `ItineraryProviderInput`. An itinerary is imported from a file the caller uploads.

## [v0.6.0] - 2026-09-25

The first public release of the contract: three surfaces, the credentials that reach them,
the extensions the SDK generators read, and the behaviour every SDK reproduces.

### Added

- **The Map Studio API**, `openapi/api.yaml`: itineraries with their segments, segment
  groups and waypoints; zones; collections; share links; publication, import and export;
  the collaboration streams; the conversational agent; and the organization behind them,
  with its settings, members, publishable keys, AI configuration, billing and usage.
- **The Tile API**, `openapi/tiles.yaml`: a specification and a `{z}/{x}/{y}` route for
  itineraries, collections, zones and overlays. A map library consumes each specification
  and fetches the tiles from the URL templates it carries.
- **The Data API**, `graphql/data/`: directions, route suggestions, geometry analysis,
  terrain, matrices, isochrones, geocoding, points of interest, search, and itinerary reads
  and exports, over GraphQL.
- **The credentials.** A publishable key in `X-API-Key`, carrying the scopes a request
  needs; a session token in `X-Session-Token`, minted from a secret key by `postSession`;
  a share token in `X-Share-Token` or the `share_token` query parameter, for the itinerary
  or collection a share link names; and `X-User-Id`, naming the member a request acts as.
- **The conventions.** Every REST enum member is kebab-case, and an enum declared on both the
  REST surfaces and the SDL maps between them by one transform (the SDL member lowercased,
  each underscore a hyphen). A field of a create is optional and never nullable, and `null`
  clears a stored value only on a merge. Every identifier Mountaya issues is a UUID in its
  canonical form, and the nil UUID is refused wherever one is accepted.
- **The extensions.** `x-pkey-scope`, `x-sdk-namespace`, `x-sdk-ignore` and `x-idempotent`
  on every operation, `x-enum-varnames` and `x-enum-descriptions` on enums, and
  `x-codeSamples` beside each operation in the reference.
- **`sdk/`**: the behaviour no bundle can express, stated in `SPEC.md`, claimed capability
  by capability in `registry.yaml` and proven by the golden files under `fixtures/`.

[Unreleased]: https://entire.com/et/mountaya/schemas
[v0.6.0]: https://entire.com/et/mountaya/schemas
