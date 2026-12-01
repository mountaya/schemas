# The SDK contract

Everything a Mountaya SDK must do that OpenAPI and the GraphQL SDL cannot say.

The bundles beside this directory describe the **shapes**: operations, parameters, schemas,
enums, status codes. A generator turns them into types and methods in any language. What they
cannot describe is **behaviour**: when a request is repeated, how a session token is kept
fresh, which failure maps to which class, how an elevation series is derived, which words a
capability gate knows. All of that is contract too. It lives here so that it is written once
for every language rather than discovered by reading whichever SDK was written first.

This document is carried by the same tag as the bundles. An SDK records the tag it was
generated and written against, an SDK that prints from `sdk/model.json` records the digest of the
files it printed from, `modelDigest`, in its printed code, and every SDK writes that digest into its
conformance report (§11). A conformance report is meaningful beside its digest, which names the
exact model and elements data its suite ran against, at a tag or between two.

**One layer is not universal.** The studio is TypeScript-only: it is the editor, a product the
TypeScript SDK ships, and an SDK in any other language reports every `studio.*` capability as
`scoped` rather than implements it (§8, §10).

## The three layers, in every language

Every Mountaya SDK draws the same three boundaries. The ecosystem decides the UNIT, whether that
is a package, a module or an SPM product, and never the division.

Each of the first two layers has at most ONE binding per UI framework, and a binding is listed
here rather than folded into its layer because the split is by FAMILY, not by level: a headless
consumer takes the transport and installs no renderer, and a consumer drawing their own geometry
takes the geo layer and installs no transport. An ecosystem whose UI framework has no analogue,
or that has none at all, implements the two layers and says so under "Deliberate divergences".

| Layer | Owns | Never |
| --- | --- | --- |
| **transport** | credentials, session lifecycle, retries, the error ladder, date decoding, field selection, event streams, the generated wire surface | renders; imports a UI framework; names a product concept |
| **geo** | geometry, projection, elevation, formatting, style constants, tile-layer ordering, icons, search shaping, camera planning, navigation | calls the network; imports a UI framework |
| **studio** | tool contracts, handlers, stores, strings, entitlements, host seams | renders; calls the network; reaches the host outside a seam |
| **transport binding** | a provider, the session lifecycle and the query hooks, over the transport | renders geometry; holds a rule the transport could hold |
| **elements binding** | the map widget and the controls over the ecosystem's MapLibre binding, the one renderer core | holds a rule the geo layer could hold; links a map engine other than the ecosystem's MapLibre binding |
| **studio binding** | the assembled editor, and it brings the design system | nothing: it is the top of the stack |

**The registry names a layer of its own, `map`, for the rendering engines' own behaviour.** A rule
of the map and editing engines (how a patch merges onto what a map holds, where an edit's magnet
lands) is neither renderer-free maths nor the studio: it is reproduced by every SDK whose
elements binding drives a renderer, owned by that binding's engines, and scoped by an SDK that
ships none. Its entries sit beside the `geo` ones in the elements family (§10).

**The renderer is one core, in every language.** The map a binding draws is MapLibre
Native's, reached through the ecosystem's own MapLibre binding, and a binding that links a
platform map framework or a second map engine beside it is a second copy of every style and
layer rule this contract states once.

Two questions draw the lines, and both are worth stating because the obvious answer to each is
a different one:

**Who calls the network.** Not "what layer is this in". A consumer drawing their own GeoJSON
takes `geo` and installs no transport; a headless consumer takes `transport` and installs no
renderer. That is why there is one binding per FAMILY rather than one per layer.

**Who brings a design system.** The studio binding does, because installing one is not a step a
consumer of an assembled editor should take. Where the ecosystem's own design system is
first-party, as SwiftUI and Compose are, the question is the same and the answer is that the
first-party one is what the binding brings.

**The geo split is forced.** In a language where the renderer is a library, `geo` can publish
its renderer-free half behind a subpath and let one package serve both consumers. In Dart,
Swift and Kotlin the renderer IS the UI framework, so the halves are separate units. An SDK
that puts the elevation maths beside the map widget has made every headless consumer install a
renderer, and no subpath can undo it.

**The transport ships as two units, the core and the admin unit.** The admin unit holds what only
a server that manages an organization, mints session tokens or receives webhooks needs:

- every REST operation of the `admin` group (`admin.billing`, `admin.invitations`, `admin.keys`,
  `admin.members`, `admin.organizations`, `admin.sessions`, `admin.users` and `admin.webhooks`),
  `postSession` included;
- webhook receiving: the event types `model.json` lists under `rest.webhooks`, the verification of
  a delivery's signature, and `constructWebhookEvent`, which reads a verified delivery as its event;
- every REST component only those reach.

The core holds everything else, every credential included: the secret key is a credential, which
the core declares and the rules of §1 read, and the one operation it authenticates, `postSession`,
is the admin unit's. `postOrganizationLookup`, the bootstrap read an embed host makes with no
credential and its publishable key in the body, is the core's, in the `studio` group as
`studio.organizations`, because a map reads its organization by it (§15); so are the components it
reaches, `Organization`, `OrganizationSettings`, `OrganizationLookupParams`, `EmbeddedStudioTheme`
and `EmbeddedStudioThemeColors` among them, while every other operation on an organization stays the
admin unit's. An application that draws a map, edits an itinerary, queries the Data API or
navigates links the core alone. `model.json` states the unit of every REST operation, webhook
event and component as `unit`, and a printer splits a client by that key and by no list of its
own. A component the hand-written code of a core names stays in the core whatever reaches it:
`CORE_SCHEMAS` in `scripts/lib/sdk-units.mjs` lists each, with the code that names it, and a core
that compiles only beside its admin unit is a defect in that list, mended there and never in one
SDK.

| | TypeScript | Dart | Swift | Kotlin |
| --- | --- | --- | --- | --- |
| **the core** | `@mountaya/client` | package `mountaya_client` | product and target `MountayaClient` | module `mountaya-client`, package `com.mountaya.client` |
| **the admin unit** | subpath `@mountaya/client/admin` | package `mountaya_admin` | product and target `MountayaAdmin` | module `mountaya-admin`, package `com.mountaya.admin` |
| **a call, once the unit is imported** | `new MountayaAdmin(mountaya).<resource>.<operationId>(…)` | `mountaya.admin.<resource>.<operationId>(…)` | `mountaya.admin.<resource>.<operationId>(…)` | `mountaya.admin.<resource>.<operationId>(…)` |

The admin unit depends on the core, never the reverse. In Dart, Swift and Kotlin it declares
`admin` on the core's client as an extension, so importing the unit is the whole of what a call
into it asks; the core's client declares no `admin` of its own. TypeScript has no extension
property, so its unit exports a class, `MountayaAdmin`, constructed over the core's client, whose
members are the unit's resources: `new MountayaAdmin(mountaya).<resource>.<operationId>(…)`. How
the unit reaches the core's transport is each SDK's own, and is no published name: an application
calls the admin unit as it calls the core, and never the seam between them.

## 1. Credentials

Four credentials, and the composition rules matter more than the values.

| Credential | Prefix | Header | Use |
| --- | --- | --- | --- |
| Publishable key | `pk_` | `X-API-Key` | browser and embedding access; safe to ship for what it reads alone |
| Secret key | `sk_` | `X-API-Key` | minting session tokens, server-side only |
| Session token | `sess_` | `X-Session-Token` | accompanies a publishable key: its organization's drafts when it names a member (one minted without `user_id`, an invitee or a member since removed reads as the key alone), the operations that require one, and the user an operation acts as |
| Share token | `share_` | `X-Share-Token` | a share-link visitor; read-only |

**The session token names the user an operation acts as.** `postSession` mints a token for the
`user_id` its caller names, or for no user, and answers that `user_id` beside the token, null
where it names none. Every request made with the token acts as that user: no header names
one, and an `X-User-Id` a client sends anyway is ignored. Each operation declares, as
`x-acting-user`, what it needs of that user:

- `required`: it acts as the user, so its token must have been minted for one. Every
  `studio-embedded` operation, every `management` write and every operation under `/v1/me`
  declares it, and a token minted without `user_id` is answered with a 401.
- `optional`: a `management` read, which a token minted without `user_id` may make, unless it was
  minted for `studio-embedded`, which the API answers with the 401 a key alone gets, and which
  holds a user the token names to the role the read asks for.
- `none`: every other operation. It acts as nobody, and a user the token names is ignored, but a
  token minted without `user_id` is served what the key alone is: the published snapshot, never a
  draft, and public-only listings.

A token minted without `user_id` therefore reads and never writes. An SDK reads the
declaration and never the method. Where its session token comes from a source that reports the
user each token was minted for, an operation declaring `required` called while the source
holds a token minted without `user_id` is refused locally with a configuration error before
any request, since the server would answer it with a 401 that names no rule. Where the token
is a value or a function, the client is not told whom it names, and it sends the request for
the server to decide.

**A session token is minted for a surface**, the `surface` `postSession` was given: `api`, the
default, for the application's own clients, or `studio-embedded`, which every Embedded Studio
runs on. A `studio-embedded` operation accepts only a token minted for `studio-embedded`, and the
API answers any other with a 401; on the Data API and the Tile API the surface decides how a
request is recorded and bounded, a `studio-embedded` token's requests never counting toward the
organization's limits, allowances or invoice. What a token minted without `user_id` reads is not
the surface's to decide: on every surface, one minted for `api` or `studio-embedded` reads what
the key alone does, published content and never a draft, and only the `mcp` token Mountaya's MCP
server holds reads drafts when minted without `user_id`. Outside a studio host an SDK sends
whatever token it is given and lets the API decide. A studio host is the one place an SDK reads
the token itself (§8).

**A session token ACCOMPANIES a publishable key. A share token REPLACES it.** Both are stated
as rules rather than left to a reader, because both are sent as a header and the difference is
invisible at the call site. Sending a session token alone is a 401. A client configured with a
share token and a key sends the share token alone: the server, sent both, reads the key and
ignores the token, so an SDK resolves the pair locally rather than sending both.

**Every malformed credential is refused before a request leaves the process**, with a configuration
error rather than a server round trip: a wrong prefix on any of the four, a secret key constructed
where a browser global exists, a secret key sent where the operation is not authenticated by one, a
share token sent where the operation takes none, a credential with no session token sent where the
operation requires one. The last three are worth the local check specifically: the server answers a
secret key on any operation it does not authenticate with a 401 indistinguishable from sending
nothing, it answers a share token outside the operations that declare it with a 401 too, as if no
credential had been sent, or a 400 when the request fails validation first, and it answers a missing
session token with a 401 as well, and none of those names the rule; failing locally does. The
prefixes are read before anything the operation declares, so a malformed credential is refused on an
operation that takes none as well. Some parts make no credential at all, and each is refused the
same way: no part, a session token with no key, and a secret key beside any other part, since a
secret key is sent alone; a share token beside other parts is the whole credential, and the rest is
not sent. A typed SDK whose types cannot build one of these has refused it by its types (§10).

**A credential a map attaches for itself is held to the same checks.** A renderer attaches a
credential to the requests its map library makes on its own schedule, for tiles, sprites and glyphs,
and refuses one that cannot be sent before the map makes any: a key or a token that is empty or
whitespace alone, one carrying the wrong prefix, a secret key in a publishable key's place among
them, which would otherwise ride every tile request a page makes, and one holding a character no
header carries. A session token a function answers per request is held to them at that request, and
a request whose token is refused at that read never leaves the process; a repeat of it reads the
token again. A read that throws refuses the request the same way: it never leaves the process, and
the map tells an error carrying what the read threw as its cause, since a request sent under the key
alone would be answered with what the key alone reads, and the map would draw it as if nothing had
failed (`map.events.access-refused`). A map given a client that holds a secret key refuses it with a
configuration error before any request, where an SDK can build such a client at all. A renderer
claims a request as the Tile API's by the client's Tile API base URL, the request's address lying
under it at a segment boundary of its path, and never by the template it matches, so a route the
contract adds to the templates later is claimed as the others are. A renderer whose map library
takes the headers of its requests as values set between them, and reads none at a request, cannot
read a token a function answers per request: it refuses a client whose session token is a function
before the map makes any request, rather than read the token once and send it past its expiry. An
SDK whose map library forces such a hook says so under "Deliberate divergences", with what its map's
requests carry while a session token is refused.

**A credential member is a header, and one no header carries is refused with the rest.** A key or a
token that is empty or whitespace alone is a missing credential, refused as such rather than as a
wrong prefix. A header carries printable ASCII alone, U+0020 to U+007E, in every SDK: a member
holding any other character, a line break, a tab or another control character, a letter of Latin-1
such as `é` or a character past it, is refused with a configuration error before any request and
never repeated, since the loaders the SDKs send through do not carry one alike, some refusing it and
some writing it as bytes a server reads as other letters. A client's language rides every request as
`Accept-Language` whatever its credential, an operation that takes no credential included, and every
event stream's open as well, and is held to the same rule. A client given no language sends `*`,
which asks for no language in particular, so the language an answer is written in is the client's
configuration and never one a platform's loader writes on a request that carries none;
`transport.credentials` holds it in the projection beside the credential. Every operation declares
the header, and it is the client's: a client is configured with its language once, and no method
takes one as an argument. Every header a client writes is held to the same rule, `Idempotency-Key`
and `If-Match` among them (§2, §13), and so is a cookie an SDK writes itself for a visitor's session
where no browser holds it.

**Every request names the SDK that made it.** A request carries
`X-Mountaya-Client: mountaya-<language>/<version>`, where `<language>` is `typescript`, `dart`,
`swift` or `kotlin` and `<version>` is the SDK package's own version, never the contract tag it
speaks (§11), written `MAJOR.MINOR.PATCH` with each part one to nine ASCII digits and no leading
zero but a lone `0`. It rides every request the transport makes, each attempt of a repeated call, an
operation that takes no credential and every event stream's open included, and every request a map
renderer makes to the Tile API through the SDK's hook, beside the credential the hook attaches; a
request of the map's bound for any other host, which the hook does not claim, carries none of it. It
is the client's, as `Accept-Language` is: no method takes it as an argument, and a call made by its
declaration that names it, in any letter case, is refused with a configuration error before any
request, so a request carries it exactly once. It is no part of a credential's projection, which
`transport.credentials` proves, and rides beside it. It is
a header of Mountaya's own rather than `User-Agent` because a browser page cannot set `User-Agent`,
so the API names it in `Access-Control-Allow-Headers`, the headers its answer to a CORS preflight
allows. A header an application's own hook for its map's requests sets, on a request the SDK's hook
claims, stands over the one the client attaches, this one and a credential's among them: the
application's hook runs for its own reasons, a proxy of its own or a host that asks for something,
which the client cannot know. The API reports the SDK and the version a request names in an
organization's usage, as `client_name` and `client_version` (`getOrganizationUsageData`,
`getOrganizationUsageTiles`), and nothing it counts, limits or invoices depends on them. It reads
exactly one value of at most 64 bytes in that form: a request that sends the header twice, a longer
value or one naming no SDK reads as `unknown`, and a version in any other form, a prerelease's
suffix among them, as the SDK it names with no version. `transport.client-header` proves the header
on each kind of request the transport and the hook make.

**What a map library fetches for itself leaves through its own loader, not the transport.** A
tile, a style and the TileJSON, sprite and glyph documents a map library asks for on its own
schedule are made by that library's loader, and the SDK's hook gives each the client's credential,
its language and `X-Mountaya-Client` and nothing else of the transport. Such a request waits for no
first session token, which the transport's requests wait for as the paragraph below says, so one
made while a token is on its way goes out under the key alone; it is reported to no `onResponse`
hook and carries no rate-limit state (§2, §3); and it is repeated on the map library's own
schedule, never the `Retry-After` schedule of §2. What its answer tells the map is §15's. A tile the client's own methods read, as
any operation is, is the transport's, and held to all three.

**No SDK prints a field the model marks secret.** A credential is one for as long as it lives, and a
log is read by more people than hold it. `model.json` marks `secret`, from the bundle's `x-secret`,
every property whose value is one: a session token, a webhook endpoint's signing secret, a setup
intent's client secret and a share link's token. A value of a generated type never prints such a
property's value, in any form its language prints a value in, and the SDK's own credential and
session types print a token by its prefix alone; the value stays readable wherever a caller reads
it. An SDK whose language prints a decoded answer it cannot redact, as a plain object, says so under
"Deliberate divergences".

**A key never asks for cookies.** A request asks the runtime for its ambient credentials (in a
browser, `credentials: "include"`) only under a share token that asks for them, which then rides the
visitor's own session beside the token, and never under a publishable or a secret key, even where
the API is reached through the page's own origin: a cookie's broader session would outrank the key.
An operation that takes no credential is sent no cookie either (`transport.browser.cookie-mode`).
Under a share token that asks for them, a read is sent on the visitor's session alone, and a read is
any operation the contract declares one, every Data API query among them though it travels as a
POST, and any request whose method is `GET`, `HEAD` or `OPTIONS`, in any letter case. Such a read is
sent so even where its operation requires a session token: a session the visitor's cookie holds is
invisible to the client and plain to the server, so the server is the one to judge it. Every other
request under such a token is a write, refused locally as every write under a share token is
(`transport.credentials`).

**A session token read per request is waited for while it is on its way.** A session token may
be a value read for every request, a function or a source that also reports a mint out and
tells its subscribers of each change. A request made while the source holds no token and
reports one on its way, to an operation a session token can ride on, waits for it, bounded by
its signal and its timeout, and is sent with the token once the source holds one. Once the
source reports none on its way, the request goes out under the key alone, and an operation that
requires a session is refused with a configuration error carrying the failed mint's error as
its cause; a wait the timeout ends is a `ConnectionError`. A read that answers no token sends
the key alone and refuses an operation that requires a session, and one with a wrong prefix is
refused at the read (`transport.session.first-token`).

**What an operation declares decides what it refuses, never its method.** Six facts about
each operation are generated from the bundle, beside its method and path, and the first five are
read at request time:

- its `x-acting-user`, which says whether its session token must name a user, and which every
  write but `postSession` and `postOrganizationLookup` declares `required`, as every read
  under `/v1/me` does;
- whether one of its `security` requirements is a share token on its own, which is what makes
  it one a share-link visitor may call: every write, and every read outside a shared
  resource's family, declares none;
- whether every one of its `security` requirements names a session token, which is true of
  the `management` operations and the `studio-embedded` operations;
- whether a secret key authenticates it, which it declares with `x-pkey-scope: none` beside a
  `security` requirement, as `postSession` alone does;
- whether its `security` is an empty list, as `postOrganizationLookup`'s is, which makes it an
  operation that takes no credential, is sent none and refuses none;
- whether it declares `x-pending-invitee`, as the four operations under `/v1/me` a user still
  invited may make do, which says the API answers such a user as it answers a member. It decides
  nothing locally: a client cannot tell an invitee's token from a member's, so no SDK refuses or
  sends anything by it, and it is printed for a reader of the operation alone.

An operation's own `security` replaces the document's rather than adding to it, so the second to
the fifth are read from the one list that applies. `model.json` states all six per operation,
so a generator that reads it derives none of them itself: an SDK that inferred any of the first
five from the method would send a read under `/v1/me` that the API answers with a 401, refuse
`postSession` for want of a user, or send a share token to a read that answers it with a 401,
and two SDKs that inferred them differently would disagree about which calls leave the process
at all.

**The local check is the PREFIX and never the length.** The API's own documented shape is
narrower than that, a prefix followed by 32 lowercase hex characters, and an SDK deliberately
does not enforce it. A length check is a second copy of a server-side format, so the day the
format widens every SDK in the field refuses a key the server would have accepted, and refuses
it locally where no amount of reading the response explains why. The prefix is different in
kind: it is what distinguishes the four credentials from each other, so a wrong one is the
caller having put a secret key where a publishable key goes, which no server round trip is
needed to know and which a 401 would explain badly.

**A secret key must be unreachable from a browser build.** Two defences, and an SDK in a
language with browser targets implements both: an entry point that does not export the
secret-key credential at all, and a construction-time refusal where a browser global is
present. A runtime whose bundle ships to the people who use it as a page's does is held to
the second where the SDK can tell it apart: TypeScript reads a React Native application as one,
which resolves no browser entry point and so has the runtime refusal alone. A language with no
browser target implements neither and says so under "Deliberate divergences".

**An application binary is a client distribution too**, as a browser bundle and a React Native
application are: whoever holds the phone, the watch or the headset it is installed on can read
every value bundled into it. A secret key must not reach one, and neither must the signing secret
of a webhook endpoint, which only the verification of a delivery takes and which belongs on the
server the delivery reaches. An app build is a build for a phone, a tablet, a watch, a headset or
a TV, or a page a browser loads. A build for a desktop or a server process is none: it is where a
server, a command-line tool and a back office run, so it may hold the secret key and verify
webhooks, and an application shipped to other people's desktops keeps a secret key out of itself
as a server's code keeps it out of a page. An SDK that builds for an app platform leaves the
secret-key credential and webhook verification out of its app builds, or refuses both there before
either is used, as a browser build leaves them out.

**Each surface is reached at a base URL of its own**, the API's origin for that surface unless the
client is given another, and each is overridden apart from the others (`transport.base-urls`). A
base URL is an absolute address: one with no scheme is refused with a configuration error as the
client is built, since an address relative to a page is a browser's alone, which reads it against
the page's own origin as the page's other requests are read; a client with no page has no origin to
read it against.

`transport.credentials` proves the header projection and every refusal.

An SDK may also carry a fifth credential that is not in the table: the session of Mountaya's
own web application, which that application uses to call these operations on behalf of a
person signed in to it. It is outside the published contract. No operation declares it, the
refusals above do not apply to it, it cannot be obtained with any credential this contract
issues, and a port has no reason to implement it. It is named here only so that a reader who
finds it in an SDK knows it is not a gap in the table.

## 2. Retries

This is the schedule every SDK implements. A caller writing HTTP by hand may reasonably use a
simpler one; what follows is what a generated client does, so that two SDKs never differ about
when a request was sent twice.

- **Only 409, 429, 502, 503 and 504 are repeated, a 409 only where its entry is coded
  `IDEMPOTENCY_KEY_IN_USE`, and a 429 only where its entry is not coded `LIMIT_REACHED`.**
  Every other 4xx is a statement about the request itself, and repeating it unchanged produces
  the identical answer while spending a limit. A 412 in
  particular is never repeated: the tag the write named is stale, and what the write should be
  now is its caller's to decide (§13).
- **A 429 is repeated whatever the operation declares, but a ceiling's never is.** The API has
  explicitly said it did nothing. A 429 whose entry is coded `LIMIT_REACHED` refuses a ceiling,
  a count of something the organization or the person holds, which lifts when something is
  freed or the arrangement changes and never by waiting: it names no wait, and it settles at once
  as a `RateLimitError` (§3), whatever the operation declares and whatever the attempts left.
- **Every write carries one `Idempotency-Key`, the same on every attempt.** Every POST, PATCH
  and DELETE of the Map Studio API declares the header but `postSession`,
  `postOrganizationLookup` and the two collaboration signals, `postItineraryCollab` and
  `postZoneCollab`, which a repeat restates; the Tile API has no write, and no read declares it.
  A call to one sends the key its caller passes, or else a version 4 UUID the client draws from
  a cryptographic random source before the first attempt and never again for that call. A call
  to any other operation sends none, the key its caller passes included, which is then not read
  at all. The API
  keeps the answer to a key for 12 hours and answers the same key with the answer it kept, marked
  `Idempotent-Replayed: true`, rather than run the write again, so a repeated delete is answered
  with the 200 the first one was, never a 404; the same key sent with another request is a 400,
  whether or not the first one still runs. The API compares the method, the path, the query, the
  body and the media type of `Content-Type` with its `charset`, and never `If-Match`: a write a
  caller sends again with a fresh tag after a 412 is a new call with a new key, since the old key
  is answered with the 412 it kept. The API keeps keys on a best-effort basis, so a write it
  could not record a key for runs as if it carried none.
  A runtime with no cryptographic random source sends no key rather than one drawn from a
  weaker source, since two calls that drew the same key would each be answered with the other's
  answer, and a key no header can carry is refused before any request.
- **502, 503, 504 and a network failure are repeated where the operation declares itself
  idempotent or the request carried a key.** A dropped socket does not say whether a write
  landed, and a key is what makes asking again safe. The API keeps no 429, and releases the key
  of a 5xx answered before anything was written, so the repeat runs the write again. A 5xx
  answered after the write was made keeps the key, and the repeat is the 409 coded
  `IDEMPOTENCY_ANSWER_UNAVAILABLE` below, so a write whose answer failed after it landed is
  never made twice by its own retry.
- **A 409 coded `IDEMPOTENCY_KEY_IN_USE` is repeated where the request carried a key.** The
  first attempt with that key is still running. The repeat carries the same key, waits the
  second the answer names, and is answered with whatever the first attempt is answered with.
  It asks whether the first attempt has finished rather than sending the write again, so it is
  counted against no ceiling of attempts, and the call's wait budget alone ends it: it waits
  at least a second whatever the answer names, so every repeat spends that budget. A call that
  stops asking raises an `IdempotencyKeyInUseError` (§3) carrying the key, which its caller
  sends the same call again with, never a new one: a new key is a second write, made beside
  the first.
- **A 409 coded `IDEMPOTENCY_ANSWER_UNAVAILABLE` is never repeated.** The first attempt with that
  key made its write, and its answer cannot be given again: it was too large for the API to keep
  whole, it was a 5xx the API answered after the write was made, or it carried a credential shown
  only once, which is never kept. Every repeat of the key is refused the same way and none is ever
  answered with it. It raises an `IdempotentAnswerUnavailableError` (§3) at once, carrying what
  `extensions.metadata` names of that answer, its status and, where it carried them, its
  `Location` and `ETag`, so its caller reads the resource again.
- **Idempotence is declared per operation, never inferred from the HTTP method.** On the two
  REST surfaces it is `x-idempotent`, a boolean every operation carries: `true` promises that a
  repeat has no second EFFECT, with a key or without. On the Data API it is every operation:
  that surface is GraphQL over POST and all of its operations are queries, so a policy that
  refused to repeat POSTs would give the surface with the tightest limit no retries at all.
