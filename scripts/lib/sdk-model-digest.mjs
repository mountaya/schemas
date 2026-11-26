// The digest of what every SDK prints from, `modelDigest` (sdk/SPEC.md §11).
//
// A contract tag names a release, and the files an SDK prints from move between two tags: an SDK
// printed from this repository's working tree, or from a commit between two tags, carries the tag
// before them and a surface that tag never held. The digest names the exact inputs instead, so a
// conformance report, a printed header and the model on disk can be compared without asking which
// commit each was made from.
//
// The inputs are the files a printer reads: `sdk/model.json`, the shapes, and the elements' data,
// the words, the design tokens, the glyph table and the notice every printed copy of a glyph
// carries. The sources the glyph table is built from are left out, since no printer reads them and
// the table they build is in. The list is fixed and its order is part of the definition, so it is
// written out rather than read off a directory.
//
// The definition is a plain SHA-256, which any language reproduces with its standard library: the
// lowercase hexadecimal SHA-256 of, for each input in the order below, its path from the
// repository's root, `/`-separated, then a line feed, then its length in bytes as decimal digits,
// then a line feed, then its bytes exactly as the repository holds them. The length frames each
// file, so no file's bytes can be read as the next one's path.
//
// Two scripts read this: `sdk-model-digest.mjs`, which prints the digest, and
// `check-sdk-registry.mjs`, which holds every conformance report written against the current
// registry to it.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The inputs of the digest, each a path from the repository's root, in the order it reads them. */
export const MODEL_DIGEST_INPUTS = [
  "sdk/model.json",
  "sdk/elements/words.json",
  "sdk/elements/tokens.json",
  "sdk/elements/glyphs.json",
  "sdk/elements/NOTICE",
];

/**
 * The digest of the inputs under `root`, the repository's root, as 64 lowercase hexadecimal
 * characters.
 */
export const modelDigest = (root) => {
  const hash = createHash("sha256");
  for (const path of MODEL_DIGEST_INPUTS) {
    const bytes = readFileSync(join(root, ...path.split("/")));
    hash.update(`${path}\n${bytes.length}\n`, "utf8");
    hash.update(bytes);
  }

  return hash.digest("hex");
};
