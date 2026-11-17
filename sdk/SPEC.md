# The SDK contract

Everything a Mountaya SDK must do that OpenAPI and the GraphQL SDL cannot say.

The bundles beside this directory describe the **shapes**: operations, parameters, schemas,
enums, status codes. A generator turns them into types and methods in any language. What they
cannot describe is **behaviour**: when a request is repeated, how a session token is kept
fresh, which failure maps to which class, how an elevation series is derived, which words a
capability gate knows. All of that is contract too. It lives here so that it is written once
for every language rather than discovered by reading whichever SDK was written first.

This document is carried by the same tag as the bundles. An SDK records the tag it was
generated and written against, and a conformance report is only meaningful beside one.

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

## 1. Credentials

Four credentials, and the composition rules matter more than the values.

| Credential | Prefix | Header | Use |
| --- | --- | --- | --- |
| Publishable key | `pk_` | `X-API-Key` | browser and embedding access; safe to ship for what it reads alone |
| Secret key | `sk_` | `X-API-Key` | minting session tokens, server-side only |
| Session token | `sess_` | `X-Session-Token` | accompanies a publishable key: its organization's drafts when it names a member (one naming nobody, an invitee or a member since removed reads as the key alone), the operations that require one, and the user an operation acts as |
| Share token | `share_` | `X-Share-Token` | a share-link visitor; read-only |

**The session token names the user an operation acts as.** `postSession` mints a token for the
`user_id` its caller names, or for no user, and answers that `user_id` beside the token, null
where it names none. Every request made with the token acts as that user: no header names
one, and an `X-User-Id` a client sends anyway is ignored. Each operation declares, as
`x-acting-user`, what it needs of that user:

- `required`: it acts as the user, so its token must have been minted for one. Every
  `studio-embedded` operation, every `management` write and every operation under `/v1/me`
  declares it, and a token minted for no user is answered with a 401.
- `optional`: a `management` read, which a token minted for no user may make, unless it was
  minted for `studio-embedded`, which the API answers with the 401 a key alone gets, and which
  holds a user the token names to the role the read asks for.
- `none`: every other operation. It acts as nobody, and a user the token names is ignored, but a
  token naming nobody is served what the key alone is: the published snapshot, never a draft,
  and public-only listings.

A token minted for no user therefore reads and never writes. An SDK reads the declaration and
never the method. Where its session token comes from a source that reports the user each token
was minted for, an operation declaring `required` called while the source holds a token minted
for no user is refused locally with a configuration error before any request, since the server
would answer it with a 401 that names no rule. Where the token is a value or a function, the
client is not told whom it names, and it sends the request for the server to decide.

**A session token is minted for a surface**, the `surface` `postSession` was given: `api`, the
default, for the application's own clients, or `studio-embedded`, which every Embedded Studio
runs on. A `studio-embedded` operation accepts only a token minted for `studio-embedded`, and the
API answers any other with a 401; on the Data API and the Tile API the surface decides how a
request is recorded and bounded, a `studio-embedded` token's requests never counting toward the
organization's limits, allowances or invoice. What a token naming nobody reads is not the
surface's to decide: on every surface, one minted for `api` or `studio-embedded` reads what the
key alone does, published content and never a draft, and only the `mcp` token Mountaya's MCP
server holds reads drafts while naming nobody. Outside a studio host an SDK sends whatever
token it is given and lets the API decide. A studio host is the one place an SDK reads the
token itself (§8).

**A session token ACCOMPANIES a publishable key. A share token REPLACES it.** Both are stated
as rules rather than left to a reader, because both are sent as a header and the difference is
invisible at the call site. Sending a session token alone is a 401. A client configured with a
share token and a key sends the share token alone: the server, sent both, reads the key and
ignores the token, so an SDK resolves the pair locally rather than sending both.

**Every malformed credential is refused before a request leaves the process**, with a
configuration error rather than a server round trip: a wrong prefix on any of the four, a
secret key constructed where a browser global exists, a secret key sent where the operation is
not authenticated by one, a share token sent where the operation takes none, a credential with
no session token sent where the operation requires one. The last three are worth the local
check specifically: the server answers a secret key on any operation it does not authenticate
with a 401 indistinguishable from sending nothing, it answers a share token outside the
operations that declare it with a 401 too, as if no credential had been sent, or a 400 when
the request fails validation first, and it answers a missing session token with a 401 as
well, and none of those names the rule; failing locally does.

**A credential a map attaches for itself is held to the same checks.** A renderer attaches a
credential to the requests its map library makes on its own schedule, for tiles, sprites and
glyphs, and refuses one that cannot be sent before the map makes any: a key or a token that is
empty or whitespace alone, one carrying the wrong prefix, a secret key in a publishable key's
place among them, which would otherwise ride every tile request a page makes, and one holding a
character no header carries. A session token a function answers per request is held to them at
that request.

**A credential member is a header, and one no header carries is refused with the rest.** A key
or a token that is empty or whitespace alone is a missing credential, refused as such rather
than as a wrong prefix. A member holding a line break or another control character inside it,
or a character outside Latin-1, is refused, since no request header carries it. A client's
language rides every request as `Accept-Language` whatever its credential, an operation that
takes no credential included, and every event stream's open as well, and is held to the same
rule. Every operation declares the
header, and it is the client's: a client is configured with its language once, and no method
takes one as an argument.