- **The delay is a uniform draw from zero to a capped exponential**, full jitter rather than the
  exponential itself. Fixed backoff synchronises every client that failed in the same moment into
  retrying in the same moment, and against a fixed per-minute window that is the shape that keeps
  the window spent. A delay is carried as it is drawn, to the microsecond at least, and never
  rounded to whole milliseconds.
- **`Retry-After` replaces the schedule** where it is present, read as whole seconds in digits alone
  or as an HTTP date, whose distance from the client's clock is rounded up to whole seconds so a
  caller never comes back early, and ignored where it is neither. An HTTP date is any of the three
  formats RFC 9110 has a recipient accept, its preferred IMF-fixdate, RFC 850's and asctime's, each
  spelled exactly, its letter case and its widths included: a two-digit year is the one no more than
  fifty years ahead, a second of 60 reads as the next minute, spaces and tabs around the value are
  passed over, and a count of seconds past 64 bits is neither spelling and is ignored. The wait is
  the seconds it names, an HTTP date's being that rounded distance, the whole seconds the error
  carries (§3) and never the distance unrounded, plus a uniform draw from zero to one second, so the
  clients one second refused do not all come back in the same millisecond. The API sends it on every
  429 of every surface but a ceiling's, on a 409 whose key is still in use, and on the 503 an event
  stream's open is answered while the stream's events, or what the reader's access is checked
  against, cannot be reached for a moment (§12), and an SDK honours one wherever it comes from and
  never waits for one that does not come.
- **Every wait of a call comes out of one budget**, 60 seconds by default. A wait is taken only
  where it fits what the waits before it left, and one that does not fit is not taken: the
  attempt settles with the error its status maps to, which on a 429 carries the seconds the
  answer named for the caller to schedule from. A spent daily bound or monthly allowance names a
  wait past any budget a client would set, and settles at once as a `RateLimitError` carrying it.
- Defaults: two attempts after the first, a 500 ms base, a 30 s ceiling and a 60 s budget. All
  four are configurable per client and per call, and the repeats of a key in use count against
  none of the attempts.
- **Each attempt has its own time budget.** It is the call's own where the call names one, and
  otherwise the larger of the client's, 30 s by default and configurable per client, and the
  operation's `x-timeout-ms` plus 5 s. `x-timeout-ms` is the most the API spends on the operation
  before it answers a 504 itself, and every REST operation but an event stream declares it, the
  import and its preview a longer one than the rest. The Data API states its own once, 30 s for
  every operation, in the SDL's introduction, and the model carries it on each of them as
  `timeoutMs`, so a Data API attempt waits 35 s by default. The margin lets that answer arrive
  before the client gives up, so a write the API is still running is not abandoned for a repeat that
  would meet it in flight. An attempt that exhausts its budget is a `ConnectionError`, repeated
  where the operation declares itself idempotent or the request carried a key, and the next attempt
  starts a fresh budget. A caller's cancellation is not a timeout: it settles the call with the
  caller's own reason. A budget of zero or less is refused with a configuration error, where a
  client is given one and where a call names one, before any request: no attempt fits in it.
- **The backoff is interruptible.** A caller's cancellation resolves during a wait rather than
  after it, which is the one moment a caller is most likely to be watching.

**A limit is reported, never counted against.** Every 429 of every surface names its wait in
`Retry-After`, but a ceiling's, coded `LIMIT_REACHED`, which names none: on a per-minute limit
the seconds left in that fixed minute, from 1 to 60, so a spent minute is waited out within the
default budget; on a daily bound, such as the organizations one user creates or the invitations
one organization sends, the seconds until the next day begins in UTC, up to 86400; on a monthly
allowance the seconds until the organization's next billing period begins; each rounded up so
it is at least 1, and neither waited for by a default budget; and on the bound on unknown share
tokens, 60 refused within a minute from one client IP address, which never refuses a share
token resolved moments earlier, the seconds left in its minute.

The Data API and the Tile API also describe the limits an answer was counted against, on every
answer the limits weighed, under a key, and on the Tile API under a share token as well: a
success, a 429, and a refusal made after the limits. A refusal made before them, for the
credential, the calling page, the product, the key's scope or a missing card, describes none.
They use the `RateLimit-Policy` and `RateLimit` fields the IETF's RateLimit header fields for
HTTP define. Each is a Structured Field List whose String members name a policy: in the first,
`q` is its quota and `w` its window in seconds; in the second, `r` is what is left of it and `t`
the seconds until its window resets.
The policies are `minute` and `month`, the monthly allowance, absent only where an agreement
leaves it unlimited, which hold the organization's own clients and, on the Tile API, its hosted embed;
`address`, the bound on one client IP address, which on the Tile API a key sent without a
session token, the hosted embed's included, and a share token are held to, and on both APIs a
`studio-embedded` token minted without `user_id`; `member` and `studio-embedded`, the bounds a
`studio-embedded` token naming a member is held to, its member's and its organization's; and,
on the Tile API, `share`, the bound every share link of one organization shares. A share link's
tiles and a `studio-embedded` token's requests are held to their own bounds alone and never
counted. The first a request is held to is checked first. A publicly cacheable tile carries neither field, and the API counts a request before it
answers it, so a refused request counts in its window. On the Data API a request counts once
toward the minute, and the month counts each root field answered without an error.

An SDK reads both fields of every answer into one policy per String member of `RateLimit-Policy`, in
the order it lists them, each with its name, quota and window and with the remaining figure and
reset of the `RateLimit` member of the same name, a figure the answer does not state being none. A
member that is not a String, or whose `q` is not a whole number of zero or more, is left out, and so
is a `RateLimit` member naming no listed policy, since its quota is unknown; a policy named twice is
listed twice, each reading the first `RateLimit` member of its name; a `w`, an `r` or a `t` that is
no whole number of zero or more is a figure the answer does not state; every figure is read to 64
bits, since a Structured Field integer runs to fifteen digits; a parameter the client does not know
is ignored; and a field that does not parse is ignored whole, as RFC 9651 has a recipient do. The
state is reported in two places: on every error the API answered (§3), and to the `onResponse` hook
a client may be given, which is told of every attempt an answer came back to, with the operation,
the surface, the status, the attempt, 0 for the first, whether the answer is one the API kept for a
key it had seen and gave again, which `Idempotent-Replayed: true` says, the request id and the
rate-limit state. A fault the hook raises never changes what the call answers. A client delays no
request on what the state says: an organization's figures are its agreement's, which may raise,
lower or remove them, and the API is what holds them.

The Map Studio API sends neither field. Its limits are per operation and per caller: the
writes that route, an import and its preview, agent runs, collaboration signals, stream opens
and invitations are each limited per acting user and per organization, `postOrganization` per
acting user, the reads per organization and, before that, per acting user under a session token
and per client IP address under a key with no session token or a share token, `postSession` per
secret key and per client IP address, and `postOrganizationLookup`, which takes no credential,
per client IP address. "Per client IP address" counts the requests from one client IP address,
an IPv6 address counted by its `/64` prefix. Each answers a 429 with `Retry-After`, which a
client backs off on as above. A ceiling a Map Studio write meets answers a 429 as well, coded
`LIMIT_REACHED` and naming no wait (§3), which a client never repeats. The signed download URL
the Data API's `exportItinerary` returns is limited per client IP address too, and per
organization across the URLs its keys minted, or per person across the URLs minted signed in to
Mountaya's web application; it is a URL rather than an operation, and a client following it
backs off the same way.

`transport.retry.eligibility`, `transport.retry.backoff`, `transport.retry.timeout`,
`transport.timeout.budget`, `transport.idempotency.key`,
`transport.idempotency.answer-unavailable`, `transport.idempotency.key-in-use`,
`transport.errors.retry-after` and `transport.ratelimit.parse` prove this section, and `transport.errors.envelope` proves what a 429
carries.

## 3. The error ladder

Every failure is a declared type, and catching the base separates a failure of the API from a bug
in the calling program.

`ApiError` is that base, and every row below that carries a status extends it.

| Status | Class | Meaning |
| --- | --- | --- |
| 400 | `BadRequestError` | the request itself, an `Idempotency-Key` sent again with another request among it |
| 401 | `AuthenticationError` | no valid credential: a key missing, unknown or revoked, a key of a canceled organization, a session token invalid or expired, a call with no session token where one is required (every Data API call, the `management` and `studio-embedded` operations, any other publishable-key call to an organization requiring one), a call to a `studio-embedded` operation whose session token was minted for another surface, or a call to an operation declaring `x-acting-user: required` whose session token is minted without `user_id`, each answered before the request is validated |
| 402 | `BillingError` | not entitled to what the call needs, billed by card with no payment method on file, which the Data API and the Map Studio API's `postOrganizationBillingSubscription` answer, or a Data API subscription opened while invoices are still owed, which `postOrganizationBillingSubscription` and `postOrganizationBillingPaymentMethod` answer |
| 403 | `ForbiddenError` | missing scope, wrong organization, a calling page not allowed, or a member without the role |
| 404 | `NotFoundError` | no such resource, or none this credential can view |
| 405 | `MethodNotAllowedError` | no such method on that path, whose `Allow` names the ones there are |
| 409 | `ConflictError` | a concurrent edit, a duplicate, or a state that forbids the act |
| 409, coded `IDEMPOTENCY_KEY_IN_USE` | `IdempotencyKeyInUseError`, a `ConflictError` | a write whose `Idempotency-Key` is still in use, about which the client stopped asking once its wait budget was spent: the first request with the key has not finished, and the error carries the key to send the call again with |
| 409, coded `IDEMPOTENCY_ANSWER_UNAVAILABLE` | `IdempotentAnswerUnavailableError`, a `ConflictError` | a write whose `Idempotency-Key` was answered before with an answer the API cannot give again, too large to keep, a 5xx answered after the write, or one carrying a credential shown only once: the write was made, and the error carries that answer's status, `Location` and `ETag` |
| 412 | `PreconditionFailedError` | a conditional write whose `If-Match` names a tag the resource no longer carries (§13) |
| 413 | `PayloadTooLargeError` | a body over the operation's ceiling |
| 429 | `RateLimitError` | a per-minute limit or a monthly allowance spent, a Map Studio operation's own limit, 60 unknown share tokens refused from one address within a minute, or a ceiling, its entry coded `LIMIT_REACHED` and naming no wait |
| 5xx | `ServerError` | the request arrived and the API could not answer it |
| any other | `ApiError` | a status with no class of its own |
| none | `ConnectionError` | the request never arrived |
| none | `ConfigurationError` | the client, a credential or a call is refused locally; raised before a request leaves the process |
| none | `SelectionError` | a field selection names a field outside the generated tree |
| none | `WebhookSignatureError` | a webhook delivery a receiver refuses as it verifies its `Mountaya-Signature`, carrying the reason; raised by that verification and never by an answer of the API |
| 200 | `DataError` | a GraphQL error envelope under a success status: an error the API answered, carrying that status |

**Each 4xx gets its own class and the whole 5xx range gets one**, and that asymmetry is the rule
rather than an omission: a caller acts differently on each 4xx and identically on every 5xx, so
splitting 500 from 503 would publish a distinction no caller can use, while folding 404 into 403
would hide one every caller needs.

**A ceiling is a 429**, and its class is `RateLimitError` all the same. A call past a ceiling,
the seats, the published itineraries or the published zones an arrangement allows, the
invitations an organization may have waiting at once, the webhook endpoints it may hold, the
allowed domains it may list or the itineraries a personal space keeps, is the one 429 whose entry
says so in a code: its `code` reads `LIMIT_REACHED`, and its `extensions.metadata` names the
ceiling with what it allows and what is held. It names no wait, since no wait lifts a ceiling: something is freed, or the
arrangement changes. So the error carries no `retryAfter`, the client never repeats it (§2), and
a reader tells a ceiling from a limit counted over a window by its code, never by the wait it
lacks.

**402 is one class**, whatever its entries carry, and so is 409. Every surface answers it with
`PAYMENT_REQUIRED`, and each of its facts (a product not held, a card missing for the Data API,
an invoice still owed) is resolved by changing the arrangement or its billing details, never in
code, so no caller acts differently on one than on another. The error's message names which, in
the API's words. A 409 is one class in the same way, but for the two below, each of which
answers the request's `Idempotency-Key` rather than the request, and neither of which a caller
acts on as on a conflict.

**One 409 says the write was made**, the opposite of what every other 409 says, so it raises a
class of its own beneath `ConflictError`, and a caller that handles a conflict handles it without
reading it as one. A 409 whose first entry is coded `IDEMPOTENCY_ANSWER_UNAVAILABLE` answers a
repeat of a key whose write was made and whose first answer the API cannot give again, because
it was too large to keep, was a 5xx answered after the write, or carried a credential shown only
once: it is an `IdempotentAnswerUnavailableError`, never repeated (§2), and it carries the answer
the write was given as `extensions.metadata` names it: its status, and its `Location` and `ETag`,
each absent where that metadata states none. Its caller reads the resource again, at that
`Location` where the write created one, rather than sending the write once more, and revokes a
credential it cannot be shown again rather than creating a second one beside it.

**Another 409 says the write may still be made**, and it raises a class of its own beneath
`ConflictError` too. A 409 coded `IDEMPOTENCY_KEY_IN_USE` answers a key whose first request is
still running. A client asks again itself, with the same key, until its wait budget is spent
(§2), and then raises an `IdempotencyKeyInUseError`. Its caller sends the same call again with
the key it carries, and is answered with whatever the first request is answered with; a caller
that read it as a conflict and sent the write under a new key would make it twice.

**A request wrong in several ways raises the class of the first check it fails**, and the order
is the server's, which each surface's introduction lists under "Which refusal you get first". An
SDK classifies the answer it is given and infers nothing about the checks after it. On every
surface the credential is checked before the request is validated, so a request wrong in both
its credential and its body raises an `AuthenticationError`. Once the key has resolved, the
calling page is checked before the session token, so a page that is not allowed raises a
`ForbiddenError` even where the session token is missing as well; and the session token is
checked before the product and the scope, so a key lacking both a session token and a scope
raises an `AuthenticationError`, not a `ForbiddenError`. An operation finds its resource before
it reads a write's tag, so a resource that is gone raises a `NotFoundError` whatever tag was
sent, and a stale tag a `PreconditionFailedError` before any conflict the write would meet. A
refusal an SDK makes locally (§1) comes before all of them, since that request never leaves the
process.

**The name in this table is the contract's, and it is what a fixture's `expect` names.** An
ecosystem with a flat global namespace prefixes its exported symbols, so TypeScript's
`BadRequestError` is exported as `MountayaBadRequestError`; the prefix is one constant applied to
every class, never a per-class rename table, and the name the SDK declares as data stays the one
written here. An ecosystem whose word for a failure a caller is meant to handle is not `Error`
writes its own word in place of the suffix, again one rule applied to every class: Kotlin and Dart
write `Exception` where this table writes `Error`, as in `BadRequestException` and
`WebhookSignatureException`, since an `Error` in both is a failure of the program that no caller
is meant to catch, and the name each declares as data stays the one written here. Each such
spelling is the registry's to record, in that SDK's column (§9), and none is a divergence. That is
what lets a conformance runner in any language compare against this column directly.

**An error carries the status, the envelope's own entries, and the classifying code.** `code` is the
first entry's; `errors` is every entry, each with the field path on a validation failure. The path
mixes strings with numeric array indices and the index stays a number. An error also carries the
response's `extensions.metadata` exactly as sent, and none where the response carries none: it tells
apart two answers that share a status and a code, a 409 refused by a lock, which names the member
holding it at `holder.id`, and a 409 refused because another write landed first, which names
nothing. It carries the whole seconds its answer's `Retry-After` named, an HTTP date's distance from
the client's clock rounded up, where the answer sent one, whatever its status: what a caller
schedules the next call from when the client did not wait (§2), a `RateLimitError`'s spent limit, a
503 the API knows the end of, and the second a key still in use may take among them, and none on a
ceiling's `RateLimitError`, which names no wait.

**An error's code is typed by one open vocabulary.** `code`, on an error and on each of its
entries, is one type in every SDK: the union of the codes each surface declares, the Map Studio
API's `ErrorExtensionsCode`, the Tile API's `ErrorExtensionsCode` and the Data API's `ErrorCode`,
as `sdk/model.json` names them. It stays open, as every closed set a client decodes does (§4): a
code a later release of the API sends is kept exactly as sent and never refused, so a client in the
field reads an answer it was not taught. An error answers `hasCode`, whether any of its entries
carries a given code, the first or another, since a refusal may name several at once
(`transport.errors.envelope`). The type is TypeScript's `ErrorCode`, Dart's and Kotlin's
`ApiErrorCode` and Swift's `APIErrorCode`: Dart's data surface already declares an `ErrorCode`, the
Data API's own, and the three native SDKs write one name that cannot be taken for it.

**An error body is read through an envelope of the SDK's own.** Both REST bundles name the body
every failure is answered with `Errors`, and each entry it carries `Error`, a name the standard
library of more than one language already holds. `model.json` marks both `role: "envelope"`, as
it marks every part of the envelope every answer shares, so a printer reading it prints no type
for either, and each SDK reads an error body through an envelope it declares by hand, under a
name of its own. The components keep the names the bundles give them.

**Every error a call that fixes an `Idempotency-Key` raises carries that key**, the caller's as
given or the one the client drew, whatever the error: a connection error, a failure of any status, a
body that broke off, and a configuration error raised between two attempts among them. The key is
fixed before the first attempt, so an error raised before any attempt leaves carries it as well: a
credential refused as the first attempt reads it, and a first token's wait its time budget ends. An
answer that never came, a 5xx and a refusal do not say the write was not made, and the key is what
lets its caller send the same call again and have the write made once. An error from a call that
fixes no key carries none.

**Every error the API answered names its request.** It carries the answer's `X-Request-Id`
exactly as sent, 32 lowercase hex characters the API recorded the request under and the one
thing a caller quotes to support, and none where the answer sent none; a failed stream open
carries it as a failed request does. It also carries the rate-limit state the answer's headers
describe (§2), and none where they describe none. A `ConnectionError` carries neither, since no
answer came, and a client never makes a request id up.

**Classification is structural, never by constructor identity.** A language whose runtime can hold
two copies of a module, or whose bundler renames identifiers, breaks an identity check while leaving
the value intact. An SDK declares each type's name as data and reads that name off the value, and
where a language offers a cheaper structural discriminator it uses that. An SDK publishes the
predicates that read it, one for every error of the family and one for an error the API answered, so
a caller never needs an identity check either; a value that declares no name of the family is none
of its errors, whatever status it carries. A predicate reads the name a value declares whatever made
the value: one of a type the SDK did not make, which a second copy of the SDK or code that never
linked it hands over, is recognised by the name it declares as data, as one of the SDK's own is. The
family is every class of the table above, `WebhookSignatureError` among them: a receiver's
verification of a webhook delivery raises it, and no answer of the API does, so the first predicate
recognises it and the second never does.

**A success whose body does not decode is the base `ApiError`.** The answer came, so it is no
`ConnectionError`, and no status names what went wrong, so it is no class of its own: a body that is
not the JSON its operation answers, or that the operation's types cannot read, a field declared a
timestamp holding none among them (§4), raises the base class on every surface, carrying the
answer's status, its request id and its rate-limit state, with the decoder's failure as its cause.
What §4 reads forward is no such failure: a member the contract does not declare, a value of a
closed set or a union the build does not know, and a web address are read, never refused. A webhook
delivery that verifies and whose body is no envelope a receiver can read raises a
`ConfigurationError` carrying the decoder's failure, since no answer and no status stands behind it.

**A delivery's `Mountaya-Signature` is read by one grammar.** The header is split at every comma,
and an element holding no `=`, an empty one among them, makes it `malformed-header`; the first `=`
parts a key from its value, so `v1=a=b` carries the signature `a=b`; a key is compared exactly, so
`V1` is a key passed over; and the white space ECMAScript's `trim` removes is passed over at either
end of a key and of a value. A `t` is read up to 9007199254740991, the largest whole number a double
holds exactly, and a larger one is `malformed-header`; an empty `v1` is a signature that matches
nothing, refused as `signature`. A receiver's tolerance is a number of seconds from 0, and one below
it is refused with a `ConfigurationError` once the secret is read and before the header is. The
time a `t` is judged against is the receiver's clock, the wall clock of the machine it runs on
unless the caller states one: `constructWebhookEvent` takes `now`, the instant to judge by, so a
receiver's tests pin the time as a conformance runner does, and a receiver that keeps a clock of
its own hands it. A
delivery that verifies, whose envelope reads and whose event type the build does not know, is read
as the event union's member for one it does not know, holding the envelope as sent, as §4 reads a
union forward.

**An error's message ends on the step its caller can take.** After the API's own words, the message
of an error the API answered names the next step its failure asks for, word for word as the table
below writes it, chosen by the status, the first entry's code and what the operation declares of its
credentials; every other failure names none, since a 400, any other 409 and a 5xx say nothing a
caller acts on beyond the entries and the API's words. How a message words the rest is the SDK's,
and these sentences are not. A wait is spelled in whole seconds, `1 second` and `<n> seconds`, and
an instant in UTC to the second, `2027-02-01T00:00:00Z`.

| Answer | Next step |
| --- | --- |
| 401 | "Check the credential this client sends: a key that is unknown, rotated or disabled, and a session token that has expired, are refused." On an operation declaring `x-acting-user: required`, followed by "This call acts as the user its session token was minted for, so mint the token with postSession's user_id set to that user." |
| 401 on `postSession` | "Check the secret key this client sends: one that is unknown, revoked or malformed, or one of a canceled organization, is refused." |
| 402 | "The API's message says which applies: a product of the organization's agreement is changed with Mountaya (https://mountaya.com/en/contact/), and a missing payment method is added, or an invoice still owed paid, in the organization's billing settings." |
| 403 | "Check that the key carries the scope this call needs, that the resource belongs to the key's organization, and that the page calling is one the organization allows." On an operation declaring `x-acting-user: required`, followed by "This call acts as the user its session token names (postSession's user_id), who must be a member of the key's organization holding the role the call asks." |
| 403 on `postSession` | "Check that the publishable key in the body is one this secret key's organization issued, and that user_id names a member of that organization or a user holding an invitation to it." |
| 409 coded `IDEMPOTENCY_ANSWER_UNAVAILABLE` | "The write was made, and its answer cannot be given again: read the resource again rather than sending the write once more." |
| 409 coded `IDEMPOTENCY_KEY_IN_USE` | "The first request with this Idempotency-Key is still running: send the same call again with the error's idempotencyKey, never a new key, which would make the write twice." |
| 412 | "The resource changed since the etag this write names was read: read it again, and decide what the write should be now." |
| 429 coded `LIMIT_REACHED` | "No wait lifts a ceiling, so this call is not repeated: free a place in what the error's metadata names, or change the organization's agreement with Mountaya (https://mountaya.com/en/contact/) where it sets that ceiling." |
| 429 of a spent monthly allowance, whose `month` policy has nothing left while no other policy it lists is spent | "The organization's monthly allowance on this API is spent: it renews when the next billing period begins in `<n> seconds` (at `<instant>`), so this call is not repeated before then. A larger allowance is set in the organization's agreement with Mountaya (https://mountaya.com/en/contact/).", the instant the wait counted from the moment the answer arrived, and the clause from "in" to the instant left out where the answer names no wait or a wait of none |
| any other 429 | "Wait `<n> seconds` before calling again.", or "Wait before calling again." where the answer names no wait or a wait of none. On `postSession`, followed by "Minting is limited per secret key, per client IP address and secret key whose requests keep failing, and per user_id it refuses, so check the publishable key and the user_id before asking again." |

`transport.errors.ladder` proves the mapping: one case per row an answer raises but the 409 coded
`IDEMPOTENCY_ANSWER_UNAVAILABLE`, which `transport.idempotency.answer-unavailable` proves with what
it carries, and one for a request that never arrived, plus a 402 with no code, a 429 coded
`LIMIT_REACHED`, the statuses inside the 5xx range and a success whose body does not decode, so that
an implementation answering with one class for everything fails it. The rows no request is behind
are raised where their rule is proven, a `ConfigurationError` by `transport.credentials`, a
`SelectionError` by `transport.data.selection` and a `WebhookSignatureError` by
`transport.webhooks.verify-signature`, which proves as well the `ConfigurationError` a delivery that
verifies and holds no envelope raises. `transport.errors.envelope` proves what an error carries,
which entry `code` reports and the next step its message names, `transport.errors.request-id` where
the request id reaches a caller, `transport.errors.idempotency-key` which key an error carries,
`transport.idempotency.key-in-use` when a key in use is no longer asked about, and
`transport.errors.structural` proves the predicates.

## 4. Decoding

**A timestamp decodes to the language's instant type where the contract declares one, and nowhere
else.** A field the bundle types `format: date-time`, or the Data API types `DateTime`, becomes an
instant when its value is a full ISO-8601 timestamp carrying a zone; every other string stays a
string, so a name, a description or a customer-defined value that happens to be a timestamp is not
coerced, and nothing inside an object the contract leaves open is. The declared fields are generated
per operation and per stream event from the declaration the generated types read, so a field's type
and its decoded value cannot disagree. A declared field holds an instant or fails the decode: a
date-only value, a duration, a timestamp with no zone, a sentence that merely contains a timestamp,
and a value that names no real instant, such as the thirtieth of February, are each no timestamp,
and the answer it arrives in raises the base `ApiError` with the decoder's failure as its cause, as
a body the operation's types cannot read does (§3): the contract declares the field an instant, and
a client that kept the text would hand its caller a string where its type promises an instant. The
anchor's grammar is RFC 3339's, written exactly: `YYYY-MM-DDTHH:MM:SS` in ASCII digits, a fraction
of a second where one is written, then `Z` or an offset `+HH:MM` or `-HH:MM`, the `T` and the `Z`
uppercase, every field within its range, so a second of 60 is none and an offset reaches 23:59,
`-00:00` read as UTC, and nothing before the date or after the zone. A declared field that may be
null and holds null reads null. A fraction of a second runs to any number of digits: an instant
keeps at least millisecond precision, and the digits a language's instant cannot hold are dropped
rather than rounded.

