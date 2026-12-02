// Fails when the elements' contract data, under sdk/elements/, cannot be printed as it stands.
//
// Every Mountaya SDK prints the words, the design tokens and the glyph table of its elements from
// these files, so a defect in one is a defect in three languages at once, and most of them pass a
// parse: a word one language forgot draws as a blank button in that language alone, a token with
// no light value is nothing on the default scheme, a glyph a fixture names and the table lacks is
// a rule proven over a drawing no SDK holds, and a notice behind its package's licence ships
// third-party markup under terms it no longer states. Each is asked here, once:
//
//   1. every file parses, as the format its `//` member or header states;
//   2. every word stands in every language, with the same placeholders;
//   3. every glyph a fixture's constants name stands in the glyph table;
//   4. every token states a light value, every measure is a number of the kind its name says, and
//      every token a drawing paints with exists;
//   5. NOTICE carries the pinned lucide-static's licence, verbatim, at the pinned version.
//
// What is NOT checked is whether a word is well chosen or a colour well judged. Those are the
// contract's to decide, and this gate has no way to second-guess them.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { CORE_SCHEMA, load } from "js-yaml";

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, "..", "..", "..");
const ELEMENTS = join("sdk", "elements");
const FIXTURES = join("sdk", "fixtures");

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};

const isMapping = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (path) => readFileSync(join(ROOT, path), "utf8");

// --- 1. every file parses ------------------------------------------------------
//
// A JSON file a printer cannot read stops every SDK's build; a YAML file the glyph build cannot
// read stops this repository's. Each is read here as its own format and its outline asked, so a
// later check reads a file it knows the shape of.
const parsed = {};
for (const [name, parse] of [
  ["words.json", JSON.parse],
  ["tokens.json", JSON.parse],
  ["glyphs.json", JSON.parse],
  ["glyph-names.yaml", (source) => load(source, { schema: CORE_SCHEMA })],
  ["artwork.yaml", (source) => load(source, { schema: CORE_SCHEMA })],
]) {
  try {
    parsed[name] = parse(text(join(ELEMENTS, name)));
  } catch (error) {
    problems.push(`${ELEMENTS}/${name}: does not parse: ${error.message}`);
  }
}

const words = parsed["words.json"];
const tokens = parsed["tokens.json"];
const glyphs = parsed["glyphs.json"];

/** The forms a counted word may state, as CLDR's plural rules name them. */
const FORMS = new Set(["zero", "one", "two", "few", "many", "other"]);

/** A counted word: a mapping of plural forms, `other` among them, each a string. */
const isCounted = (value) =>
  isMapping(value) &&
  Object.keys(value).includes("other") &&
  Object.keys(value).every((key) => FORMS.has(key)) &&
  Object.values(value).every((form) => typeof form === "string");

/**
 * Every word of a language as `section.key[.key]` → the word, a string or a counted word. A
 * mapping that is no counted word is a group of words, read to any depth.
 */
const leaves = (value, path, out, where) => {
  for (const [key, word] of Object.entries(value)) {
    const at = path === "" ? key : `${path}.${key}`;
    if (typeof word === "string") out.set(at, word);
    else if (isCounted(word)) out.set(at, word);
    else if (isMapping(word) && Object.keys(word).length > 0 && !Object.keys(word).some((name) => FORMS.has(name))) {
      leaves(word, at, out, where);
    } else problems.push(`${where}: ${at} is neither a word, a counted word nor a group of words`);
  }
  return out;
};

const byLanguage = new Map();
if (words !== undefined) {
  check(
    isMapping(words) && JSON.stringify(Object.keys(words)) === JSON.stringify(["//", "endonyms", "languages"]),
    `${ELEMENTS}/words.json: holds ${Object.keys(words ?? {}).join(", ")}, where it holds //, endonyms and languages in that order`,
  );
  check(
    isMapping(words.endonyms) && Object.values(words.endonyms).every((name) => typeof name === "string" && name !== ""),
    `${ELEMENTS}/words.json: endonyms is not a mapping of each language to its name in itself`,
  );
  check(isMapping(words.languages) && Object.keys(words.languages).length > 0, `${ELEMENTS}/words.json: languages names no language`);
  for (const [language, sections] of Object.entries(isMapping(words.languages) ? words.languages : {})) {
    check(
      language in (words.endonyms ?? {}),
      `${ELEMENTS}/words.json: ${language} has words and no endonym, so no picker can offer it`,
    );
    if (isMapping(sections)) byLanguage.set(language, leaves(sections, "", new Map(), `${ELEMENTS}/words.json ${language}`));
    else problems.push(`${ELEMENTS}/words.json: ${language} is not a mapping of sections`);
  }
}

