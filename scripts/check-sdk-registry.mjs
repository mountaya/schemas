// Fails when the capability registry and the conformance fixtures disagree.
//
// `sdk/registry.yaml` is the language-neutral statement of what every Mountaya SDK must do
// that OpenAPI cannot express: the retry schedule, the session-refresh timing, the error
// ladder, the geodesy, the unit vocabulary, the studio's closed sets. `sdk/fixtures/**.json`
// is the proof: golden inputs and their exact outputs, so parity between two SDKs is checked
// against JSON rather than by calling into whichever one was written first.
//
// The registry is hand-maintained, which is the cost this arrangement pays. This gate is what
// buys it back. It runs in BOTH directions, because each direction catches a different way the
// pair goes wrong:
//
//   - A fixture no entry names is a rule that is proven and never claimed. Nobody implements
//     it, because nothing tells a port author it exists.
//   - An entry naming a fixture that is not on disk is a rule that is claimed and never
//     proven. Every SDK reports conformance against a file that was renamed under it.
//
// The second half of the pair lives in each SDK repository and asks the opposite question:
// whether every registry entry has a conformance test, and whether the SDK's public API declares
// every name of its own column of an entry's `published`. Neither gate can be written where the
// other one lives: this repository cannot see an SDK's tests or its API, and an SDK cannot see
// whether a fixture here is orphaned. This half holds each `published` column to its SDK's form,
// and holds each conformance report to the column it verified, since a report is the one place
// this repository can read what an SDK declares. A report also names the model it was run against,
// `modelDigest`, and one written against the current registry is held to the digest of the files
// on disk, since its ticks are earned against the surface those files describe and no other.
//
// What is NOT checked is the VALUES. A fixture's expected outputs are the contract; this gate
// has no way to second-guess them and no business trying. What it checks is that the two
// documents describe the same set of capabilities.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";
import { isSpelledFor, SCOPED, SDK_COLUMNS, SDKS } from "./lib/sdk-columns.mjs";
import { modelDigest } from "./lib/sdk-model-digest.mjs";

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

const SDK = "sdk";
const FIXTURES = join(SDK, "fixtures");
const REPORTS = join(SDK, "reports");
const LAYERS = new Set(["geo", "map", "studio", "transport"]);
// The layers every SDK carries. The studio is TypeScript's alone (SPEC.md §8), so no other SDK
// declares a name for one of its entries.
const PUBLISHED_LAYERS = new Set(["geo", "map", "transport"]);
const TOLERANCE_KINDS = new Set(["absolute", "angular", "relative"]);
const NON_FINITE_SPELLINGS = new Set(["-Infinity", "Infinity", "NaN"]);

