// What scripts/check/sdk/check-sdk-inputs.mjs refuses, proven on inputs written here against the real
// sdk/model.json: an input a fixture sends the Data API without a member its type requires, at
// the top or nested, and a kind no input type is named for.
//
//   node --test scripts/check/sdk/check-sdk-inputs.test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { checkFixture, inputTypesOf } from "./check-sdk-inputs.mjs";

const inputs = inputTypesOf(
  JSON.parse(readFileSync(new URL("../../../sdk/model.json", import.meta.url), "utf8")),
);

/** A fixture whose one case adds a result of `kind` with `input`, as an engine script writes it. */
const fixtureAdding = (kind, input) => ({
  cases: [{ expect: null, input: { steps: [{ input, kind, step: "add" }] }, name: "a-case" }],
});

const suggestions = { activity: "HIKING_AND_TRAIL", distance: 20000, start: [6.86, 45.83] };

test("refuses a suggestions input that leaves out candidates, which SuggestionsInput requires", () => {
  const { gaps, read } = checkFixture(inputs, fixtureAdding("suggestions", suggestions), "map/a.json");

  assert.equal(read, 1);
  assert.deepEqual(gaps, [
    "map/a.json a-case.input.steps[0].input leaves out candidates, which SuggestionsInput requires",
  ]);
});

test("accepts the same input once it states candidates", () => {
  const { gaps } = checkFixture(
    inputs,
    fixtureAdding("suggestions", { ...suggestions, candidates: 3 }),
    "map/a.json",
  );

  assert.deepEqual(gaps, []);
});

test("refuses a required member written null, which no typed SDK builds either", () => {
  const { gaps } = checkFixture(
    inputs,
    fixtureAdding("suggestions", { ...suggestions, candidates: null }),
    "map/a.json",
  );

  assert.equal(gaps.length, 1);
  assert.match(gaps[0], /leaves out candidates/);
});

test("reads a nested input: a buffered area without its buffer is refused", () => {
  const { gaps } = checkFixture(
    inputs,
    fixtureAdding("pois", {
      buffered: { geometry: { coordinates: [6.86, 45.83], type: "Point" } },
      categories: ["SHELTER"],
    }),
    "map/a.json",
  );

  assert.deepEqual(gaps, [
    "map/a.json a-case.input.steps[0].input.buffered leaves out bufferMeters, which BufferedAreaInput requires",
  ]);
});

test("refuses a kind no input type is named for, so a misspelled kind escapes nothing", () => {
  const { gaps } = checkFixture(inputs, fixtureAdding("suggestion", suggestions), "map/a.json");

  assert.equal(gaps.length, 1);
  assert.match(gaps[0], /the kind "suggestion" names no input type/);
});
