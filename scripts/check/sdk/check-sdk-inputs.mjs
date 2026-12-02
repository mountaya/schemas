#!/usr/bin/env node
// Fails when an input a conformance fixture sends the Data API lacks a member its input type requires
// (check:sdk).
//
// A fixture writes an input it sends the Data API as `{kind, input}`, `kind` naming the query it
// is sent to. Every such input must hold each member its input type requires, at any depth, as
// `sdk/model.json` states the types: a typed SDK builds its inputs from those types, so an input
// that leaves a required member out is one no typed SDK can build and the API would refuse. A
// `kind` the table below does not name is refused too, so an input never escapes the check by a
// misspelled kind.
//
//   node scripts/check/sdk/check-sdk-inputs.mjs

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** The Data API input type each kind of query a fixture names is sent with. */
export const INPUT_TYPES = {
  directions: "DirectionsInput",
  isochrones: "IsochronesInput",
  matrix: "MatrixInput",
  places: "GeocodeInput",
  pois: "PoisInput",
  search: "SearchInput",
  suggestions: "SuggestionsInput",
};

/** The input types `sdk/model.json` states, keyed by name. */
export const inputTypesOf = (model) => new Map(model.data.inputs.map((type) => [type.name, type]));

/** The input type a member's type names, through any array, or undefined for a scalar. */
const inputTypeIn = (type, inputs) =>
  type.kind === "array"
    ? inputTypeIn(type.items, inputs)
    : type.kind === "ref" && inputs.has(type.name)
      ? type.name
      : undefined;

/**
 * Every gap of `value` against the input type `typeName`: a required member left out or written
 * null, at any depth, each named with where it stands.
 */
export const gapsOf = (inputs, typeName, value, where) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return [`${where} is ${JSON.stringify(value)} where ${typeName} is an object`];
  }

  const gaps = [];
  for (const member of inputs.get(typeName).fields) {
    const held = Object.hasOwn(value, member.name) && value[member.name] !== null;
    if (member.required && !held) {
      gaps.push(`${where} leaves out ${member.name}, which ${typeName} requires`);
    }

    const nested = inputTypeIn(member.type, inputs);
    if (nested !== undefined && held) {
      const stated = value[member.name];
      if (Array.isArray(stated)) {
        stated.forEach((item, index) =>
          gaps.push(...gapsOf(inputs, nested, item, `${where}.${member.name}[${index}]`)),
        );
      } else {
        gaps.push(...gapsOf(inputs, nested, stated, `${where}.${member.name}`));
      }
    }
  }

  return gaps;
};

/** Every `{kind, input}` a value holds, at any depth, with where it stands. */
const inputsIn = (value, where, found = []) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => inputsIn(item, `${where}[${index}]`, found));
  } else if (typeof value === "object" && value !== null) {
    if (typeof value.kind === "string" && typeof value.input === "object" && value.input !== null) {
      found.push({ input: value.input, kind: value.kind, where: `${where}.input` });
    }
    for (const [key, member] of Object.entries(value)) {
      inputsIn(member, `${where}.${key}`, found);
    }
  }
  return found;
};

/** Every gap of every input a fixture sends, and how many inputs it read. */
export const checkFixture = (inputs, fixture, path) => {
  const gaps = [];
  let read = 0;
  for (const testCase of fixture.cases ?? []) {
    for (const { input, kind, where } of inputsIn(testCase, `${path} ${testCase.name}`)) {
      read += 1;
      const typeName = INPUT_TYPES[kind];
      if (typeName === undefined) {
        gaps.push(
          `${where}: the kind ${JSON.stringify(kind)} names no input type; name it in ` +
            "INPUT_TYPES of scripts/check/sdk/check-sdk-inputs.mjs, or write the input another way",
        );
      } else {
        gaps.push(...gapsOf(inputs, typeName, input, where));
      }
    }
  }
  return { gaps, read };
};

const fixturePaths = (directory) =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? fixturePaths(path) : path.endsWith(".json") ? [path] : [];
  });

const main = () => {
  const model = JSON.parse(readFileSync(join(ROOT, "sdk", "model.json"), "utf8"));
  const inputs = inputTypesOf(model);
  const unknown = Object.entries(INPUT_TYPES).filter(([, name]) => !inputs.has(name));
  if (unknown.length > 0) {
    console.error(
      `check-sdk-inputs: INPUT_TYPES names input types sdk/model.json does not state: ${unknown
        .map(([kind, name]) => `${kind} as ${name}`)
        .join(", ")}.`,
    );
    process.exit(1);
  }

  const fixtures = join(ROOT, "sdk", "fixtures");
  const gaps = [];
  let read = 0;
  let sending = 0;
  for (const path of fixturePaths(fixtures)) {
    const result = checkFixture(
      inputs,
      JSON.parse(readFileSync(path, "utf8")),
      relative(fixtures, path),
    );
    gaps.push(...result.gaps);
    read += result.read;
    sending += result.read > 0 ? 1 : 0;
  }

  if (gaps.length > 0) {
    console.error("check-sdk-inputs: inputs no typed SDK can build, since each leaves out a member its type requires:");
    for (const gap of gaps) {
      console.error(`  ${gap}`);
    }
    process.exit(1);
  }

  console.log(
    `Every input the fixtures send the Data API holds what its type requires: ${read} inputs in ${sending} fixtures.`,
  );
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