**A key never asks for cookies.** A request asks the runtime for its ambient credentials (in a
browser, `credentials: "include"`) only under a share token that asks for them, which then
rides the visitor's own session beside the token, and never under a publishable or a secret
key, even where the API is reached through the page's own origin: a cookie's broader session
would outrank the key. An operation that takes no credential is sent no cookie either
(`transport.browser.cookie-mode`).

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

**What an operation declares decides what it refuses, never its method.** Five facts about
each operation are generated from the bundle, beside its method and path, and read at request
time:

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
  operation that takes no credential, is sent none and refuses none.

An operation's own `security` replaces the document's rather than adding to it, so each of the
last four is read from the one list that applies. `model.json` states all five per operation,
so a generator that reads it derives none of them itself: an SDK that inferred any of the five
from the method would send a read under `/v1/me` that the API answers with a 401, refuse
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
  exponential itself. Fixed backoff synchronises every client that failed in the same moment
  into retrying in the same moment, and against a fixed per-minute window that is the shape
  that keeps the window spent.
- **`Retry-After` replaces the schedule** where it is present, read as whole seconds in digits
  alone or as an HTTP date and ignored where it is neither. The wait is the seconds it names
  plus a uniform draw from zero to one second, so the clients one second refused do not all
  come back in the same millisecond. The API sends it on every 429 of every surface but a
  ceiling's, on a 409 whose key is still in use, and on the 503 an event stream's open is
  answered while the stream's events, or what the reader's access is checked against, cannot be
  reached for a moment (§12), and an SDK honours one wherever it comes from and never waits for
  one that does not come.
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
  operation's `x-timeout-ms` plus 5 s. `x-timeout-ms` is the most the API spends on the
  operation before it answers a 504 itself, and every REST operation but an event stream
  declares it, the import and its preview a longer one than the rest. The Data API states its
  own once, 30 s for every operation, in the SDL's introduction, and the model carries it on
  each of them as `timeoutMs`, so a Data API attempt waits 35 s by default. The margin lets that answer arrive
  before the client gives up, so a write the API is still running is not abandoned for a
  repeat that would meet it in flight. An attempt that exhausts its budget is a
  `ConnectionError`, repeated where the operation declares itself idempotent or the request
  carried a key, and the next attempt starts a fresh budget. A caller's cancellation is not a
  timeout: it settles the call with the caller's own reason.
- **The backoff is interruptible.** A caller's cancellation resolves during a wait rather than
  after it, which is the one moment a caller is most likely to be watching.

**A limit is reported, never counted against.** Every 429 of every surface names its wait in
`Retry-After`, but a ceiling's, coded `LIMIT_REACHED`, which names none: on a per-minute limit
the seconds left in that fixed minute, from 1 to 60, so a spent minute is waited out within the
default budget; on a daily bound, such as the organizations one user creates or the invitations
one organization sends, the seconds until the next day begins in UTC, up to 86400; on a monthly
allowance the seconds until the organization's next billing period begins; each rounded up so
it is at least 1, and neither waited for by a default budget; and on the bound on unknown share
tokens, 60 refused within a minute from one calling address, which never refuses a share token
resolved moments earlier, the seconds left in its minute.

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
`address`, the bound on one calling address, which on the Tile API a key sent without a session
token, the hosted embed's included, and a share token are held to, and on both APIs a
`studio-embedded` token naming nobody; `member` and `studio-embedded`, the bounds a
`studio-embedded` token naming a member is held to, its member's and its organization's; and,
on the Tile API, `share`, the bound every share link of one organization shares. A share link's
tiles and a `studio-embedded` token's requests are held to their own bounds alone and never
counted. The first a request is held to is checked first. A publicly cacheable tile carries neither field, and the API counts a request before it
answers it, so a refused request counts in its window. On the Data API a request counts once
toward the minute, and the month counts each root field answered without an error.

An SDK reads both fields of every answer into one policy per String member of
`RateLimit-Policy`, in the order it lists them, each with its name, quota and window and with the
remaining figure and reset of the `RateLimit` member of the same name, a figure the answer does
not state being none. A member that is not a String, or whose `q` is not a whole number of zero
or more, is left out, and so is a `RateLimit` member naming no listed policy, since its quota is
unknown; a parameter the client does not know is ignored; and a field that does not parse is
ignored whole, as RFC 9651 has a recipient do. The state is reported in two places: on every
error the API answered (§3), and to the `onResponse` hook a client may be given, which is told
of every attempt an answer came back to, with the operation, the surface, the status, the
attempt, 0 for the first, whether the answer is one the API kept for a key it had seen and gave
again, which `Idempotent-Replayed: true` says, the request id and the rate-limit state. A fault the hook raises never
changes what the call answers. A client delays no request on what the state says: an
organization's figures are its agreement's, which may raise, lower or remove them, and the API
is what holds them.

