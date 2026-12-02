// Fails when the Node versions this repository names disagree with each other, or with the
// Node that is running.
//
// mise.toml pins the version this repository is developed on, `engines.node` in package.json
// advertises a floor, and the `ci` task in mise.toml runs the gate on both: once under
// `mise exec node@<floor>`, then on the pin. Nothing else compares them: a floor no run
// exercises is a claim, and a pin no run installs has contributors developing on a version the
// gate never sees.
//
// Each version is written once, but for the floor, which is written twice: in `engines.node`,
// where a consumer reads it, and in the `ci` task, which cannot read it from package.json
// without a template mise would ask to trust. So the task has to name exactly the floor, the
// floor must not be above the pin, and `packageManager` quotes the npm pin. The last check is
// the one that makes the rest more than a comparison of strings: the Node running this script
// has to be one of the two the gate runs on. Run outside mise, on whatever Node a shell happens
// to have, this fails, and that is the point: a gate passed on an unpinned Node says nothing
// about either end.

import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");

const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const engines = manifest.engines?.node;
const mise = readFileSync(join(ROOT, "mise.toml"), "utf8");
const problems = [];

// mise.toml is small and this repository carries no TOML reader, so it is read by shape: the
// two pins as a plain `name = "MAJOR.MINOR.PATCH"` line under [tools], and the floor as the
// `node@MAJOR.MINOR.PATCH` a line of the [tasks.ci] table names. A pin or a task written any
// other way is reported rather than guessed at.
const tableOf = (header) =>
  new RegExp(`^${header.replace(/[.[\]"]/g, "\\$&")}\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, "m").exec(mise)?.[1] ?? "";
const tools = tableOf("[tools]");
const pinOf = (tool) => new RegExp(`^${tool} = "(\\d+\\.\\d+\\.\\d+)"$`, "m").exec(tools)?.[1];
const node = pinOf("node");
const npm = pinOf("npm");
if (node === undefined) problems.push("mise.toml pins no exact Node version under [tools]");
if (npm === undefined) problems.push("mise.toml pins no exact npm version under [tools]");

// Numeric, not lexicographic: "10.0.0" sorts before "9.0.0" as a string.
const parse = (version) => String(version).split(".").map(Number);
const compare = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  }
  return 0;
};

const declared = /^>=\s*(\d+\.\d+\.\d+)$/.exec(engines ?? "");
const floor = declared?.[1];
if (floor === undefined) {
  problems.push(`package.json engines.node is ${JSON.stringify(engines)}, expected the form ">=MAJOR.MINOR.PATCH"`);
} else if (node !== undefined && compare(floor, node) > 0) {
  problems.push(
    `package.json engines.node is ">=${floor}" and mise.toml pins ${node}. ` +
      `The version this repository is developed on has to be the newest one the gate runs.`,
  );
}

// Every Node the task names, so a second floor left behind by an edit is reported too.
const ciTask = tableOf("[tasks.ci]");
const named = [...ciTask.matchAll(/\bnode@([^\s'"]+)/g)].map((match) => match[1]);
if (ciTask === "") {
  problems.push("mise.toml has no [tasks.ci] table, so nothing runs the gate on the floor engines.node advertises");
} else if (named.length === 0) {
  problems.push(
    `the mise.toml ci task runs on no \`node@<version>\`, so the gate never runs on the floor ` +
      `engines.node advertises. A floor no run exercises is a floor nothing tests.`,
  );
} else if (floor !== undefined) {
  for (const version of named.filter((version) => version !== floor)) {
    problems.push(
      `the mise.toml ci task runs on node@${version} and package.json engines.node is ">=${floor}", ` +
        `so the floor a consumer is promised is not a Node the gate runs on.`,
    );
  }
}

if (npm !== undefined && manifest.packageManager !== `npm@${npm}`) {
  problems.push(
    `package.json packageManager is ${JSON.stringify(manifest.packageManager)} and mise.toml pins npm ${npm}. ` +
      `mise.toml is where the version is written; packageManager quotes it.`,
  );
}

const wanted = [floor, node].filter((version) => version !== undefined);
if (wanted.length > 0 && !wanted.includes(process.versions.node)) {
  problems.push(
    `this run is on Node ${process.versions.node}, and the gate runs on ${[...new Set(wanted)].join(" and ")} alone. ` +
      `Run it through mise (\`mise run ci\`, or \`mise exec -- npm run check:node\`).`,
  );
}

if (problems.length > 0) {
  console.error("The Node versions disagree:\n");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  `Node ${floor} is the floor, mise.toml pins ${node} with npm ${npm}, engines.node ${engines}, running ${process.versions.node}.`,
);