**Nothing else is coerced.** An id that looks like a number is a string; an enum is the wire's
own spelling.

**Decoding reads forward.** An answer may hold what a later tag adds, and a client in the field
reads it rather than refuse the answer: a member the contract does not declare is passed over, a
value of a closed set the build does not know is kept as the wire's own spelling, and an object of a
union the build does not know is read as the union's member for one it does not know, holding the
object as sent. None of the three fails the answer it arrives in. A key the operation marks required
and nullable, left out of an answer, reads as null, as it would had the answer written null. The
order an object's members arrive in, or a rule writes them in, is no part of what is read: a reader
reads each member by its name, and two objects holding the same members are one answer in any order.

**A web address is the text the wire sent.** A value the contract types `format: uri` is kept as it
was written, and never fails the answer it arrives in: one with no scheme, one holding a letter
outside ASCII or a bare percent sign, and one an address type would rewrite, its letter case, a
default port or a dot segment, are each read as their text, since an answer is the API's account of
what it holds and a client rewriting it would hand a caller another address. One a caller builds for
a request is held to a scheme, a colon and at least one more character, none a line break, as JSON
Schema's `uri` is an absolute address, and one with no scheme is refused with a configuration error
before any request, rather than sent to be answered with a 400.

**A method returns what its surface calls the payload.** A Map Studio API or Tile API success
is an envelope carrying the payload at `data`, with `extensions.metadata` beside it on the
operations that document one, so a REST method returns the envelope whole and a caller reads
`data`. A write answers the resource whose read it changed, as that read answers it: a part of
an itinerary answers the whole itinerary, and a change to what a collection holds answers the
collection. A write that removes something and has nothing left to answer types `data` as null,
and the envelope still comes back whole; so does a 201, whose envelope names the id of a part it
created at `extensions.metadata.created.id`, and an operation that starts work rather than
finishing it, which answers 202 with what it started at `data`, or null where it names nothing.
The operations that answer no envelope are the ones the bundles name. On the Map Studio API,
`getItineraryExport` answers the exported file itself, and the event streams,
`getAgentRunEvents`, `getItineraryEvents`, `getZoneEvents` and `getOrganizationEvents`, answer
`text/event-stream`. On the Tile API a tile route answers the tile itself, and it is a URL
template a map library fetches rather than a method. A Data API success is GraphQL's `data`
keyed by the operation's field, so a Data API method returns that field's value, and an answer
without it is a `DataError`.

**A resource carries its tag.** Each resource a write can be made conditional on, an itinerary,
a zone, a collection, an organization and its settings, a publishable key and an AI provider
configuration, carries a read-only `etag` in its body, in every read and every write that
answers it, list items included, and the same value rides the answer's `ETag` header. It is
returned as the body states it, never rebuilt from the header, and it is what a later write
sends back as its tag (§13). A tag is opaque: an SDK hands it on as it is and reads nothing
into it.

**A paged listing is walked by one rule.** Every listing of what an organization or its members
create is paged by an opaque cursor: an operation that takes `cursor` and `limit` under `query`
answers a page at a time, and names the cursor of the page after it at
`extensions.metadata.pagination.next_cursor`, null on the last page. An SDK publishes a walk over
such an operation that answers its rows one at a time and requests a page only as the rows before it
are read, and owes one for every operation `model.json` marks with `pagination` and for no other,
whatever else its build prints a method for. Each request carries the caller's own arguments with
`limit`, the page size, 50 by default and from 1 to 100, the ceiling the API sets on a page, and the
cursor the walk has reached: on the first request the caller's own `cursor` where its `query` holds
one, so a walk resumes where an earlier one stopped, and after it the `next_cursor` the latest page
named. A `limit` the caller wrote is replaced, and the rest of its `query`, its filters and its
`sort` included, is sent on every request, since a cursor is bound to the filters and the order it
was issued under and the API refuses one sent with others. A page may hold fewer rows than it was
asked for, and is followed by its cursor all the same, and so is a page that holds no row and names
a cursor: the API cuts a page before it leaves out what the caller may not see, so an empty page can
come before the rows that follow it, and only a null `next_cursor` ends a listing. The walk stops at
the first of three: a page whose `next_cursor` is null; a ceiling on requests where the caller
states one, at least 1, which leaves the rest of the listing unread and raises nothing; and a
`next_cursor` the walk has already sent, which it refuses to follow, raising the base `ApiError`,
since following it would read the listing again without end and stopping there would answer part of
a listing as if it were the whole. There is no ceiling by default: a listing is read to its last
page. A page size or a ceiling outside its range is a `ConfigurationError` before any request. A
caller's cancellation is honoured between pages: the walk requests no further page and settles with
the caller's own reason, never as a listing read to its end. A walk reads by keyset, so a row whose
sort key does not change is neither skipped nor read twice, though a row a write moves across the
cursor may be.

**An event stream is framed by the Server-Sent Events rules**, not by what the API happens to write:
a line ends at CRLF, LF or a lone CR, a record ends at an empty line, one byte-order mark at the
start is dropped, and the bytes decode as UTF-8 across reads, so a character split between two reads
arrives whole. An `id:` moves the resume position even in a record that carries no `data:`, and a
reconnect sends the position as `Last-Event-ID`. An `id:` holding U+0000 is ignored, as those rules
have it, so the position stays where it was. The position carries over a record that names no `id:`,
and the record's own id does not: a record without one reports none. A record that names no `event:`
reports none either, where those rules would call it `message`: the API names every record it
writes, and `message` is the name of an event an agent run's stream sends, so an unnamed record is
not read as one. §12 states when a stream is over, when it is opened again, and which of the ids a
stream names its reader resumes from.

`transport.dates.reviver` proves the boundary cases, `transport.response.envelope` what a method
returns, the tag a resource carries, what decoding reads forward and a web address kept as text,
`transport.pagination.walk` the walk, and `transport.events.framing` the framing.
`transport.events.terminal` and `transport.events.reconnect` prove what a reopen sends.

## 5. Field selection, and persisted queries

**A selection is built from the generated field tree, not from the result type.** The tree is
generated beside the operations and carries the SDL's own field order, so a field outside it fails
where the caller wrote it rather than as a server error. An absent selection sends the generated
full document unchanged. `true` on a field that holds fields selects the whole of what the full
selection holds beneath it; fields named beneath a field that holds none, and a selection or an
object of fields that names nothing, `{}`, are refused with a `SelectionError`, as a field outside
the tree is.

**The full selection is derived by one rule, and its bytes are contract.** It is every field of
the operation's result type in the SDL's order, entering each object type it meets; a type
already on the path from the root is not entered again, and counting the result type as the
first level, none is entered beyond the eighth. The document is printed two spaces to a level
and one field to a line, the operation named after its field with the first letter upper-cased,
and it ends with a single newline. `model.json` carries the tree and the document for every
operation, so two SDKs send the same bytes and therefore the same persisted-query digest.

The result type narrows to exactly what was asked for. A language without that expressive power
says so under "Deliberate divergences" and returns the full type.

**Automatic persisted queries are an optimisation with one hard rule.** The digest is SHA-256 of the
exact document bytes, hex-encoded in lowercase, because the server recomputes it from the bytes it
stores and compares strings. A substitute digest is not slower, it is wrong, so an SDK in a language
with no SHA-256 implementation sends the document and does not hand-roll one. A server that answers
"not implemented" opts that transport out for its lifetime, and an answer that carries both that and
a request to register the document reads as "not implemented", since such a server refuses a
registration too (`transport.data.apq-refusal`); a rejected digest is dropped rather than
remembered, since memoising a failure turns one bad moment into a permanent opt-out. The Data API
with the extension turned off says "not implemented" as `GRAPHQL_VALIDATION_FAILED` with the message
`no operation provided`, the answer to a body that carries no document, so that entry reads as "not
implemented" only on a digest-only attempt and only with that message: on an attempt that carried
its document, or with any other message, it is an ordinary failure, and so is a parse failure. On an
attempt that sent its document beside its digest, the declined protocol is read by its spellings,
and the client sends the document alone from then on, and a request to register the document is not
read, since the document was sent; an attempt that sent no digest reads no refusal at all.

**What a request carries beside its selection is written alike in every SDK.** A number a query
parameter carries is written as its platform's shortest text that reads back as the same number,
`5.0` or `5`, an exponent included where that text holds one, every such spelling reading alike at
the server. A `multipart/form-data` body writes each part under its form field's name: a text part
with no media type, and a file's part with the file name its caller gives it, inside quotes, a quote
and a line break in it percent-encoded as HTML's form encoding writes them, and the media type its
caller gives it, or `application/octet-stream` where it gives none, as RFC 7578 has a file's part
labelled and as the body's `encoding` declares for every file part this contract takes
(`transport.request.form-parts`). A media type no header can carry is refused before any request, as
every header is (§1).

`transport.data.selection` proves the document construction and what a selection may name,
`transport.data.apq-refusal` what the answer to each attempt means, and
`transport.request.form-parts` how a form's parts are written.

## 6. The session lifecycle

A session token accompanies a publishable key: a session token naming a member is what a
read of the key's own organization's drafts carries, and one minted without `user_id` reads
what the key alone does; it is what the `management` operations, the `studio-embedded`
operations and every Data API request require, and it names the user an operation acts as (§1).
Minting one exchanges a **secret** key, so it happens on a server: an SDK never mints, it takes
a callback that calls the application's own endpoint, which mints for the user it has signed
in. A mint answers the token, its expiry and the `user_id` it was minted for, null where it
was minted without `user_id`, and a session source reports all three, so a client can refuse
locally an operation that needs a user. The application's endpoint mints for the surface the
client is: a studio host's for `studio-embedded` (§8). A token lives at most five minutes, and
one minted moments earlier for the same publishable key, surface and user may come back with
less of that left, so the schedule below reads the expiry the mint returns rather than assuming
a full lifetime. An event stream opened with a token ends when that token expires (§12), which
is why the schedule refreshes a token before its expiry rather than after: the stream is opened
again with the next one.

**Refresh happens BEFORE expiry, not after a 401.** Refreshing on 401 is the arrangement people
reach for first and it fails in the way that matters: the request that discovers the expiry is
the one the user is waiting on.

- The margin is **proportional and capped**: the token's remaining life less the smaller of the
  margin and half that life, so a short-lived token still gets headroom instead of a zero
  delay.
- A delay under the floor is **not armed**. That token arrived already spent, or the clock is far
  enough out of step to look that way, and a flat floor turns the case into a call to the
  application's mint endpoint every few seconds for as long as the skew lasts. Each consecutive
  spent token, or failed mint, **doubles** the wait, up to the margin. A remaining life of zero or
  less is this case, not the next one.
- An expiry that **does not parse** reports no lifetime at all, and takes the flat margin. The
  token is usable and only its deadline is unknown, so reading it as spent would cost one page
  load and then re-mint a perfectly good token for the life of the process.
- The wait is held as an **absolute instant and walked down in hops** that re-read the wall
  clock. A machine that sleeps through its own timer refreshes on wake rather than on the
  schedule it slept through. A hop is not a mint: the cap bounds how long the engine goes
  without re-reading the clock, never how often it calls the application's mint endpoint,
  which is once per token.
- The engine is **observable, not a callback**: subscribe plus a snapshot read, so a binding in any
  framework reads it the same way. Nothing in it names a UI framework. A subscriber reads the
  snapshot it subscribed at, then each change, and one that falls behind reads the newest, never a
  value it missed. What a subscriber reads is contract and how often it is told is not, so a
  subscription that coalesces the changes its reader has not read reads as one that tells each.
- **A mint that fails is minted again, and one the application cancels is not.** A mint that
  rejects, throws or answers no session is a failed mint, a timeout the application set on its own
  call among them, and is minted again as a spent token is: failed mints and spent tokens count in
  one run, the first of a run waiting the floor and each next one twice as long as the last, up to
  the margin, and a token the schedule arms a timer for ends the run. A failed mint takes nothing
  the source held: a token minted before it is kept until a mint replaces it or the engine is
  disabled, and the failure is the source's last error. A mint the application cancels ends that run
  of minting: the cancellation is the source's last error and nothing is minting, so a request
  waiting for a first token goes on at once (§1), and the next mint is a refresh's, a new
  subscriber's or an enable's. An abort the application makes is a cancellation whatever reason it
  gives, and a timeout the application set on its own mint is a failure, minted again.

`transport.session.refresh` proves the schedule, what follows a mint that ends with no token, the
wait a run of failed mints and spent tokens takes and the token a failed refresh keeps, and
`transport.session.observable` that the engine is read by subscribe and snapshot and what a
subscriber reads.

## 7. The geo layer

Every rule here is stated as data and pure functions. A rule buried in a widget is a rule the
next SDK reimplements from the pixels, which is how two languages come to disagree about a
number a user can read on both.

- **Distance is the great-circle distance** on a sphere of one declared radius, and every other
  distance in the layer is that function or a sum of it. An SDK does not reach for its ecosystem's
  geodesy library for this, because that library's radius and ellipsoid are not necessarily ours. No
  rule of the layer throws on a position short of a coordinate, or holding one that is not finite: a
  distance to or from it is no number, its distance to a route is infinite, it prints as no
  position, and no boundary holds it.
- **The slope and aspect of the ground are a central difference on the mean sphere.** From the
  elevations one spacing to a point's north, south, east and west, the gradient is measured on the
  ground in the degree of the mean sphere, the east-west span shrunk by the cosine of the
  latitude. The slope is its magnitude as an angle; the aspect is the compass bearing of the
  descent within [0, 360), 0 north and 90 east, and none where the four elevations leave no
  gradient: flat ground faces nowhere, and a bearing of 0 is a north-facing slope.
- **A longitude is an angle, and a route is followed the short way round.** The position at a
  distance along a line is interpolated between the two vertices that bracket it through the
  shorter difference of their longitudes, as the distance between them is measured. On a leg
  written 179.9 then -179.9 the position halfway is on the antimeridian, never on the prime
  meridian the two numbers average to. Its longitude continues from the leg's first vertex, past
  180 where the leg crosses eastward and below -180 where it crosses westward: a renderer reads
  a longitude a turn away as the same place, and a reader that needs the range the wire writes
  brings it back by whole turns.
- **A fly-through follows every line an itinerary holds, and names its jumps.** The segments'
  lines are laid end to end in chain order, a MultiLineString's lines each one line and a
  directions segment's vias none, and a vertex that names no place is left out. The vertex each
  line after the first starts on is a jump: the camera flies the leg that reaches it, while the
  distance a reader is told charges nothing for it, so the vertex a jump lands on stands at the
  distance of the vertex it left (`geo.camera.itinerary-route`, `geo.camera.ground-meters`).

- **A route is the same route by what it holds.** Two routes compare vertex by vertex, elevation
  by elevation and jump by jump, as the same numbers in the same order, never by object identity,
  so a fresh copy is the same route and an edited one is another (`geo.camera.route-content`). A
  recording needs no warm pass of its own only where it captures exactly the viewports its sweep
  jumped through, every field of every frame (`geo.camera.swept-viewports`).
- **Every value the geo layer derives compares as a route does**: by what it holds and never by
  identity, each number as the same number, `NaN` the same as `NaN` and 0 another than -0, so two
  slopes at no number are one band's value and a slope of 0 and one of -0 are two
  (`geo.profile.info-bands`).
- **A longitude is wrapped by whole turns, and only where it has to be.** It is brought into [-180,
  180) where the wire needs one, a longitude already within [-180, 180] keeps the digits it is
  written with, and the way from one longitude to another is the signed short way round, the plain
  difference kept where it is exactly half a turn.
- **The camera that fits a box is computed, not asked of the renderer.** For a box in the canonical
  form `geo.camera.normalize-bounding-box` gives, it faces north at the highest zoom at which the
  box's Web Mercator projection on 512-pixel tiles fits the canvas less its padding, within the zoom
  window and the fit's ceiling, centred on the box's projected middle moved by half the difference
  of opposite paddings (`geo.camera.fit`). A renderer's own fit takes no ceiling and may keep the
  bearing, so each SDK computes this one. A padding that leaves the canvas no room answers no
  camera, and an edge of no number leaves the centre and the zoom answered no number
  (`geo.camera.fit`). No camera rule throws on what names no place either: a bearing or a position
  along a line that names none is no number, a box that is not four numbers is four of none, a
  latitude or a zoom end of no number stays one, two segments at one position keep the order they
  are listed in, and a lock drawn upside down is passed on as written, its axes ordered where a map
  takes it.
- **Content is framed on what it stores.** A drawn itinerary is framed on the box its segments'
  stored geometries span, a directions segment's vias included and its waypoints left out, and a
  collection on the box its specification states, a box whose west edge lies east of its east
  edge read across the antimeridian; content stating no geometry or no box frames nothing
  (`geo.camera.content-bounds`).
- **A camera stands at a zoom limit at it or past it**: at its window's ceiling at or above it, at
  its floor at or below it, and at both in a window of one zoom. The zoom control toward an end
  the camera stands at is disabled, a press a handler takes over included
  (`geo.camera.zoom-limit-reached`).
- **A camera outside the zoom window a specification paints across moves to its nearer edge**,
  and one inside it, or before a window with no finite ends or a floor above its ceiling, stays
  where it is (`geo.camera.zoom-into-range`).
- **A device fix is framed by its accuracy**: by the box its accuracy radius spans, 360 times the
  radius over the circumference in latitude and that over the cosine of the latitude in longitude,
  at zoom 16 at most, so a fix of no accuracy is framed on its position alone
  (`geo.camera.accuracy-bounds`).
- **What the pointer is over is read from properties, never from ids.** It is the first segment
  and the first waypoint the features under it name, topmost first, from their `segment_id` and
  `waypoint_id` properties as non-empty strings, and none of either where no feature names one
  (`geo.layers.hovered-itinerary`).
- **A corridor is measured in a local plane on the mean sphere.** The distance from a point to an
  itinerary is the shortest distance to any of its segments, each projected around the point (a
  degree of latitude the mean sphere's, a degree of longitude that times the cosine of the point's
  latitude) and kept in one piece the short way round the antimeridian. A vertex that names no place
  ends no segment: the segment runs from the vertex before it that names one to the next that does,
  as every walk of a line reads it. With no segment to measure to, the distance is infinite, so any
  corridor width refuses it.
- **An elevation series is cumulative distance against altitude**, and it is the input every other
  profile rule takes. It holds 500 samples at most unless its caller names another ceiling: a longer
  one is thinned by a uniform stride that keeps the first sample and the last, while the altitude
  range and the total distance stay the whole line's. Each slot between them keeps the sample
  nearest its position on the stride, and a slot standing halfway between two samples keeps the
  later one (a half rounds up), the position computed in whole numbers, never in floating point, so
  a half is exactly a half.
- **Ascent and descent ignore a rise or fall under the noise threshold.** Without it a jittering
  track accumulates elevation it never climbed, and two SDKs with different thresholds report
  different totals for the same file. A rise or a fall of exactly the threshold counts. The steepest
  grade is the steepest ascending 100 m of the series in degrees, never below 0, a series shorter
  than the window measured end to end.
- **A climb is opened and closed with hysteresis and categorized by one score.** It opens where the
  grade from the last sample at least 300 m back reaches 3 %, closes at its summit once that grade
  has stayed under 1 % for 500 m, is dropped under 500 m, and takes the category of its length in
  meters times its average grade in percent: Cat 4 from 8,000 to hors catégorie from 80,000, none
  under a 3 % grade. Every window is a difference of the distances the samples carry, in kilometres
  and as doubles, so a sample whose difference falls a hair under 300 m is not yet far enough back.
- **A stretch's figures are differences of one scan.** Ascent and descent over a stretch are the
  cumulative readings of the whole series at its two ends, interpolated between samples, so the
  stretches of an itinerary sum to its totals and the noise threshold never restarts at a boundary.
  Where two lines meet at one distance and two altitudes, a reading there, a place's altitude
  included, is the earlier line's, so the jump is climb or loss on the stretch after it.
- **Four unit preferences are independent**, being length, pace, slope and temperature, and
  **every formatter reads its own**. Temperature is never derived from length, so an imperial
  length beside a Celsius scale renders its temperatures in Celsius. A humidity, in percent, reads
  none of them and is written whole in the percent pattern; a snowfall, a depth of snow in
  centimeters, reads the length and is written whole in centimeters in the metric system and to one
  decimal in inches in the imperial, a trailing zero dropped (`geo.profile.unit-formatting`).
- **Slope is carried in degrees**; a percentage is `tan(θ) × 100` and not `θ`. Forty-five degrees
  is one hundred percent.
- **A unit converts through the exact value that defines it.** A foot is 0.3048 m, an inch
  2.54 cm, a mile 5,280 feet and a day 86,400 s; a pace is the reciprocal of a rate, in decimal
  minutes; a Fahrenheit reading is nine fifths of the Celsius one plus 32. A rounded factor is a
  second decision: a foot of 3.28084 to the meter makes a mile 5,280.0002 feet, and a port that
  copies the figure copies the error. An amount of data takes decimal prefixes under the kilo
  and mega names and binary ones under the kibi and mebi names, so a megabyte is 1,000,000
  bytes and a mebibyte 1,048,576, the unit this contract states its body ceilings in. Unit ids
  are ECMA-402's, apart from `radian`, `kibibyte` and `mebibyte`, which it does not list,
  `ratio`, the bare number, and a slope's `degrees` and `percentage`, which are the values of
  the reader's slope preference: an angle and a proportion keep ECMA-402's `degree` and
  `percent`.
- **A duration splits into whole hours and minutes rounded to the nearest minute, and a remainder
  that rounds to sixty rolls into the hours**, so no surface shows sixty minutes. A half minute
  rounds up, a duration under thirty seconds splits into no hours and no minutes, and a missing,
  zero or negative duration is no duration at all. It is written in CLDR 48's narrow units, `2h 35m`
  in English and `2h 35min` in French.
- **A pace is a clock.** Decimal minutes read as m:ss rounded to whole seconds before the split, so
  a remainder never reads 60; m:ss with two-digit seconds or a bare number of minutes parses back;
  and a numeric input carries the clock as minutes plus seconds over 100, seconds past 59 carrying
  into the minutes.
- **A place with no description says two clauses at most about itself**: whether it is equipped,
  then one timing fact, the opening hours, else the cut-off where the caller can print one, else the
  planned stop. The services are repeated as badges beneath the line, so it names none of them, and
  a cut-off is an instant only the caller knows the zone to print in, so the caller supplies the
  formatter as it supplies the words. A description of white space alone is none, and opening hours
  that are empty fall through to the cut-off. The caller's formatter is handed the instant the
  cut-off names, read as the client reads a timestamp (§4), and never its text, on a card, in a
  table and in a custom field alike; a value that names no instant is written as it stands.
- **Waypoints are placed by a forward sweep in the order they are listed.** Each takes the first of
  its passes at or after the one before it took, so a loop's start and finish stand at zero and at
  the total; a pass no waypoint claimed stands as a row of its own, and a place with no pass within
  60 m stands at its nearest approach within 2 km. Two waypoints of one id are each the one at its
  place in the list, and a distance that is no number places nothing.
- **An analysis band stands under the points it colours.** Its vertex range is resolved on the walk
  the elevation series makes, a band of no length is dropped and touching bands of one value are
  merged. An index under zero reads the first vertex, and a segment of fewer than two vertices draws
  no band and still moves the walk on.
- **An itinerary's summary folds stored metrics and states what is missing.** Each figure stays null
  until a segment states it, a duration some segments lack is marked partial, and a trail difficulty
  with no rank on its scale takes no place in the range; of two grades of one rank on two scales,
  the first listed bounds it. A sum of whole figures, an ascent, a descent or planned stops, is read
  within 2,147,483,647 either side of zero, the range every SDK's whole number holds, and a sum past
  it is no case of the contract.
- **An itinerary's committed pace is total distance over total duration**, in km/h, so it
  reproduces the duration the segments state rather than averaging each segment's own pace; a
  segment is left out unless its distance is a finite number of zero or more and its duration a
  finite number above zero, and no segment left is no pace (`geo.profile.committed-pace`).
- **A profile is drawn in a 100-unit square.** Distance runs from the window's start at 0 to its
  end at 100, clamped to the frame, and elevation is inverted between a top inset of 6 and a floor
  of 96, a domain with no span drawn at the middle (`geo.profile.plot-scale`). The elevation
  domain is the extent of the series, or of the stretch the window holds where anchored on the
  window, widened to at least 50 m about its middle and rounded outward by 10, 50 or 100 m as the
  span passes 200 and 1,000 m, from zero where anchored on sea level and from 0 to 50 m where the
  series holds no elevation, and is labelled at its floor, middle and ceiling
  (`geo.profile.domain`).
- **A profile's line joins its samples in distance order**, and its area closes that line against
  the bottom of the frame; a zoomed chart draws the samples in its window plus one beyond each
  end, unclamped, so the line leaves the frame at the ground's own slope (`geo.profile.chart-path`).
  Coloured stretches paint the curve as a gradient of hard edges in distance order, the earlier of
  two overlapping stretches keeping the shared ground and uncovered ground stated as no colour for
  the renderer's accent, and there is no gradient where no stretch has length
  (`geo.profile.curve-stops`).
- **The stretch a distance reads is the one that starts at or before it and ends after it**: the
  later stretch at a shared boundary, everywhere a distance is read, the last meter of a stretch
  nothing follows keeping that stretch, and none in a gap (`geo.profile.stretch-at`). A grade
  buckets into steep descent, descent, flat, ascent or steep ascent at -10, -3, 3 and 10 degrees;
  a stretch longer than the 100 m grade window reads as its own slope and a denser one over the
  window, and neighbours of one bucket merge (`geo.profile.slope-stretches`). The grade at a
  distance is the slope in degrees across the 100 m of curve centred on it, read on the line
  between samples and cut to the part the curve holds near either end, negative for a descent and
  none where that part has no length (`geo.profile.grade-at`).