The Map Studio API sends neither field. Its limits are per operation and per caller: the
writes that route, an import and its preview, agent runs, collaboration signals, stream opens
and invitations are each limited per acting user and per organization, `postOrganization` per
acting user, the reads per organization and, before that, per acting user under a session token
and per calling address under a key with no session token or a share token, `postSession` per
secret key and per calling address, and `postOrganizationLookup`, which takes no credential, per
calling address. A calling address is one client address, an IPv6 address counted by its `/64`
prefix. Each answers a 429
with `Retry-After`, which a client backs off on as above. A ceiling a Map Studio write meets
answers a 429 as well, coded `LIMIT_REACHED` and naming no wait (§3), which a client never
repeats. The signed download URL the Data API's
`exportItinerary` returns is limited per calling address too, and per organization across the
URLs its keys minted, or per person across the URLs minted signed in to Mountaya's web
application; it is a URL rather than an operation, and a client following it backs off the same
way.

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
| 401 | `AuthenticationError` | no valid credential: a key missing, unknown or revoked, a key of a canceled organization, a session token invalid or expired, a call with no session token where one is required (every Data API call, the `management` and `studio-embedded` operations, any other publishable-key call to an organization requiring one), a call to a `studio-embedded` operation whose session token was minted for another surface, or a call to an operation declaring `x-acting-user: required` whose session token names no user, each answered before the request is validated |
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
written here. That is what lets a conformance runner in any language compare against this column
directly.

**An error carries the status, the envelope's own entries, and the classifying code.** `code`
is the first entry's; `errors` is every entry, each with the field path on a validation
failure. The path mixes strings with numeric array indices and the index stays a number.
An error also carries the response's `extensions.metadata` exactly as sent, and none where the
response carries none: it tells apart two answers that share a status and a code, a 409
refused by a lock, which names the member holding it at `holder.id`, and a 409 refused because
another write landed first, which names nothing. It carries the whole seconds its answer's
`Retry-After` named, where the answer sent one, whatever its status: what a caller schedules the
next call from when the client did not wait (§2), a `RateLimitError`'s spent limit, a 503 the
API knows the end of, and the second a key still in use may take among them, and none on a
ceiling's `RateLimitError`, which names no wait.

**Every error a call that sent an `Idempotency-Key` raises carries that key**, the caller's as
given or the one the client drew, whatever the error: a connection error, a failure of any
status, a body that broke off, and a configuration error raised between two attempts among
them. An answer that never came, a 5xx and a refusal do not say the write was not made, and
the key is what lets its caller send the same call again and have the write made once. An
error from a call that sent no key carries none.

**Every error the API answered names its request.** It carries the answer's `X-Request-Id`
exactly as sent, 32 lowercase hex characters the API recorded the request under and the one
thing a caller quotes to support, and none where the answer sent none; a failed stream open
carries it as a failed request does. It also carries the rate-limit state the answer's headers
describe (§2), and none where they describe none. A `ConnectionError` carries neither, since no
answer came, and a client never makes a request id up.

**Classification is structural, never by constructor identity.** A language whose runtime can
hold two copies of a module, or whose bundler renames identifiers, breaks an identity check
while leaving the value intact. An SDK declares each type's name as data and reads that name
off the value, and where a language offers a cheaper structural discriminator it uses that.
An SDK publishes the predicates that read it, one for every error of the family and one for an
error the API answered, so a caller never needs an identity check either; a value that declares
no name of the family is none of its errors, whatever status it carries.

`transport.errors.ladder` proves the mapping: one case per row an answer raises but the 409
coded `IDEMPOTENCY_ANSWER_UNAVAILABLE`, which `transport.idempotency.answer-unavailable` proves
with what it carries, and one for a request that never arrived, plus a 402 with no code, a 429 coded `LIMIT_REACHED` and the
statuses inside the 5xx range, so that an implementation answering with one class for everything
fails it. The two rows no request is behind are raised where their rule is proven, a
`ConfigurationError` by `transport.credentials` and a `SelectionError` by
`transport.data.selection`. `transport.errors.envelope` proves what an error carries and which
entry `code` reports, `transport.errors.request-id` where the request id reaches a caller,
`transport.errors.idempotency-key` which key an error carries, `transport.idempotency.key-in-use`
when a key in use is no longer asked about, and `transport.errors.structural` proves the
predicates.

## 4. Decoding

**A timestamp decodes to the language's instant type where the contract declares one, and
nowhere else.** A field the bundle types `format: date-time`, or the Data API types `DateTime`,
becomes an instant when its value is a full ISO-8601 timestamp carrying a zone; every other
string stays a string, so a name, a description or a customer-defined value that happens to be
a timestamp is not coerced, and nothing inside an object the contract leaves open is. The
declared fields are generated per operation and per stream event from the declaration the
generated types read, so a field's type and its decoded value cannot disagree. Within a
declared field the rule stays anchored: a date-only value, a duration, a timestamp with no
zone, a sentence that merely contains a timestamp, and a value that names no real instant, such
as the thirtieth of February, stay strings. That last one is left a string rather than refused,
since one field outside the calendar is no reason to fail the response it arrived in. A fraction
of a second runs to any number of digits: an instant keeps at least millisecond precision, and
the digits a language's instant cannot hold are dropped rather than rounded.

