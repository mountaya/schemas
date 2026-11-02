// Restates the envelope descriptions that arrive from the shared response
// components resolved over HTTP by redocly.yaml.
//
// Those documents describe the envelope in the vocabulary of the program that
// writes it rather than the vocabulary of the wire. A caller cannot act on any
// of that, and the bundles are the reference an integrator reads, so the
// wording is restated here in terms of what actually arrives in the response.
//
// It runs as a decorator, and after resolution, because a `$ref` cannot reach
// inside its target: these strings sit on properties of the remote document, so
// the only point at which they exist to be edited is once that document has
// been inlined.
//
// The patterns are written as SHAPES rather than as the literal sentences they
// replace. A rule that spelled out the wording it removes would publish that
// wording, because this file ships in a public repository, so a pattern naming a
// symbol leaks it exactly as effectively as the description would have. Each
// rule therefore anchors on the stable prose around the identifiers and matches
// the identifiers themselves generically.
//
// The trade-off is that a shape can over-match where a literal could not. That
// is contained by anchoring each rule to the distinctive prose around the
// identifiers ("Populated by ... and ...." is not a sentence that occurs by
// accident) and by replacing in place rather than replacing the whole
// description, so the surrounding paragraph is preserved exactly as upstream
// wrote it.
//
// A rule that stops matching is a silent no-op, so it is checked two ways
// rather than trusted: `npm run check` byte-compares the rebuilt bundles, which
// fails the moment a rewrite stops firing, and `npm run check:leaks` greps the
// built bundles for the vocabulary these rules remove.
const IDENTIFIER = String.raw`[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+`;

const REWRITES = [
  {
    match: new RegExp(String.raw`Populated by\s+${IDENTIFIER} and ${IDENTIFIER}\.`),
    replace: "Present only when the operation documents it.",
  },
  {
    match: new RegExp(
      String.raw`Typed metadata folded by ${IDENTIFIER}\.\s+Inner shape\s+depends on the endpoint's \w+ type parameter\.`,
    ),
    replace:
      "Response-scoped metadata. Its shape is per-operation: the operation " +
      "that emits it names the schema, and an operation that documents none " +
      "never emits this field.",
  },
];

const rewriteUpstreamDescriptions = () => ({
  any: {
    enter: (node) => {
      if (node === null || typeof node !== "object" || Array.isArray(node)) {
        return;
      }

      if (typeof node.description !== "string") {
        return;
      }

      // Replaced in place, on the original string: the surrounding paragraph
      // stays as upstream wrote it, and so does the trailing newline that
      // decides whether redocly serializes this as a block or a flow scalar.
      // Assigning a bare replacement here would round-trip the same text into a
      // different YAML style and fail the bundle byte-comparison.
      for (const { match, replace } of REWRITES) {
        if (match.test(node.description)) {
          node.description = node.description.replace(match, replace);
        }
      }
    },
  },
});

module.exports = () => ({
  decorators: {
    oas3: {
      "rewrite-upstream-descriptions": rewriteUpstreamDescriptions,
    },
  },
  id: "mountaya-upstream",
});