// The version of the registry's content, which an SDK's conformance report is keyed on. It
// moves when a capability is removed or a fixture's expected values change, and PARITY.md then
// reads a report written against the previous one as no report at all rather than as ticks
// earned against cases that are no longer the contract. Held here as well as in the registry so
// that moving it is a decision made in two places rather than a number nudged in one.
//
// 2: `transport.quotas` removed; the credentials, pagination, retry, timeout, error, envelope
// and reconnect fixtures rewritten for the session-named user, cursors, `Idempotency-Key`,
// `If-Match`, request ids and rate-limit fields; studio entitlements in kebab case.
// 3: the pagination walk follows an empty page that names a cursor, and
// `transport.idempotency.answer-too-large` is `transport.idempotency.answer-unavailable`.
// 4: the studio's own capability `embed` is `embedding`, spelled as the usage surface it
// stands for.
// 5: `studio.entitlements` expects `publish`, the entitlement a studio offers publishing, the
// draft download and the ways into an embed by.
// 6: `transport.data.apq-refusal` reads the Data API's own answer with the extension off,
// GRAPHQL_VALIDATION_FAILED with `no operation provided`, as the declined protocol, and a parse
// failure as an ordinary one.
// 7: a ceiling is a 429 coded LIMIT_REACHED naming no wait: `transport.errors.ladder` classifies
// it as a `RateLimitError` in place of the 402 it was, `transport.retry.eligibility` never repeats
// it, and `studio.tool-errors.thrown` reads it as `limit-reached` in place of the 402 and the 403.
// 8: the slit of a full-turn sensor has a width: `studio.zones.geometry` expects a ring whose two
// radial edges stand two clearances apart at the inner radius, each circle in nine positions at
// least, in place of the ring that ran in and out along one radius.
// 9: `geo.layers.order` ranks the `itinerary_restrictions` source layer, and
// `geo.data.segment-groups` expects a collapsed group to carry its members' road access ranges,
// null where no member states them.
// 10: `geo.format.locale-services` expects a number and a long date in Nepali (`ne-NP`), strings
// the locale data of every platform writes alike, in place of Bengali digits and an Egyptian
// Arabic date, which some platforms' data write otherwise; `transport.events.reconnect` adds the
// cases of a 429 and a 503 naming their wait, 0 seconds included, of an agent run's opens answered
// 503 held to two minutes, which progress and a `reconnect` restart, and of an editor stream's own
// `presence.join`; and `transport.errors.structural` adds a `WebhookSignatureError`.
// 11: `geo.icons.glyph-parse` keeps a shape's own stroke, cap, join and miter limit and states the
// lists of shapes and attributes it keeps, with the cases of a name written twice, white space
// around `=` and a tag with a namespace prefix; `geo.icons.resolution` resolves an activity's
// marker and a restricted stretch's kind; and `geo.layers.data-geojson` adds the cases of a place,
// a POI and a matrix location naming no place, a chosen index naming no candidate, a seventh
// isochrone band, a grid of one solved pair and a metric the drawing does not know.
// 12: the contract states what the SDKs answered where it was silent. `transport.credentials` sends
// `Accept-Language: *` where a client names no language, refuses a header outside printable ASCII,
// as `transport.idempotency.key` and `transport.conditional.if-match` do, and refuses a write under
// a share token that asks for cookies; `transport.errors.envelope` names each error's next step and
// `transport.errors.retry-after` rounds an HTTP date up; `transport.events.terminal` says what a
// reader is handed and `transport.events.reconnect` what counts toward progress and whose join is
// the reader's own; `transport.errors.structural` reads a value of another type;
// `transport.response.envelope`, `transport.errors.ladder`, `transport.webhooks.verify-signature`,
// `transport.session.observable`, `transport.session.refresh`, `transport.errors.idempotency-key`
// and `transport.data.apq-refusal` add cases. The geo tables declare their constants
// (`geo.profile.unit-formatting`, whose cases name their `measure`, `geo.format.locale-services`,
// whose name a `dateLength`, `geo.timezone.viewport`, `geo.layers.order`,
// `geo.camera.zoom-altitude`, whose cinematic eye height is 260, and `geo.layers.data-geojson`),
// and `geo.profile.info-bands`, `geo.search.query`, `geo.i18n.bundle-resolution`,
// `geo.style.label-relabel`, `geo.data.itinerary-waypoints`, `geo.profile.waypoint-card`,
// `geo.style.theme-tokens`, `geo.i18n.counted-words`, `geo.layers.selection-outcome`,
// `geo.controls.geolocate-state`, `geo.search.section-order`, `geo.search.live-round`,
// `geo.search.pick`, `geo.search.typing-pause`, `geo.profile.segment-rows`,
// `geo.profile.waypoint-rows`, `geo.format.altitude-range`, `geo.profile.waypoint-property-value`,
// `geo.profile.amenity-filter`, `map.engine.patch`, `map.slots.latest-request`, `map.layers.keys`,
// `map.layers.manifest`, `map.search.result-highlight`, `map.events.access-refused` and
// `map.events.access-standing` add cases.
// 13: the contract states what the SDKs answered where it was silent, and settles where they
// differed. `transport.dates.reviver` has a field declared a timestamp that holds none fail the
// decode (`decodes`); `transport.timeout.budget` refuses a budget of zero or less;
// `transport.session.refresh` waits a failed mint as it waits a spent token (`mints`, `waitsMs`)
// and keeps the token a failed refresh leaves; `map.style.attribution` compares its credits as a
// set; and `map.events.access-refused` plays a Tile API at a path of the page's own origin on the
// origin it names (`pageOrigin`), and adds cases. `geo.navigation.itinerary-route`,
// `transport.request.form-parts` and `map.profile.table-rows` are new,
// `geo.navigation.instruction-keys` declares the keys `waypoint` and `waypointPlain`, and
// `geo.boundaries.select`, `geo.camera.bounds-of`, `geo.camera.fit`, `geo.camera.itinerary-route`,
// `geo.camera.max-bounds-refusal`, `geo.camera.normalize-bounding-box`, `geo.camera.pixel-padding`,
// `geo.camera.route-geometry`, `geo.camera.zoom-bounds`, `geo.corridor.distance-to-segment`,
// `geo.corridor.meters-to-route`, `geo.data.itinerary-cache`, `geo.data.itinerary-resource`,
// `geo.data.itinerary-waypoints`, `geo.data.road-access-kinds`, `geo.data.road-access-stretches`,
// `geo.format.altitude-range`, `geo.format.lnglat`, `geo.format.locale-services`,
// `geo.geodesy.haversine`, `geo.i18n.bundle-resolution`, `geo.i18n.counted-words`,
// `geo.i18n.localized-name`, `geo.icons.resolution`, `geo.layers.matrix-width`,
// `geo.layers.poi-category`, `geo.layers.poi-rows`, `geo.layers.selection-outcome`,
// `geo.navigation.engine-walk`, `geo.navigation.instruction-keys`, `geo.navigation.off-route`,
// `geo.navigation.progress`, `geo.navigation.prompts`, `geo.navigation.stepless-route`,
// `geo.navigation.steps`, `geo.profile.amenity-filter`, `geo.profile.characteristics`,
// `geo.profile.distance-ticks`, `geo.profile.elevation-series`, `geo.profile.info-bands`,
// `geo.profile.resolve-waypoints`, `geo.profile.slope-ramp`, `geo.profile.totals`,
// `geo.profile.unit-formatting`, `geo.profile.waypoint-summary`, `geo.profile.web-address`,
// `geo.search.live-round`, `geo.search.rows`, `geo.style.itinerary-stroke`,
// `geo.style.label-language`, `geo.style.map-paint`, `geo.style.segment-colors`,
// `geo.units.preference-choices`, `map.analysis.slots`, `map.basemap.replay`, `map.camera.locate`,
// `map.edit.snap`, `map.engine.patch`, `map.events.access-standing`, `map.icons.marker-sprite`,
// `map.query.feature-shape`, `map.query.layers`, `transport.base-urls`,
// `transport.browser.cookie-mode`, `transport.credentials`, `transport.data.apq-refusal`,
// `transport.data.selection`, `transport.errors.retry-after`, `transport.events.framing`,
// `transport.ratelimit.parse`, `transport.response.envelope`, `transport.retry.backoff` and
// `transport.webhooks.verify-signature` add cases.
// 14: a layers picker lists the map studio's sections in its order, the terrains as cards, the
// enrichments as switches without the points of interest, the classic overlays one category at a
// time and the time where the host offers it, so every case of `geo.layers.picker-rows` moves and
// one presses the hillshade where it pressed the points of interest; and time moves from the
// studio to the geo layer. `studio.map.overlay-instant` is removed, its cases moved to
// `geo.layers.overlay-instant`, and `geo.layers.selection-instant`, `geo.layers.tile-timestamp`,
// `geo.layers.time-window`, `geo.layers.time-slider`, `geo.layers.time-readout` and
// `map.overlays.instant` are new; `geo.i18n.counted-words` adds cases.
// 15: `geo.format.locale-services` writes a time of day, and a date with a time of day, as well as
// a date: a case names `dateLength`, `timeLength`, short or medium, or both, and ten cases are new,
// a time on a 24-hour and on a 12-hour clock, in Devanagari digits, on the wall clock of the zone
// named and at the medium length, a date with a time in four, and nothing in a zone the zone data
// lacks; its published names are `formatDateTime`, `DateLength` and `TimeLength` in Dart, Swift and
// Kotlin.
// 16: the fixtures settle what the SDKs answered alike where a fixture left it open.
// `transport.browser.secret-key` writes its refusals as every other fixture does, `refused`, the
// class or null; `transport.data.selection` writes its field tree as arrays, as `sdk/model.json`
// writes every tree, and names its `operation` and `inputType`; `geo.camera.itinerary-route` writes
// its segments as REST answers them, `geojson` a bare LineString or a GeometryCollection;
// `geo.profile.pace-clock` and `geo.longitude.wrap` name each case's `operation` and
// `geo.camera.route-geometry` its `measure`; `geo.camera.zoom-bounds` spells its Web Mercator limit
// `webMercatorMaxLatitude` and drops the four constants no case read, as `geo.camera.zoom-altitude`
// drops `cinematicEyeHeightMeters` and `geo.profile.totals` `minRangeSpanMeters`;
// `geo.terrain.slope-aspect` writes `metersPerDegreeMeanSphere` with the digits
// `geo.corridor.meters-to-route` writes; and `geo.layers.order` writes `poiSourceLayers` as an
// array. No rule answers otherwise.
// 17: a map matches the hosted embed. `geo.profile.unit-formatting` writes a `humidity` and a
// `snowfall`, declares the centimeter and inch patterns and `centimetersPerInch`, and publishes
// `formatHumidity` and `formatSnowfall`; `geo.i18n.counted-words` hands a template its values by
// name; and `geo.organization.watermark`, `geo.terrain.aspect-cardinal`,
// `geo.terrain.elevation-decode`, `geo.terrain.elevation-sample`, `geo.readout.rows`,
// `geo.panels.layout`, `map.organization.read` and `map.readout.open` are new.
// 18: two capabilities are removed, so a map's controls, units, language and base map are its
// host's and the SDK's fixed defaults alone, and its watermark is the one thing a map reads from its
// organization.
// 19: `transport.errors.envelope` types every code by one open vocabulary and asks every entry
// through `hasCode`, with three cases, and publishes the type and `hasCode`; the Swift column names
// `formatAltitudeRange(min:max:units:)` and `scopeOf(_:stating:)`, whose two arguments play
// different roles.
// 20: `transport.errors.envelope` expects the `nextStep` of a refused mint to name its limit per
// client IP address, and `transport.ratelimit.parse` calls `address` the bound on one client IP
// address.
// 21: `transport.errors.envelope` expects a spent monthly allowance to renew when the next calendar
// month begins, its `Retry-After`, `retryAfter`, `resetSeconds` and `nextStep` counting to the 1st
// in a `month` window of 31 days; `geo.format.locale-services` sets a French date in French
// typography, `1er` for the first of a month beside its month and a no-break space for every space,
// names the instant a case writes as `instant`, and publishes `formatDate` in TypeScript in place
// of `dateTimeFormat`; and `transport.client-header` is new.
const REGISTRY_VERSION = 21;