**Nothing else is coerced.** An id that looks like a number is a string; an enum is the wire's
own spelling.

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
such an operation that answers its rows one at a time and requests a page only as the rows
before it are read. Each request carries the caller's own arguments with `limit`, the page size,
50 by default and from 1 to 100, the ceiling the API sets on a page, and the cursor the walk has
reached: on the first request the caller's own `cursor` where its `query` holds one, so a walk
resumes where an earlier one stopped, and after it the `next_cursor` the latest page named. A
`limit` the caller wrote is replaced, and the rest of its `query`, its filters and its `sort`
included, is sent on every request, since a cursor is bound to the filters and the order it was
issued under and the API refuses one sent with others. A page may hold fewer rows than it was
asked for, and is followed by its cursor all the same, and so is a page that holds no row and
names a cursor: the API cuts a page before it leaves out what the caller may not see, so an
empty page can come before the rows that follow it, and only a null `next_cursor` ends a
listing. The walk stops at the first of three: a page whose `next_cursor` is null; a ceiling
on requests where the caller states one, at least 1, which leaves the rest of the listing unread
and raises nothing; and a `next_cursor` the walk has already sent, which it refuses to follow,
raising the base `ApiError`, since following it would read the listing again without end and
stopping there would answer part of a listing as if it were the whole. There is no ceiling by
default: a listing is read to its last page. A page size or a ceiling outside its range is a
`ConfigurationError` before any request. A caller's cancellation is honoured between pages: the
walk requests no further page and settles with the caller's own reason, never as a listing read
to its end. A walk reads by keyset, so a row whose sort key does not change is neither skipped
nor read twice, though a row a write moves across the cursor may be.

**An event stream is framed by the Server-Sent Events rules**, not by what the API happens to
write: a line ends at CRLF, LF or a lone CR, a record ends at an empty line, one byte-order
mark at the start is dropped, and the bytes decode as UTF-8 across reads, so a character split
between two reads arrives whole. An `id:` moves the resume position even in a record that
carries no `data:`, and a reconnect sends the position as `Last-Event-ID`. The position carries
over a record that names no `id:`, and the record's own id does not: a record without one
reports none. A record that names no `event:` reports none either, where those
rules would call it `message`: the API names every record it writes, and `message` is the name
of an event an agent run's stream sends, so an unnamed record is not read as one. §12 states
when a stream is over, when it is opened again, and which of the ids a stream names its reader
resumes from.

`transport.dates.reviver` proves the boundary cases, `transport.response.envelope` what a
method returns and the tag a resource carries, `transport.pagination.walk` the walk, and
`transport.events.framing` the framing. `transport.events.terminal` and
`transport.events.reconnect` prove what a reopen sends.

## 5. Field selection, and persisted queries

**A selection is built from the generated field tree, not from the result type.** The tree is
generated beside the operations and carries the SDL's own field order, so a field outside it
fails where the caller wrote it rather than as a server error. An absent selection sends the
generated full document unchanged.

**The full selection is derived by one rule, and its bytes are contract.** It is every field of
the operation's result type in the SDL's order, entering each object type it meets; a type
already on the path from the root is not entered again, and counting the result type as the
first level, none is entered beyond the eighth. The document is printed two spaces to a level
and one field to a line, the operation named after its field with the first letter upper-cased,
and it ends with a single newline. `model.json` carries the tree and the document for every
operation, so two SDKs send the same bytes and therefore the same persisted-query digest.

The result type narrows to exactly what was asked for. A language without that expressive power
says so under "Deliberate divergences" and returns the full type.

**Automatic persisted queries are an optimisation with one hard rule.** The digest is SHA-256
of the exact document bytes, hex-encoded in lowercase, because the server recomputes it from
the bytes it stores and compares strings. A substitute digest is not slower, it is wrong, so
an SDK in a language with no SHA-256 implementation sends the document and does not hand-roll
one. A server that answers "not implemented" opts that transport out for its lifetime, and an
answer that carries both that and a request to register the document reads as "not
implemented", since such a server refuses a registration too (`transport.data.apq-refusal`); a
rejected digest is dropped rather than remembered, since memoising a failure turns one bad
moment into a permanent opt-out. The Data API with the extension turned off says "not
implemented" as `GRAPHQL_VALIDATION_FAILED` with the message `no operation provided`, the
answer to a body that carries no document, so that entry reads as "not implemented" only on a
digest-only attempt and only with that message: on an attempt that carried its document, or
with any other message, it is an ordinary failure, and so is a parse failure.

`transport.data.selection` proves the document construction.

## 6. The session lifecycle

A session token accompanies a publishable key: a session token naming a member is what a
read of the key's own organization's drafts carries, and one naming nobody reads what the key
alone does; it is what the `management` operations, the `studio-embedded` operations and every
Data API request require, and it names the user an operation acts as (§1). Minting one
exchanges a **secret** key, so it happens on a server: an SDK never mints, it takes a callback
that calls the application's own endpoint, which mints for the user it has signed in. A mint
answers the token, its expiry and the `user_id` it was minted for, null where it names no user,
and a session source reports all three, so a client can refuse locally an operation that needs
a user. The application's endpoint mints for the surface the client is: a studio host's for
`studio-embedded` (§8). A token lives at most five minutes, and one minted moments earlier for
the same publishable key, surface and user may come back with less of that left, so the
schedule below reads the expiry the mint returns rather than assuming a full lifetime. An event
stream opened with a token ends when that token expires (§12), which is why the schedule
refreshes a token before its expiry rather than after: the stream is opened again with the next
one.

**Refresh happens BEFORE expiry, not after a 401.** Refreshing on 401 is the arrangement people
reach for first and it fails in the way that matters: the request that discovers the expiry is
the one the user is waiting on.

- The margin is **proportional and capped**: the token's remaining life less the smaller of the
  margin and half that life, so a short-lived token still gets headroom instead of a zero
  delay.
