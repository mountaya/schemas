// What scripts/check/sdk/check-sdk-trail.mjs refuses, proven on copies of sdk/trail.yaml and of the demo
// itinerary, each changed in one place, against the real sdk/model.json: a step id that is not
// one, an id listed twice, a scope no publishable key carries, a placeholder shaped as a key, a
// check naming no accessibility id, a demo the model does not describe, and a demo the journey
// cannot be passed on.
//
//   node --test scripts/check/sdk/check-sdk-trail.test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { load } from "js-yaml";

import {
  demoShapeProblems,
  journeyProblems,
  keyScopesOf,
  readRoute,
  routeConstantsOf,
  scenarioProblems,
} from "./check-sdk-trail.mjs";

const read = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
const model = JSON.parse(read("sdk/model.json"));
const scopes = keyScopesOf(model);
const constants = routeConstantsOf((path) => JSON.parse(read(`sdk/fixtures/${path}`)));
const scenario = () => load(read("sdk/trail.yaml"));
const demo = () => JSON.parse(read("sdk/trail/itinerary.json"));

/** Asserts `problems` is one problem, matching `pattern`. */
const only = (problems, pattern) => {
  assert.equal(problems.length, 1, problems.join("\n"));
  assert.match(problems[0], pattern);
};

test("accepts the scenario and the demo as they stand", () => {
  assert.deepEqual(scenarioProblems(scenario(), scopes), []);
  assert.deepEqual(demoShapeProblems(model, demo()), []);
  assert.deepEqual(journeyProblems(scenario(), demo(), constants), []);
});