if (tokens !== undefined) {
  check(
    isMapping(tokens) && JSON.stringify(Object.keys(tokens)) === JSON.stringify(["//", "colors", "shadows", "dashes", "layout"]),
    `${ELEMENTS}/tokens.json: holds ${Object.keys(tokens ?? {}).join(", ")}, where it holds //, colors, shadows, dashes and layout in that order`,
  );
}

if (glyphs !== undefined) {
  check(
    isMapping(glyphs) && ["marker", "control"].every((set) => Array.isArray(glyphs[set]?.glyphs)) && Array.isArray(glyphs.artwork),
    `${ELEMENTS}/glyphs.json: holds no marker set, control set and artwork. Rebuild it with npm run build`,
  );
}

// --- 2. every word stands in every language ------------------------------------
//
// A word one language lacks is a button that language draws blank, and a placeholder one language
// drops is a figure that language never shows: both pass a parse and every other gate.
const placeholders = (word) =>
  [...new Set((typeof word === "string" ? [word] : Object.values(word)).flatMap((form) => [...form.matchAll(/\{([a-z][a-zA-Z]*)\}/g)].map(([, name]) => name)))].sort();

const [first, ...others] = [...byLanguage.keys()];
for (const language of others) {
  const [a, b] = [byLanguage.get(first), byLanguage.get(language)];
  for (const key of a.keys()) check(b.has(key), `${ELEMENTS}/words.json: ${key} stands in ${first} and not in ${language}`);
  for (const key of b.keys()) check(a.has(key), `${ELEMENTS}/words.json: ${key} stands in ${language} and not in ${first}`);
  for (const [key, word] of a) {
    if (!b.has(key)) continue;
    check(
      (typeof word === "string") === (typeof b.get(key) === "string"),
      `${ELEMENTS}/words.json: ${key} is counted in one language and not in the other`,
    );
    check(
      JSON.stringify(placeholders(word)) === JSON.stringify(placeholders(b.get(key))),
      `${ELEMENTS}/words.json: ${key} holds {${placeholders(word).join("}, {")}} in ${first} and {${placeholders(b.get(key)).join("}, {")}} in ${language}`,
    );
  }
}

// --- 3. every glyph a fixture names stands in the table --------------------------
//
// A fixture names a glyph of the bundled sets in its `constants`, under a member called `glyph` or
// `glyphs` or ending in `Glyph` or `Glyphs`, at any depth. A case is free to name a glyph no set
// holds, since a rule about a glyph that is missing needs one; a constant states the vocabulary a
// rule reads, and a name the table lacks there is a rule proven over a drawing no SDK holds.
const bundled = new Set(
  ["marker", "control"].flatMap((set) => (Array.isArray(glyphs?.[set]?.glyphs) ? glyphs[set].glyphs.map(({ name }) => name) : [])),
);
const namesGlyphs = (key) => /^glyphs?$/.test(key) || /Glyphs?$/.test(key);
const walk = (directory) =>
  readdirSync(join(ROOT, directory)).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(join(ROOT, path)).isDirectory() ? walk(path) : [path];
  });
const glyphNames = (value, where, out) => {
  if (Array.isArray(value)) value.forEach((member, index) => glyphNames(member, `${where}[${index}]`, out));
  else if (isMapping(value)) {
    for (const [key, member] of Object.entries(value)) {
      if (namesGlyphs(key)) {
        for (const name of [member].flat()) out.push([`${where}.${key}`, name]);
      } else glyphNames(member, `${where}.${key}`, out);
    }
  }
  return out;
};
for (const path of walk(FIXTURES).filter((file) => file.endsWith(".json"))) {
  let fixture;
  try {
    fixture = JSON.parse(text(path));
  } catch {
    continue; // check-sdk-registry.mjs reports a fixture that does not parse.
  }
  for (const [where, name] of glyphNames(fixture.constants, `${path}: constants`, [])) {
    check(
      typeof name === "string" && bundled.has(name),
      `${where}: ${JSON.stringify(name)} is no glyph of the bundled marker or control set`,
    );
  }
}

// --- 4. every token states a light value -----------------------------------------
//
// The light value is what a token reads on the default scheme and the one a dark value falls back
// to, so a token without one draws nothing there. A token a drawing paints with and the table does
// not hold draws nothing at all.
const HEX = /^#[0-9a-f]{6}$/;
const isColour = (value) =>
  isMapping(value) &&
  HEX.test(value.hex) &&
  Object.keys(value).every((key) => key === "hex" || key === "opacity") &&
  (value.opacity === undefined || (Number.isFinite(value.opacity) && value.opacity > 0 && value.opacity < 1));
