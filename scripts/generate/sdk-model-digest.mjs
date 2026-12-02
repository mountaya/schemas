// Prints `modelDigest`, the digest of the files every SDK prints from (sdk/SPEC.md §11).
//
// An SDK writes the digest into its printed header and its conformance report, and
// `check-sdk-registry.mjs` holds each report written against the current registry to it. This
// prints the value a printer and a report are compared with, so a reader can check one by hand:
// `mise run sdk:digest`, or `mise run sdk:digest -- --inputs` for the files it reads, in order.
import { join } from "node:path";
import { MODEL_DIGEST_INPUTS, modelDigest } from "../lib/sdk-model-digest.mjs";

const ROOT = join(import.meta.dirname, "..", "..");

if (process.argv.includes("--inputs")) {
  for (const path of MODEL_DIGEST_INPUTS) console.log(path);
} else {
  console.log(modelDigest(ROOT));
}