const registry = load(readFileSync(join(SDK, "registry.yaml"), "utf8"));

check(
  registry?.version === REGISTRY_VERSION,
  `sdk/registry.yaml: \`version\` is ${registry?.version}, where this gate expects ${REGISTRY_VERSION}. ` +
    `Move both together, and only when a capability is removed or a fixture's expected values change.`,
);
check(
  Array.isArray(registry?.capabilities) && registry.capabilities.length > 0,
  "sdk/registry.yaml: `capabilities` must be a non-empty list. An empty registry satisfies " +
    "every rule below at once, which is exactly the failure a coverage gate is for.",
);

const capabilities = Array.isArray(registry?.capabilities) ? registry.capabilities : [];

// --- 1. every entry is well formed -----------------------------------------
//
// Each field is load-bearing somewhere: `id` keys an SDK's conformance report, `layer` decides
// which package of that SDK owns it, `api` decides whether a consumer can see it, `rule` is
// what a port author reads before writing anything, and `published` is the names each SDK
// declares it under. A missing one is not a formatting problem, it is a capability nobody can
// act on.
const ids = new Set();
for (const [index, entry] of capabilities.entries()) {
  const at = `sdk/registry.yaml: capability #${index + 1}`;

  check(
    typeof entry?.id === "string" && /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(entry.id),
    `${at}: \`id\` must be a lowercase dotted identifier. It is the key an SDK's conformance ` +
      `report is written against, so it is never renamed once published.`,
  );
  check(!ids.has(entry?.id), `${at}: \`${entry?.id}\` is declared twice.`);
  ids.add(entry?.id);

  check(
    LAYERS.has(entry?.layer),
    `${at} (${entry?.id}): \`layer\` must be one of ${[...LAYERS].join(", ")}. The layer is ` +
      `what decides which package of an SDK owns the rule, and every SDK draws the same layers.`,
  );
  check(
    typeof entry?.api === "boolean",
    `${at} (${entry?.id}): \`api\` must say whether this is a surface a consumer calls or ` +
      `behaviour they only observe. The two are shipped differently in every language.`,
  );
  check(
    typeof entry?.rule === "string" && entry.rule.trim().length > 20,
    `${at} (${entry?.id}): \`rule\` must state the capability in one sentence. A rule that ` +
      `needs two sentences is two capabilities.`,
  );
  // One sentence: a full stop, a question or an exclamation followed by more text ends one. A
  // code span is read as a word, since a member or a value inside one may hold a full stop.
  check(
    typeof entry?.rule !== "string" ||
      !/[.!?]\s+\S/.test(entry.rule.replace(/`[^`]*`/g, "code").trim()),
    `${at} (${entry?.id}): \`rule\` holds more than one sentence. Join them into one claim, or ` +
      `split the entry into two capabilities, each with its fixture.`,
  );
  check(
    typeof entry?.fixture === "string" && entry.fixture.endsWith(".json"),
    `${at} (${entry?.id}): \`fixture\` must name a file under sdk/fixtures/. A capability with ` +
      `no fixture is one the next SDK reimplements from prose, which is what this tree ends.`,
  );

  // `published` is owed exactly where a consumer calls something every SDK carries: a public
  // entry of the transport, geo or map layer. A fixture proves what a rule answers and never what
  // it is called, so a public entry without the columns lets each SDK name the rule its own way,
  // and a column on an internal or a studio entry holds an SDK to a name nothing calls. Each SDK
  // has a column of its own, written as its API record prints a name, because every difference
  // between two languages' names (a prefix, an argument label, an error's kind, the renderer's
  // class) is then decided here, once, rather than by code in each SDK's gate.
  if (entry?.api === true && PUBLISHED_LAYERS.has(entry?.layer)) {
    const published = entry?.published;
    const columns =
      published !== null && typeof published === "object" && !Array.isArray(published)
        ? published
        : undefined;
    const keys = Object.keys(columns ?? {});
    const exactlyTheFour =
      columns !== undefined &&
      keys.length === SDKS.length &&
      SDKS.every((sdk) => keys.includes(sdk));
    check(
      exactlyTheFour,
      `${at} (${entry?.id}): \`published\` must map exactly ` +
        `${SDKS.map((sdk) => `\`${sdk}\``).join(", ")} to that SDK's names for this capability, ` +
        `or to \`${SCOPED}\` where it scopes it. Without a column every SDK passes the fixture ` +
        `under a name of its own choosing, and a consumer moving between languages looks for the ` +
        `rule under a name one of them never published.`,
    );

    // Each column is `scoped` or that SDK's names, each one its API record can print and listed
    // once. A name is compared exactly, so two spellings of one name are two names, and a
    // spelling its record cannot print is one no gate of that SDK will ever find.
    for (const column of SDK_COLUMNS) {
      if (columns === undefined || !Object.hasOwn(columns, column.sdk)) continue;
      const value = columns[column.sdk];
      if (value === SCOPED) continue;
      check(
        Array.isArray(value) && value.length > 0,
        `${at} (${entry?.id}): \`published.${column.sdk}\` holds ${JSON.stringify(value)}, ` +
          `where it holds \`${SCOPED}\` or a non-empty list of ${column.title}'s names. A ` +
          `column naming nothing is a capability ${column.title} publishes under no name, ` +
          `which is a scope written without the word.`,
      );
      const named = new Set();
      for (const name of Array.isArray(value) ? value : []) {
        check(
          isSpelledFor(column, name),
          `${at} (${entry?.id}): \`published.${column.sdk}\` holds ${JSON.stringify(name)}, ` +
            `which is not ${column.form}. ${column.title}'s gate compares each name with its API ` +
            `record exactly, so a name in another form is one it never finds.`,
        );
        check(
          !named.has(name),
          `${at} (${entry?.id}): \`published.${column.sdk}\` lists \`${name}\` twice.`,
        );
        named.add(name);
      }
    }
  } else {
    check(
      entry?.published === undefined,
      `${at} (${entry?.id}): \`published\` belongs only on an \`api: true\` entry of the ` +
        `transport, geo or map layer. An internal rule has no name a consumer calls, and the ` +
        `studio is TypeScript's alone, so a name here holds an SDK to a declaration nothing ` +
        `calls.`,
    );
  }
}