- **A scrub reads the window through 240 equal columns**, each resolving to the sample nearest the
  distance at its centre, the earlier sample taking a tie (`geo.profile.scrub-grid`). The window is
  ordered, held inside the itinerary, never narrower than 100 m and widened from whichever end has
  room, an end that is no number reading as the itinerary's end on that side, and an itinerary
  under 100 m or of no length is its own whole width (`geo.profile.window-clamp`).
- **A place stands on the curve where it is passed.** Each placed pass of a waypoint within the
  window stands at its plot position, pinned on the curve at the curve's height unless it is
  unpinned or the series has no elevation, named under the axis where it divides the itinerary,
  and marked as a cut-off where it publishes one, elevation or not
  (`geo.profile.curve-placement`). The first and last place names under a distance axis are always
  drawn, and each name between them only where it clears both the last one drawn and the final
  name by an 8-pixel gutter, read left to right (`geo.profile.axis-label-culling`).
- **A stretch drawn under a chart is placed only where it overlaps the window**, cut at the
  window's ends; a stretch the window does not reach and one of no length are left out, since a
  sliver is announced to a screen reader with no width (`geo.profile.window-spans`).
- **The figures a profile states are read off one cumulative scan.** The stat strip states, in the
  order asked, the itinerary's distance, duration, ascent, descent, highest altitude, steepest
  grade and hardest difficulty, and while a scrub stands the cursor's distance, altitude and grade,
  a figure with no value taking no cell (`geo.profile.stat-strip`). The readout at a cursor sample
  states its distance and altitude, the ascent and descent from the start, its grade, and the name
  and colour of the stretch it stands in, in the order asked, a figure with no value left out
  (`geo.profile.cursor-readout`). A section chip states its leg's own distance, ascent and descent
  and its average grade, the climb less the loss over the distance in degrees, and no grade where a
  figure is missing or the leg has no length (`geo.profile.section-chips`). A pinned place's
  services stack above its pin in their stated order, the first ones up to the maximum shown, 4
  unless stated, rounded down and none below zero, and the rest counted, all named in one label
  (`geo.profile.amenity-stacks`).
- **An itinerary's tables are its legs and its places.** Its legs are its segment rows in chain
  order, each spanning the length of its own geometry on the distance axis and stating its server
  figures over those read off the cumulative scan, with running totals a stated cumulative resets
  (`geo.profile.segment-rows`); its places are its waypoint rows, one per placed pass in itinerary
  order, each reached from the row before, stating its altitude on the curve and its figures off the
  scan, a dividing place's stated figures applying to its primary pass only and carrying into the
  running totals after it (`geo.profile.waypoint-rows`). A segment row states its name, the whole
  itinerary's sparkline with its own leg lit in its colour, its leg distance over the running
  distance, its leg ascent and descent over the running ascent alone, its altitude band or the one
  end known, its duration and its difficulty as written (`geo.profile.segment-table-cells`). A
  waypoint row states its glyph and name, the sparkline with the stretch reaching it lit, its
  running distance, the ascent and descent since the previous place, its altitude, its services in
  their stated order, its cut-off only through the caller's formatter and its custom fields by their
  declared format (`geo.profile.waypoint-table-cells`). A waypoint table keeps a row only where it
  offers every service picked, its chips listing each service its places offer sorted by the
  reader's name for it in the reader's locale, as that locale collates names, an accent weighing
  only where the letters are alike, two named alike keeping the order they were first offered in,
  and a pressed chip toggles its service at the end of the selection (`geo.profile.amenity-filter`).
- **A place's card states what the place states.** Its services by name, its cut-off only through
  the caller's formatter then its planned stop, its contact lines as opening hours, address, phone,
  email, website and booking page, a phone and an email carrying their scheme, and its custom fields
  by their declared format, a section with no line stating nothing (`geo.profile.waypoint-card`). A
  custom field reads as a duration, a distance or a number of at most three decimals where its
  declared format says so and its value is a finite number, as an instant only through the caller's
  formatter and as the text it holds otherwise, a url field linking only where its value is a web
  address (`geo.profile.waypoint-property-value`): one a WHATWG URL parser reads, past the white
  space ECMAScript's `trim` removes at its ends, as an absolute `http` or `https` address whose host
  it accepts, so a port past 65535, a malformed IPv6 literal, a name ending in a number, in any
  script's digits, that is no IPv4 address, a host character the parser forbids and an escape that
  spells no UTF-8 are each refused (`geo.profile.web-address`). A value reads as a number as
  ECMAScript's `Number` reads a text: past the white space ECMAScript trims, the empty text as 0, a
  decimal literal or `Infinity`, signed or not, and an unsigned `0x`, `0o` or `0b` integer, any
  other text being no number.
- **The stretch between two distances is cut from the series as a line** starting and ending where
  the stretch does, each end read on the curve between its two samples with the samples strictly
  between, and none where the stretch holds no length of the curve (`geo.profile.line-between`). A
  row answers to a segment id that is its own or one of the members it stands for, and the row
  under a profile cursor is the one whose span holds the cursor's distance as
  `geo.profile.stretch-at` reads it (`geo.profile.row-match`).
- **An altitude band and a classification paint are optional rules.** An altitude band is written in
  CLDR 48's range pattern for the reader's language, which `geo.format.altitude-range` declares for
  the seven languages `Locales` is keyed by, English's standing for any other, its two bounds
  written by the locale services in the reader's elevation unit, whole: two bounds that round to one
  figure read as that figure approximately, in the language's own approximate pattern, `~` before it
  in English and `≃` in French; a first bound below zero sets the separator apart with a space on
  either side; and either bound missing gives nothing. The patterns are the contract's, never a
  platform's range formatting, which Android offers only from API 31. A surface and a way type each
  paint in one fixed colour of their own, an unclassified stretch in the neutral grey the two share
  (`geo.profile.classification-colors`).
- **A profile element's own conduct.** A stated chain is also the curve; an itinerary in two
  dimensions draws no plot and shows its empty line; a new itinerary resets the window; a caller's
  hover handler takes over the map links, and a disabled element draws but drives nothing; and the
  cursor stands on a sample, never on an interpolated point. A leg's chip is pressable where the
  host listens for a press of a leg, through the handler its SDK's segment table names its own,
  `onSegmentTap` where a press is a tap and `onSegmentClick` where it is a click: a press hands over
  the id `geo.profile.row-match` answers to, `group:<id>` for a collapsed group, and writes nothing
  to the map, and a disabled element presses nothing.
- **A segment group reads as one leg**: its members collapse at the first one, carrying the group's
  name and colour, every member's lines and analysis ranges in chain order (indexes moved on by the
  coordinates before them), and their figures summed or bounded, absent where no member states one.
  Its road access ranges move on the same way, and are absent where no member states them.
- **A restricted stretch is shown by one kind, the most severe of its access values**: forbidden
  (`no`), private, permit, service, local access (`destination`, `customers`, `delivery`), then
  restricted (`restricted`, `unknown`). `permissive`, `agricultural` and `forestry` name no kind, so
  a stretch carrying only those is no hazard, and a value the table does not name reads as
  restricted, so a restriction the vocabulary gains later is never shown as none. A value is read
  in either surface's spelling. Grouping happens where the stretch is shown: what is stored and
  sent is the raw values (`geo.data.road-access-kinds`).
- **A distance axis is labelled on the 1, 2, 5 lattice of the reader's unit**, the step the smallest
  such at least the range over the stop count asked for, each stop with the fraction digits its step
  needs, and the stops end where the next one would be the same number, as far from zero as a range
  runs.
- **Number, date and time formatting go through the ecosystem's locale services**, not through
  string assembly. Assembled digits are Latin digits by construction, in a product that translates
  every word around them. A measurement's unit is the exception: it is written in the pattern
  `geo.profile.unit-formatting` declares for the reader's language, CLDR 48's for the seven
  languages `Locales` is keyed by and English's for any other, and only the number set in it is the
  locale services', rounded half away from zero on its decimal value before they write it. A number
  takes its language's own minimum grouping digits, CLDR's, so a Polish 1531 is not grouped, and the
  fixtures hold a case only where CLDR 44 to 48 agree; a number written with no most fraction digits
  stated takes three.
- **An instant is written as a date, a time of day or both, in the Gregorian calendar**, whatever
  calendar the locale keeps or its tag names. A date takes one of four lengths, short, medium, long
  and full, and a time of day one of two, short, its hour and minute, and medium, its second too,
  each the locale's own style of that length: its fields, their order, its words, its digits and
  its hour cycle, 12 or 24 hours, whatever clock the device is set to. A time of day names no zone,
  which is why it has no long or full length: those styles name the zone, which the platforms name
  in words of their own and `package:intl` cannot name. A date with a time of day is joined as the
  locale joins a date of that length and a time, never by a separator of the SDK's own. The instant
  is placed in the IANA zone it is handed, at the offset the zone keeps at that instant, and a zone
  the SDK's zone data does not hold writes nothing (`geo.format.locale-services`). Which names the
  data holds is the data's to say, never a rule's: a name the tz database keeps for a zone it
  renamed, in its `backward` file, `Asia/Calcutta` for `Asia/Kolkata` or `US/Eastern` for
  `America/New_York`, writes as its zone where the SDK's data holds it and nothing where it does
  not, so one such name may write on one platform and nothing on another, and no fixture names one.
  An hour cycle a tag names of its own, `-u-hc-`, is outside the contract: no fixture names one
  and the SDKs answer it apart, since Foundation and ECMA-402 read it, so Swift and TypeScript
  write `en-US-u-hc-h23` on a 24-hour clock, while `package:intl` passes it over, so Dart writes
  English's 12-hour clock, and Kotlin leaves it to each platform's reading of the tag, which
  `java.text` passes over. No floor an SDK admits changes these rules: an SDK writes an instant by
  them on every platform it runs on, and one whose platform's formatter would follow the device's
  clock or join a date and a time its own way raises its floor past that platform rather than write
  it so. An instant the fixtures hold stands before 2038, since zone data compiled up to a year
  holds no offset past it.
- **A date in French is set in French typography**, which no platform's locale services apply,
  for every tag whose language is `fr`, whatever its region: the first of a month is the ordinal
  `1er` wherever the date writes its day as the one digit `1` beside its month written as a word,
  `1er janv. 2027` and `vendredi 1er janvier 2027`, and never where it writes the day in two digits,
  `01/01/2027`, or beside a month in digits, `1/01/27` in Belgian French's short date;
  and every space inside it is a no-break space, U+00A0, so a date never breaks across two lines,
  the space that joins a date and a time of day among them. The first is the first of the zone the
  instant is placed in. The rules are applied to what the locale services write, its fields as they
  write them and nothing assembled, and every date an SDK writes for a reader, an element's and a
  readout's among them, is written through the one home that applies them. Every other language
  reads exactly as its locale services write it (`geo.format.locale-services`).
- **A position is printed for a reader latitude first, each coordinate with its hemisphere**, the
  opposite of the wire order. A longitude is read as an angle, so one a map counted past the
  antimeridian is stated as the meridian it names, and a hemisphere is chosen after rounding, so a
  value that prints as zero takes the positive one. Each coordinate rounds its exact binary value
  half away from zero, and a latitude past a pole prints as written. It is exempt from the locale
  services above: its digits and its decimal point are the same in every language, since a locale's
  comma decimal mark beside the comma that parts two coordinates is ambiguous.
- **A label language is read from a language tag by its primary subtag**, the run before its first
  hyphen or underscore, compared whole and without regard to case against the languages `Locales` is
  keyed by, so `fr-CA` labels in French and `frr` does not, and a tag naming none of them, or no
  tag, labels in English. An underscore separates subtags as a hyphen does, which is how the API
  reads the `Accept-Language` header it answers in. A map given no label language takes its
  client's, the language the client sends as `Accept-Language`, before the environment's, so the
  labels on a map and the words the API answers in are one language.
- **A label is relabelled where it reads a name, and left alone where it cannot be without changing
  what it says.** A read of a name field reads the language's name with the default name as its
  fallback and the rest of the label stays; a label that would then say one name twice, or drop
  text, keeps the style's own language.
- **Words resolve in three layers**, innermost first: the base translation for the language, one the
  host handed over ahead of one the bundle carries and English where neither stands; the bundle's
  partial layer for it; the consumer's override, keyed by section for the selected language or by
  language, and refused where it names a language and a section together. A word replaces, two
  sections merge, and a word written null is left out. A language whose words are no object is left
  out, and so is a key `__proto__`, `constructor` or `prototype`.
- **A catalogue entry is named in the reader's language**, read by its primary subtag as a label
  language is, else in English, else by its slug, and an empty name falls through as a missing one;
  a name of white space is a name.
- **A search query matches a title without regard to case or accents, and every emphasized run is a
  run of the title as written**, so a fold that changes a string's length never moves the emphasis.
  A sharp s reads as the two letters it stands for, and a Latin letter written with a stroke (d, h,
  l, o and t, small or capital) as the letter under the stroke, in the title and in the query. A run
  is made of code points with their combining marks, never of extended grapheme clusters: it takes a
  sharp s whole, and it may end inside an emoji sequence, between the two regional indicators of a
  flag or inside an Indic conjunct. A mark that is no accent (an Arabic vowel, a Hebrew point) is
  kept. The fold reads Unicode's character data, its canonical decompositions and its general
  categories, from its host or from tables an SDK carries, whatever Unicode version they are, and
  `geo.search.highlight` writes a case only where every Unicode version an SDK's platform floor may
  meet reads alike, so a letter one version decomposes or classes otherwise than another is never a
  case. A run is stated as the text it covers, the unit an SDK indexes it in being its platform's
  own, and never splits a code point. A lone surrogate, which a text of UTF-16 code units can hold
  and a Swift string cannot, is outside the contract.
- **Two spellings of one text are two texts.** A rule that matches text, a query, a word, a key, a
  source layer or a slug, compares its code points as written, so `é` as one code point and `e`
  followed by a combining acute accent, which Unicode calls canonically equivalent, are two queries
  and two words (`geo.search.query`, `geo.i18n.bundle-resolution`); the search fold alone reads past
  them, as it reads past case and accents.
- **A rule that reads past letter case folds the ASCII capitals alone.** `A` to `Z` read as `a` to
  `z`, and nothing else is folded or trimmed, never by a locale's case mapping or by Unicode's: a
  road access value, a label language's subtag, a tile's category, a reserved segment colour and a
  waypoint's colour are each read so, so `PRİVATE` with a dotted capital I, a fullwidth `ＦＲ`, and
  `PARKING` written with the Kelvin sign U+212A in place of its K are values no table names. The
  search fold is the one rule that reads past case as Unicode's data does.
- **A search round asks the trimmed query, and the trimmed query is its identity.** White space
  typed around the query already settled asks nothing, a query that trims to nothing asks nothing
  and settles an empty search, and letter case is part of the query. A round's cap is a whole
  number from 1 to 50, and any other is refused before a round is asked (`geo.search.query`).
- **A viewport search asks about at most 90 degrees.** The box a viewport-restricted search sends is
  the camera's centre, wrapped, widened by 360 / 2^zoom degrees capped at 90, its latitude span
  narrowed by the cosine of the centre's latitude floored at 0.05, and clamped so it never crosses
  the antimeridian or a pole.
- **A search result row is identified by what it is**, its kind and its own id, never its position;
  it is titled by its name, emphasizes what the query matched, and is no row where its point names
  no position or where it has no identity. A payload's position is `[longitude, latitude]`, an
  altitude its wire point carries left out. A filter shows a fixed set of sections in render order.
- **A search asks one request per branch and lays its sections out in one order**: each request
  enables its branch alone under the round's cap, and the sections read itineraries, places, ways,
  points of interest, zones and collections, or the order a caller lists its branches, whatever
  order the answers land in, a branch listed twice asked once, in the place it is first listed, its
  filters offered as all, itineraries, places and zones (`geo.search.section-order`). A branch the
  build cannot enable, one the contract adds later, is asked nothing and draws no section.
- **A round waits for the typing to pause.** It is asked once the query has gone unchanged for the
  typing pause, 150 ms unless the search is given another, a query the search starts with owing
  none, and a pause below zero is refused as the search is built, as a cap outside 1 to 50 is; until
  then the list shows the skeleton of the round the query is owed, never rows answering another
  query (`geo.search.typing-pause`). Only the latest round writes: a new query, a changed scope,
  language, cap, branch list or unit system, or a retry starts a fresh round that abandons the one
  in flight, whose answers then land nowhere, a round abandoned before its requests leave sending
  none, and each branch of the live round fills its own section as it answers, a failed branch
  filling only its own (`geo.search.live-round`). A branch the API answers with an error of its own
  fills its section with that error and reaches no failure handler, which only a failure thrown
  does.
- **A search confined to the visible area broadens once.** A confined round whose every branch
  settled empty, with none failed, asks once more everywhere and says it fell back, never twice and
  never after a pan, and a round counts as settled only once the last round it asks has answered
  (`geo.search.broaden`). While a search is open, confined and holding a query, the camera coming to
  rest asks it again after a 350 ms pause that folds a gesture into one round, which replaces the
  rows in place with no section loading and never broadens (`geo.search.viewport-refresh`). The
  search control starts confined to the visible area and the search engine unconfined, each a
  default its caller can change.
- **A round is ranked around the camera's centre**, its longitude brought within [-180, 180] and
  its latitude within the poles, and around nothing where the centre names no point, which then
  confines nothing either (`geo.search.focus`).
- **A result list says what its round settled to.** It says nothing was found only once a round
  has settled with none in flight, no row under the filter and no failed branch under it; it gives
  each failed branch its own line with a retry, notes a fall back from the visible area, and
  announces its failure, else its emptiness, else its count (`geo.search.list-state`). A failed
  branch's line reads the elements' own word, `search.error`, beside `search.retry`, and never the
  message the API wrote, which is English whatever the reader's language; that message stays on
  the error, for a caller to log.
- **A result's second line describes it in the reader's words**: what it is, then one
  distinguishing figure (a point of interest's elevation from 100 m, else its distance; a way's
  grade other than hiking, else its surface), then its town or region and its country with its
  flag, leaving out any token that repeats the title, an address reading as its own label and a
  country as its category alone (`geo.search.describe`).
- **Picking a result frames it, then marks it.** It frames the result's extent where it states one
  and otherwise flies to its point at zoom 13, then marks that point; a result with neither moves
  nothing (`geo.search.pick`). A point of interest that states no category is marked with none,
  which the highlight pins as a place.
- **Ground resolution is Web Mercator's on 512-pixel tiles**: one pixel spans
  `40075016.686 × cos(latitude) / (512 × 2^zoom)` meters, on the projection's own sphere rather
  than the distance radius above, and every conversion between screen pixels and ground distance
  goes through that one function. A box grown by a screen padding grows by it: a pixel of
  longitude is the same span of degrees at every latitude, and a pixel of latitude is that span
  times the cosine of the centre latitude.
- **A pan lock is written within one world, and never exactly a turn wide.** A lock narrower than a
  turn keeps its width: its west edge is brought within [-180, 180] by whole turns and its east edge
  follows, past 180 where the lock crosses the antimeridian. A lock a turn or more wide is the whole
  world, written `180 - 1e-10` degrees either side of its centre: a renderer that wraps both edges
  into one world before it measures a lock finds the edges of one exactly a turn wide on the same
  meridian, and measures no width. A lock that encloses no area is refused before it reaches the
  renderer: one whose west and east edges are a whole number of turns apart, one whose south and
  north edges are one parallel, and one with an edge at no finite coordinate. A renderer divides the
  canvas by a lock's width and height, and fails on one that measures nothing in words that name
  nothing the caller wrote. The map raises the refusal as an error of its own, of the kind
  `max-bounds-refused`, naming the lock as written, and stays as it was.
- **A map locks to the boundary that holds its center.** Of an organization's boundaries, in the
  order it lists them, the first that contains the center is the lock, else the first, and none is
  no lock. Containment reads the center's longitude and the box's edges as angles, so a box across
  the antimeridian holds a center written on either side, and a center on an edge is inside
  (`geo.boundaries.select`). A box that is not four numbers, or one drawn backwards or upside down,
  holds nothing.
- **A box is read the narrower way round.** The box around a set of positions is the narrower of its
  readings as written and across the antimeridian, written with its east edge past 180 where it
  crosses; a set lying wholly on the antimeridian keeps its written width. A canonical box has each
  axis ordered, a west edge greater than the east one read as a box drawn from its east corner, its
  west edge within one world, a box a turn or more wide written as the whole world, and its
  latitudes within the Web Mercator limit. A box the API answers is the one exception: a
  collection specification's `bbox` with a west edge greater than the east one crosses the
  antimeridian, as RFC 7946 §5.2 writes it, and is read where it is received as
  `[west, south, east + 360, north]`, before it is made canonical.
- **A tile layer draws at the rank its source layer declares**, except a hillshade, which is the
  terrain rank whatever its source layer says. The table is patchable by a consumer, so it is a
  record rather than a frozen map.
- **A specification paints across its layers' zoom window**, never its sources': from the lowest
  layer `zoom_min` to the highest `zoom_max`.
- **A Data API answer draws as GeoJSON by one rule**: a feature per band, route, suggestion, place
  or POI in the answer's order, each carrying its datum; a matrix as a connector per solved pair of
  distinct locations weighted between the grid's extremes, then a point per location.
- **An overlay slug names the first overlay that carries it** in the layers manifest's order, among
  the categories of the kind asked for where one is named, and nothing where none carries it.
- **A map's paint is the shipped paint with a consumer's patch folded on**: a list replaces the
  shipped one whole, two objects merge member by member and a member written null is left out, so a
  rank band added or a casing colour changed leaves every other value as shipped
  (`geo.style.map-paint`). A member keyed `__proto__`, `constructor` or `prototype` is left out, as
  a bundle's word is.
- **An itinerary drawn from data is stroked as its tiles are**: round caps and joins, a width
  interpolated linearly on zoom over one stop table, a casing beneath it wider at every stop, and a
  provisional stroke dashed at reduced opacity (`geo.style.itinerary-stroke`). Its tables, its dash
  and its colour are written as they are held, an empty, odd or unordered table and a colour that
  does not parse among them.
- **An element handed an itinerary's id resolves it once and shows it whole.** It is idle with no
  id, the empty text being none, and resolving, with nothing shown, until its answer lands, then
  shows every projection at once, the itinerary's whole figures among them, its planned stops and
  its difficulty range included, and an answer to an id, a surface or a client it no longer asks
  about never lands (`geo.data.itinerary-resource`). Answers are shared among elements by client,
  itinerary and surface, the most recently read kept to a fixed bound; a failure is dropped at once
  so the next question asks again, and an invalidation drops an itinerary's answers on both
  surfaces, or every answer of its client, and asks again for each element watching, a failed one
  included, in the order each began to watch (`geo.data.itinerary-cache`). A read in flight counts
  toward the bound, and once dropped still lands for the elements waiting on it, is kept by nobody,
  and its failure drops nothing that replaced it. An element asks as soon as it holds a question, or
  at its first reader where its platform tells it of one, and either is the rule. Both take their
  request handed in, as the search engine does, so neither is the map's.
- **An itinerary's legs are its segments in chain order**, each listed group collapsed into one leg
  naming the segments it stands for, each leg stating the server's distance, ascent, descent,
  duration and altitude band as its own section figures and no cumulative one
  (`geo.data.itinerary-segments`).
- **An itinerary's waypoints read in chain order**, each at the first Point its geometry holds that
  names a place, at any depth, and none where it holds no such point, a MultiPoint holding none,
  carrying its colour, icon and name only where each is text, the empty text among them, and its
  details only where a member is in the shape it states, a block left with nothing reading as none
  (`geo.data.itinerary-waypoints`). A web address a waypoint records, a website, a booking page, a
  photo's or a link's, is the text the wire sent, as every `format: uri` value is (§4), so a card
  links the address as it is written or not at all (`geo.profile.waypoint-card`).
- **A segment's restricted stretches are cut from its lines laid end to end** between each stretch's
  two indexes inclusive, one piece per line it touches and never across the gap between two, clamped
  to the geometry; a piece of fewer than two positions and a stretch of no kind are left out, and
  each piece carries its kind (`geo.data.road-access-stretches`). The lines are read at any depth of
  a collection and a polygon holds none; a range below zero is clamped and a reversed one cuts
  nothing; and each position is kept as written, an altitude included.
- **An analysis result's colours and widths are read by rule.** An isochrone band's fill is the
  ramp's colour at its place in the answer, the ramp taken again from its first stop past its last,
  and an index below zero reads the first stop (`geo.layers.isochrone-color`), an index being a
  whole number. A matrix connector's width scales its cost between the cheapest and the dearest of
  its grid onto one to six pixels, held within them, and is the least where the grid has no spread
  or a value or a bound is no finite number (`geo.layers.matrix-width`), IEEE's quotient otherwise,
  so where the spread of finite bounds overflows a double, a cost whose distance from the cheapest
  overflows too answers no number, and any other the least width.
- **A point of interest is drawn by its category.** Each Data API category is drawn with the glyph
  and the colour one table names, the table the POI tiles are painted with, and every category the
  API declares has an entry (`geo.layers.poi-style`). A tile's category reads as the API's
  category through one table, without regard to case, several tile categories naming one category
  and a category the table does not name reading as none (`geo.layers.poi-category`).
- **A control drives the map only where something stands in for its default.** A control drives
  the map only where a map or a handler takes its default's place; an action control drives it
  only through the handler it requires, and a disabled flag shuts any control. The stack of
  controls reads, from the top: zoom; the layers, points-of-interest and preferences toggles as
  one group; the host's own controls; geolocate; the compass. It sits top right unless the host
  names another corner, and a toggle opens its panel in place of any other, so one panel is open
  at a time. Without a word from its host, a map shows the set a new organization's embed shows:
  the zoom, the compass, the layers toggle and the preferences toggle show unless the host turns
  them off, and the locate control, the points-of-interest toggle and the layers panel's time are
  offered only where the host turns them on; the preferences start at the SDK's default units in
  the reader's language, and the readout writes its figures in those default units; and the base
  map, its rendition and the label language are the host's, else the SDK's own. A map reads none of
  them from its organization, so what it renders is read off its code and never changes from afar.
