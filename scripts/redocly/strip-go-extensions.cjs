// Strips the `x-go-*` vendor extensions from every document bundled through
// redocly.yaml.
//
// The authored sources carry none: the contract names no generator's types, and
// check:composition refuses an `x-go-*` key in a source. The shared response
// components resolved over HTTP do carry them, because they are written for the
// Go code that produces the envelope. Those keys bind a schema to a Go type for
// one code generator, and they say nothing about the wire format and nothing a
// consumer of the published contract can act on, so the bundles ship without
// them: a generator pointed at a bundle never sees an `x-go-` key at all.
//
// It runs as a decorator rather than as a post-processing pass over the emitted
// YAML so the bundle keeps redocly's own serialization. A pass that
// re-serialized would rewrite every line of both bundles, and the drift check in
// build-bundles.sh compares bytes.
const PREFIX = "x-go-";

const stripGoExtensions = () => ({
  any: {
    enter: (node) => {
      if (node === null || typeof node !== "object" || Array.isArray(node)) {
        return;
      }

      for (const key of Object.keys(node)) {
        if (key.startsWith(PREFIX)) {
          delete node[key];
        }
      }
    },
  },
});

module.exports = () => ({
  decorators: {
    oas3: {
      "strip-go-extensions": stripGoExtensions,
    },
  },
  id: "mountaya-go",
});