- A delay under the floor is **not armed**. That token arrived already spent, or the clock is
  far enough out of step to look that way, and a flat floor turns the case into a call to the
  application's mint endpoint every few seconds for as long as the skew lasts. Each consecutive
  spent token **doubles** the wait, up to the margin. A remaining life of zero or less is this
  case, not the next one.
- An expiry that **does not parse** reports no lifetime at all, and takes the flat margin. The
  token is usable and only its deadline is unknown, so reading it as spent would cost one page
  load and then re-mint a perfectly good token for the life of the process.
- The wait is held as an **absolute instant and walked down in hops** that re-read the wall
  clock. A machine that sleeps through its own timer refreshes on wake rather than on the
  schedule it slept through. A hop is not a mint: the cap bounds how long the engine goes
  without re-reading the clock, never how often it calls the application's mint endpoint,
  which is once per token.
- The engine is **observable, not a callback**: subscribe plus a snapshot read, so a binding in
  any framework reads it the same way. Nothing in it names a UI framework.

`transport.session.refresh` proves the schedule, and `transport.session.observable` that the
engine is read by subscribe and snapshot.

## 7. The geo layer

Every rule here is stated as data and pure functions. A rule buried in a widget is a rule the
next SDK reimplements from the pixels, which is how two languages come to disagree about a
number a user can read on both.

- **Distance is the great-circle distance** on a sphere of one declared radius, and every other
  distance in the layer is that function or a sum of it. An SDK does not reach for its
  ecosystem's geodesy library for this, because that library's radius and ellipsoid are not
  necessarily ours.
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
- **A longitude is wrapped by whole turns, and only where it has to be.** It is brought into [-180,
  180) where the wire needs one, a longitude already within [-180, 180] keeps the digits it is
  written with, and the way from one longitude to another is the signed short way round, the plain
  difference kept where it is exactly half a turn.
- **A corridor is measured in a local plane on the mean sphere.** The distance from a point to an
  itinerary is the shortest distance to any of its segments, each projected around the point (a
  degree of latitude the mean sphere's, a degree of longitude that times the cosine of the point's
  latitude) and kept in one piece the short way round the antimeridian. A vertex that names no place
  ends no segment: the segment runs from the vertex before it that names one to the next that does,
  as every walk of a line reads it. With no segment to measure to, the distance is infinite, so any
  corridor width refuses it.
- **An elevation series is cumulative distance against altitude**, and it is the input every
  other profile rule takes. It holds 500 samples at most unless its caller names another
  ceiling: a longer one is thinned by a uniform stride that keeps the first sample and the
  last, while the altitude range and the total distance stay the whole line's. Each slot between
  them keeps the sample nearest its position on the stride, and a slot standing halfway between
  two samples keeps the later one (a half rounds up).
- **Ascent and descent ignore a rise or fall under the noise threshold.** Without it a jittering
  track accumulates elevation it never climbed, and two SDKs with different thresholds report
  different totals for the same file.
- **A climb is opened and closed with hysteresis and categorized by one score.** It opens where the
  grade from the last sample at least 300 m back reaches 3 %, closes at its summit once that grade
  has stayed under 1 % for 500 m, is dropped under 500 m, and takes the category of its length in
  meters times its average grade in percent: Cat 4 from 8,000 to hors catégorie from 80,000, none
  under a 3 % grade.
- **A stretch's figures are differences of one scan.** Ascent and descent over a stretch are the
  cumulative readings of the whole series at its two ends, interpolated between samples, so the
  stretches of an itinerary sum to its totals and the noise threshold never restarts at a boundary.
- **Four unit preferences are independent**, being length, pace, slope and temperature, and
  **every formatter reads its own**. Temperature is never derived from length, so an imperial
  length beside a Celsius scale renders its temperatures in Celsius.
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
- **A duration splits into whole hours and minutes rounded to the nearest minute, and a
  remainder that rounds to sixty rolls into the hours**, so no surface shows sixty minutes. A
  half minute rounds up, a duration under thirty seconds splits into no hours and no minutes,
  and a missing, zero or negative duration is no duration at all.
- **A pace is a clock.** Decimal minutes read as m:ss rounded to whole seconds before the split, so
  a remainder never reads 60; m:ss with two-digit seconds or a bare number of minutes parses back;
  and a numeric input carries the clock as minutes plus seconds over 100, seconds past 59 carrying
  into the minutes.
- **A place with no description says two clauses at most about itself**: whether it is
  equipped, then one timing fact, the opening hours, else the cut-off where the caller can
  print one, else the planned stop. The services are repeated as badges beneath the line, so it
  names none of them, and a cut-off is an instant only the caller knows the zone to print in,
  so the caller supplies the formatter as it supplies the words.
- **Waypoints are placed by a forward sweep in the order they are listed.** Each takes the first of
  its passes at or after the one before it took, so a loop's start and finish stand at zero and at
  the total; a pass no waypoint claimed stands as a row of its own, and a place with no pass within
  60 m stands at its nearest approach within 2 km.
- **An analysis band stands under the points it colours.** Its vertex range is resolved on the walk
  the elevation series makes, a band of no length is dropped and touching bands of one value are
  merged.
- **An itinerary's summary folds stored metrics and states what is missing.** Each figure stays null
  until a segment states it, a duration some segments lack is marked partial, and a trail difficulty
  with no rank on its scale takes no place in the range.
- **An itinerary's committed pace is total distance over total duration**, in km/h, so it
  reproduces the duration the segments state rather than averaging each segment's own pace; a
  segment is left out unless its distance is a finite number of zero or more and its duration a
  finite number above zero, and no segment left is no pace (`geo.profile.committed-pace`).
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
  needs.