- **A map draws the Mountaya watermark unless its organization holds white label.** While the read
  of the map's organization (§15) is waiting, the map draws no mark, and never for longer than one
  attempt's time budget (§2), 35 seconds for `postOrganizationLookup` unless the client or the call
  names another: once that budget has passed without an answer, the map draws the mark, even while
  the read's further attempts go on, and takes it away only if a later answer says `white_label`
  true (`geo.organization.watermark`). Once the read answers, the map draws the mark unless
  `white_label` is true, and a read that fails draws it, as `Organization.white_label` reads false
  where it cannot be read. A client holding no publishable key makes no read, and its map draws the
  mark at once. One other case omits it, in a browser alone: a document that is a top-level page,
  no frame holding it, whose origin is one of Mountaya's own, `https://app.mountaya.com`,
  `https://www.mountaya.com` and `https://mountaya.com`, compared whole, since a visitor there is
  already on Mountaya, as a share page's visitor is. The page must be top-level because the hosted
  embed an integrator frames is served from that same origin, and a framed page keeps the mark on
  every origin. An integrator's own page cannot be served from those origins, so the case is no
  way to turn the mark off, and a native SDK, which draws in no browser document, has no such case:
  once its read has answered, white label alone keeps its mark off. Nothing else does. The map
  draws the mark itself, in the part of the map the device leaves visible (§15), and no SDK
  publishes a prop, an option, a parameter or a slot that hides, removes or replaces it, on any
  element or engine, the surfaces that record a map included. Two ways around the mark are outside
  this contract: an application that answers the organization read itself, through a transport
  seam of its own, and one that draws over the map through the renderer's own escape hatch, the map
  library a binding hands its host. An SDK cannot tell either from a real answer or from its own
  drawing, and Mountaya's terms of use govern both. The mark links to
  `https://www.mountaya.com/en/` in English, `https://www.mountaya.com/fr/` in French and
  `https://www.mountaya.com/` in every other language, the language being the one the elements'
  words are in, and is labelled for assistive technology by `watermark.label`.
- **A locate control says what its fix and its permission say.** It is busy from a press until its
  fix settles and stays live after a refusal, and says location is blocked only while the standing
  permission, read without prompting at the mount and again once each fix settles, answers `denied`,
  a read answering `unknown` or failing refusing nothing; an answer from an earlier read or another
  map lands nowhere (`geo.controls.geolocate-state`). A device whose permission was never asked
  reads it as `prompt`, and its locate answers `denied` without prompting: asking is the host's own
  flow. A platform that cannot tell a permission never asked from one refused reads both as
  `prompt`, and an SDK on it says so under "Deliberate divergences".
- **A layers selection holds one classic overlay and any enrichments.** A second press on the
  classic overlay clears it; enrichments are toggled on and off in the order they were turned on;
  and the selection states the terrain the map reports once the catalogue lands, unless one was
  chosen first (`geo.layers.selection`). A removal, the classic overlay cleared or an enrichment
  taken off, is a command as an addition is, which a map may hold open or refuse. A command the map
  refuses keeps what was asked for and reports the refusal until a later command settles or a
  catalogue lands, a catalogue read that fails is reported as a refusal too, the map handed again
  asks for its catalogue again where its read failed, and a replaced map starts an empty selection
  on which no answer owed to the earlier map lands (`geo.layers.selection-outcome`).
- **A layers selection holds the instant a reader pins, or none.** None pinned is the clock's
  reading. A pin is a command as the others are: the selection holds the instant pinned last and
  drives the map to it at once, the map is asked again for the instant it already holds, a pin the
  map refuses is kept and reported as any refused command is, the pin stands through every other
  command, and a replaced map, or none, starts with none pinned (`geo.layers.selection-instant`).
  A map draws the classic overlay the server stamps for the instant pinned last, and from the
  manifest's own addresses with none pinned, as §15 states (`map.overlays.instant`).
- **A layers picker lists four sections, in the order of the map studio's layers panel.** First the
  terrains, headed by the word `layers.terrain`, as picture cards in one exclusive choice; then the
  enrichments, headed by `layers.enrichment`, as switches, the overlays of every enrichment
  category in the catalogue's order but the points of interest, which their own picker drives;
  then the classic overlays, headed by `layers.overlays`, as picture cards in one exclusive choice
  across every classic category, shown one category at a time, behind a switch naming each classic
  category that holds an overlay where there are two or more; and last the time, headed by
  `layers.time`, where the host offers it. The overlays open on the category the reader picked
  last in that switch, else the first category holding the selected overlay, else the first, a
  pick naming no category on offer being none; the studio holds the pick on its bus
  (`studio.overlay.category.set`), and an elements picker for as long as it lives. The terrains'
  section stands while the catalogue is still to be read, with no card, and the enrichments' and
  the overlays' stand only where they list an entry. A card shows the picture the host hands for
  its entry, and its name alone where the host hands none. A locked entry shows its lock in place
  of a tick and reports a press instead of selecting (`geo.layers.picker-rows`). The time is
  offered by the host alone: a publishable key or a share token is answered a 403 for an overlay
  the server stamps asked more than 15 minutes from the moment it arrives, unless the
  organization's overlay time control allows it, so a slider it was not offered would pin
  instants that draw nothing.
- **A points-of-interest picker offers what the map draws.** It offers a row per concept drawn at
  the points-of-interest rank, or per curated key or group with a key drawn, each row on while any
  key it drives is shown and driving only drawn keys, a master row on while any row is, and a note
  below the overlay's floor zoom, a zoom of no number noting below a floor that is one
  (`geo.layers.poi-rows`).
- **The moment a map shows is a pinned instant, or the clock's minute.** A pinned instant is
  itself, to the millisecond, whatever the clock reads. With none pinned it is the start of the
  minute the clock reads, the reading floored to a whole minute from the epoch, so every surface
  that reads it shows one moment, and the moment moves when the minute does. A pin that names no
  instant is none pinned, and a clock that reads no instant with none pinned shows no moment
  (`geo.layers.overlay-instant`). An SDK whose instant type cannot hold such a pin, or whose clock
  cannot read such an instant, refuses it by its type (§10).
- **An overlay the server stamps is asked for an instant through its tile addresses.** The
  selected classic overlay is asked again where the catalogue says the server resolves its time,
  `capabilities.server.timestamp`, and no other overlay is, an enrichment and the itineraries and
  zones the map always draws among them: each of its sources' tile addresses carries the instant,
  in UTC to the millisecond as `2026-03-14T09:26:53.900Z` writes it, its colons percent-encoded, as
  its `timestamp` parameter (`geo.layers.tile-timestamp`). An address is edited as text and never
  written again from a parse: the parameter takes the place of the first pair whose name decodes to
  `timestamp`, or is appended, every other such pair and every empty pair is dropped, and the
  path, its braces, the fragment and every other pair are kept byte for byte, so a signature over
  them still verifies. An address with no scheme is kept as it is.
- **A time slider spans the forecast window, an hour a stop.** Its track runs from 71 hours before
  the clock's reading to 144 hours after it, stop 71 standing for the reading: the Tile API draws an
  overlay it stamps from three days before to six days after the moment a request arrives, and the
  hour short of three days keeps a request asked at the first stop inside that window when it
  arrives. A stop stands for the instant of its hour from the track's start, and an instant is
  placed at its nearest stop, a half hour at the later one, held to the track, so a pin the window
  has moved past still places a thumb; no pin is placed at the clock's reading. A clock that reads
  no instant, or one whose track would end more than 8.64e15 milliseconds from the epoch, lays out
  the same track with no instant, every pin placed at the clock's reading
  (`geo.layers.time-window`).
- **A time slider marks the days, fills from the clock's reading and pins on release.** It ticks the
  stop of the clock's reading and every whole day either side of it as far as the track runs, the
  ticks two days back, at the reading, two days ahead and five days ahead labelled
  `layers.timeMinus2d`, `layers.timeNow`, `layers.timePlus2d` and `layers.timePlus5d` and the
  others bare, and fills its track from the stop of the clock's reading to its thumb, which stands
  at the pinned instant's stop. A release on the stop of the clock's reading pins none, so every
  surface that reads the time follows the clock again, and a release on any other stop pins the
  instant it stands for. A track of no instant holds the slider under `layers.timeUnavailable`, and
  a release on it pins nothing (`geo.layers.time-slider`). The slider moves one stop under each
  arrow key, and its heading is followed by a caption of `layers.timeHint`, `layers.timeKeyboard`
  and `layers.timeNote`, in that order.
- **A time slider's thumb reads its moment and its distance from the clock's reading.** It reads
  the instant its stop stands for, written by the locale services as the reader's weekday, day,
  month, hour and minute in the device's time zone, then ` · `, then its offset:
  `layers.timeNow` at the clock's reading, whole hours under a day, `layers.timeHoursAhead` or
  `layers.timeHoursAgo`, and whole days from a day on, truncated toward the clock's reading,
  `layers.timeDaysAhead` or `layers.timeDaysAgo`, each counted word taking the hours or the days as
  its count. A stop that stands for no instant reads its offset alone (`geo.layers.time-readout`).
- **The elements read the time through one clock seam.** No rule of the time reads a clock: each is
  handed the clock's reading. The elements' layers panel reads it through the clock the host hands
  the elements, the system's own wall clock where it hands none, so a host that pins or replays
  time moves the window, the thumb's reading and a release's pin with it, and a studio's surfaces
  read the moment they show on the same clock. The seam is the clock each SDK reads the time
  through: TypeScript's `Clock`, its `now` and its `after`, the studio's `clock` seam being that
  type; Dart's `package:clock`; Swift's `WallClock`; and the `Clock` of Kotlin's standard library.
  A panel lays its time section out afresh each time it draws it, so the window follows the clock
  with no timer of its own.
- **A preferences picker offers five choices in one order**: the length system, the travel-rate
  form, the slope notation, the temperature scale and the label language, each option in the order
  the contract lists it and a language by its own name; a press reports the whole set with one field
  changed, a language also relabelling the map, and the language ticked is the one
  `geo.style.label-language` reads a held tag as (`geo.units.preference-choices`). A held unit the
  contract does not list ticks none of its preference's options.
- **A right-click or a long press opens a readout of the point.** It states, in order and each only
  where the map holds it (`geo.readout.rows`): at the detail zoom, 13 and above, the topmost point of
  interest drawn there, its name and its category, worded as `geo.search.describe` words a
  `poiCategory`, and as its tile's own category titled where `geo.layers.poi-category` names none;
  at any zoom, the band the classic overlay draws at the point, for a vector overlay the readout's
  table names, its two bounds under `readout.overlayRange` where they differ and its one bound
  otherwise, each written in its measure by `geo.profile.unit-formatting`, with the moment the map
  shows under `readout.overlayTime`; at the detail zoom, the terrain's altitude, slope and aspect
  read off the elevation tiles (`geo.terrain.elevation-sample`), under `readout.altitude`,
  `readout.slope` and `readout.aspect`, the slope beside its colour on the
  profile's ascent ramp and the aspect beside its direction's word of `readout.aspects`; the moment
  alone, for a vector overlay whose band is not stated; the coordinates, under
  `readout.coordinates`, as `geo.format.lnglat` writes them, with a copy action; below the detail
  zoom, `readout.zoomInForDetails`; and at the detail zoom, the topmost zone drawn there, its name,
  its description, its level under its word of `readout.zoneLevels` and in its level's colour, and
  its window under `readout.zoneWindowRange`, `readout.zoneWindowFrom` or `readout.zoneWindowUntil`.
  The band's table reads a temperature as a temperature, a humidity as a humidity, a snowfall and a
  snow depth, given in meters, as a snowfall, a visibility as a distance, and a wind as a speed per
  time whatever the reader's pace, since a wind is no travel rate. A copy writes the latitude then
  the longitude, each to five places, the pair another map, a device or a spreadsheet reads back,
  and its button reads `readout.copyCoordinates`, and `readout.copied` for a second after a copy. A
  moment is written by the locale services as a medium date with a short time in the device's time
  zone.
- **The terrain under a point is read off the elevation tiles.** A pixel of an elevation tile
  stands for a height by the `encoding` the source's TileJSON names (`getElevationTileJson`),
  `mapbox` where it names none, as the style specification reads a `raster-dem` source: under
  `mapbox` -10000 + (R × 65536 + G × 256 + B) × 0.1 meters, under `terrarium`
  R × 256 + G + B / 256 - 32768 meters, the alpha channel read by neither, and under any other
  encoding no height (`geo.terrain.elevation-decode`). The terrain at a point is read at the
  source's deepest zoom, its TileJSON's `maxzoom`, on tiles of the catalog's `elevation.tile_size`,
  at five places: the point, and one ten-thousandth of a degree to its north, south, east and
  west. Each is placed on the tile grid by Web Mercator and its height is the bilinear mix of the
  four pixel centres around it, each row mixed as a + (b - a) × f from its western pixel to its
  eastern, then the northern row and the southern the same way, so pixels that agree give their own
  height exactly; a pixel's column is taken by whole turns, so the antimeridian is crossed, and a
  pixel past the world's top or bottom edge reads nothing. The slope and the aspect are those of
  `geo.terrain.slope-aspect` over the four neighbours, at the point's latitude and that spacing,
  and a tile not at hand reads no terrain (`geo.terrain.elevation-sample`). Reading a tile's bytes,
  a WebP or a PNG image, into its pixels is each platform's own, through its own image codec; the
  rule starts from the channels, and its fixtures hand it pixel grids a few pixels wide.
- **An aspect is named by its eighth of the compass.** The bearing is folded into [0, 360) by whole
  turns, each of north, north-east, east, south-east, south, south-west, west and north-west names
  the 45 degrees centred on its own heading, a bearing on the edge between two naming the one
  clockwise of it, and a bearing of no finite number names none (`geo.terrain.aspect-cardinal`).
- **A map's readout holds no place link, no waypoint action and no street-level view.** In the
  studio the `context-menu-insights` entitlement offers a link to the place in an external map, and
  only where the studio is not embedded; a map an SDK draws is an embed's surface, so its readout
  holds no such link. The actions that make a waypoint at the point are the editor's, and the
  street-level view is the embed page's own control, so neither is part of a map's readout.
- **A panel lays out as the embed's does.** A panel the controls open, the layers, points-of-interest
  or preferences panel, is 340 logical pixels wide, and fills the width its corner leaves on a map
  no wider than 576; its height is capped at the map's less its top inset, the distance from the
  map's top edge to the panel's, which follows the controls it opens beside, and on that narrow map
  less 16 more, the room the embed keeps under its panel there; and it opens under a
  title row naming it by its control's word, `controls.layers`, `controls.pois` or
  `controls.preferences`, which stays put while the body under it scrolls (`geo.panels.layout`). The
  layers panel's cards stand three to a row and measure 98 by 77 at the panel's width, their picture
  52 tall, 40 on the narrow map; the preferences panel offers each option as a card, two to a row,
  each 152 by 57 at the panel's width. Every such measure is `layout` in `sdk/elements/tokens.json`,
  which every SDK prints, and a measure it does not state is each platform's own.
- **A nested elements scope inherits what it does not state.** It takes every setting it does not
  state from the scope around it; a scope stating a language other than the one around it, or
  words, resolves its words afresh from that language's base, its number locale following such a
  language unless it states a locale of its own, while a scope restating the language around it
  keeps the words and the locale it inherits; and a glyph set stated for the controls never stands
  in for the marker set (`geo.i18n.nested-scope`).
- **A word that counts takes its language's form for the count**: in English the one form for one
  and the other form otherwise, in French the one form for zero and one, so a count below zero takes
  the other form in both, by this rule and never by a platform's plural rules, which read a count
  without its sign. A counted word's `{count}` takes the count, and a template's first placeholder,
  whatever it is named, the value the element hands it, each written by the locale services, so 1234
  reads 1,234 in English and 1 234 in French; a placeholder is a name of ASCII letters and digits
  led by a letter between braces, and one after the first is text. A template the element hands
  several values, each by its placeholder's name, as the readout's band range hands `{min}` and
  `{max}` and a zone's window `{start}` and `{end}`, takes each in every placeholder of that name,
  wherever a language's words put it, and writes a placeholder no value names as it stands
  (`geo.i18n.counted-words`). A language the words table does not hold, which a host states words
  in, takes English's rule, whatever forms the host states.
- **A design token reads the consumer's value first**: the value its consumer states, else the
  table's dark value under the dark scheme where the table states one, else the table's light value,
  so a consumer's value stands in both schemes (`geo.style.theme-tokens`). A consumer states a value
  in its SDK's own form, and where that form lets it state one per scheme, each stands in its own
  scheme.
- **A control that holds the keyboard's focus draws a ring.** A control the keyboard moved the focus
  to draws a ring 2 units wide in `focus-ring`, and one a press focused draws none, so a pointer
  leaves no ring behind it. The token is a colour of its own, which a consumer's accent does not
  move, and stands at least 3 to 1 against the panel's background in both schemes, as WCAG's success
  criterion 1.4.11 asks of a focus indicator; a hover's colour is too faint against the panel to
  stand in for it.
- **A waypoint's sprite id is a pure function of icon and colour**, so the same waypoint always
  resolves to the same image and two surfaces cannot disagree about it. A colour is read with one
  leading `#` dropped and its ASCII capitals folded, every other character kept as written.
- **An icon's markup is read, never rendered.** A glyph is read into shapes in document order,
  each keeping the allowed attributes, a `fill` or a `stroke` only as `currentColor` or `none`, a
  line's cap and join only as the keywords SVG names them with, a miter limit only as a plain
  number of at least 1, written in digits with at most one decimal point, and the transform of
  every group around it, outermost first. A stroke's width is never read, since the width is the
  set's. Every other element is dropped with all it holds, a shape holds nothing, a comment or
  CDATA section is white space, and markup that is not well formed is read tag by tag, so a
  provider built from a source its author does not control can neither execute nor fetch
  (`geo.icons.glyph-parse`).
- **A glyph is painted by its set.** A fill set fills each shape in the current colour and strokes
  none; a stroke set strokes each shape in the current colour at the set's width, with round caps
  and joins, and fills none. A shape's own fill, stroke, cap, join and miter limit, read without
  regard to case, replace the set's for that shape alone, so a fill set strokes a shape that states
  its own stroke at the set's width with round caps and joins, and a miter limit no shape states is
  SVG's, 4 (`geo.icons.glyph-paint`).
- **A glyph set states how it is drawn.** It is drawn in the paint it states, in a square box of
  24 units and at a stroke width of 2 unless it states others, and is refused where its name is
  empty, its paint neither fill nor stroke, its box no finite number above 0, or its width no
  finite number, 0 or less under stroke and below 0 under fill (`geo.icons.glyph-set`). A chain of
  sets answers each glyph from the first set that holds it and names every glyph any set holds,
  all drawn in the first set's paint, box and width, and is refused where a later set differs from
  the first in paint or box, or in width where the first strokes (`geo.icons.glyph-set-chain`).
- **The bundled sets are the contract's glyph table.** The marker set draws every waypoint icon,
  amenity badge, restricted-stretch kind and point-of-interest glyph, and the control set every
  control role, each with the markup `sdk/elements/glyphs.json` holds, both stroked 2 units wide in
  a 24-unit box (`geo.icons.bundled-sets`).
- **A glyph the installed set cannot draw gives way to its surface.** It is drawn as the fallback
  pin where it marks a place, and as nothing where the set cannot draw that pin either; as the
  amenity's name where a badge fills a table cell; as that name's first letter in capitals, its
  first grapheme cluster, where a badge stands in a profile's stack; and as nothing in a control or
  beside a label of its own, taking no room (`geo.icons.glyph-fallback`). A cluster is read by the
  segmentation an SDK's host or its own tables carry, whatever Unicode version they are, and a case
  is written only where every version an SDK's platform floor may meet reads alike.
- **An environment probe is not a geographic fact.** The time zone a viewport is derived from is
  an argument, never a read of the ambient zone. A table that reads its own environment cannot
  be checked without mocking it, and a table this size is only worth having if it can be
  checked. A zone is read under the name a runtime reports for it, an older spelling the tz
  database keeps as a link or a zone it merged into a neighbour, and a zone of no country answers
  no viewport.

Fixtures: `geo.*`.

## 8. The studio layer

The studio renders nothing and calls no network. In TypeScript it is the layer an SDK writes
THIRD, because it stands on the other two. **It is TypeScript-only.** The studio is the editor,
a product the TypeScript SDK ships, and an SDK in any other language reports every `studio.*`
capability as `scoped` in its conformance report rather than skips it, under the rule §10
states.

**A tool is a name, an input schema and a function.** Dispatch answers the first refusal, in
this order: a tool it does not know, a capability the context lacks, an input the schema
rejects, a refusal the tool's own precondition states (what it refuses before it asks, read
against the parsed input), and, where the tool declares a confirmation, one that is declined,
absent or failed. The handler runs only past all five, and every outcome, a precondition or a
handler that throws included, is a result rather than a rejection (`studio.tools.dispatch`). The gate is **set membership over
opaque strings**: two capabilities the bus can mean on its own behalf, `authenticated` and
`editor`, two more the studio's product adds, `embedding` and `share`, spelled as the usage
surfaces they stand for, and anything past them is the host's to define and needs no vocabulary
entry (`studio.capabilities`).

**A studio verb's contract states the data its answer holds**, in a schema beside its input's:
a dispatch by name answers that verb's own data, a verb that answers none says so, and the bus
parses no answer, so what a reader holds is what the handler returned. A studio's own tests run
a checking bus, which rejects an `ok` answer outside its tool's stated output, a member past a
strict object included, and names the tool; a refusal is the answer of every verb and is never
checked (`studio.tools.output`).

**A refusal answers with one of a closed set of codes.** The narration beside it, the summary
of what happened and the error sentence, is written for a model reading a transcript and is
**never rendered to a person**. A surface resolves the code through its own words.

**An API error a handler throws is classified by what the API answered, its entry code first.**
An entry coded `LIMIT_REACHED`, a ceiling the Map Studio API refuses with a 429 naming no wait,
is `limit-reached`, and so is a 429 whose `Retry-After` is longer than a minute, a spent daily
bound or monthly allowance, which lifts only when its wait has passed, at the next day in UTC or
at the start of the organization's next billing period: no retry within the call lifts any of
them. A 429 with a shorter wait or none that is not coded `LIMIT_REACHED` is `rate-limited`, the
line a minute's limit draws, since its wait is at most the seconds left in that minute; a 402 is
`upgrade-required` and a 403 `forbidden`. A 412 is `conflict`, as a 409 is: the resource changed under the write, or
its state forbids the act, as the shape of an itinerary's chain forbids merging its last
segment or deleting an interior one, and a surface reads it again and tells the person rather
than repeat the write (`studio.tool-errors.thrown`).

**A studio runs on a `studio-embedded` session.** Every studio host, the editor and its
read-only viewer alike, takes a session token minted for the `studio-embedded` surface, naming
the member for the editor or minted without `user_id` for a viewer, and refuses any other with a
configuration error before it sends a request, since the API would answer every `studio-embedded`
operation with a 401 that names no rule. It refuses a publishable key given no session token the
same way: what a key alone asks is counted as the customer's own clients' requests are, so a
studio host has no bare-key map. The key alone is judged by the credential's shape, before any
token is read: a key given a session token in any form passes, a session whose first token is
still on its way included, and a request waits for that token as it would anywhere. A host reads a
token in this one place: the token is `sess_`, then its payload as unpadded base64url JSON, a `.`
and its signature, and the payload's `surface` member names the surface. A payload naming
`studio-embedded` exactly is taken; one naming another surface or none, which the API reads as
`api`, and one that does not decode to a JSON object or carries no signature are refused. The
signature is the API's to check and the host never reads it. Every request the studio makes rides
that token: its Map Studio operations, its map's tiles and its Data API requests, a search and an
isochrone preview among them, so what it draws and asks is recorded as `studio-embedded` usage and
never counted. Those tiles and requests are asked under `tiles` and `data`, which
`studio-embedded` does not reach, so a studio's key carries both beside it, and the API refuses to
create or update a key listing `studio-embedded` without them. A studio host sends no header
naming its surface: the token is what the API reads (`studio.session-surface`).

The hosts Mountaya runs are exempt, each named by the credential or the declaration it runs on
rather than by where it is served:

- **A share-token host**, Mountaya's share page. Its client carries a share token and no key, so
  there is no session to read: what it asks reaches what the link shares and is recorded under
  the link.
- **A browser-session host**, Mountaya's web application. Its client carries the browser's own
  session and no key, so there is no token to read: what it asks is recorded as `studio-online`.
- **A host declaring that it renders the hosted embed**, Map Publishing's embed served from
  Mountaya's own origin, rather than an Embedded Studio. The hosted embed is read-only and the
  API records it by the origin it is served from, so the host reads no token, taking a key with a
  session minted for any surface or none (one minted without `user_id`, as `require_session_token`
  asks of an anonymous visitor, reads what the key alone does), and grants the read-only
  capabilities alone, `embedding` and `share` where it states none, refusing `editor` or
  `authenticated` beside the declaration with a configuration error. The declaration lifts the
  host's check and nothing else: the API records a request by the session it carries and the
  origin it comes from, and a `studio-embedded` operation still refuses any other session.

A host declares nothing by default and is held to the rule above. A publishable key carried by a
host that declares nothing is never exempt, whatever the host grants and wherever its writes go.

**A tool call is answered once.** An agent stream reopened without the id of the last event it
delivered replays what it still holds, and a replayed `tool-call` or `confirm-required` whose
outcome the stream already holds is marked `settled`: a client neither runs it again nor asks
again, and answers an unsettled one as if it were live. A client also runs no `tool_call_id`
twice in one session, and asks about none twice, whatever the stream sends
(`studio.agent.replay`).

**Every seam ships two implementations**, and the second is what makes it a seam: the one that
reads the host, and one that does nothing and is still total. A capability with no defined
absence is one a host cannot decline. The checklist is the seam list itself, in one file, with
the absence named beside each member.

**A store is observable, stated as subscribe plus snapshot.** Not a specific library: the
contract is that a binding can read the current value and be told when it changes
(`studio.stores.observable`). An engine is a store with a lifecycle, and the lifecycle is its
subscribers: it asks for nothing until it has one, parks on the last release, abandoning the
request on its way so that its answer leaves no trace, resumes on the next subscription by
asking again, never shows an answer to a question it has moved on from, and is inert once it is
disposed, keeping the answer it showed (`studio.engines.lifecycle`).