// --- 2. every entry's fixture exists, and says it is that capability --------
//
// The `capability` key inside the fixture is what makes the reference two-way. Without it a
// fixture could be pointed at by the wrong entry and both documents would still parse.
const claimed = new Set();
for (const entry of capabilities) {
  if (typeof entry?.fixture !== "string") continue;

  const path = join(FIXTURES, entry.fixture);
  let fixture;

  try {
    fixture = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    problems.push(
      `sdk/registry.yaml: \`${entry.id}\` names ${entry.fixture}, which is not readable JSON ` +
        `under sdk/fixtures/. Every SDK reports conformance for this entry against that file.`,
    );
    continue;
  }

  claimed.add(entry.fixture);

  check(
    fixture.capability === entry.id,
    `${entry.fixture}: says it proves \`${fixture.capability}\` while the registry points at ` +
      `it from \`${entry.id}\`. The reference is two-way on purpose, and one direction alone lets ` +
      `an entry adopt the wrong fixture and still parse.`,
  );
  check(
    typeof fixture.description === "string" && fixture.description.length > 40,
    `${entry.fixture}: needs a \`description\` a port author can read before implementing. The ` +
      `registry's one sentence says WHAT the rule is; this says how to read the cases.`,
  );
  check(
    Array.isArray(fixture.cases) && fixture.cases.length > 0,
    `${entry.fixture}: \`cases\` must be a non-empty list. A fixture with no cases passes every ` +
      `conformance run in every language.`,
  );

  const names = new Set();
  for (const [index, kase] of (fixture.cases ?? []).entries()) {
    const at = `${entry.fixture}: case #${index + 1}`;

    check(
      typeof kase?.name === "string" && kase.name.length > 0,
      `${at}: needs a \`name\`. A failing case is reported by name, in a language whose test ` +
        `runner knows nothing about this file.`,
    );
    check(!names.has(kase?.name), `${at}: \`${kase?.name}\` is declared twice.`);
    names.add(kase?.name);

    check(
      Object.hasOwn(kase ?? {}, "input"),
      `${at} (${kase?.name}): needs an \`input\`, even where it is \`{}\`. A case with no input ` +
        `is asserting a constant, and a constant belongs in the fixture's \`constants\` block.`,
    );
    check(
      Object.hasOwn(kase ?? {}, "expect"),
      `${at} (${kase?.name}): needs an \`expect\`. A case with no expectation is a case that ` +
        `cannot fail.`,
    );
  }

  // A tolerance is one of the kinds SPEC.md §10 defines. A harness fails a kind it does not
  // know, so a fixture stating one would fail in every language at once.
  if (fixture.tolerance !== undefined) {
    check(
      TOLERANCE_KINDS.has(fixture.tolerance?.kind) && typeof fixture.tolerance?.value === "number",
      `${entry.fixture}: \`tolerance\` must be { kind, value } with a kind SPEC.md §10 defines ` +
        `(${[...TOLERANCE_KINDS].join(", ")}) and a number.`,
    );
  }

  // A number JSON cannot carry is spelled `{ "$number": "NaN" | "Infinity" | "-Infinity" }`,
  // and nothing else is written under the key: a harness decodes the one-key spelling and
  // leaves anything else as data, so a misspelt one would compare as an object in silence.
  const misspelt = [];
  const spellings = (value, path) => {
    if (Array.isArray(value)) {
      value.forEach((member, index) => spellings(member, `${path}[${index}]`));
      return;
    }
    if (value === null || typeof value !== "object") return;
    if (Object.hasOwn(value, "$number")) {
      if (Object.keys(value).length !== 1 || !NON_FINITE_SPELLINGS.has(value.$number)) {
        misspelt.push(path);
      }
      return;
    }
    for (const [key, member] of Object.entries(value)) spellings(member, `${path}.${key}`);
  };
  spellings(fixture.cases, "cases");
  check(
    misspelt.length === 0,
    `${entry.fixture}: ${misspelt.join(", ")} must be exactly { "$number": "NaN" }, ` +
      `{ "$number": "Infinity" } or { "$number": "-Infinity" } (SPEC.md §10).`,
  );

  // And the cases must disagree with each other about something.
  //
  // This is the one question here that is about the CONTENT of a fixture, and it is worth the
  // exception because of what it costs to get wrong. A fixture is read as proof that a rule
  // holds, and an SDK passes it by returning whatever every case expects: status codes mapped
  // to error classes, written as cases that all expect one class, is a suite that a single
  // unconditional `throw` satisfies in full. It is not that the expected values
  // are RIGHT, which this gate has no way to second-guess and no business trying, but that the
  // fixture draws at least one distinction, so that passing it is evidence of something.
  //
  // A single-case fixture is exempt. One case cannot disagree with itself, and a rule with one
  // input is a legitimate shape: an invariant constant, or a closed set with one member.
  const outcomes = new Set((fixture.cases ?? []).map((kase) => JSON.stringify(kase?.expect)));

  check(
    (fixture.cases ?? []).length < 2 || outcomes.size > 1,
    `${entry.fixture}: all ${fixture.cases?.length} cases expect the same value. A fixture whose ` +
      `every case shares one expectation is passed by an implementation that returns that value ` +
      `unconditionally, so conformance against it is not evidence the rule holds.`,
  );
}