- **Number and date formatting go through the ecosystem's locale services**, not through string
  assembly. Assembled digits are Latin digits by construction, in a product that translates
  every word around them.
- **A position is printed for a reader latitude first, each coordinate with its hemisphere**,
  the opposite of the wire order. A longitude is read as an angle, so one a map counted past
  the antimeridian is stated as the meridian it names, and a hemisphere is chosen after
  rounding, so a value that prints as zero takes the positive one. It is exempt from the
  locale services above: its digits and its decimal point are the same in every language,
  since a locale's comma decimal mark beside the comma that parts two coordinates is ambiguous.
- **A label language is read from a language tag by its primary subtag**, compared whole and
  without regard to case against the languages `Locales` is keyed by, so `fr-CA` labels in
  French and `frr` does not, and a tag naming none of them, or no tag, labels in English. An
  underscore separates subtags as a hyphen does, which is how the API reads the
  `Accept-Language` header it answers in. A map given no label language takes its client's,
  the language the client sends as `Accept-Language`, before the environment's, so the labels
  on a map and the words the API answers in are one language.
- **A label is relabelled where it reads a name, and left alone where it cannot be without changing
  what it says.** A read of a name field reads the language's name with the default name as its
  fallback and the rest of the label stays; a label that would then say one name twice, or drop
  text, keeps the style's own language.
- **Words resolve in three layers**, innermost first: the base translation for the language, one
  the host handed over ahead of one the bundle carries and English where neither stands; the bundle's partial layer for it; the consumer's override, keyed
  by section for the selected language or by language, and refused where it names a language and a
  section together. A word replaces, two sections merge, and a word written null is left out.
- **A catalogue entry is named in the reader's language**, read by its primary subtag as a label
  language is, else in English, else by its slug, and an empty name falls through as a missing one.
- **A search query matches a title without regard to case or accents, and every emphasized run
  is a run of the title as written**, so a fold that changes a string's length never moves the
  emphasis. A sharp s reads as the two letters it stands for, and a Latin letter written with a
  stroke (d, h, l, o and t, small or capital) as the letter under the stroke, in the title and
  in the query. A run is made of code points with their combining marks, never of extended
  grapheme clusters: it takes a sharp s whole, and it may end inside an emoji sequence, between
  the two regional indicators of a flag or inside an Indic conjunct. A mark that is no accent
  (an Arabic vowel, a Hebrew point) is kept.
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
  no position. A filter shows a fixed set of sections in render order.
- **Ground resolution is Web Mercator's on 512-pixel tiles**: one pixel spans
  `40075016.686 × cos(latitude) / (512 × 2^zoom)` meters, on the projection's own sphere rather
  than the distance radius above, and every conversion between screen pixels and ground distance
  goes through that one function. A box grown by a screen padding grows by it: a pixel of
  longitude is the same span of degrees at every latitude, and a pixel of latitude is that span
  times the cosine of the centre latitude.
- **A pan lock is written within one world, and never exactly a turn wide.** A lock narrower
  than a turn keeps its width: its west edge is brought within [-180, 180] by whole turns and
  its east edge follows, past 180 where the lock crosses the antimeridian. A lock a turn or
  more wide is the whole world, written `180 - 1e-10` degrees either side of its centre: a
  renderer that wraps both edges into one world before it measures a lock finds the edges of
  one exactly a turn wide on the same meridian, and measures no width.
  A lock that encloses no area is refused before it reaches the renderer: one whose west and
  east edges are a whole number of turns apart, one whose south and north edges are one
  parallel, and one with an edge at no finite coordinate. A renderer divides the canvas by a
  lock's width and height, and fails on one that measures nothing in words that name nothing
  the caller wrote.
- **A map locks to the boundary that holds its center.** Of an organization's boundaries, in the
  order it lists them, the first that contains the center is the lock, else the first, and none
  is no lock. Containment reads the center's longitude and the box's edges as angles, so a box
  across the antimeridian holds a center written on either side, and a center on an edge is
  inside (`geo.boundaries.select`).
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
- **A waypoint's sprite id is a pure function of icon and colour**, so the same waypoint always
  resolves to the same image and two surfaces cannot disagree about it.
- **An icon's markup is read, never rendered.** A glyph is read into shapes in document order,
  each keeping the allowed attributes, a `fill` only as `currentColor` or `none`, and the
  transform of every group around it, outermost first. Every other element is dropped with all
  it holds, a shape holds nothing, a comment or CDATA section is white space, and markup that is
  not well formed is read tag by tag, so a provider built from a source its author does not
  control can neither execute nor fetch (`geo.icons.glyph-parse`).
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
the member for the editor or nobody for a viewer, and refuses any other with a configuration
error before it sends a request, since the API would answer every `studio-embedded` operation
with a 401 that names no rule. It refuses a publishable key given no session token the same way:
what a key alone asks is counted as the customer's own clients' requests are, so a studio host has
no bare-key map. The key alone is judged by the credential's shape, before any token is read: a
key given a session token in any form passes, a session whose first token is still on its way
included, and a request waits for that token as it would anywhere. A host reads a token in this
one place: the token is `sess_`, then its payload as unpadded base64url JSON, a `.` and its
signature, and the payload's `surface` member names the surface. A payload naming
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
  session minted for any surface or none (one naming nobody, as `require_session_token` asks of an
  anonymous visitor, reads what the key alone does), and grants the read-only capabilities alone,
  `embedding` and `share` where it states none, refusing `editor` or `authenticated` beside the
  declaration with a configuration error. The declaration lifts the host's check and nothing
  else: the API records a request by the session it carries and the origin it comes from, and a
  `studio-embedded` operation still refuses any other session.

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
names no instant, the empty string among them, is read as none pinned. The tiles a server
stamps with an instant and the light a hillshade is drawn under show that same moment to the
millisecond: a pinned instant as it is, or the start of the clock's minute when none is pinned,
and nothing under a clock that reads no instant with none pinned. The base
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
- **The law stops at the generated boundary.** Generated names are the contract's, reproduced
  without a rename table, in every language at once. A defect in one is fixed in the
  description.