test("refuses a step id that is not `trail.` and a kebab-case name", () => {
  const changed = scenario();
  changed.steps[0].id = "trail.mountaya_client";
  only(scenarioProblems(changed, scopes), /step #1 \(trail\.mountaya_client\): `id` must be `trail\.` and a kebab-case/);
});

test("refuses a step id listed twice", () => {
  const changed = scenario();
  changed.steps[1].id = changed.steps[0].id;
  // The step it replaced is still named by a sentence, which is refused as well.
  const problems = scenarioProblems(changed, scopes);
  assert.ok(problems.some((problem) => /step #2 \(trail\.client\): is listed twice/.test(problem)), problems.join("\n"));
});

test("refuses a sentence naming an id the file does not declare", () => {
  const changed = scenario();
  changed.steps[0].does = "One client, as `trail.clients` says, carries the publishable key everywhere.";
  only(scenarioProblems(changed, scopes), /names `trail\.clients`, which is no step or accessibility id/);
});

test("refuses a scope no publishable key carries", () => {
  const changed = scenario();
  changed.settings[0].scopes = ["tiles", "search"];
  only(scenarioProblems(changed, scopes), /MOUNTAYA_PUBLISHABLE_KEY\): `scopes` must list/);
});

test("refuses a placeholder shaped as a publishable key", () => {
  const changed = scenario();
  changed.measured.MOUNTAYA_PUBLISHABLE_KEY = `pk_${"0123456789abcdef".repeat(2)}`;
  only(scenarioProblems(changed, scopes), /is shaped as a key or a session token/);
});

test("refuses a placeholder address that resolves", () => {
  const changed = scenario();
  changed.measured.MOUNTAYA_SESSION_URL = "https://example.com/session";
  only(scenarioProblems(changed, scopes), /names the host "example\.com"/);
});

test("refuses a setting an app reads with no placeholder", () => {
  const changed = scenario();
  delete changed.measured.MOUNTAYA_ITINERARY_ID;
  only(scenarioProblems(changed, scopes), /`MOUNTAYA_ITINERARY_ID` is read by an app and has no placeholder/);
});

test("refuses a check whose target is no accessibility id, and an id no check reads", () => {
  const changed = scenario();
  changed.journey.checks.at(-1).target = "trail.end";
  const problems = scenarioProblems(changed, scopes);
  assert.equal(problems.length, 2, problems.join("\n"));
  assert.match(problems[0], /`target` is "trail\.end", which is no accessibility id/);
  assert.match(problems[1], /`trail\.stop` is the target of no check/);
});

test("refuses a field the scenario does not define", () => {
  const changed = scenario();
  changed.steps[0].budget = 3;
  only(scenarioProblems(changed, scopes), /`budget` is no field of a step/);
});

test("refuses a demo that leaves out a member the model requires", () => {
  const changed = demo();
  delete changed.waypoints[0].timing;
  only(demoShapeProblems(model, changed), /itinerary\.waypoints\[0\] leaves out timing, which the model requires/);
});

test("refuses a maneuver outside ManeuverType", () => {
  const changed = demo();
  changed.segments[0].steps[0].type = "walk";
  only(demoShapeProblems(model, changed), /segments\[0\]\.steps\[0\]\.type is "walk", which is no member of ManeuverType/);
});

test("refuses a member the model does not declare", () => {
  const changed = demo();
  changed.segments[1].elevation = [];
  only(demoShapeProblems(model, changed), /segments\[1\]\.elevation is no member the model declares/);
});

test("refuses a null where the model declares no null, and a malformed identifier", () => {
  const changed = demo();
  changed.waypoints[1].amenities = null;
  changed.segments[2].id = "segment-3";
  const problems = demoShapeProblems(model, changed);
  assert.equal(problems.length, 2, problems.join("\n"));
  assert.match(problems[0], /segments\[2\]\.id is "segment-3" where the model declares a lowercase uuid/);
  assert.match(problems[1], /waypoints\[1\]\.amenities is null where the model declares an array that is not nullable/);
});

test("refuses a geometry RFC 7946 does not describe", () => {
  const changed = demo();
  changed.waypoints[2].geojson.coordinates = [6.87];
  only(demoShapeProblems(model, changed), /waypoints\[2\]\.geojson\.coordinates is a list where RFC 7946 writes a position/);
});

test("reads the waypoint instructions the joined route says, in travel order", () => {
  const route = readRoute(demo(), constants);
  assert.deepEqual(
    route.waypoints.map((waypoint) => waypoint.name),
    scenario().journey.waypoints,
  );
  assert.ok(route.length > 0);
});

test("refuses a journey expecting waypoint instructions the demo does not yield", () => {
  const changed = scenario();
  changed.journey.waypoints = ["Les Nants"];
  only(journeyProblems(changed, demo(), constants), /the journey expects the waypoint instructions \["Les Nants"\]/);
});

test("refuses a waypoint the route says with no named waypoint within reach", () => {
  const changed = demo();
  // Moved 500 m north of where the first segment ends, out of the 60 m reach.
  changed.waypoints[1].geojson.coordinates[1] += 0.0045;
  const problems = journeyProblems(scenario(), changed, constants);
  assert.ok(problems.some((problem) => /Along the Arve ends where none does/.test(problem)), problems.join("\n"));
});

test("refuses steps that do not tile their segment's line", () => {
  const changed = demo();
  changed.segments[0].steps[1].from_index += 1;
  only(journeyProblems(scenario(), changed, constants), /segment Along the Arve: its steps must tile its line/);
});

test("refuses a vertex with no altitude, since the profile then draws nothing", () => {
  const changed = demo();
  changed.segments[2].geojson.geometries[0].coordinates[3].pop();
  only(journeyProblems(scenario(), changed, constants), /every vertex must carry its altitude/);
});

test("refuses a route the replay cannot walk well within the journey's time", () => {
  const changed = scenario();
  changed.journey.replayMetersPerSecond = 50;
  only(journeyProblems(changed, demo(), constants), /more than 67% of the 30 s the journey gives the arrival/);
});

test("refuses a waypoint whose instruction the replay passes too briefly to read", () => {
  const changed = scenario();
  // At 160 m/s the route still arrives in time, and each step into a waypoint lasts under 2 s.
  changed.journey.replayMetersPerSecond = 160;
  const problems = journeyProblems(changed, demo(), constants);
  assert.equal(problems.length, 2, problems.join("\n"));
  for (const problem of problems) assert.match(problem, /too briefly for the journey to read its instruction/);
});

test("refuses a stated distance its line does not measure", () => {
  const changed = demo();
  changed.segments[1].distance += 5;
  const problems = journeyProblems(scenario(), changed, constants);
  assert.equal(problems.length, 2, problems.join("\n"));
  assert.match(problems[0], /segment Through the Nants woods: `distance` is/);
  assert.match(problems[1], /`distance` must be its segments' distances summed/);
});