**A plugin id is governed by three rules rather than a list of reserved names**: it is
vendor-namespaced, its first segment may not be one of ours, and its tools carry its own id as a
prefix. A list of reserved names is right the day it is written and wrong the day the next
studio verb ships, and nobody notices until a plugin that has been installed for a year
collides with it. A tool's name goes on past that prefix: a name that ends at the dot carries
the id and names no tool, and a plugin that declares one is refused whole
(`studio.plugins.ids`).

**What an activity offers is read from its catalog capabilities alone.** A new segment opens in
directions where `directions` is true and may be a freehand line where `linestring` is true,
directions first, and a studio keeps no list of its own of the activities it believes can be
routed. While the catalog has not resolved a line alone is offered, so a person can still draw.
An activity the catalog gives neither engine is offered none, and a surface draws no add control
for it.

**A group's members and a duplication's selection are one contiguous run of the chain**, in any
order and never repeating an id, and a group has at least two members, so a member leaving a
group of two dissolves it. A list handed to a write that names an id the chain does not hold, or
names one twice, is refused whole and never narrowed, because the write refuses both. What a
surface lets a person toggle is read from the selection it holds, by the same rule: an id is
offered when toggling it leaves one run that is not empty, so a run of more than one segment
offers its two ends and the segment either side of it. A selection that names an id twice is no
run and is never collapsed into one: dropping an id drops every mention of it, so the id it
repeats is the one toggle it offers.

**Two adjacent segments merge unless a refusal holds, and the first that holds is the reason
given**, in this order: they are drawn by different engines, they sit on either side of a group
boundary, the merged line would ask the router for more waypoints than it accepts, or a
collaborator holds one of them. The waypoint count is both lists of vias end to end with a shared
junction counted once, and only a routed pair has a ceiling: two freehand lines are joined with
no router call.

**A group's save sends its membership first, then the display fields that moved.** A form that
creates a group sends one create with every field and the name trimmed. A form over an existing
group sends the membership write only where the run differs, order included, from the one the
chain holds for that group as the save is made, since a collaborator's edit can land while the
form is open, and then one display write holding the name, the colour and the speed that differ
from what the form opened on and no other, so a field a collaborator wrote meanwhile stands. The
membership goes first because it is the write with a routine refusal: a collaborator grouped one
of the segments first, and refused first it stops the save before anything is written. A run
below the group floor, then a name the bus refuses, withholds every step, and a caller stops at
the first step refused. A form opened on a saved group holds its display fields, the run the chain
holds for it in chain order, and those display fields as it opened, so a save of it writes
nothing (`studio.segments.group-save`).

**A change a map reports to a draft is previewed, dropped or recorded.** It is previewed when it
is programmatic, the echo of a write the studio made itself, dropped when a person makes it while
the co-pilot drives, and recorded otherwise.

**What a studio's state puts on its map is decided without a map.** Between a studio's store and
its map sits a set of decisions, each a function of the store's values and the layers manifest,
so two studios holding the same state draw the same map. The map has one read-only preview
overlay, and it belongs to the first source that has something to show, in the order zone bands,
draft, suggestion, untiled itinerary: a zone preview with no band shows nothing, and neither
does a draft with no segment and no waypoint or a suggest session with no endpoint placed and no
candidate picked, so the next source in the order owns the overlay. An open
itinerary is a source only while the studio's writes reach no tile server, in which case its tile
copy is suppressed whole, and only a draft is framed. A collaborator's in-flight edit is drawn as
a ghost, in the order the drafts are held, unless its author is not present, the local user is
editing that segment or that zone, or a segment draft holds no line of two positions. A zone
that shares its id with the segment under edit keeps its ghost, as a segment does beside the
zone under edit. An active enrichment is drawn when the viewer holds `map-overlays`, which an
organization member holds, and the manifest holds its slug, in the order the slugs are active and
once where a slug is active twice, so an overlay the viewer may not draw is dropped before any
tile is asked for. A points-of-interest layer shows when the group that gathers its key is
active, and a layer whose key no group gathers shows always. Zone layers read a zone's time
window against a pinned instant's own second, or against the start of the clock's minute when
none is pinned, so the reference moves when the minute does and at no other time. A pin that
names no instant, the empty string among them, is read as none pinned. A studio's time is its
layers selection's: the instant its layers panel's slider and `studio.overlay.timestamp.set` pin
(`geo.layers.selection-instant`), read on the studio's own clock seam, which it hands the elements
as theirs. The tiles a server stamps with an instant and the light a hillshade is drawn under show
the moment the geo layer answers for that pin (`geo.layers.overlay-instant`), to the millisecond:
a pinned instant as it is, or the start of the clock's minute when none is pinned, and nothing
under a clock that reads no instant with none pinned. The base
terrain is the manifest's terrain for the stored slug, or its first terrain for a slug the
manifest does not hold, drawn in the variant asked for, or in one the terrain publishes when it
lacks that one, the light before the dark: a stored slug outlives
the manifest it was chosen from, and a studio that opened on no base map would fail a reader for
a link they did not write.

**An embed frames once per switch.** An embed states two sizes for its map, the canvas its
renderer holds and the canvas the page has laid out, and the page's moves first. The pan lock
covers the wider and the taller of the two, so the renderer resizes inside a lock already sized
for the canvas it grows to. A fit waits while the two differ, and one that paints meanwhile
settles nothing, since it framed a canvas that is gone: the framing runs once they agree, and
that fit is the settle reported. Once a view has settled nothing frames it again while its
itinerary stays active: a canvas that grows under it has the lock alone sized again, with no
fit and no settle, so a reader's own pan or zoom is never pulled back. Each content switch is
owed exactly one settle. Another itinerary settles on its own framing, a settle on its way for
an itinerary switched away from is dropped, and a change of the configured itinerary with none
active and none expected settles the base map once more. An expectation raised with that change
shares its settle, and one that rises in a later configuration is a wait of its own, owed its
own settle when it ends (`studio.embed.framing`).

**No video is made of a personal itinerary.** A video belongs to an organization, so every verb
of the video wizard that opens it, configures the video, previews it, records it or hands the
file over refuses an itinerary the session knows to be personal, with `forbidden`, before it
runs, and its handler keeps the same refusal. A withheld entitlement is heard first, since it is
the reason that applies to the viewer whatever the itinerary, and an owner the session does not
know is no refusal: the record can land after the open, so each verb reads the owner again. The
verbs that leave or steer the wizard without making a video go on, so a wizard over such an
itinerary can always be left (`studio.video.personal`).

**Solar position is computed with the algorithms of Jean Meeus's *Astronomical Algorithms*,** a
named algorithm rather than a named library, so a language without that library reaches for an
equivalent instead of a port. It is the sun's altitude above the horizon and its azimuth
clockwise from north, both in degrees, for a point written longitude first. The altitude is the
airless (geometric) one at every instant, with no refraction added, negative under the horizon
and never clamped, so it is one continuous angle with no step where the sun leaves sight. The
sun counts as set once its airless altitude is under -0.8333 degrees, the standard altitude of
its upper limb at rising and setting (34' of refraction and 16' of semi-diameter), so a surface
that dims for a set sun reads one number in every SDK. An SDK matches the fixture within a
tenth of a degree, the azimuth measured the short way round the circle, whatever library it
reaches for.

**A name the studio gives is positional and English.** A segment it creates reads `Segment #N`
by its 1-based position, a reorder renumbers those names and keeps any a person chose, a split's
halves take the two lowest ` - Part N` names the chain leaves free, clipped in code points to the
name's ceiling, and a run grouped is proposed `First - Last` where it fits, else its first name
(`studio.segments.naming`). A waypoint with no name reads its icon's noun from the studio's copy
and its occurrence among the waypoints that read the same icon, a waypoint with no icon numbering
with the default icon (`studio.waypoints.naming`).

**Leaving the editor asks only about work it would lose.** Work is a change, never an open
editor: a segment whose handles differ from the ones it holds saved, a waypoint whose point, name,
icon or colour differ from its saved draft, a zone whose shape or form differs from what is saved,
a form the editor draws holding what the reader typed, or a staged draft. A co-pilot's proposal is
saved as nothing, so it is work from the moment it opens. The in-app prompt and the browser's
close-tab prompt ask on that one condition (`studio.edit.unsaved-work`). The shortcuts an editing
surface names are undo, redo, Escape and Enter, each only while it would act, spelled with command
on an Apple platform and control elsewhere, as the keymap binds them
(`studio.edit.shortcut-hints`).

**What is open decides what on the map answers the pointer.** With nothing open every itinerary
and zone answers a click; with an itinerary open only its own lines and markers do, with a zone
open only that zone, and with an edit in progress nothing does (`studio.map.interaction-scope`).

**A custom field of a waypoint is held to the format it declares, as the API reads it.** An
empty value passes whatever the format. A `number` is a finite number written in base ten, a
sign, digits with an optional fraction and an optional exponent, so a value in another base is
none; a `distance` or a `duration` is such a number of zero or more, since no length or span is
negative; a `url` is an address the web address rule takes (`geo.profile.web-address`); a `date`
is a calendar day that exists, `YYYY-MM-DD`, or an RFC 3339 instant on such a day; and `text` is
anything (`studio.waypoints.property-format`).

**A parametric zone is one closed ring, and a ring's longitudes are counted on from its
center's.** A circle, a sector and a sensor are each built by offsetting positions from one
center along bearings, on the sphere distance is measured on (§7). A position's longitude is the
center's plus the signed difference the destination formula gives, and it is never brought back
within -180 to 180: a ring astride the antimeridian runs past 180, or below -180, so no two
neighbours on it stand half a turn apart and a planar reader draws the shape. Wrapped position
by position, the same ring jumps from one edge of the map to the other and encloses every other
longitude. It is the rule a route is followed by (§7): a longitude a turn away is the same
place, and a reader that needs the range a point is written in brings it back by whole turns.
The API takes such a ring as it is written: a zone's polygon holds longitudes from -360 to 360,
where every other geometry holds them from -180 to 180. A full-turn sector is the circle, and a
full-turn sensor is one ring cut by a slit along its start bearing, never a Polygon of two
rings: a zone is one ring. A shape whose reach holds a pole is refused, with the pole named,
since no planar ring states a way round a pole. The reach is what the shape sweeps from its
center: it holds a pole that is within the sweep and no farther than the radius, a sensor's
outer one. A ring an editor answers whole past the range, as one dragged across the
antimeridian is, comes back inside it by whole turns, every longitude by the same number, and a
ring that holds or touches the antimeridian keeps the side it was drawn on
(`studio.zones.geometry`).

**A built ring keeps every part of itself a clearance from every other.** The API refuses a
zone's outline that crosses, retraces or touches itself, or repeats a position, so a builder
answers none. The clearance is 1e-5 of a degree, about a meter on the ground, measured on the
plane of longitude and latitude the ring is stored on. A position sampled nearer than the
clearance to the one kept before it is that same position and is left out, and so are the last
positions of a ring that stand that near its first. A sweep is the whole turn where its two
bearings are equal, or 0 and 360, and where its far end stands nearer than the clearance to the
radius it set out along while the middle of its arc stands at least the clearance from that
radius, which tells it from a sweep of next to no angle. The slit of a full-turn sensor has a
width: the ring runs round the outer circle, in along one edge of the slit, back round the inner
circle and out along the other edge, each circle in the arc count given and in nine positions
at least. The two edges run from the inner radius to the outer one at the same angle to either
side of the start bearing. They converge on the center, so they are nearest at the inner
radius, and the angle is the least that keeps them two clearances apart there: the angle whose
chord of the inner circle is two clearances long on the sphere, widened by the ratio of two
clearances to the distance measured, and by a hundredth more, for as long as the edges measure
nearer than that on the plane. A sensor whose slit would open more than 45 degrees to either
side, or would be widened more than eight times, has an inner circle under a few meters across,
which is no hole a ring goes round, and its full turn is the circle of its outer radius. A
shape too small to enclose an area is refused as invalid input: one whose ring holds fewer than
three positions a clearance apart, or whose area over the length of its ring is under a quarter
of the clearance, which for a sliver is a clearance of width (`studio.zones.geometry`).

Fixtures: `studio.*`.

## 9. Naming, across languages

The law is the same in every SDK; the casing and the idiom are the ecosystem's.

- **A published component is `<Subject><Widget>`.** The widget is the last token, what it is on
  screen. The subject is the domain entity its inputs ACCEPT, not what it emits. A component
  whose inputs name no entity takes no subject.
- **One subject, one spelling, for a framework accessor.** A reader of one package's context
  leads with that package's subject, and the same subject never appears under two spellings.
- **A controlled pair is noun-symmetric, matched on TYPE as well as name.** A value may widen by
  an absence the component never reports, and may not be a different type wearing the same word.
- **The handler verb set is closed**, plus compounds built from it. A domain verb naming an
  action is fine; a synonym of one already in the set is not.
- **A machine with a lifecycle ends in `Engine`.** A machine is what an SDK's layout files under
  its engines kind, so the rule can be checked rather than argued. A type filed there never ends
  in Controller, Manager, Session, Service or Coordinator, which all mean Engine. Outside it the
  words are the domain's to use: a value describing an edit in progress may be an edit session,
  since a reader can see it holds data and no lifecycle.
- **A null-object seam leads with `inert`.** An implementation that FORGETS is not inert, it is
  a memory implementation, and the two are different promises. The other words for it are
  refused as the first word of a name: null, noop, nop, dummy, never, silent, and a bare no.
- **A type is named for what it is.** It never ends in Helper or Util, singular or plural: those
  name what its author could not.
- **The law reads every hand-written name another file can name, published or not**, since an
  internal name is one modifier away from being published and a contributor reads the same
  vocabulary a consumer does. The rules about a component, an accessor, a controlled pair and a
  handler are the exception: they describe what a consumer is handed, and read the published
  surface only. Casing, and how an acronym is spelled, are the ecosystem's own.
- **A published name is contract, in each SDK's own spelling.** Every `api: true` entry of the
  registry's transport, geo and map layers records under `published` the declarations a consumer
  calls for it in each SDK: a column for each of `typescript`, `dart`, `swift` and `kotlin`, each
  a list of that SDK's types, top-level functions and members as its own API record prints them,
  or `scoped` where that SDK scopes the capability. Every difference between two languages'
  names is decided there, once, and written down, never by code in an SDK's gate that maps one
  language's name onto another's: TypeScript's `Mountaya` prefix on an exported class (§3), a
  Swift member's argument labels (`MapEngine.features(at:)`), an error a language folds into a
  case of its error's `Kind`, and the renderer's class, `MountayaMap` in TypeScript and
  `MapEngine` in the others, are each a spelling in a column. A fixture proves what a rule
  answers and never what it is called, so a name left to each SDK is the one whichever SDK was
  written first chose, and a consumer moving between languages looks for a rule under a name
  another never published.
- **The admin unit is named alike in every SDK, and what it declares keeps its name.** The unit's
  name in each language, and the spelling of a call into it, are the table's under "The three
  layers, in every language": the subpath `@mountaya/client/admin`, the package `mountaya_admin`,
  the product and target `MountayaAdmin`, the module `mountaya-admin` with its package
  `com.mountaya.admin`; `mountaya.admin.<resource>.<operationId>(…)` once the unit is imported,
  and `new MountayaAdmin(mountaya).<resource>.<operationId>(…)` in TypeScript. A declaration is published
  under one name whichever unit declares it, as `constructWebhookEvent`, which the admin unit
  declares, is listed under `transport.webhooks.verify-signature`, and an SDK's coverage gate
  reads the admin unit's API record beside the core's.
- **The law stops at the generated boundary.** Generated names are the contract's, reproduced
  without a rename table, in every language at once. A defect in one is fixed in the
  description.
- **An enum member is printed under its words, which one rule reads off its name.** The name
  `model.json` gives a REST member, from `x-enum-varnames`, is its type's name followed by the
  member's own, so printed whole it repeats the type at every use: `TileLayerTypeLine`, a member
  of `TileLayerType`. A member's words are its `x-enum-varnames` name with its type's name taken
  off the front, split before each capital (`TileSourceTypeRasterDem` leaves `Raster` and `Dem`),
  or its Data API name split at each underscore (`HIKING_AND_TRAIL` is `HIKING`, `AND` and
  `TRAIL`). A first word that starts with a digit keeps the last word of its type's name in front
  of it, since no identifier starts with a digit: `ElevationTileSize512`, `UsageStatusClass2xx`
  and `WebhookHealthWindow24h` are `size512`, `class2xx` and `window24h` in lowerCamelCase. Each
  language cases the words as it cases a member and escapes a word its grammar reserves as it
  escapes any identifier: Dart and Swift write lowerCamelCase (`line`, `rasterDem`), Kotlin
  UpperCamelCase (`Line`, `RasterDem`), and TypeScript, which types a closed set as the union of
  its wire values, names no member. The type keeps its name as the contract writes it, the wire
  value is untouched, and `model.json` carries no key for the words: a printer derives them from
  the `name` it already reads. `check:surfaces` holds every name to the rule: each
  `x-enum-varnames` name starts with its type's name and leaves words after it, no two members of
  one enum leave the same words once joined and compared without regard to case, and an enum both
  REST and the Data API declare names each member alike on both, its words joined.
- **A listing's `sort` keys are named by the same rule.** A `sort` parameter takes a closed set
  written inline, which `model.json` names after its operation, `GetItinerariesSort`, and whose
  members' `x-enum-varnames` names it carries as `enumNames`, in the order of `enum`. A key's own
  words are its snake_case words, and a leading `-`, a descending order, reads as one more word at
  the end, `Descending`: `-updated_at` is `GetItinerariesSortUpdatedAtDescending`, printed
  `updatedAtDescending` in Dart and Swift and `UpdatedAtDescending` in Kotlin, and `updated_at` is
  `updatedAt`. `check:surfaces` holds every closed set a parameter takes to naming its members, and
  each `sort` key to those words.

## 10. Conformance

An SDK's conformance suite loads `registry.yaml`, and for each entry loads the named fixture
and runs its cases against that SDK's own implementation.

- **Every entry needs a test, or a scope the SDK's own gate accepts.** An entry with neither
  fails the SDK's own gate, the half of the coverage pair that cannot live in this repository,
  because this repository cannot see an SDK's tree.
- **Every published name is declared, or its column scoped.** An SDK declares every name its
  column of an entry's `published` lists (§9), matched exactly against its own API record,
  letter case, labels and prefix included, and its coverage gate fails on a name the record
  lacks. A column is `scoped` where its SDK scopes the capability, and the SDK's report then says
  `scoped` for it. Each SDK's conformance report carries a `published` section, by capability the
  names of its column its gate found declared, and `check:sdk` compares that section with the
  column for every report written against the current registry: a name the column lists and the
  report lacks is one the SDK does not declare, and a name the report lists and the column lacks
  is a report written against another column, which writing the report again replaces.
  `check:sdk` also holds each column to its SDK's form on every public entry of the transport,
  geo and map layers, and refuses `published` on any other; only the SDK can see what it
  declares.
- **Every hot path an SDK is listed for keeps a budget.** `hot-paths.yaml` names each hot path,
  work that runs per pointer frame, per camera frame or per dispatch, whose output stays right
  while the work it costs grows, with the SDKs that budget it and the sentence saying what the
  budget holds. Each SDK listed for an entry keeps a test that counts the work, titled
  `hot-path budget <id>:` and what it measures, asserting the count against a budget constant
  declared beside its subject, and its own gate fails where no such test runs and asserts. A
  language whose test names are identifiers that cannot hold that title, as a JVM method's name
  cannot hold `:`, writes the same words in its identifier form instead: `hotPathBudget`, the id in
  UpperCamelCase, then what the test measures, `hotPathBudgetRouteMeasure…` for `route-measure`,
  which its gate finds as another finds the title. The number is the SDK's and never this file's,
  since a React render, a Flutter rebuild, a SwiftUI body and a Compose recomposition are
  different units; `check:sdk` holds the file to its shape.
- **A scope is a named absence, not a skip.** An entry whose layer this SDK does not carry is
  reported `scoped` in the conformance report, and the gate accepts `scoped` only for an entry
  the SDK's deliberate-divergences section names with the sentence that says so. The studio is
  TypeScript-only (§8), so every SDK but that one scopes every `studio.*` entry, an SDK that
  publishes no browser target scopes `transport.browser.secret-key`, and one that drives no
  renderer scopes every `map.*` entry. A skip is indistinguishable
  from a runner nobody wrote, which is why the report carries the word.
- **A divergence is written in the SDK's own specification.** An SDK that leaves a capability
  out, or departs from a rule here, says so there, under a section named "Deliberate
  divergences", one sentence per departure, and `PARITY.md` reads a ➖ in a column as that
  sentence. The TypeScript SDK keeps no specification of its own, so its departures are written
  in `PARITY.md`, under the same heading.
- **Floating point compares within the fixture's stated tolerance**, and exactly where none is
  stated. A tolerance is `absolute`, where `abs(actual - expected) <= value`; `relative`, where
  `abs(actual - expected) <= value * abs(expected)`, so an expected zero under a relative
  tolerance accepts only zero; or `angular`, where the difference is taken the short way round a
  circle of 360 degrees, `min(d, 360 - d) <= value` with `d = abs(actual - expected) mod 360`. A
  kind a harness does not know fails the fixture.
- **A number JSON cannot carry is written `{ "$number": "NaN" }`, `{ "$number": "Infinity" }` or `{
  "$number": "-Infinity" }`**, in an input or an expectation. A harness decodes it before it runs or
  compares a case, a number that is not finite agrees with itself alone under any tolerance, and
  `check:sdk` refuses any other value under `$number`. A negative zero is written `-0.0`, never
  `-0`, which a reader that takes `-0` as an integer reads as 0.
- **A case whose `expect` is a refusal names the class**, not the message. Messages are written
  for a reader and are the SDK's to localise; the class is the contract, spelled as §3 spells
  it and without whatever prefix the ecosystem puts on its exported symbols.
- **A `map.*` refusal names a kind**, kebab-case, such as `not-found`, `kind-mismatch`,
  `no-input`, `position-refused` or `cancelled`, which each SDK maps onto its own errors: the map
  engines' refusals have no class in §3's ladder.
- **A typed SDK refuses by its types a value its types cannot hold.** A fixture is JSON, so a case
  can hand a rule a value of any type: a centre written as an object, a pitch as text, a cap of 2.5
  where a cap is a whole number. Where an SDK's published types cannot hold such a value, no caller
  can write it, and that is the SDK's refusal: the case's runner answers what the case expects of
  the value, the refusal it names or the rule's answer without it, and builds nothing its types
  forbid. A type whose construction refuses what the contract refuses, a search's cap that is built
  only from 1 to 50 or its typing pause only from zero, is such a refusal too: no search holds a
  value the contract refuses, and the refusal comes where the type is built.
- **A `map.*` fixture states what a renderer draws as MapLibre's style specification writes it.**
  A layer is `{id, type, source, source-layer, filter, layout, paint, minzoom, maxzoom}`, in draw
  order, with the `rank` it was placed at; a source is `{type, data or tiles, ...}`; an image is
  named by its id and described by its size, its shapes and its colours. An expression compares as
  the JSON array it is, and a number exactly unless the fixture states a tolerance. MapLibre Native
  and MapLibre GL JS read one specification, so the observable is one document in every SDK.
- **An engine's fixture is a script**, played as `studio/engine-lifecycle.json` plays its own:
  `input.steps` are commands, answers and clock ticks, each `{"step": <kind>, ...}`, in order, and
  `expect` states what an observer reads after them. Its time is a virtual clock in milliseconds.
  What an observer reads is the state the engine committed last once a step has settled, never how
  many changes it was told of, since one ecosystem's observation coalesces the changes of one turn
  and another's hands a slow reader the newest alone.
- **An element's fixture states a model, never markup**: rows, cells, plot coordinates in the
  profile's 100-unit frame, copy keys and numbers. A formatted text is stated only where the words
  are the rule, since formatting is `geo.profile.unit-formatting`'s and
  `geo.format.locale-services`'.
- **The constants a rule reads travel in its fixture.** Every palette, size and timing a rule reads
  sits in the fixture's `constants`, and each SDK holds the table it publishes to them, as
  `geo.data.road-access-kinds` and `geo.style.segment-colors` do. A glyph a fixture's `constants`
  name, under a member named `glyph` or `glyphs` or ending in `Glyph` or `Glyphs`, stands in the
  glyph table of `sdk/elements/`, which `check:sdk` holds; a case may name any glyph, one no set
  holds included. One value two fixtures declare is written with the same digits in both, as
  `metersPerDegreeMeanSphere` is, and a set is written as the array of its members, since JSON
  writes no set.
- **A case says in its `input` what it asks, never in its name alone.** Where the cases of one
  fixture of the transport, geo or map layer ask a rule different questions, each case names its
  question there, as `geo.profile.pace-clock` and `geo.longitude.wrap` name their `operation` and
  `geo.camera.route-geometry` its `measure`, so no runner reads a question off a case's name. A
  refusal made before anything leaves the process is written as `refused`, its class, beside
  whatever else the case expects, and as `"refused": null` in a case of the same fixture where
  nothing is refused, `transport.browser.secret-key` among them.
- **A fixture's cases must disagree with each other about something.** Every case sharing one
  expectation is passed by an implementation that returns that value unconditionally, which is
  how a suite can be green over a rule nobody implemented. `check:sdk` fails a fixture of two
  or more cases whose expectations are all equal.
- **A fixture is never edited to make a test pass.** A disagreement is either a defect in the
  SDK or a defect in the contract, and the second one is resolved here, under a new tag.

`PARITY.md` is the capability-by-SDK table, assembled from each SDK's report.

## 11. Versioning

- The bundles, this document, the registry and the fixtures share one tag.
- `model.json` is derived from the bundles and the SDL at the same tag and states nothing they
  do not. Its format has a version of its own, `modelVersion`, which moves when the format does
  and not when the contract does.