## 10. Conformance

An SDK's conformance suite loads `registry.yaml`, and for each entry loads the named fixture
and runs its cases against that SDK's own implementation.

- **Every entry needs a test, or a scope the SDK's own gate accepts.** An entry with neither
  fails the SDK's own gate, the half of the coverage pair that cannot live in this repository,
  because this repository cannot see an SDK's tree.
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
- **A number JSON cannot carry is written `{ "$number": "NaN" }`, `{ "$number": "Infinity" }`
  or `{ "$number": "-Infinity" }`**, in an input or an expectation. A harness decodes it before
  it runs or compares a case, a number that is not finite agrees with itself alone under any
  tolerance, and `check:sdk` refuses any other value under `$number`.
- **A case whose `expect` is a refusal names the class**, not the message. Messages are written
  for a reader and are the SDK's to localise; the class is the contract, spelled as §3 spells
  it and without whatever prefix the ecosystem puts on its exported symbols.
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

**An open stream is kept open by comments.** The server writes a comment, a line beginning with
a colon, every 15 seconds on an open stream, on an agent run's once its replay is written,
whatever else the stream carries. A comment dispatches nothing: it is not an event, it carries
no `id:` and no `data:`, and it moves no position, which `transport.events.framing` holds.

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

**A stream ends with the credential it was opened with.** An open stream is authorized once, by
the session token and the key it was opened with, so the API ends it when the token expires or
the key is revoked: it writes a `reconnect` event, whose data names the reason,
`credential-expired` or `credential-revoked`, and which carries no `id:`, and it closes. That
is no failure of the stream and no end of a run. The reader opens the stream again at once,
with the session token the client holds then and the last event id, and the open resets the
count of opens without progress as progress does. A close that comes at or after the expiry of
the token the stream was opened with, where the client knows it, is read the same way, since
the last record before a close can be lost on its way; a close before it is read as any other.
A stream the API cannot keep delivering, its reader having fallen behind or its subscription
having been lost, ends with a `reconnect` event too, whose reason is `interrupted`, and is
opened again at once in the same way, with the session token the client holds and the last
event id. A session token a source reports on its way is waited for before an open, as it is
before a request (§1), and the schedule of §6 refreshes a token before its expiry, so the
reopen carries the next token rather than the spent one. A 401 on that reopen ends the stream,
as every 4xx but a 429 does: the credential is gone, and opening again repeats the answer.

**A failed open is an error of the ladder**: the class the same answer raises on a request,
carrying the response's entries, its code and its request id. A 402 naming `PAYMENT_REQUIRED`
is a `BillingError` on a stream as it is on a request, and an open whose connection drops
before any answer is a `ConnectionError`.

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

**A reopen that follows an open without progress waits**, a uniform draw from zero to a
ceiling that doubles per consecutive open without progress: the full jitter of §2, for the
reason given there. Where that open was a 429 or a 503 naming its wait in `Retry-After`, the
reopen waits that instead, with the draw of §2 above it, on either stream: an open sooner meets
the same answer. An agent run's ceiling starts at 500 ms and stops growing at 8 s, and after
six reopens in a row without progress the reader stops, because someone is waiting in front of
a run: it reports the failure its last open failed with, and none where that open closed. An
open answered 503 is not one of the six: it neither adds to that count nor clears it, though
the ceiling still doubles with it. The opens so answered are bounded by time instead, two
minutes from the first 503 since the last progress, an open that failed otherwise in between
neither restarting that time nor counting toward it, and past it the reader stops and reports
that 503: a failover of the store behind the stream can outlast six reopens, and the run goes
on being published while it lasts. A collaboration feed's ceiling starts at 500 ms and stops
growing at 15 s, and its reader never stops on its own, a 503 included. **An open that made
progress resets the count, and the two minutes, and is followed at once.** Progress is more
than one frame on an agent run's stream, since a stream that says one thing and hangs up says
it on every try. On a collaboration feed it is any frame past those every open begins with: the
roster and lock snapshots and, on an editor stream, the `presence.join` of the reader's own
member, which the API sends as that member's first stream opens and which reaches that stream
too. A feed that delivers those and drops is an open without progress, and waits.

`transport.events.terminal`, `transport.events.open-errors`, `transport.events.reconnect` and
`transport.events.stall` prove this section, and `transport.errors.request-id` what a failed
open carries.

## 13. Conditional writes

A write can be made on the condition that the resource is still the one its caller read, so that
two people editing one itinerary, or one person in two tabs, do not each overwrite the other
without knowing it.

