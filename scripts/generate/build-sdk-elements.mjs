// Builds sdk/elements/glyphs.json: the glyph sets every Mountaya SDK draws its markers and its
// controls with, and Mountaya's own drawings, as markup each SDK prints into its own language.
//
// The markup is Lucide's, read from the pinned `lucide-static` devDependency, and the mapping from
// Mountaya's names to Lucide's is authored in sdk/elements/glyph-names.yaml, with the comments that
// justify each compromise. Doing the reading once, here, is what makes the three SDKs draw the
// same paths: an SDK that vendored Lucide against the mapping would pin its own version, strip the
// files its own way, and drift from the others in a way no fixture sees until a glyph differs on
// screen. The drawings no set holds, the compass rose, the profile's marker and the watermark, are
// listed in sdk/elements/artwork.yaml and copied beside the two sets: a drawing is written there as
// its shapes, or names the SVG file beside it that it is read from, as the watermark names
// watermark.svg. Such a file is read here into the same shapes, with its group's opacity, its drop
// shadow and its gradients as plain numbers, so every SDK draws it from path data as it draws a
// glyph, and none needs an SVG renderer.
//
// It is a build artifact exactly as sdk/model.json is. `--check` rebuilds it in memory and
// compares bytes, so a mapping edited and never rebuilt, or a pin moved without a rebuild, fails
// rather than shipping glyphs the sources no longer describe.
//
// Two rules shape it, both the model's.
//
// Order lives in arrays, and a list the sources do not order is sorted by code unit. A set's
// glyphs are such a list: the mapping is grouped for its reader, and that grouping is no meaning.
//
// Nothing unknown is skipped. A key this script does not know, a Lucide name the pinned package
// does not hold, and an icon whose own box, width or paint differs from the set's each stop the
// build with the place they were found, since a glyph quietly dropped is a blank pin on somebody
// else's map.
//
// Usage:
//   node scripts/generate/build-sdk-elements.mjs            # write sdk/elements/glyphs.json
//   node scripts/generate/build-sdk-elements.mjs --check    # fail if it has drifted
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { CORE_SCHEMA, load } from "js-yaml";

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, "..", "..");
const ELEMENTS = join("sdk", "elements");
const TARGET = join(ELEMENTS, "glyphs.json");
const NAMES = join(ELEMENTS, "glyph-names.yaml");
const ARTWORK = join(ELEMENTS, "artwork.yaml");

// The banner keeps the path this script had before scripts/ took folders: sdk/elements/glyphs.json's bytes are
// among those modelDigest hashes (lib/sdk-model-digest.mjs), which every SDK records, so the path
// moves with the next change of the contract, which every SDK prints again anyway.
const BANNER =
  "GENERATED FILE. DO NOT EDIT. Built by scripts/build-sdk-elements.mjs from " +
  "sdk/elements/glyph-names.yaml, sdk/elements/artwork.yaml, the SVG files it names and the icons " +
  "of the pinned lucide-static devDependency. Regenerate with: npm run build";

/** A source this script cannot read as the format it states, with the place it was found. */
class ElementsError extends Error {}

const check = (condition, message) => {
  if (!condition) throw new ElementsError(message);
};

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** A name of either side of the mapping: lowercase words joined by single hyphens. */
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A colour as the artwork states it: six lowercase hexadecimal digits. */
const HEX = /^#[0-9a-f]{6}$/;

/** The paints a set states, and the keys each part of the sources may carry. */
const PAINTS = new Set(["fill", "stroke"]);
const SET_KEYS = ["glyphs", "paint", "strokeWidth", "viewBox"];
const DRAWING_KEYS = ["shapes", "viewBox"];
const SOURCE_KEYS = ["source"];
const SHAPE_KEYS = new Set(["fill", "markup", "stroke"]);

const sameKeys = (value, keys, where) => {
  check(value !== null && typeof value === "object" && !Array.isArray(value), `${where}: not a mapping`);
  const have = Object.keys(value).sort(byCodeUnit);
  check(
    JSON.stringify(have) === JSON.stringify([...keys].sort(byCodeUnit)),
    `${where}: holds ${have.join(", ")}, where this script reads exactly ${[...keys].join(", ")}`,
  );
};