// --- 3. nothing under sdk/fixtures/ is orphaned -----------------------------
//
// The direction that catches a rule proven and never claimed. A port author reads the registry,
// not the fixtures directory, so a fixture nobody points at is work that reaches nobody.
//
// EVERY file, not only the `.json` a registry entry can name. Narrowing the walk to the one
// extension the registry uses would make this gate blind to exactly the file that has no
// business being here: scratch output left behind by a generator is not a fixture, this is the
// only check that looks in this directory, and the file ships to everyone who clones the
// repository. A file that cannot be claimed is orphaned by construction, and the message says
// which of the two kinds it is.
const walk = (directory) =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);

    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const onDisk = walk(FIXTURES).map((path) => path.slice(FIXTURES.length + 1));

check(
  onDisk.length > 0,
  `sdk/fixtures/: holds no fixtures. Every rule below would pass over an empty set.`,
);

for (const fixture of onDisk) {
  if (claimed.has(fixture)) continue;

  problems.push(
    fixture.endsWith(".json")
      ? `sdk/fixtures/${fixture}: no registry entry names it. A fixture nobody points at is a ` +
          `rule that is proven and never claimed: no SDK implements it, because nothing tells a ` +
          `port author it exists.`
      : `sdk/fixtures/${fixture}: is not a fixture and no registry entry can name one. Every ` +
          `entry points at a .json file, so this is read by no SDK and shipped to every reader ` +
          `who clones the repository. Scratch output belongs outside the tree.`,
  );
}