**A tag is read, never made.** A resource a write can be conditional on carries its tag as its
`etag` (§4), opaque and strong, and every write that can be conditional declares `If-Match`: the
writes to an itinerary and to everything under it, to a zone, to a collection and to what it
holds, to an organization and to its settings, to a publishable key and to an AI provider
configuration. A call names the tag it was read under as its own `ifMatch`, the `etag` of the
resource exactly as the API wrote it, or `*` for a resource that exists at all, and the client
sends it as `If-Match` exactly as given, on every attempt of the call. The client never writes a
tag the caller did not name, whatever tag it has seen: a write without one replaces what is
there, which is what a caller who named none asked for. A tag no header can carry, an empty one
or one holding a control character or a character outside Latin-1, is refused before any
request; anything else the caller names is the API's to judge, and a list of tags or one it
cannot read is a 400.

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

**The engine is each SDK's, and a renderer draws what the rules produce.** What follows a route
is an engine an SDK builds over its own ecosystem, and its location source, its route source and
its clock are that SDK's. What is contract is every number and every word the engine reports, and
the decisions they rest on: the steps it follows, the progress it reads, when the traveller is off
the route, the status it is in and which route request it acts on. A renderer draws the state
these rules produce and decides none of it, so a map widget and a host's own screen show one
navigation.

**A route's steps are read into one vocabulary, REST's.** The Data API writes a step as
`DirectionsStep`, with camelCase fields and a SCREAMING_SNAKE maneuver, and REST writes it as
`ItineraryDirectionsStep`, with snake_case fields and a kebab-case one. Every rule below reads one
spelling, and an adapter at each surface's edge writes it. The spelling is REST's because the
contract already makes it the canonical one: a REST member is its SDL member lowercased with each
underscore turned into a hyphen, with no exception (`check:surfaces` holds it), so the Data API's
adapter is that one transform and nothing a reader has to learn, and the itinerary a traveller
saves and follows again is a REST resource. A step is the inclusive range of vertices it covers,
its maneuver, the way's name or none, its distance, its duration and its roundabout exit or none.
A value its own surface does not spell reads as `unknown`, the member `ManeuverType` keeps for a
maneuver outside the set, so a maneuver the API adds is said as one this build knows rather than
dropping the step; the other surface's spelling is no exception, since each adapter reads the
surface it sits on. An empty name and the `-` the API writes for an unnamed way are no name
(`geo.navigation.steps`).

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
form (`geo.navigation.stepless-route`).

**An instruction is a copy key and its arguments, never a sentence.** A rule that answered words
would answer them in one language, or carry every language's grammar; a key leaves the words to
an SDK's strings, and a language puts the way's name where its own grammar does. Each maneuver has
two keys: its member, which takes the way's name, and the member followed by `Plain`, said where
no way is named. A roundabout entered or left with an exit greater than 0 is said with a shared
pair instead, `roundaboutExit` with the exit and the name and `roundaboutExitPlain` with the exit
alone, since the exit is what a traveller needs there; an exit on any other maneuver says nothing.
These are the keys an SDK's strings already hold, so those strings resolve them as they are
(`geo.navigation.instruction-keys`).

**Progress is read from the traveller's foot on the route, and never moves back.** Each segment
of the route is placed around the traveller's position in the local plane on the mean sphere, as
a corridor is measured (§7), and the position is projected onto it, clamped to its ends. Only a
segment that ends at or past the last progress is considered, so the return leg of an
out-and-back is not mistaken for the way out and a loop's start stays its start until the
traveller has come round. Of those, the nearest foot wins, and among feet equally near the one on
the earliest segment, so a traveller standing on a maneuver's vertex is told that maneuver rather
than the one after it. A foot stands along the route at the great-circle length to it, and a foot
behind the last progress stands at the last progress, so a position that wobbles back does not
wind the distance up again. The step a traveller is in is the one whose range holds the foot's
segment, and the next maneuver is the step after it.

**Distance is measured, and time is the steps' own.** The distance to the next maneuver is the
measured length to the end of the current step, and to the arrival the measured length to the end
of the route. A step's own `distance` is the API's figure for it and is never read, so the two
remainders are lengths of one line and the second is never shorter than the first. The time is
the steps' durations, which the API derives from the terrain each step crosses and which no speed
times a distance reproduces: the current step's duration prorated by the share of its measured
length still ahead, then, to the arrival, every later step's whole duration, and none where a step
states none (`geo.navigation.progress`).

**Off route is one distance past one threshold.** A traveller is off route where their distance to
the route, as a corridor is measured (`geo.corridor.meters-to-route`), is greater than 50 m, and on
route at 50 m and within it. Fifty meters is about twice the error a phone's position routinely
carries under trees or between valley walls: far enough that the noise of an ordinary position
never reroutes a traveller, and near enough that a walker who takes a wrong fork at a right angle
is told within a minute. It is one number for every activity and every SDK, never a setting, so
two apps following one route agree on where a traveller left it, and a position's reported
accuracy, speed and heading are not read, so one position is judged the same wherever it is
judged. A route of one vertex has no segment to be near, so a traveller is off it everywhere
(`geo.navigation.off-route`).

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

`geo.navigation.steps`, `geo.navigation.stepless-route`, `geo.navigation.instruction-keys`,
`geo.navigation.progress`, `geo.navigation.off-route`, `geo.navigation.status` and
`geo.navigation.route-request` prove this section.