const readYaml = (path) => load(readFileSync(join(ROOT, path), "utf8"), { schema: CORE_SCHEMA });

/** The pinned package: where its icons are, and the version its manifest states. */
const lucide = () => {
  const manifest = require.resolve("lucide-static/package.json");
  return {
    icons: join(dirname(manifest), "icons"),
    version: JSON.parse(readFileSync(manifest, "utf8")).version,
  };
};

/** The attributes the `<svg>` wrapper of a Lucide icon states, by name. */
const wrapperAttributes = (svg, where) => {
  const wrapper = /<svg\b([^>]*)>/.exec(svg);
  check(wrapper !== null, `${where}: holds no <svg> element`);
  return Object.fromEntries([...wrapper[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
};

/**
 * The markup inside an icon's `<svg>` wrapper, its comments removed and its lines trimmed and
 * joined, which is the form every SDK prints and `geo.icons.glyph-parse` reads.
 */
const innerMarkup = (svg) =>
  svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("");

/** One glyph set of glyph-names.yaml, its glyphs read from the pinned package. */
const glyphSet = (name, source, icons) => {
  const where = `${NAMES} ${name}`;
  sameKeys(source, SET_KEYS, where);
  check(PAINTS.has(source.paint), `${where}.paint: ${source.paint} is neither fill nor stroke`);
  check(Number.isFinite(source.viewBox) && source.viewBox > 0, `${where}.viewBox: not a number above 0`);
  check(
    Number.isFinite(source.strokeWidth) && (source.paint === "stroke" ? source.strokeWidth > 0 : source.strokeWidth >= 0),
    `${where}.strokeWidth: not a width the paint can take`,
  );
  check(
    source.glyphs !== null && typeof source.glyphs === "object" && Object.keys(source.glyphs).length > 0,
    `${where}.glyphs: not a mapping of names`,
  );

  const glyphs = Object.entries(source.glyphs)
    .sort(([a], [b]) => byCodeUnit(a, b))
    .map(([glyph, from]) => {
      const at = `${where}.glyphs.${glyph}`;
      check(NAME.test(glyph), `${at}: not a name of lowercase words joined by hyphens`);
      check(typeof from === "string" && NAME.test(from), `${at}: ${from} is not a Lucide name`);
      const file = join(icons, `${from}.svg`);
      check(existsSync(file), `${at}: the pinned lucide-static holds no icon named ${from}`);
      const svg = readFileSync(file, "utf8");
      const attributes = wrapperAttributes(svg, `${at} (${from}.svg)`);
      check(
        attributes.viewBox === `0 0 ${source.viewBox} ${source.viewBox}`,
        `${at}: ${from}.svg is drawn in a box of ${attributes.viewBox}, not the set's ${source.viewBox}`,
      );
      if (source.paint === "stroke") {
        check(
          attributes.fill === "none" && attributes.stroke === "currentColor" && Number(attributes["stroke-width"]) === source.strokeWidth,
          `${at}: ${from}.svg is not stroked in the current colour ${source.strokeWidth} units wide with no fill`,
        );
      }
      const markup = innerMarkup(svg);
      check(markup !== "", `${at}: ${from}.svg draws nothing`);
      return { name: glyph, lucide: from, markup };
    });

  return { paint: source.paint, strokeWidth: source.strokeWidth, viewBox: source.viewBox, glyphs };
};

/** One paint of a drawing's shape: a colour or a design token, at an opacity where it states one. */
const paint = (value, where, extra = []) => {
  check(value !== null && typeof value === "object" && !Array.isArray(value), `${where}: not a mapping`);
  const keys = Object.keys(value);
  const source = keys.includes("hex") ? "hex" : "token";
  check(!(keys.includes("hex") && keys.includes("token")), `${where}: states a colour and a token`);
  check(
    keys.every((key) => [source, "opacity", ...extra].includes(key)) && keys.includes(source),
    `${where}: holds ${keys.join(", ")}, where a paint holds hex or token, opacity${extra.map((key) => `, ${key}`).join("")}`,
  );
  if (source === "hex") check(HEX.test(value.hex), `${where}.hex: ${value.hex} is not six lowercase hexadecimal digits`);
  else check(typeof value.token === "string" && NAME.test(value.token), `${where}.token: not a token name`);
  if (keys.includes("opacity")) {
    check(Number.isFinite(value.opacity) && value.opacity > 0 && value.opacity < 1, `${where}.opacity: not a number between 0 and 1`);
  }
  for (const key of extra) {
    check(keys.includes(key) && Number.isFinite(value[key]) && value[key] > 0, `${where}.${key}: not a number above 0`);
  }
  return Object.fromEntries([source, "opacity", ...extra].filter((key) => keys.includes(key)).map((key) => [key, value[key]]));
};

/** A colour as an SVG file writes one: six hexadecimal digits in either case, or `white` or `black`. */
const svgColour = (value, where) => {
  const named = { black: "#000000", white: "#ffffff" };
  if (Object.hasOwn(named, value)) return named[value];
  check(typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value), `${where}: ${value} is no colour this script reads`);
  return value.toLowerCase();
};

/** A plain decimal number as an SVG file writes one, with the place it was found. */
const svgNumber = (value, where) => {
  check(typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value), `${where}: ${value} is not a plain number`);
  return Number(value);
};

/**
 * The elements of an SVG file, as a tree of `{ name, attributes, children }`. The file is read tag by
 * tag and refused where it holds text, a comment, a declaration or an attribute written twice, so
 * what it states is exactly what the tree holds.
 */
const svgTree = (source, where) => {
  const root = { children: [] };
  const stack = [root];
  const tag = /<(\/?)([A-Za-z][\w-]*)((?:\s+[A-Za-z][\w:-]*="[^"]*")*)\s*(\/?)>/y;
  let at = 0;
  while (at < source.length) {
    const space = /\s*/y;
    space.lastIndex = at;
    space.exec(source);
    at = space.lastIndex;
    if (at >= source.length) break;
    tag.lastIndex = at;
    const match = tag.exec(source);
    check(match !== null, `${where}: holds something other than an element at offset ${at}`);
    at = tag.lastIndex;
    const [, closing, name, attributeText, selfClosing] = match;
    if (closing === "/") {
      const open = stack.pop();
      check(open?.name === name && attributeText === "" && selfClosing === "", `${where}: </${name}> closes no open <${name}>`);
      continue;
    }
    const attributes = {};
    for (const [, key, value] of attributeText.matchAll(/([A-Za-z][\w:-]*)="([^"]*)"/g)) {
      check(!Object.hasOwn(attributes, key), `${where}: <${name}> states ${key} twice`);
      attributes[key] = value;
    }
    const element = { attributes, children: [], name };
    stack.at(-1).children.push(element);
    if (selfClosing === "") stack.push(element);
  }
  check(stack.length === 1, `${where}: <${stack.at(-1).name}> is never closed`);
  check(root.children.length === 1 && root.children[0].name === "svg", `${where}: holds no single <svg> element`);
  return root.children[0];
};

/** Holds an element to exactly the attributes it may state, the ones in `optional` included where present. */
const sameAttributes = (element, required, optional, where) => {
  const keys = Object.keys(element.attributes);
  check(
    required.every((key) => keys.includes(key)) && keys.every((key) => required.includes(key) || optional.includes(key)),
    `${where}: <${element.name}> states ${keys.join(", ") || "nothing"}, where this script reads ${[...required, ...optional.map((key) => `${key}?`)].join(", ")}`,
  );
};

/**
 * The drop shadow a filter states, as plain numbers: its offset, its blur and its colour. The one
 * filter read is the drop shadow a design tool exports: the source's silhouette, offset, blurred by a
 * Gaussian of the standard deviation it states, painted in one colour and composited out of the
 * silhouette itself, so the shadow is drawn beneath the shapes and never over them. Any other
 * filter is refused, since a primitive skipped is a shadow drawn wrong in every SDK.
 */
const svgShadow = (filter, where) => {
  sameAttributes(filter, ["id"], ["color-interpolation-filters", "filterUnits", "height", "width", "x", "y"], where);
  check(
    (filter.attributes["color-interpolation-filters"] ?? "sRGB") === "sRGB" && (filter.attributes.filterUnits ?? "userSpaceOnUse") === "userSpaceOnUse",
    `${where}: is not a filter in sRGB over the drawing's own units`,
  );
  const steps = filter.children.map((child) => child.name).join(" ");
  check(
    steps === "feFlood feColorMatrix feOffset feGaussianBlur feComposite feColorMatrix feBlend feBlend",
    `${where}: is ${steps}, not the drop shadow this script reads`,
  );
  const [flood, alpha, offset, blur, composite, colour, behind, over] = filter.children;
  check(flood.attributes["flood-opacity"] === "0" && alpha.attributes.in === "SourceAlpha", `${where}: does not start from the drawing's silhouette`);
  check(
    alpha.attributes.values?.trim().split(/\s+/).join(" ") === "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0",
    `${where}: does not read the silhouette's alpha alone`,
  );
  sameAttributes(offset, [], ["dx", "dy"], `${where} feOffset`);
  sameAttributes(blur, ["stdDeviation"], [], `${where} feGaussianBlur`);
  check(composite.attributes.operator === "out" && composite.attributes.in2 === alpha.attributes.result, `${where}: does not composite the shadow out of the silhouette`);
  const matrix = (colour.attributes.values ?? "").trim().split(/\s+/).map((value, index) => svgNumber(value, `${where} feColorMatrix values[${index}]`));
  check(
    matrix.length === 20 && matrix.every((value, index) => [4, 9, 14, 18].includes(index) || value === 0),
    `${where}: does not paint the shadow in one colour`,
  );
  const [red, green, blue, opacity] = [matrix[4], matrix[9], matrix[14], matrix[18]];
  for (const channel of [red, green, blue]) check(channel >= 0 && channel <= 1, `${where}: states a channel outside 0 to 1`);
  check(opacity > 0 && opacity <= 1, `${where}: states a shadow opacity outside 0 to 1`);
  check(
    behind.attributes.in2 === flood.attributes.result && over.attributes.in === "SourceGraphic" && over.attributes.in2 === behind.attributes.result &&
      behind.attributes.mode === "normal" && over.attributes.mode === "normal",
    `${where}: does not draw the shapes over the shadow`,
  );
  const hex = `#${[red, green, blue].map((channel) => Math.round(channel * 255).toString(16).padStart(2, "0")).join("")}`;
  return {
    blur: svgNumber(blur.attributes.stdDeviation, `${where} stdDeviation`),
    dx: offset.attributes.dx === undefined ? 0 : svgNumber(offset.attributes.dx, `${where} dx`),
    dy: offset.attributes.dy === undefined ? 0 : svgNumber(offset.attributes.dy, `${where} dy`),
    hex,
    ...(opacity < 1 ? { opacity } : {}),
  };
};

/** A linear gradient over the drawing's own units, as its two ends and its stops. */
const svgGradient = (gradient, where) => {
  sameAttributes(gradient, ["gradientUnits", "id", "x1", "x2", "y1", "y2"], [], where);
  check(gradient.attributes.gradientUnits === "userSpaceOnUse", `${where}: is not drawn over the drawing's own units`);
  check(gradient.children.length >= 2 && gradient.children.every((stop) => stop.name === "stop"), `${where}: holds no two stops`);
  let last = 0;
  const stops = gradient.children.map((stop, index) => {
    const at = `${where} stop ${index}`;
    sameAttributes(stop, ["stop-color"], ["offset", "stop-opacity"], at);
    const offset = stop.attributes.offset === undefined ? 0 : svgNumber(stop.attributes.offset, `${at} offset`);
    check(offset >= last && offset <= 1, `${at}: its offset is not between the one before it and 1`);
    last = offset;
    const opacity = stop.attributes["stop-opacity"] === undefined ? 1 : svgNumber(stop.attributes["stop-opacity"], `${at} stop-opacity`);
    check(opacity > 0 && opacity <= 1, `${at}: its opacity is not above 0 and at most 1`);
    return { offset, hex: svgColour(stop.attributes["stop-color"], `${at} stop-color`), ...(opacity < 1 ? { opacity } : {}) };
  });
  const point = (x, y) => [svgNumber(gradient.attributes[x], `${where} ${x}`), svgNumber(gradient.attributes[y], `${where} ${y}`)];
  return { linear: { from: point("x1", "y1"), to: point("x2", "y2"), stops } };
};

/**
 * A drawing read from an SVG file beside artwork.yaml: its box, its group's opacity, its drop shadow
 * and its shapes, each a path and its fill, a colour or a linear gradient. A link, an event attribute,
 * a stroke, a transform and every element this script does not name are refused rather than dropped:
 * the file is the contract's own source, and what it states is drawn in every SDK.
 */
const svgDrawing = (file, where) => {
  check(typeof file === "string" && /^[a-z0-9-]+\.svg$/.test(file), `${where}.source: not the name of an SVG file beside artwork.yaml`);
  const path = join(ELEMENTS, file);
  check(existsSync(join(ROOT, path)), `${where}.source: ${path} does not exist`);
  const svg = svgTree(readFileSync(join(ROOT, path), "utf8"), path);
  sameAttributes(svg, ["viewBox", "xmlns"], ["fill", "height", "width"], path);
  check(svg.attributes.xmlns === "http://www.w3.org/2000/svg", `${path}: is not in the SVG namespace`);
  check((svg.attributes.fill ?? "none") === "none", `${path}: fills what its shapes do not`);
  const viewBox = svg.attributes.viewBox.trim().split(/\s+/).map((value, index) => svgNumber(value, `${path} viewBox[${index}]`));
  check(viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0, `${path}: its viewBox is not [x, y, width, height] with a width and a height above 0`);
  for (const [key, index] of [["width", 2], ["height", 3]]) {
    if (svg.attributes[key] !== undefined) check(svgNumber(svg.attributes[key], `${path} ${key}`) === viewBox[index], `${path}: its ${key} is not its box's`);
  }

  const defs = svg.children.filter((child) => child.name === "defs");
  const drawn = svg.children.filter((child) => child.name !== "defs");
  check(defs.length <= 1, `${path}: holds more than one <defs>`);
  const definitions = new Map((defs[0]?.children ?? []).map((child) => {
    check(["filter", "linearGradient"].includes(child.name), `${path}: <defs> holds <${child.name}>, which this script does not read`);
    check(typeof child.attributes.id === "string" && child.attributes.id !== "", `${path}: <${child.name}> in <defs> has no id`);
    return [child.attributes.id, child];
  }));
  const used = new Set();
  const reference = (value, kind, at) => {
    const match = /^url\(#([^)]+)\)$/.exec(value);
    check(match !== null && definitions.get(match[1])?.name === kind, `${at}: ${value} names no <${kind}> of the file`);
    used.add(match[1]);
    return definitions.get(match[1]);
  };

  let paths = drawn;
  let opacity;
  let shadow;
  if (drawn.length === 1 && drawn[0].name === "g") {
    const group = drawn[0];
    sameAttributes(group, [], ["filter", "opacity"], `${path} <g>`);
    if (group.attributes.opacity !== undefined) {
      opacity = svgNumber(group.attributes.opacity, `${path} <g> opacity`);
      check(opacity > 0 && opacity <= 1, `${path}: its group's opacity is not above 0 and at most 1`);
    }
    if (group.attributes.filter !== undefined) shadow = svgShadow(reference(group.attributes.filter, "filter", `${path} <g> filter`), `${path} filter`);
    paths = group.children;
  }
  check(paths.length > 0, `${path}: draws nothing`);
  const shapes = paths.map((element, index) => {
    const at = `${path} shape ${index}`;
    check(element.name === "path", `${at}: is <${element.name}>, where a drawing read from a file holds paths in at most one group`);
    sameAttributes(element, ["d", "fill"], [], at);
    check(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/.test(element.attributes.d), `${at}: its d is not path data`);
    const fill = element.attributes.fill.startsWith("url(")
      ? svgGradient(reference(element.attributes.fill, "linearGradient", at), `${at} fill`)
      : { hex: svgColour(element.attributes.fill, `${at} fill`) };
    return { markup: `<path d="${element.attributes.d}" />`, fill };
  });
  for (const id of definitions.keys()) check(used.has(id), `${path}: defines ${id}, which nothing draws with`);
  return { viewBox, ...(opacity !== undefined && opacity < 1 ? { opacity } : {}), ...(shadow === undefined ? {} : { shadow }), shapes };
};

/** Mountaya's own drawings, read from artwork.yaml and the SVG files it names, sorted by name. */
const artwork = (source) => {
  check(source !== null && typeof source === "object" && Object.keys(source).length > 0, `${ARTWORK}: not a mapping of drawings`);
  return Object.entries(source)
    .sort(([a], [b]) => byCodeUnit(a, b))
    .map(([name, drawing]) => {
      const where = `${ARTWORK} ${name}`;
      check(NAME.test(name), `${where}: not a name of lowercase words joined by hyphens`);
      if (drawing !== null && typeof drawing === "object" && Object.hasOwn(drawing, "source")) {
        sameKeys(drawing, SOURCE_KEYS, where);
        return { name, ...svgDrawing(drawing.source, where) };
      }
      sameKeys(drawing, DRAWING_KEYS, where);
      check(
        Array.isArray(drawing.viewBox) && drawing.viewBox.length === 4 && drawing.viewBox.every(Number.isFinite) && drawing.viewBox[2] > 0 && drawing.viewBox[3] > 0,
        `${where}.viewBox: not [x, y, width, height] with a width and a height above 0`,
      );
      check(Array.isArray(drawing.shapes) && drawing.shapes.length > 0, `${where}.shapes: not a list of shapes`);
      const shapes = drawing.shapes.map((shape, index) => {
        const at = `${where}.shapes[${index}]`;
        check(shape !== null && typeof shape === "object" && Object.keys(shape).every((key) => SHAPE_KEYS.has(key)), `${at}: holds a key a shape does not`);
        check(typeof shape.markup === "string" && /^<[a-z]+\b[^<]*\/>$/.test(shape.markup), `${at}.markup: not one self-closing element`);
        check(shape.fill !== undefined || shape.stroke !== undefined, `${at}: states neither a fill nor a stroke, so it draws nothing`);
        return {
          markup: shape.markup,
          ...(shape.fill === undefined ? {} : { fill: paint(shape.fill, `${at}.fill`) }),
          ...(shape.stroke === undefined ? {} : { stroke: paint(shape.stroke, `${at}.stroke`, ["width"]) }),
        };
      });
      return { name, viewBox: drawing.viewBox, shapes };
    });
};

const build = () => {
  const { icons, version } = lucide();
  const names = readYaml(NAMES);
  sameKeys(names, ["control", "marker"], NAMES);
  const glyphs = {
    "//": BANNER,
    source: { package: "lucide-static", version },
    marker: glyphSet("marker", names.marker, icons),
    control: glyphSet("control", names.control, icons),
    artwork: artwork(readYaml(ARTWORK)),
  };
  return `${JSON.stringify(glyphs, null, 2)}\n`;
};

const main = () => {
  const mode = process.argv[2];
  check(mode === undefined || mode === "--check", `unknown argument: ${mode}`);
  const rebuilt = build();
  const path = join(ROOT, TARGET);

  if (mode === "--check") {
    const onDisk = existsSync(path) ? readFileSync(path, "utf8") : "";
    if (onDisk === rebuilt) {
      console.log("The glyph table matches its mapping, its artwork and the pinned lucide-static.");
      return;
    }
    const [before, after] = [onDisk.split("\n"), rebuilt.split("\n")];
    const first = after.findIndex((line, index) => line !== before[index]);
    console.error(`  ${TARGET}: ${before.length - 1} lines on disk, ${after.length - 1} rebuilt, first difference at line ${(first === -1 ? after.length : first) + 1}`);
    console.error();
    console.error("The glyph table does not match the sources beside it.");
    console.error("Rebuild it with npm run build, and commit it with the source change.");
    process.exit(1);
  }

  writeFileSync(path, rebuilt);
  const table = JSON.parse(rebuilt);
  console.log(`${TARGET}  marker ${table.marker.glyphs.length}, control ${table.control.glyphs.length}, artwork ${table.artwork.length}, from lucide-static ${table.source.version}`);
};

try {
  main();
} catch (error) {
  if (!(error instanceof ElementsError)) throw error;
  console.error(`${TARGET} was not built.`);
  console.error(`  ${error.message}`);
  process.exit(1);
}