- An SDK records the tag it speaks, in a constant a consumer can read, and that constant moves
  independently of the SDK's own version.
- **`modelDigest` names exactly what an SDK prints from**, which a tag cannot: the files move
  between two tags, and an SDK printed from a commit between them carries the tag before it and a
  surface that tag never held. Its inputs are five files, in this order: `sdk/model.json`,
  `sdk/elements/words.json`, `sdk/elements/tokens.json`, `sdk/elements/glyphs.json` and
  `sdk/elements/NOTICE`. The digest is the SHA-256, written as 64 lowercase hexadecimal
  characters, of, for each input in that order, its path from the repository's root, `/`-separated
  as written above, a line feed, its length in bytes in decimal digits, a line feed, and then its
  bytes exactly as the repository holds them. The length frames each file, so no file's bytes read
  as the next one's path, and a plain SHA-256 in any language reproduces it;
  `node scripts/sdk-model-digest.mjs` prints it. The sources the glyph table is built from,
  `watermark.svg` among them, are no input, since no printer reads them and the table they build is
  one. An SDK that prints from `sdk/model.json` records the digest beside the tag it speaks, in its
  printed code, and every SDK writes it into its conformance report; one whose client is generated
  from the bundles, as TypeScript's is, records it in its report alone.
- **A conformance report names the run it records**: `sdk`, the SDK's key; `registryVersion`,
  the registry's `version` its suite ran against; `modelDigest`, the digest of the files on disk
  when it ran; `capabilities`, each id `pass`, `fail` or `scoped`; and `published`, the names of
  its column its gate found declared (§10). `check:sdk` fails a report written against the current
  registry whose `modelDigest` is missing or is not the digest of the files here, since its ticks
  were earned against a surface the contract no longer describes: a contract change that moves
  the model is finished when each SDK has printed its client again and written its report.
- A capability id is **never renamed**. A capability that stops being true is removed in a
  breaking tag, with the removal stated in the changelog; an id is not reused for something
  else.
- Adding a capability is a minor tag. Changing a fixture's expected values is a breaking one,
  since every SDK in the field reports conformance against them: a major tag from 1.0, and below
  1.0 a minor one, which may break as the bundles may.
- The registry's `version` moves with every removal and every change of expected values, so a
  conformance report written against the previous registry reads as no report rather than as a
  pass it no longer earns.

## 12. Event streams

This section and the ones after it come last so that the section numbers other specifications
cite stay where they are. The Map Studio API answers `text/event-stream` on an agent run's event
stream and on the collaboration feeds. §4 states how a stream is framed; what follows is when a
stream is over, what keeps an open one open, how long a reader waits on one, what a failed open
is, and when a reader opens the stream again.

**A stream is opened as a stream, never read as a buffered answer.** It has no end for a
request to read to, so a request whose `Accept` names `text/event-stream` among its media
ranges, in any letter case and with any parameters, is refused before its first attempt with a
configuration error naming the stream API, and nothing is sent
(`transport.events.method-refusal`).

**An agent run's stream ends on `done`, and only on `done`.** `done` carries how the run ended.
An `error` or a `budget-exhausted` is published immediately before it and ends nothing on its
own, so a reader surfaces it and reads on, and `awaiting-input` is the end of a turn rather
than of the run: the stream stays open for the next message. Nothing after `done` is read. A
stream that closes without a `done` has not ended the run, and the reader opens it again from
the last event id. One that closes having delivered nothing is an open without progress: the
reader waits on the reconnect schedule before it opens the stream again, and stops at the
ceiling with no reason to report, so a gateway blip never loses an idle conversation's run.

**A collaboration feed has no end of its own.** It is read until its reader lets it go, and a
close from the far side is a drop like any other, one that delivered nothing included: the
reader opens the feed again from the last event id, which only a change frame carries.

**Every member of a stream's event union is an ordinary event unless this section names its part.**
A member the build prints, a later tag's among them, is handed to the reader and moves the position
as any event does, and no build waits on a part written for it by hand: the parts named here,
`done`, `error`, `budget-exhausted`, `awaiting-input` and `reconnect`, and the live frames of a
collaboration feed, are the only ones that differ. An event the build does not print is one the
reader does not know, passed over as the next paragraphs say.

**An open stream is kept open by comments.** The server writes a comment, a line beginning with
a colon, every 15 seconds on an open stream, on an agent run's once its replay is written,
whatever else the stream carries. A comment dispatches nothing: it is not an event, it carries
no `id:` and no `data:`, and it moves no position, which `transport.events.framing` holds. A
fixture plays the API, so an open it keeps open writes the comment too: one that states how long
an open stays open and lists no comment, as `transport.events.reconnect` does, has that open write
one every 15 seconds while it stands, and only `transport.events.stall`, which lists every delivery
its opens make, comments among them, has an open write nothing it does not list.

**No wait on a stream is unbounded.** The wait for an open's answer is one attempt's time
budget, the 30 seconds of §2 by default and the client's own where it states one, and an open
that exhausts it is a `ConnectionError`. Once the answer has arrived that budget is spent no
further, and what bounds the open stream is its silence: a stream that delivers nothing, not an
event and not a comment, for 45 seconds, which is three missed heartbeats, is a
`ConnectionError` as well. Anything the stream delivers restarts that window, and the time a
reader's own handler holds a record is the reader's, never the stream's silence. Either failure
is a dropped connection, which the rules below reopen.

**A reader resumes from the last record it took, which is not always the last id the stream
named.** Two kinds of record move the position a reopen sends, each to the `id:` it carries:
one the reader hands on as an event, and one that carries an `id:` and no `data:`. A record
the reader passes over, because it names an event the reader does not know or carries data it
cannot read, leaves the position where it was whatever id it carries, so a reopen has it sent
again. On a collaboration feed the events that carry a position are the change frames: a
presence, selection, cursor, lock or draft frame is live only, the API writes no id on one,
and an id on one moves nothing.

**A stream ends with the credential it was opened with.** An open stream is authorized once, by the
session token and the key it was opened with, so the API ends it when the token expires or the key
is revoked: it writes a `reconnect` event, whose data names the reason, `credential-expired` or
`credential-revoked`, and which carries no `id:`, and it closes. That is no failure of the stream
and no end of a run, and the event is the transport's: it is handed to no reader, since what follows
it is the same whatever a reader would make of it. The reader opens the stream again at once, with
the session token the client holds then and the last event id, and the open resets the count of
opens without progress as progress does. On an agent run's stream it restarts as well the two
minutes the opens answered 503 are held to, as progress does (below). A close that comes at or after
the expiry of the token the stream was opened with, where the client knows it, is read the same way,
since the last record before a close can be lost on its way; a close before it is read as any other.
A stream the API cannot keep delivering, its reader having fallen behind or its subscription having
been lost, ends with a `reconnect` event too, whose reason is `interrupted`, and is opened again at
once in the same way, with the session token the client holds and the last event id. A session token
a source reports on its way is waited for before an open, as it is before a request (§1), and the
schedule of §6 refreshes a token before its expiry, so the reopen carries the next token rather than
the spent one. A 401 on that reopen ends the stream, as every 4xx but a 429 does: the credential is
gone, and opening again repeats the answer.

**A failed open is an error of the ladder**: the class the same answer raises on a request,
carrying the response's entries, its code and its request id. A 402 naming `PAYMENT_REQUIRED`
is a `BillingError` on a stream as it is on a request, and an open whose connection drops
before any answer is a `ConnectionError`. The reader reports such an error only where it stops,
and then the one it stops on: a failure it opens the stream again after, a failed open's or a
silence's, is reported to no one.

**A 4xx other than 429 ends the stream**, because reopening repeats the answer, and so does a
credential refused locally. A failure the reader's own handler raises on a record of a
collaboration feed ends it as well, whatever was raised: it is no failure of the stream, and a
reopen resumes from the reader's position and hands the same record to the same handler.
**A 429, a 503, a 504 and a dropped connection reopen it**, from the last event id, which a
failed open leaves where it was. The API answers a stream's open with a 503, naming a wait of a
second in `Retry-After`, while the stream's events, or what the reader's access is checked
against, cannot be reached for a moment, as while the store behind them fails over: nothing
is missed, and the open after the wait reads on from the last event id. Every other 5xx is read
per stream. A collaboration feed reopens on each of them: nobody is waiting on one answer, and
the schedule below bounds the cadence. An agent run's stream ends on each of them, a 500 and a
502 among them: the stream declares no 502, so one comes from a proxy in front of the API
rather than from a moment's failure, and none of the others is assumed safe to repeat, as in
§2.

**A reopen that follows an open without progress waits**, a uniform draw from zero to a ceiling that
doubles per consecutive open without progress: the full jitter of §2, for the reason given there.
Where that open was a 429 or a 503 naming its wait in `Retry-After`, the reopen waits that instead,
with the draw of §2 above it, on either stream: an open sooner meets the same answer. An agent run's
ceiling starts at 500 ms and stops growing at 8 s, and after six reopens in a row without progress
the reader stops, because someone is waiting in front of a run: it reports the failure its last open
failed with, and none where that open closed. An open answered 503 is not one of the six: it neither
adds to that count nor clears it, though the ceiling still doubles with it. The opens so answered
are bounded by time instead, two minutes from the first 503 since the last progress, an open that
failed otherwise in between neither restarting that time nor counting toward it, and past it the
reader stops and reports that 503: a failover of the store behind the stream can outlast six
reopens, and the run goes on being published while it lasts. The two minutes are measured on the
client's own clock, the one it reads the time from and a test drives in its place, monotonic or the
wall clock as the language has it: `transport.events.reconnect` plays its cases on a clock no jump
moves, which either reads alike. A collaboration feed's ceiling starts at 500 ms and stops growing
at 15 s, and its reader never stops on its own, a 503 included. **An open that made progress resets
the count, and the two minutes, and is followed at once.** A frame is a record that carries data,
one the reader passes over included, and never a `reconnect`. Progress is more than one frame on an
agent run's stream, since a stream that says one thing and hangs up says it on every try. On a
collaboration feed it is any frame past those every open begins with: the roster and lock snapshots
and, on an editor stream, the `presence.join` of the reader's own member, which the API sends as
that member's first stream opens and which reaches that stream too. A snapshot is one of those only
while no snapshot of its kind has led the open, so one the feed sends again later in the same open
is progress, and the reader's own `presence.join` is no progress wherever in the open it comes. A
feed that delivers those and drops is an open without progress, and waits. The editor streams are
`getItineraryEvents` and `getZoneEvents`; every other stream of the collaboration union,
`getOrganizationEvents` and one a later tag adds, is a list stream, on which every `presence.join`
is progress. The reader's own member is the user it reads the stream as: the user its session token
names, and the one it is told as it opens the stream only where the token names none. A reader that
can name neither cannot tell its own member's `presence.join` from another member's, and reads every
one as progress.

`transport.events.terminal`, `transport.events.open-errors`, `transport.events.reconnect` and
`transport.events.stall` prove this section, and `transport.errors.request-id` what a failed
open carries.

## 13. Conditional writes

A write can be made on the condition that the resource is still the one its caller read, so that
two people editing one itinerary, or one person in two tabs, do not each overwrite the other
without knowing it.

**A tag is read, never made.** A resource a write can be conditional on carries its tag as its
`etag` (§4), opaque and strong, and every write that can be conditional declares `If-Match`: the
writes to an itinerary and to everything under it, to a zone, to a collection and to what it holds,
to an organization and to its settings, to a publishable key and to an AI provider configuration. A
call names the tag it was read under as its own `ifMatch`, the `etag` of the resource exactly as the
API wrote it, or `*` for a resource that exists at all, and the client sends it as `If-Match`
exactly as given, on every attempt of the call. The client never writes a tag the caller did not
name, whatever tag it has seen: a write without one replaces what is there, which is what a caller
who named none asked for. A tag no header can carry, an empty one or one holding a character outside
printable ASCII (§1), is refused before any request; anything else the caller names is the API's to
judge, and a list of tags or one it cannot read is a 400.

**A stale tag is a 412, and a 412 is never repeated.** The API answers a write whose tag the
resource no longer carries with a 412 coded `PRECONDITION_FAILED`, carrying the current tag in
its `ETag`, and changes nothing. It is a `PreconditionFailedError`, carrying that tag exactly as
sent, the resource's tag now and not one its caller has read. Repeating the write repeats
the answer, so no client repeats it: the caller reads the resource again and decides what the
write should be now. A resource that is gone answers 404 before its tag is read, so a 412
always means the resource is there and has changed. An answer that changes a resource carries
its new tag, in its body and in its `ETag`, and the itinerary's tag moves with every write to
anything under it, since its read answers them all.

`transport.conditional.if-match` proves this section.

## 14. Navigation

This section comes last for the reason §12 gives: the section numbers other specifications cite
stay where they are. Navigation is following a route: telling a traveller
what to do next, how far and how long is left, and when they have left the route. Its rules are
the geo layer's. None calls the network and none draws, so a consumer drawing their own map reads
the numbers and the words a Mountaya map shows, and two SDKs following one route tell a traveller
the same thing.

**The engine is each SDK's, and a renderer draws what the rules produce.** What follows a route is
an engine an SDK builds over its own ecosystem, and its location source, its route source and its
clock are that SDK's. What is contract is every number and every word the engine reports, and the
decisions they rest on: the steps it follows, the progress it reads, when the traveller is off the
route, the status it is in, which route request it acts on, when the traveller has arrived and,
where it speaks, when it announces each maneuver. A renderer draws the state these rules produce and
decides none of it, so a map widget and a host's own screen show one navigation.

**A route's steps are read into one vocabulary, REST's.** The Data API writes a step as
`DirectionsStep`, with camelCase fields and a SCREAMING_SNAKE maneuver, and REST writes it as
`ItineraryDirectionsStep`, with snake_case fields and a kebab-case one. Every rule below reads one
spelling, and an adapter at each surface's edge writes it. The spelling is REST's because the
contract already makes it the canonical one: a REST member is its SDL member lowercased with each
underscore turned into a hyphen, with no exception (`check:surfaces` holds it), so the Data API's
adapter is that one transform and nothing a reader has to learn, and the itinerary a traveller saves
and follows again is a REST resource. A step is the inclusive range of vertices it covers, its
maneuver, the way's name or none, its distance, its duration and its roundabout exit or none. A
value its own surface does not spell reads as `unknown`, the member `ManeuverType` keeps for a
maneuver outside the set, so a maneuver the API adds is said as one this build knows rather than
dropping the step; the other surface's spelling is no exception, since each adapter reads the
surface it sits on. The vocabulary holds one member more than `ManeuverType`, `waypoint`, which no
surface writes: an itinerary's route writes it for a waypoint it passes before its end (below), and
a surface's `waypoint`, in either spelling, reads as `unknown`. A maneuver is matched as its surface
spells it, letter case included and code point for code point, so `Turn-Left`, and `KEEP_LEFT`
written with the Kelvin sign U+212A in place of its K, are `unknown`, and so is a step that states
no `type`; a step that states no range indexes no vertex and refuses its list, and a figure a step
does not state is none. An empty name and the `-` the API writes for an unnamed way are no name, and
every other name is kept as written, one of white space and a dash written with another character
among them (`geo.navigation.steps`).

**A step list that does not tile its route is refused whole, never repaired.** A step's range
indexes the route's geometry, and a coherent list covers it once, in travel order: the first step
starts on vertex 0, each later one starts on the vertex the one before it ends on, the last ends
on the last vertex, and none ends before it starts, which holds every index within the geometry
as well. A list that breaks any of it, a range reversed, an index past the geometry, two steps
overlapping, steps out of order or a stretch no step covers, is refused, and the route is
followed as a route with no steps. A repair would be a guess at where a maneuver is, and a turn
announced at the wrong junction is worse than none: a refused list still leaves the route, its
distance and its time, where a repaired one tells the traveller something the route does not say
(`geo.navigation.steps`).

**A route with no steps is followed as a departure and an arrival.** A `linestring` itinerary
segment has no steps and a refused list leaves none, while every rule below reads the step a
traveller is in. The departure covers the whole geometry, carrying the route's own duration, none
where it states none, and the geometry's great-circle length (§7); the arrival stands on the last
vertex, with no distance and no duration. Neither names a way, so both are said in their `Plain`
form (`geo.navigation.stepless-route`). A route a caller builds whose steps do not tile its geometry
is followed so too, its steps refused as `geo.navigation.steps` refuses them, and the departure's
length measures across a vertex that names no place, as `geo.camera.route-geometry` measures a line.

**An itinerary is followed as one route.** Its segments are taken in chain order, a stable order by
`position`, two at one position keeping the order they are listed in, as are its waypoints, and a
segment's line is its LineString: the geometry itself where it is one, else the first LineString its
GeometryCollection holds, a segment holding none passed over with its duration. Each segment is
followed as a route is, by its own steps where they tile its line and as a departure and an arrival
otherwise. The lines are laid end to end, every vertex as written: a line that starts on the very
longitude and latitude the one before it ends on drops that vertex, so the joint is one vertex, the
earlier line's, and a line that starts anywhere else keeps it, its first step reaching back to the
vertex the line before it ends on, so the leg across the gap is that step's. Every step is moved on
to where its line starts, so the joined steps tile the joined line. A traveller arrives only where
the last line ends, so the arrival of every segment holding a line but the last of them, its last
step where it is a `goal`, is said as a `waypoint`, keeping its range and its figures and named by
the waypoint that stands where the segment's line ends: of the itinerary's waypoints that have a
name, the nearest whose location lies within 60 m of that vertex, the reach
`geo.profile.resolve-waypoints` passes a place at, measured as every distance in the layer is, and
of two as near the first in chain order; a joint no named waypoint stands within reach of is a
`waypoint` with no name. The itinerary's waypoints are no part of its segments, which name none, so
the waypoint at a joint is read off where each stands. A step carries no heading, so a segment's
departure tells a traveller something after a waypoint only by the way it names: a departure that
names a way is kept, and one that names none, right after a `waypoint`, is folded into it, the
waypoint running on to where the departure ends and carrying the two figures summed, a duration none
where either is. The route's duration is the segments' durations summed, none where a segment
holding a line states none, and an itinerary none of whose segments holds a line is no route
(`geo.navigation.itinerary-route`).

**An instruction is a copy key and its arguments, never a sentence.** A rule that answered words
would answer them in one language, or carry every language's grammar; a key leaves the words to an
SDK's strings, and a language puts the way's name where its own grammar does. Each maneuver has two
keys: its member, which takes the way's name, and the member followed by `Plain`, said where no way
is named. A roundabout entered or left with an exit greater than 0 is said with a shared pair
instead, `roundaboutExit` with the exit and the name and `roundaboutExitPlain` with the exit alone,
since the exit is what a traveller needs there; an exit on any other maneuver says nothing. A
`waypoint` is said by the same two-key rule, its name the waypoint's: `waypoint` with the waypoint's
name and `waypointPlain` where it has none, so a traveller is told an arrival only where the route
ends. These are the keys an SDK's strings already hold, so those strings resolve them as they are
(`geo.navigation.instruction-keys`).

**Progress is read from the traveller's foot on the route, and never moves back.** Each segment of
the route is placed around the traveller's position in the local plane on the mean sphere, as a
corridor is measured (§7), and the position is projected onto it, clamped to its ends. Only a
segment that ends at or past the last progress is considered, so the return leg of an out-and-back
is not mistaken for the way out and a loop's start stays its start until the traveller has come
round. Of those, the nearest foot wins, and among feet equally near the one on the earliest segment,
so a traveller standing on a maneuver's vertex is told that maneuver rather than the one after it. A
foot stands along the route at the great-circle length to it, and a foot behind the last progress
stands at the last progress, so a position that wobbles back does not wind the distance up again.
The step a traveller is in is the one whose range holds the foot's segment, and the next maneuver is
the step after it. A last progress is held within the route, from 0 to its length, and one that is
no number reads as 0. A vertex that names no place is measured across, as a corridor reads it, and a
foot on a segment's far end stands exactly at that vertex's distance. A position that names no place
reads no number for every figure it measures, in the step holding the first segment ahead of the
last progress; an engine refuses such a position before it reads it (below).

**Distance is measured, and time is the steps' own.** The distance to the next maneuver is the
measured length to the end of the current step, and to the arrival the measured length to the end of
the route. A step's own `distance` is the API's figure for it and is never read, so the two
remainders are lengths of one line and the second is never shorter than the first. The time is the
steps' durations, which the API derives from the terrain each step crosses and which no speed times
a distance reproduces: the current step's duration prorated by the share of its measured length
still ahead, then, to the arrival, every later step's whole duration, added in travel order, and
none where a step states none (`geo.navigation.progress`).

**Off route is one distance past one threshold.** A traveller is off route where their distance to
the route, as a corridor is measured (`geo.corridor.meters-to-route`), is greater than 50 m, and on
route at 50 m and within it. Fifty meters is about twice the error a phone's position routinely
carries under trees or between valley walls: far enough that the noise of an ordinary position never
reroutes a traveller, and near enough that a walker who takes a wrong fork at a right angle is told
within a minute. It is one number for every activity and every SDK, never a setting, so two apps
following one route agree on where a traveller left it, and a position's reported accuracy, speed
and heading are not read, so one position is judged the same wherever it is judged. A route of one
vertex has no segment to be near, so a traveller is off it everywhere, and a distance that is no
number is past no threshold, so on route (`geo.navigation.off-route`).

**A navigation is in one status of a closed set, moved by a closed table.** The statuses are
`idle`, `routing`, `navigating`, `off-route`, `rerouting`, `arrived` and `failed`, and the events
`start`, `route-received`, `route-failed`, `on-route`, `off-route`, `reroute`, `arrived` and
`stop`. The fixture states the table whole, so a renderer can draw every status and a test can
name every transition. A `start` moves any status to `routing` and a `stop` any status to `idle`.
A first route that fails is `failed`, since there is nothing to follow. A new route that fails
leaves the traveller `off-route`, still on the route they hold, because a reroute fails where the
signal does, which is where a traveller most needs the route they already have, and the next
`reroute` asks again. While a new route is awaited a position on or off the route moves nothing,
so the answer decides, and an answer the navigation is not awaiting moves nothing either
(`geo.navigation.status`).

**An engine reports what it holds.** A state equal to the one held is not reported again, so a
command reports one state at most, but a route that lands while a position is held is reported, and
then that position's reading on it. A failure carries what the route source threw, and a route whose
line holds no vertex is a failure of its own kind, `empty-route`, beside the source's
`route-failed`; a failure stands through positions and a reroute, a later failure taking its place,
until a `start`, a `stop` or a route that lands clears it. A failure is identified where the engine
records it: one failure and its copies are one, and two failures recorded apart are two, whatever
their sources threw, so a state holding one never equals a state holding another. A position that
names no place is refused, the engine left as it was, and a `stop` forgets the route and keeps the
last position, which the next route that lands is read at (`geo.navigation.engine-walk`). How an
engine's end reaches its readers is each platform's own: a stream ends, a listener is let go, or a
flow that never completes ends with its reader's scope, and in each the state stays as it was.

**At most one route request is in flight, and only the newest waits.** A route request spends the
traveller's data and the caller's allowance, and two answers in flight can land in either order. A
request made while one is in flight waits for that one's answer, and a later request takes its
place, so only the newest waits: dropping it instead would lose the newest destination a traveller
asked for. An answer is acted on only where nothing waits behind it, since what waits replaced the
question it answers, and the waiting request is sent in its place. A `stop` cancels: it drops the
waiting request and abandons the one in flight, so the next request is sent at once and a late
answer to the abandoned one is dropped. The status table takes a `reroute` only off the route and
never while a new route is awaited, so a navigation asks for a new route at most once per answer
(`geo.navigation.route-request`).

**An engine reads every position against the route it holds, and asks for a new route only when
told.** Progress is read on every position while a route is held, off the route and while a new
route is awaited included, so a position off the route moves progress as one on it does. The arrival
is raised where a position read on the route leaves progress at the route's end, and nowhere else: a
traveller who stops short of the end never arrives, however near it they stand, and one whose
progress stands at the end while they are off the route has not arrived. A new route is asked for by
the host's `reroute` alone, never by the engine, and a reroute that fails is not asked for again
until the host asks: a request spends the traveller's data and the caller's allowance, and only the
host knows what to ask for. A position the engine holds when a route lands is read against it at
once (`geo.navigation.engine-walk`).

**An engine that speaks announces each maneuver from one plan.** A route's prompts are laid out
once, when it is followed, and a `waypoint` is a maneuver as any other. Each maneuver is announced
from the step that leads to it, 50 m before that step's end, about half a minute ahead at a walker's
pace and ten seconds at a cyclist's, or as the step begins where it is shorter; the first step
announces the departure as it begins; and the last step announces nothing. A step of no length is
never where a traveller covers ground, so where the route holds a step of length, one of no length
keeps no prompt, whatever step progress names: the prompts it would hold move to the nearest earlier
step of length, due as that step ends, or, where steps of no length open the route, to the first
step of length, before its own and due as it begins, and the departure is dropped. A route with no
step of length keeps every prompt where it is laid. The prompts are numbered from 0 in travel order
once moved. So two maneuvers on one vertex are both announced, the first 50 m out and the second at
the vertex, and of three or more the first and the last. A prompt falls due once the distance left
to the end of its step, as `geo.navigation.progress` reads it, is no more than 5 m above its
trigger, so a prompt read a little early is said rather than missed between two positions; of a
step's prompts due, the last wins; and before any position is read, the first step is read with all
of it left (`geo.navigation.prompts`).

**Each prompt is said once per route, and only while the navigation is `navigating`.** Nothing is
announced off the route, while a route is awaited or once the traveller has arrived, and a new route
is announced afresh, but a route that lands holding the same as the route held is that route, as §7
compares two routes, and nothing said is said again. The step a prompt is read on is the one
`geo.navigation.progress` names, never one a navigation library advances by conditions of its own,
so two SDKs following one route announce each maneuver at the same meter.

`geo.navigation.steps`, `geo.navigation.stepless-route`, `geo.navigation.instruction-keys`,
`geo.navigation.progress`, `geo.navigation.off-route`, `geo.navigation.status`,
`geo.navigation.route-request`, `geo.navigation.engine-walk`, `geo.navigation.prompts` and
`geo.navigation.itinerary-route` prove this section.