const VALUES = {
  colors: [isColour, "a colour"],
  dashes: [(value) => Array.isArray(value) && value.length > 0 && value.every((length) => Number.isFinite(length) && length > 0), "a list of lengths above 0"],
  shadows: [(value) => Array.isArray(value) && value.length > 0 && value.every(isColour), "a list of colours"],
};
for (const [group, [valid, what]] of Object.entries(VALUES)) {
  for (const [name, token] of Object.entries(isMapping(tokens?.[group]) ? tokens[group] : {})) {
    const at = `${ELEMENTS}/tokens.json: ${group}.${name}`;
    check(isMapping(token) && token.light !== undefined, `${at}: states no light value`);
    check(
      isMapping(token) && Object.keys(token).every((scheme) => scheme === "light" || scheme === "dark"),
      `${at}: states a scheme other than light and dark`,
    );
    for (const scheme of ["light", "dark"]) {
      if (isMapping(token) && token[scheme] !== undefined) check(valid(token[scheme]), `${at}.${scheme}: not ${what}`);
    }
  }
}
// A measure is a plain number that reads alike in both schemes: a length in logical pixels, or a
// whole count of columns above 0 where its name ends in `columns`. A measure stated per scheme, or
// as text, is a panel each SDK lays out differently.
for (const [name, value] of Object.entries(isMapping(tokens?.layout) ? tokens.layout : {})) {
  const at = `${ELEMENTS}/tokens.json: layout.${name}`;
  check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name), `${at}: not a name of lowercase words joined by hyphens`);
  check(
    name.endsWith("-columns") ? Number.isInteger(value) && value > 0 : Number.isFinite(value),
    `${at}: not ${name.endsWith("-columns") ? "a whole count above 0" : "a length in logical pixels"}`,
  );
}
for (const drawing of Array.isArray(glyphs?.artwork) ? glyphs.artwork : []) {
  for (const [index, shape] of (drawing.shapes ?? []).entries()) {
    for (const part of ["fill", "stroke"]) {
      const token = shape[part]?.token;
      if (token !== undefined) {
        check(
          isMapping(tokens?.colors) && token in tokens.colors,
          `${ELEMENTS}/glyphs.json: artwork ${drawing.name} shape ${index} paints its ${part} with ${token}, no colour of tokens.json`,
        );
      }
    }
  }
}

// --- 5. NOTICE carries the pinned package's licence --------------------------------
//
// The glyph table is Lucide's markup, and every copy of it is owed Lucide's licences: the ISC
// licence, and the MIT licence of the icons Lucide derives from Feather. The package states them
// in its own LICENSE, so the notice carries that file verbatim and names the version it came
// with; a pin moved without the notice fails here.
const manifest = require.resolve("lucide-static/package.json");
const { version } = JSON.parse(readFileSync(manifest, "utf8"));
const licence = readFileSync(join(dirname(manifest), "LICENSE"), "utf8");
const notice = text(join(ELEMENTS, "NOTICE"));
const pinned = JSON.parse(text("package.json")).devDependencies?.["lucide-static"];
check(pinned === version, `package.json pins lucide-static ${pinned}, and ${version} is installed. Run npm ci`);
check(
  notice.includes(licence),
  `${ELEMENTS}/NOTICE: does not carry the LICENSE of lucide-static ${version} verbatim. Copy it in whole`,
);
check(
  notice.includes(`lucide-static\npackage at version ${version}.`) || notice.includes(`lucide-static package at version ${version}.`),
  `${ELEMENTS}/NOTICE: does not name lucide-static ${version}, the version its markup is read from`,
);
check(
  glyphs?.source?.version === version,
  `${ELEMENTS}/glyphs.json: was built from lucide-static ${glyphs?.source?.version}, and ${version} is pinned. Rebuild it with npm run build`,
);

if (problems.length > 0) {
  console.error(`${problems.length} problems in the elements' contract data:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  process.exit(1);
}

const counted = (language) => [...(byLanguage.get(language)?.values() ?? [])].filter((word) => typeof word !== "string").length;
console.log(
  `The elements' contract data agree: words in ${[...byLanguage.keys()].join(" and ")} (${byLanguage.get(first)?.size} each, ` +
    `${counted(first)} counted), ${Object.keys(tokens.colors).length + Object.keys(tokens.shadows).length + Object.keys(tokens.dashes).length} tokens, ` +
    `${Object.keys(tokens.layout).length} measures, ` +
    `${bundled.size} glyph names across the marker and control sets, the notice at lucide-static ${version}.`,
);
