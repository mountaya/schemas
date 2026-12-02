// Fails when the Data API's SDL does not build into one schema with a Query root.
//
// `buildSchema` is the parse and the resolution in one call: it throws on a syntax error, and
// it throws on a field whose type nothing declares, which is the Data API's version of a
// dangling `$ref`, and the failure the generators would otherwise be the first to hit.
//
// The SDL is authored here, so this is the gate that stands between an edit and the
// generators downstream of it. The documents are concatenated in sorted order, the same way
// build-sdk-model.mjs and check-breaking-changes.sh read them, so the schema built here is the
// one they see.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSchema } from "graphql";

const ROOT = join(import.meta.dirname, "..", "..");
const DIR = "graphql/data";

const files = readdirSync(join(ROOT, DIR))
  .filter((file) => file.endsWith(".graphqls"))
  .sort();

if (files.length === 0) {
  console.error(`${DIR}: declares no .graphqls documents`);
  process.exit(1);
}

const sdl = files.map((file) => readFileSync(join(ROOT, DIR, file), "utf8")).join("\n");

let schema;
try {
  schema = buildSchema(sdl);
} catch (error) {
  // The message names the offending type or token; the stack would only name this script,
  // which is never where the defect is.
  console.error(`${DIR}: ${error.message}`);
  process.exit(1);
}

const query = schema.getQueryType();
if (!query) {
  console.error(`${DIR}: builds, but declares no Query root type`);
  process.exit(1);
}

console.log(
  `${DIR}: ${files.length} documents build one schema, ${Object.keys(query.getFields()).length} operations on Query`,
);