// --- 4. the directory says the layer ---------------------------------------
//
// A fixture's directory and its entry's `layer` are the same claim written twice, and they are
// both worth having: the directory is what a reader sees first, the field is what an SDK's
// package split is derived from.
for (const entry of capabilities) {
  if (typeof entry?.fixture !== "string") continue;

  const [directory] = entry.fixture.split("/");

  check(
    directory === entry.layer,
    `sdk/fixtures/${entry.fixture}: sits under \`${directory}/\` while \`${entry.id}\` declares ` +
      `layer \`${entry.layer}\`. An SDK derives which of its packages owns a fixture from one of ` +
      `the two, and they must not be able to disagree.`,
  );
}

// --- 5. every report verified its column ------------------------------------
//
// An SDK's conformance report lists under `published`, by capability, the names of its column
// that its own gate found its API record declares. A report is the one place this repository can
// read what an SDK declares, so the two are held to each other here, in both directions. A name
// the column lists and the report lacks is one the SDK does not declare. A name the report lists
// and the column lacks, or a capability the report names that no column of names owes, is a
// report written against another column, which writing the report again replaces. A `scoped`
// column is a capability that SDK scopes: its report says `scoped` for it and lists no name.
// A report keyed on another registry version reads as no report at all, as PARITY.md reads it,
// and is skipped, as an SDK with no report on file is.
//
// A report written against the current registry names, as `modelDigest`, the model and the
// elements' data its SDK was printed from and its suite ran against (sdk/SPEC.md §11), and it is
// held to the digest of those files as they stand here. A contract change moves the digest, so a
// report that does not carry it was run against a surface the contract no longer describes, and
// the change is not finished until each SDK has printed its client again and written its report.
const quoted = (names) => names.map((name) => `\`${name}\``).join(", ");
const digest = modelDigest(".");
let reportsAtVersion = 0;
for (const column of SDK_COLUMNS) {
  const at = `sdk/reports/${column.report}`;
  const path = join(REPORTS, column.report);
  if (!existsSync(path)) continue;

  let report;
  try {
    report = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    problems.push(`${at}: is not readable JSON, so the column it verified cannot be read.`);
    continue;
  }
  if (report?.registryVersion !== registry?.version) continue;
  reportsAtVersion += 1;

  if (typeof report.modelDigest !== "string") {
    problems.push(
      `${at}: carries no \`modelDigest\`, so nothing says which model ${column.title} was ` +
        `printed from and run against. Write the report again with ${column.rewrite}.`,
    );
  } else {
    check(
      report.modelDigest === digest,
      `${at}: was written against the model whose digest is \`${report.modelDigest}\`, and the ` +
        `model and the elements' data here digest to \`${digest}\` ` +
        `(\`node scripts/sdk-model-digest.mjs\`). Print ${column.title}'s client again and write ` +
        `the report again with ${column.rewrite}.`,
    );
  }

  const listed = report.published;
  if (listed === null || typeof listed !== "object" || Array.isArray(listed)) {
    problems.push(
      `${at}: carries no \`published\`, so nothing says which names of the registry's ` +
        `\`${column.sdk}\` column ${column.title} declares. Write the report again with ` +
        `${column.rewrite}.`,
    );
    continue;
  }

  // What the registry owes this SDK's report: each entry's column, `scoped` or its names.
  const owed = new Map();
  for (const entry of capabilities) {
    const value = Array.isArray(entry?.published) ? undefined : entry?.published?.[column.sdk];
    if (value === SCOPED || Array.isArray(value)) owed.set(entry.id, value);
  }

  for (const [id, value] of owed) {
    const names = listed[id];
    if (value === SCOPED) {
      check(
        report.capabilities?.[id] === "scoped",
        `${at}: \`${id}\` is \`${SCOPED}\` in the registry's \`${column.sdk}\` column, and the ` +
          `report says ${JSON.stringify(report.capabilities?.[id] ?? null)} for it. A column is ` +
          `\`${SCOPED}\` only where ${column.title} scopes the capability: scope it there, or ` +
          `list its names in the column.`,
      );
      check(
        names === undefined,
        `${at}: \`published\` lists names for \`${id}\`, whose \`${column.sdk}\` column is ` +
          `\`${SCOPED}\`, so the report was written against another column. Write it again with ` +
          `${column.rewrite}.`,
      );
      continue;
    }
    if (!Array.isArray(names)) {
      problems.push(
        `${at}: \`published\` names nothing for \`${id}\`, whose \`${column.sdk}\` column lists ` +
          `${quoted(value)}, so the report was written against another column. Write it again ` +
          `with ${column.rewrite}.`,
      );
      continue;
    }
    const missing = value.filter((name) => !names.includes(name));
    const extra = names.filter((name) => !value.includes(name));
    check(
      missing.length === 0,
      `${at}: \`${id}\`: ${column.title} does not declare ${quoted(missing)}, which its column ` +
        `lists. Declare it, or write in the column the name ${column.title}'s API record prints.`,
    );
    check(
      extra.length === 0,
      `${at}: \`${id}\`: the report lists ${quoted(extra)}, which the \`${column.sdk}\` column ` +
        `does not, so it was written against another column. Write it again with ` +
        `${column.rewrite}.`,
    );
  }

  const stray = Object.keys(listed).filter((id) => !owed.has(id));
  check(
    stray.length === 0,
    `${at}: \`published\` names ${quoted(stray)}, for which no \`${column.sdk}\` column of this ` +
      `registry lists a name, so the report was written against another registry. Write it ` +
      `again with ${column.rewrite}.`,
  );
}

if (problems.length > 0) {
  console.error(`${problems.length} SDK registry problems:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

const byLayer = [...LAYERS]
  .map((layer) => `${capabilities.filter((entry) => entry.layer === layer).length} ${layer}`)
  .join(", ");

const naming = capabilities.filter((entry) => entry.published !== undefined);
const named = SDK_COLUMNS.map(({ sdk, title }) => {
  const count = naming.reduce(
    (sum, entry) => sum + (Array.isArray(entry.published[sdk]) ? entry.published[sdk].length : 0),
    0,
  );

  return `${count} ${title}`;
});

console.log(
  `The registry and the fixtures agree: ${capabilities.length} capabilities (${byLayer}), ` +
    `${onDisk.length} fixtures, none orphaned, and ${naming.length} public entries naming ` +
    `${named.slice(0, -1).join(", ")} and ${named.at(-1)} names, each of the ` +
    `${reportsAtVersion} reports at registry version ${registry.version} verifying its column ` +
    `and run against model digest ${digest}.`,
);
