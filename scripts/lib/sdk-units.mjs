// The components of the Map Studio bundle that the core of a Mountaya SDK names by hand, and so
// keeps whatever reaches them.
//
// A client is two units (`sdk/SPEC.md`, "The three layers, in every language"), and
// `sdk/model.json` states the unit of every REST operation, webhook event and component. A
// component belongs to the admin unit where only the admin unit reaches it: an operation of the
// `admin` group or a webhook event, and nothing the core holds. Reach is read off the documents,
// and one thing the core holds is not in them: the hand-written code of each SDK's transport, geo
// layer and bindings, which names a few such components as its own vocabulary. A core compiled
// without the admin unit cannot name a type only the admin unit declares, so each of those is
// listed here and stays in the core, with everything it reaches.
//
// The list is the contract's, never an SDK's: a component a core is found to name is added here,
// with the code that names it, rather than worked around in that SDK. An entry is kept while that
// code names it, whether or not something in the core reaches it as well.
//
// Two scripts read this: `build-sdk-model.mjs`, which derives every unit from it and refuses an
// entry naming no component, and `check-cross-surface.mjs`, which reads the units again from the
// model and holds each entry to a component the model states.

/** Each component the core keeps whatever reaches it, with the hand-written code that names it. */
export const CORE_SCHEMAS = new Map([
  ["Boundaries", "the geo layer in every SDK: the boundary a centre falls in is chosen among them"],
  ["EmbeddedStudioDefaultProps", "the TypeScript studio: its embed rules and its search parameters"],
  ["EmbeddedStudioSafetyRules", "the TypeScript studio: its embed rules"],
  ["Language", "the geo layer and the elements in Dart, Swift and Kotlin: the language of a map's labels and of the words; the TypeScript studio's search parameters"],
  ["Session", "the transport in every SDK: what the mint a session token engine is given answers"],
  ["SessionSurface", "the TypeScript studio: the surface a session token was minted for"],
  ["StudioEntitlement", "the TypeScript studio: the entitlements its viewer holds"],
  ["TerrainVariant", "the TypeScript studio: its search parameters"],
  ["Theme", "the TypeScript studio: its search parameters"],
  ["UnitLength", "the geo layer's unit preferences in Dart, Swift and Kotlin; the TypeScript studio's search parameters"],
  ["UnitPace", "the geo layer's unit preferences in Dart, Swift and Kotlin; the TypeScript studio's search parameters"],
  ["UnitSlope", "the geo layer's unit preferences in Dart, Swift and Kotlin; the TypeScript studio's search parameters"],
  ["UnitTemperature", "the geo layer's unit preferences in Dart, Swift and Kotlin; the TypeScript studio's search parameters"],
]);