## 15. The map engines

This section comes last for the reason §12 gives: the section numbers other specifications cite
stay where they are. It states what the map layer's engines do: the behaviour an SDK that drives a
renderer reproduces and the renderer-free geo layer cannot, which is what a map draws, where its
camera lands, what a query on it answers and what it tells its host. Each rule here is proven by a
`map.*` capability, whose fixture follows §10's conventions for a map, and lands with the family
of capabilities that proves it. A renderer-free rule the map engines read stays in §7, one bullet
each.

The data the elements draw with is no prose of this section: their words, the colours of their
design tokens, the measures of their panels, their readout and their watermark, and their glyphs
and drawings are `sdk/elements/`, which every SDK prints and `check:sdk` holds.

- **A marker sprite is drawn, never recoloured.** It is a 48-pixel colour image of a disc of radius
  21 in the feature's colour under a 3-pixel white border, the glyph in white fitted to the 24-pixel
  square at its centre and painted as its set paints it, and a glyph the set cannot draw makes no
  sprite (`map.icons.marker-sprite`). A colour that is no colour fills no disc, the border and the
  glyph drawn all the same. Every size a map draws, this sprite's 48 pixels, a stripe tile's 16 and
  a pin's 28, is in logical pixels, the unit a CSS pixel, an iOS point, an Android dp and a Flutter
  logical pixel each are, drawn at the screen's own density.
- **A map answers the marker images its style names.** Where a style names an image the map does
  not hold, an id of `section-icon-` or `poi-icon-` followed by a glyph name, a hyphen and six
  hexadecimal digits in either case is drawn as that glyph's sprite in that colour, and any other
  id, or one naming a glyph its set cannot draw, stays missing (`map.icons.missing-image`). The two
  prefixes are the API's own, named by its specifications; an image id an SDK's own layers name is
  stated in the fixture of the layer that names it.
- **A restricted stretch is striped.** Its pattern is a 16-pixel tile of stripes 6 pixels wide
  rising at 45 degrees with round ends, in its kind's colour on white
  (`map.icons.stripe-pattern`).
- **A camera move states what it moves.** It takes the members its pose states and keeps the rest
  where the camera has them, a centre written past the antimeridian passed on as written, and is
  refused before anything moves where the centre is not two finite numbers with a latitude within
  the poles or a zoom, bearing or pitch is not a finite number (`map.camera.pose`).
- **A fit is asked for as `true` or with options.** As `true` it frames with no padding under the
  zoom window's ceiling, with options with the members they state, and a padding or duration that is
  not a finite number from 0 up, a ceiling that is not finite, or a fit that is neither is refused
  before anything is read or drawn (`map.camera.fit-options`). A box a map is asked to frame is read
  in canonical form, and one that is not four finite numbers there is refused before the camera
  moves, where `geo.camera.fit` keeps an edge that is no number unknown. A duration is stated in its
  language's own duration type where it has one: a type that holds no infinity and no `NaN` refuses
  those by its type (§10), and the rule refuses what such a type can hold and the rule cannot, one
  below zero and an endless one.
- **A zoom window moves the limits a call states** and keeps the other, a released limit going back
  to the renderer's floor or default ceiling; it refuses, with nothing applied, a limit that is not
  finite, a floor under the renderer's floor or a floor above the ceiling, and is told once each
  time it moves (`map.camera.zoom-window`). The renderer's floor and ceiling are inputs of the rule,
  since renderers differ, and an SDK's window runs from its own renderer's floor to its ceiling,
  which is no divergence: MapLibre GL JS runs from -2 to 22, which TypeScript's window opens at
  and a released limit goes back to, while MapLibre Native draws nothing under 0 and builds a map
  with a ceiling of 25.5, so Dart's, Swift's and Kotlin's windows open at 0 to 25.5, a released
  limit goes back to one of those, and a floor under 0 is refused. Whether the engine or
  the renderer holds the camera within the window and within a pan lock is each SDK's, as its map
  library lets it; a pan lock bounds what the view shows, and a library that has no way to stop
  holding the view within a lock it was given leaves it within the world's edges once the lock is
  lifted, which an SDK on it says under "Deliberate divergences".
- **A zoom step moves one level from where the camera stands**, unrounded and held within the zoom
  window, and a reset of north turns the bearing and the pitch to 0, each keeping every other
  member of the camera (`map.camera.control-moves`).
- **Locating asks once and frames what it gets.** It asks the map's geolocation seam for one fix and
  frames it as §7 frames a fix; a fix the seam refuses moves nothing and names its reason, `denied`,
  `no_api` or `unavailable`, and a closed map refuses without asking the seam (`map.camera.locate`).
  A device's own seam answers a fix the device made within the last minute at once and waits ten
  seconds for a new one, and a fix whose accuracy is no finite number from 0 up is framed on its
  position alone.
- **A point query asks only about the layers the map placed**, by rank band: every band for
  features, the POI band for POIs, the zone band for zones, and the itinerary line and point bands
  for itineraries; never a base-style layer or one the live style no longer holds, and nothing when
  no layer is left (`map.query.layers`). The layers are asked in the order the map placed them: a
  layer placed again at the rank it holds keeps its place, and one placed again at another rank is
  placed anew, last.
- **A queried feature is a GeoJSON feature and the layer that drew it**: its id, its string, number,
  boolean or null properties, its geometry, and the layer and source layer that drew it, once per
  layer that drew it (`map.query.feature-shape`). Its id is the source's own, a number where the
  source gives a number, a vector tile's and a GeoJSON source's alike, and a text where it gives a
  text, whatever form the renderer hands it back in.
- **The elevation at a point is the Data API's terrain sample there**, asked for its elevation
  alone, and none where the sample states none, never read off the drawn terrain
  (`map.query.elevation-at`).
- **A click is told with where it landed.** A click, and a right-click or a long press, are told
  with the position under the pointer and the point the renderer read, its longitude brought within
  [-180, 180] only where it is past it; a click on the map's own features is told again with every
  such feature, topmost first; and a gesture an edit took is told to nobody (`map.events.pointer`).
  A tap on a marker is told with the topmost marker within 22 logical pixels of it, and the camera
  is told once it comes to rest, after every move, the reader's or the application's, never at each
  frame of one.
- **A hovering pointer is told the itinerary under it**: the features of the itinerary line and
  point bands under it, topmost first, for the position it ended each frame on, and none as it
  leaves the canvas. A device with no hovering pointer tells nothing (`map.events.feature-hover`). A
  frame is each platform's own: the display's next refresh, or, where the renderer answers what lies
  under a pointer only later, its answer to the latest move, a move made meanwhile taking the place
  of the one waiting.
- **A refusal of access is not an error.** A failure of one of the map's own requests carrying 401,
  402 or 403, the read of the layers manifest included, is told as an access refusal with its status
  and the address refused, and never also as an error; a failure carrying any other status, or none,
  is an error (`map.events.access-refused`). The address a failure names is the one the map asked
  for, not one a redirect led to, since it is that address which lies under a source's tile
  templates or names the style asked for. A request that reached no answer, a tile among them, is an
  error wherever the binding's hook hears it, and a style answered 200 whose body is no style is an
  error naming its address, the map giving back the base map it showed before.
- **A refusal of access stands until its source answers**: until a tile of that source loads or the
  source leaves the style, one naming no source until the next style loads, and the end of the last
  standing refusal is told once (`map.events.access-standing`). A style the map gives back after a
  switch it refused is not the next style: it was loaded before the refusal, so the refusal of the
  switch still stands as it loads again, and no end of it is told.
- **A refusal of a credential the map no longer sends is told to nobody.** A 401 or a 403 answering
  a request the renderer made for itself under a credential the client no longer sends, a session
  token since replaced or minted after the request left under the key alone, or a cookie a visitor's
  session has since changed, is not told and moves no standing: it refuses a credential the map has
  already given up, and telling it would show a refusal at a map's start that the next request
  lifts. Each SDK records the credential each request of its renderer left with, by the header
  values themselves or by a number for the headers its renderer was handed, and compares it with the
  one the client sends as the answer arrives; a style refused that way is asked for again. A refusal
  of a request that left under the credential the client sends, a 402, which refuses the
  organization rather than its credential, and every other failure are told as they are
  (`map.events.access-refused`, `map.events.access-standing`). A style refused that way again, asked
  for again and refused again under a credential the client has since given up, is told to nobody
  either, and the map keeps the base map it shows. A credential the SDK cannot read, as a browser's
  own cookies are to its page, is outside the rule, and an SDK in that position says so under
  "Deliberate divergences".
- **A renderer that names no source for a refused answer reports the refusal without one.** Where
  the map's library hands the binding's request hook an answer's status and address and no source,
  the refusal names the map's own source under whose tile templates the address lies, and none where
  it lies under no source of the map's own, as a base map's tile does, so that refusal stands until
  the next style loads. A failure the library never hands the hook, a request that reached no answer
  where the hook hears answers alone, is told to nobody, and the SDK says so under "Deliberate
  divergences". Where the library's hook is one for the whole process, shared by every live map, an
  answer is told to every live map whose sources' tile templates or whose style's directory hold its
  address, and one no map claims to the one live map where one alone is live and to none where
  several are; an SDK whose renderer has such a hook says so under "Deliberate divergences" too.
- **A map credits what it draws**: each source by its own attribution, the one its TileJSON states
  among them, and always Mountaya, each credit once by its exact text and a blank one left out
  (`map.style.attribution`). The credits are a set: the order a credit line shows them in is the
  renderer's own, MapLibre GL JS ordering them by length, and every SDK lists the whole set.
- **A label language relabels the base style alone**, never a layer the map placed, and is applied
  again to every base map a switch brings in (`map.style.label-scope`).
- **A closed map is inert.** A command does nothing, a drawing call draws nothing, a point query
  answers no feature, a projection answers no number, every getter reads as the map ended and no
  event is told, while a read through the client still answers (`map.engine.closed`).
- **A patch changes the members it states.** It is merged onto the paint and the layout of a layer
  the map draws: a member it states replaces the one held, or is added where none was, null, false,
  0 and the empty string being values, and a member it leaves unstated, as TypeScript's `undefined`
  leaves one, stays as held. A patch records which members it states, so in a language with no
  `undefined` a member never stated stays apart from one stated as null. A patch of a layer the map
  does not draw is refused, the map left as it was (`map.engine.patch`). What a map holds compares
  numbers as numbers, so `4` and `4.0` are one value, and a patch that restates a member as it is
  held changes nothing.
- **An edit's magnet measures the screen the map is drawn on.** It reads every position through the
  renderer's own projection, as the map is drawn at the moment it is asked, and measures in logical
  pixels, the density-independent unit a CSS pixel, an iOS point and an Android dp each are, so its
  threshold reaches as far on every screen (`map.edit.snap`). Of two edges at one distance the first
  in line order, then in edge order, takes the point; an edge of no length is its start; a pointer
  or a vertex that names no place measures no distance and is never the nearest, so such a pointer
  is left where it is; a point left is the pointer as given, an altitude included, and one moved is
  the projection's `[longitude, latitude]`. A waypoint is placed by a tap, never a drag, its
  longitude read within [-180, 180] before the magnet places it; an edit of a waypoint already begun
  goes on as it is and one of another begins in its place; ending an edit is one command, for a save
  and a cancel alike, answering the edit as it stands; and a tap an edit takes is told to no other
  handler. A position may be rounded to 9 decimals as it is placed, or not: the two differ by less
  than a millimetre.
- **A tile specification is drawn as the style it is.** Its sources and layers are drawn in the
  order it lists them, each member under the name the style specification gives it, a source of
  any kind but vector stating its size as its tile size, a raster or hillshade layer carrying no
  source layer and no filter, a null paint or layout and an empty source layer left out, and a
  layer the caller hid born hidden (`map.specification.style`).
- **A ranked layer is placed by its rank.** It goes beneath the lowest layer of a greater rank and
  above every other, so layers of one rank stack in the order they were placed and the base map's
  own layers stay beneath every rank; a layer placed again keeps its place at its own rank and
  moves to the top of its new band at another (`map.layers.rank-insertion`).
- **A drawn concept is named by its manifest key**, listed once in the order its content was first
  asked for and narrowed to a band where one is named; its layers are every drawn layer carrying the
  key, and it is shown while none of them is hidden, a key that draws nothing reading as shown
  (`map.layers.keys`). The empty key names no concept: it is never listed, and a layer carrying it
  is no key's.
- **A layer's visibility is the caller's word, kept by its id**: before the layer is drawn, across
  a base-map switch and through a redraw of the content holding it, a layer born hidden where it
  is hidden, and forgotten once that content is cleared (`map.layers.visibility`).
- **The layers catalogue is read once per studio scope.** It is read for the scope the map names and
  shared by every lookup until the scope moves; a read that fails is kept by nobody, so the next
  asks again, and one that lands after the scope moved gives way to a read for the current scope
  (`map.layers.manifest`). A closed map reads nothing more: it answers the catalogue it held, and
  refuses a load where it held none.
- **Overlays compose by kind.** A classic overlay takes the place of the one drawn and an
  enrichment stacks under its own slug in the order first added, each looked up in the manifest
  under its kind, and a slug the manifest holds only under the other kind is refused with what is
  drawn left as it was (`map.overlays.composition`).
- **An overlay the server stamps is drawn for the instant pinned.** A map draws the classic overlay
  whose `capabilities.server.timestamp` is true for the instant pinned last
  (`geo.layers.selection-instant`), each address of its source stamped as
  `geo.layers.tile-timestamp` stamps it. The overlay drawn is asked again as the pin moves without
  being drawn anew, its layers standing where they stood and its tiles swapped in place as its
  renderer lets it; an overlay drawn later is stamped as it is drawn; and a base-map switch keeps
  the addresses asked for. With none pinned the map draws the manifest's own addresses, which the
  Tile API answers for the moment each tile arrives, so a device whose clock runs fast or slow
  still draws the present: the Tile API refuses a publishable key or a share token a stamped tile
  asked more than 15 minutes from the moment it arrives, unless the organization's overlay time
  control allows it. An enrichment and a classic overlay the server does not stamp are never
  stamped, and a failure of a stamped tile is told as any failure of the map's own requests is, at
  the address it was asked at (`map.overlays.instant`).
- **A base map is the manifest's terrain the slug names**, its first terrain where none is named, in
  the variant the host asked for last and light until it asks for dark; a slug the manifest does not
  hold, or a manifest of no terrain, is refused with the base map left as it was
  (`map.basemap.terrain`). A switch shows the latest base map asked for and draws on it again
  everything the map holds, each layer at its rank and a hidden layer hidden, and a style that does
  not arrive leaves the base map shown and its content as they were (`map.basemap.replay`). A layer
  a caller added to the style by hand is carried over a switch too, drawn again on the base map the
  switch brings in, until its caller takes it off.
- **Each kind of content draws its latest request.** A load that answers after a later request or a
  clear draws nothing, and a request withdrawn by its caller before it draws gives the content back
  to the request it replaced (`map.slots.latest-request`). A call is withdrawn as its language
  cancels one, a signal aborted, a task or a coroutine cancelled, and a request a later call
  replaced answers whether it drew once that call can no longer give the content back: where every
  call can be withdrawn, it waits for that call to draw, end or be withdrawn.
- **A map draws an itinerary's restricted stretches.** They are drawn beside its first itinerary
  line that is no casing, as each kind's stripes over the line at its width and zoom window at the
  restriction rank, and as each kind's warning icon at the stretch's middle in the waypoints' zoom
  window at the itinerary point rank, a kind the table does not name drawn as restricted; they are
  shown by default and a host can hide them (`map.road-access.layers`).
- **A Data API result draws from a source of its own.** Each kind draws through the layers its kind
  names, at its kind's rank, each layer's id the source's followed by its role, each colour or width
  read from the feature's stamped property or from the map's paint (`map.analysis.layers`). Each add
  draws under an id and a source of its own, the id `analysis:<kind>:<n>` with one count from 0
  across every kind and `analysis:pois` for the points of interest, so results of one kind
  accumulate and each is removed alone; points of interest are one result a second one replaces; a
  clear removes every result of its kind and no other, and removing an id not drawn changes nothing
  (`map.analysis.slots`).
- **An edit of a result asks again for what it states.** It merges the members its patch states
  onto the input the result was drawn from and asks again; a patch that states none redraws the
  result held under the merged draw options and asks nothing; and a patch for a result drawn
  without an input, or for an id holding another kind, is refused (`map.analysis.edit`). A drawn
  result holds at most one query in flight: a re-run cancels the one before it, a removal or a
  clear of its kind cancels it and fails the call waiting on it as cancelled, and an answer to a
  request no longer the result's latest is neither recorded nor drawn (`map.analysis.requests`).
- **A preview, a highlight and an emphasis are three slots of one geometry each**, so writing one
  never clears another; an edit keeps the geometry or the colour it does not name, and a clear
  takes the slot down and gives it back its default colour (`map.geometry.slots`). Each draws its
  geometry from a source of its own as the itinerary's cased line, in the map's paint and in its
  own default colour unless the call names one, the highlight alone adding a circle drawn only for
  a point. The highlight draws at the chrome rank, above every content band; the preview and the
  emphasis draw in a band of their own just above the itinerary line (`map.geometry.layers`).
- **A marker is a pin unless it brings its own view**, which it brings only where its SDK's types
  let a marker hold a view and a handler of its own, and an SDK whose types cannot says so under
  "Deliberate divergences", its markers all pins whose press the map's own handler is told with the
  marker's id. A pin is a disc in its colour, the map's accent where it names none, ringed in white,
  with its glyph in white at its centre, or a white dot where it names no glyph or the glyph set
  cannot draw the one it names (`map.marker.pin`). A marker added under an id in use replaces the
  one pinned there; an edit keeps each member its patch does not state and the marker's place, and
  is refused for an id nothing is pinned under; a removal of such an id changes nothing; and a
  position whose first two numbers are not finite or whose latitude lies outside -90 to 90 is
  refused with whatever is pinned left as it was, a third number being an altitude the marker
  ignores (`map.marker.lifecycle`).
- **A picked result is drawn above everything else, one at a time, in the map's accent**: a place as
  the point-of-interest pin carrying a point, a point of interest as its category's own pin in its
  category's colour, or as a place where it states no category or one the table styles none of, and
  a way as its line with its two ends, else its extent dashed across the antimeridian where it
  crosses it, else a pin at its anchor (`map.search.result-highlight`). A pick draws this highlight
  in every SDK, never a plain pin. The accent is the one the host's tokens read under the colour
  scheme in force, handed to the map as it draws, and a highlight drawn before the scheme changes
  keeps the accent it was drawn in.
- **A profile element's cursor is one map marker under its own id**, drawn as the filled pin at
  the sample pointed at, moved by editing its position, rebuilt when its colour or glyph changes,
  added again where something else removed it and taken down when there is no point; an element
  never removes a marker it did not add (`map.profile.cursor-marker`). The leg pointed at is lit on
  the map as the stretch of the series between its two ends, written to the map's emphasis slot and
  cleared only by the element that wrote it (`map.profile.emphasis`).
- **An itinerary's tables write to its map as its profile does.** A segment row pointed at pins the
  profile's marker at the sample nearest its leg's end and lights its leg in the emphasis slot; a
  waypoint row pins it at the sample nearest the place's pass and lights nothing; and a leg hovered
  on the map lights its segment row, a collapsed group's row standing for each of its members, and
  pins nothing; once the application names a row lit, `highlighted`, that row is lit in place of the
  one the hover would light (`map.profile.table-rows`).
- **A map reads its organization once per publishable key and Map Studio API origin.** It reads it
  when it is first drawn, through `postOrganizationLookup`, the core's operation, its client's
  publishable key in the body and no credential sent, and shares the read with every client and map
  holding that key whose client sends its Map Studio API requests to the same origin, for as long as
  the process lives: a read in flight is waited on rather than sent again, and an answer is kept.
  The origin is part of what the read is kept under, so a client pointed at a staging origin never
  shares an answer with one pointed at production, even under the same key. A read that fails is
  kept by nobody, so every load waiting on it fails and the next asks again, and a read that
  reaches the transport's own time budget (§2) fails as any read does, so no map waits on its
  organization past one call's budget; a client holding no publishable key,
  one holding a share token, a secret key or a browser's cookies alone, reads nothing; and a closed
  map reads nothing more, answering the organization it held (`map.organization.read`). The answer
  serves the watermark of §7 and nothing else a map draws, and a host reads it too:
  `MapEngine.loadOrganization` asks for it and `MapEngine.organization` holds it in Dart, Swift and
  Kotlin, and `MountayaMap.loadOrganization` and `MountayaMap.getOrganization` in TypeScript. The
  watermark does not wait on the read's further attempts: it is drawn once one attempt's budget has
  passed without an answer (§7). The read a host reads is in one of the five states the watermark is
  drawn by, in every SDK's public type for it: waiting; answered, with the organization and its
  `white_label`; failed; timed out, one attempt's budget passed without an answer while further
  attempts may go on; and no key, a client holding no publishable key, which makes no read.
- **Each control flag has a fixed default, and an absent flag takes it.** In every SDK the `zoom`,
  `compass`, `layers` and `preferences` of `MapControls` default to true, and its `geolocate` and
  `pois` and the layers panel's `offersTime` to false. Dart, Swift and Kotlin declare each as a plain
  boolean with that default value, `bool zoom = true`, `zoom: Bool = true` and
  `zoom: Boolean = true`, and TypeScript as an optional prop whose stated default it is, so a flag
  the host leaves out takes its default and one it states, true or false, stands. No flag, no unit,
  no language and no base map is read from the organization (§7).
- **The map draws its watermark over its canvas and under its popups, where it can be seen.** It is
  the drawing `watermark` of `sdk/elements/glyphs.json`, drawn from its path data, its gradients, its
  opacity and its drop shadow and clipped to its box, `watermark-width` wide, 180 logical pixels, and
  as tall as its box's proportion makes it. Its frame is measured from the top-left corner of the
  map's safe area, the part of the map the device leaves visible, its top-left corner at
  `watermark-inset`, -4, from that corner on both axes, so the empty margin its drawing keeps round
  the mark falls outside it. The safe area leaves out the system status bar, a notch or display
  cutout and every window inset the operating system reports, so a map drawn full bleed, under
  SwiftUI's `ignoresSafeArea()`, Android's edge-to-edge or outside a Flutter `SafeArea`, still shows
  the mark; in a browser it leaves out the page's safe-area insets, `env(safe-area-inset-*)`, where
  the map spans them. The safe area is the inset the operating system reports, never a value an
  application's own layout can override: in Flutter it is the view's own `viewPadding`, read through
  `View.of(context)`, never an inherited `MediaQuery`, which a widget above the map can rewrite. The
  mark stands above the map's canvas, its base map, its layers and its markers, and beneath its
  popups, and every part of the SDK's own interface keeps to the safe area and clear of the frame:
  the control stack in whichever corner the host puts it, its panels and the readout. The frame is
  held clear from the moment the map is drawn, while the read is waiting too, so nothing moves when
  the mark lands, and is released only once the read answers `white_label` true, or on a page §7
  exempts. The readout's card stands with its top-left corner at the point it reads, flipped to the
  left of the point or above it where it would leave the map, then moved clear of the frame by the
  smallest move that clears it; a panel opens beside its toggle, inside the safe area and clear of
  the frame. Where no place inside the map clears the frame, the card or the panel opens with its
  top at the frame's bottom and the map's edge cuts it: the mark is never covered. Each SDK
  publishes the frame's extent, its width, its height, 180 × 58 / 138 logical pixels, and its inset,
  or the frame itself for a given safe area, so a host keeps its own interface clear of the mark as
  Trail's search box does; the names are each SDK's own, as Dart's `watermarkClearance` and
  `watermarkHeight` are, and no registry column holds them, since the watermark's rule is no call a
  consumer makes. A press on it
  opens its link outside the application, in the device's browser, and in a browser in a new
  browsing context that cannot reach the page that opened it. A map draws it whatever its host
  does, as §7 states, so no SDK publishes a way to hide it.
- **The readout opens where it is pressed.** A right-click or a long press opens it at the point it
  names, in place of one already open, unless the host turned the readout off; at the detail zoom it
  reads the elevation tiles `geo.terrain.elevation-sample` needs for the point, `getElevationTile`
  at the source's deepest zoom, through the client's tile transport and under the credential the
  map draws its base map with, a publishable key carrying `tiles` or a share token, as the embed
  reads the heights it draws; and below it reads nothing. Where a press needs several tiles, their
  reads leave in the order `elevationTilesAt` answers them, by `x` then `y`, and a runner numbers
  them in that order. It asks nothing of the Data API, so it
  needs neither the `data` scope nor a session token. The elevation source is the one the layers
  catalogue names, its address `elevation.url`, whose TileJSON states the `encoding`, the `maxzoom`
  and the tile template, and its tile size `elevation.tile_size`. The readout opens at once with
  what the map holds, and the terrain read off the tiles joins it once every tile it needs has
  answered; an answer to a readout since closed or replaced lands nowhere, a tile that fails leaves
  it without terrain, and a camera move or a tap on the map closes it (`map.readout.open`). The
  press is told to the map's listeners whether or not a readout opens (`map.events.pointer`). The
  point of interest and the zone are the topmost the map draws at the point, read through the bands
  `map.query.layers` asks. A point of interest's category is its feature's OpenMapTiles `subclass`,
  else its `class`, and its name its `name`. A zone's are its feature's `name`, `description`,
  `level`, `start_at` and `end_at`, the two times JSON numbers of seconds since the epoch, truncated
  to the whole second, and a time written as a string, digits or not, is read as none. The band is
  the `minValue` and the `maxValue` of the first of the classic overlay's own features drawn at the
  point that states either, never a feature of another layer. The readout is `readout-width` wide,
  288 logical pixels, placed as the watermark's bullet above says, clear of its frame. It is on
  unless its host turns it off, by `readout` on TypeScript's, Dart's and Kotlin's `MapView` and by
  the `readout:` argument of Swift's `MapView.init(_:readout:onReady:onTap:onCameraChange:)`, each
  true where the host states none.
