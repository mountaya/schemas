// Fails when a built bundle does not parse, declares no OpenAPI version, or carries an SDK
// extension in a shape the client generators would misread.
//
// The first half is the cheapest question a bundle can be asked, and it is asked of the
// committed bytes before anything rebuilds them: a bundle that does not parse is the one
// failure every later gate would report in its own, less legible way.
//
// The second half covers x-pkey-scope, x-sdk-namespace and x-sdk-ignore, which the client
// generators read (check:composition asks about x-idempotent). None is part of OpenAPI, so
// `redocly lint` does not validate them: a namespace missing a segment, or a scope written as
// a boolean, is a valid document that emits a broken client, and it emits it in every
// generated SDK at once, at the next release.
//
// The Map Studio surface groups into `group.resource`; the Tile surface is flat in the SDKs
// and must stay that way, so a namespace appearing there is the failure, not the absence of
// one. check:surfaces names the groups a namespace may use; this asks only for the shape.
//
// x-sdk-ignore is the one that guards an ABSENCE, so it is checked in both directions. An
// operation gets a method because nobody wrote the marker on it, which makes a new tile route
// added without one a diff with no wrong-looking line in it, and the method it ships hands a
// caller raw protobuf bytes in every language at once.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";

const ROOT = join(import.meta.dirname, "..", "..", "..");

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const NAMESPACE = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;
const TILE_ROUTE = /\/\{z\}\/\{x\}\/\{y\}$/;

// The other routes a map renderer is handed and fetches on its own, named with what each one
// answers. A style document, a TileJSON document, a sprite file and a glyph range are read off
// another answer and fetched by the renderer, as a tile is, so a method for one would hand a
// caller a document only a renderer reads. Each must carry x-sdk-ignore, and no route outside
// this list and the tile routes may.
const RENDERER_ROUTES = new Map([
  ["/v1/terrains/{terrain}/{variant}/style", "a terrain's style document"],
  ["/v1/terrains/{terrain}/{variant}/tiles.json", "a terrain rendition's TileJSON document"],
  ["/v1/terrains/{terrain}/{variant}/sprites/{sprite_file}", "a terrain's sprite index or sheet"],
  ["/v1/terrains/{terrain}/{variant}/glyphs/{fontstack}/{glyph_range}", "a range of glyphs for a style's labels"],
  ["/v1/elevation/tiles.json", "the elevation raster's TileJSON document"],
]);
const rendererFetched = (route) => TILE_ROUTE.test(route) || RENDERER_ROUTES.has(route);

/** Each bundle, and whether its surface groups operations into SDK namespaces. */
const BUNDLES = [
  { name: "openapi/api.yaml", grouping: "namespaced" },
  { name: "openapi/tiles.yaml", grouping: "flat" },
];

const problems = [];
const report = [];

for (const { name, grouping } of BUNDLES) {
  let document;
  try {
    document = load(readFileSync(join(ROOT, name), "utf8"));
  } catch (error) {
    // The message names the line and column; the stack would only name this script, which
    // is never where the defect is.
    problems.push(`${name}: does not parse: ${error.message}`);
    continue;
  }

  if (typeof document?.openapi !== "string") {
    problems.push(`${name}: parsed, but carries no top-level openapi: key`);
    continue;
  }

  let operations = 0;
  const before = problems.length;

  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation === undefined) continue;

      operations += 1;
      const where = `${name}: ${method.toUpperCase()} ${route}`;

      const scope = operation["x-pkey-scope"];
      if (typeof scope !== "string" || scope === "") {
        problems.push(`${where}: x-pkey-scope is ${JSON.stringify(scope)}, expected a non-empty string`);
      }

      const namespace = operation["x-sdk-namespace"];
      if (grouping === "namespaced") {
        if (typeof namespace !== "string" || !NAMESPACE.test(namespace)) {
          problems.push(`${where}: x-sdk-namespace is ${JSON.stringify(namespace)}, expected "group.resource"`);
        }
      } else if (namespace !== undefined) {
        problems.push(`${where}: carries x-sdk-namespace ${JSON.stringify(namespace)}, but this surface is flat in the SDKs`);
      }

      // Present means the bare boolean true, and nothing else. `false` and the quoted "true"
      // read opposite ways to a generator that checks the key and one that checks the value,
      // and the quoted form is the dangerous direction: it emits the method the contract says
      // should not exist.
      const ignored = Object.hasOwn(operation, "x-sdk-ignore");
      if (ignored && operation["x-sdk-ignore"] !== true) {
        problems.push(
          `${where}: x-sdk-ignore is ${JSON.stringify(operation["x-sdk-ignore"])}, expected the bare boolean true. ` +
            `To give the operation a method, delete the marker rather than setting it to false`,
        );
      }

      // And it marks exactly the routes a map renderer fetches: the tile-coordinate routes and
      // RENDERER_ROUTES. A {z}/{x}/{y} route is consumed as a URL template read off its
      // specification endpoint, never called, so a method for it would hand back bytes nobody
      // can use, and a renderer's document is read off another answer the same way.
      if (RENDERER_ROUTES.has(route) && !ignored) {
        problems.push(
          `${where}: answers ${RENDERER_ROUTES.get(route)}, which a map renderer fetches on its own, but carries no x-sdk-ignore: true, so every generated SDK will bind a method for it`,
        );
      } else if (TILE_ROUTE.test(route) && !ignored) {
        problems.push(
          `${where}: ends in /{z}/{x}/{y} but carries no x-sdk-ignore: true, so every generated SDK will bind a method for a URL template`,
        );
      } else if (ignored && !rendererFetched(route)) {
        problems.push(
          `${where}: carries x-sdk-ignore but is not a route a map renderer fetches. Withdrawing any other operation ` +
            `from every generated SDK is a decision this check does not know how to justify`,
        );
      }
    }
  }

  if (operations === 0) {
    problems.push(`${name}: declares no operations`);
  }

  if (problems.length === before) {
    report.push(`${name}: OpenAPI ${document.openapi}, ${operations} operations carry well-formed SDK extensions`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
for (const line of report) console.log(line);
