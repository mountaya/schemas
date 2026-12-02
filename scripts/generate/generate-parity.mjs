// Rebuilds `sdk/PARITY.md`'s tables from the conformance reports each SDK writes.
//
// PARITY.md says of itself that it is "derived, not authored" and that "editing a cell here
// does not make an SDK conformant, it makes this document wrong". This script is what makes
// that true. A table that claims to be a measurement and is a hand-kept list is worse than no
// table: it answers "is this ported?" with the answer somebody typed once.
//
// The direction of derivation is the same one `registry.yaml` protects. This script reads
// `sdk/reports/<sdk>.json`, written by each SDK's own conformance suite against the fixtures in
// this repository, and never reads an SDK's source. A column fills in because a suite ran, not
// because a tree exists. The "Published names" tables are the registry's `published` columns,
// each name marked where its SDK's report did not verify that its API declares it.
//
// `--check` fails instead of writing, which is what `npm run check:sdk` runs: a report that
// moved and a table that did not is exactly the drift this file exists to catch.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";
import { SCOPED, SDK_COLUMNS } from "../lib/sdk-columns.mjs";

const SDK = join(import.meta.dirname, "..", "..", "sdk");
const PARITY = join(SDK, "PARITY.md");
const REPORTS = join(SDK, "reports");

// The columns are `SDK_COLUMNS`, in the order the table prints them. They are not derived from
// the reports directory because the table names every SDK the contract is written for, whether
// or not it has reported, and a column of dots is the statement "no conformance report on file"
// rather than a missing column. A new SDK is a line there and a report file; neither alone is
// enough.

/** The registry's layers, as section headings, in the registry's own order. */
const LAYERS = [
  { heading: "Transport", layer: "transport" },
  { heading: "Geo", layer: "geo" },
  { heading: "Map", layer: "map" },
  { heading: "Studio", layer: "studio" },
];

const SYMBOLS = { absent: "·", fail: "🚧", pass: "✅", scoped: "➖" };

/**
 * The headings the generated region starts at and stops before, each matched as a whole line, so
 * that a heading of the tables, `### Transport` under "Published names" among them, is never
 * read as one of the prose's.
 */
const FIRST_TABLE = /^## Transport$/m;
const PROSE_AFTER = /^## Reading a 🚧$/mu;

const registry = load(readFileSync(join(SDK, "registry.yaml"), "utf8"));

/** The reports keyed on another registry version, named on stderr in both modes. */
const stale = [];

/**
 * One SDK's report, or null where that SDK has not reported against this registry.
 *
 * A report keyed on a registry version other than this one is treated as no report at all. A
 * run against another version reports on capabilities this registry may not carry, and would
 * otherwise fill a column with ticks nobody earned.
 */
const reportFor = ({ report: file }) => {
  const path = join(REPORTS, file);
  if (!existsSync(path)) return null;

  const body = JSON.parse(readFileSync(path, "utf8"));

  if (body.registryVersion !== registry.version) {
    // Said rather than left to the reader of a column of dots, who would otherwise take an SDK
    // that has not run the new fixtures for one that never reported.
    stale.push(
      `sdk/reports/${file} reports against registry version ${body.registryVersion}, and the ` +
        `registry is version ${registry.version}: its column reads as no report until that SDK's ` +
        `conformance suite runs against this registry.`,
    );

    return null;
  }

  return body;
};

const cell = (report, id) => {
  if (report === null) return SYMBOLS.absent;

  return SYMBOLS[report.capabilities?.[id] ?? "fail"] ?? SYMBOLS.fail;
};

/**
 * One SDK's cell of a published-names row: its column's names, one a line, each marked 🚧 where
 * its report does not list it as verified; ➖ for a column the registry writes `scoped`; and a dot
 * where that SDK has no report against this registry, since then nothing has verified a name.
 */
const namesCell = (report, { sdk }, { id, published }) => {
  if (report === null) return SYMBOLS.absent;

  const column = published[sdk];
  if (column === SCOPED) return SYMBOLS.scoped;

  const verified = Array.isArray(report.published?.[id]) ? report.published[id] : [];

  return (Array.isArray(column) ? column : [])
    .map((name) => `${verified.includes(name) ? "" : `${SYMBOLS.fail} `}\`${name}\``)
    .join("<br>");
};

const reports = SDK_COLUMNS.map((column) => reportFor(column));

for (const note of stale) console.error(`generate-parity: ${note}`);

const header = (title) => [
  `| ${title} | ${SDK_COLUMNS.map(({ title: sdk }) => sdk).join(" | ")} |`,
  `| --- | ${SDK_COLUMNS.map(() => "---").join(" | ")} |`,
];

const tables = LAYERS.map(({ heading, layer }) => {
  const rows = registry.capabilities
    .filter((capability) => capability.layer === layer)
    .map(
      ({ id }) =>
        `| \`${id}\` | ${reports.map((report) => cell(report, id)).join(" | ")} |`,
    );

  return [`## ${heading}`, "", ...header("Capability"), ...rows, ""].join("\n");
}).join("\n");

// One table per layer that publishes names, the studio being TypeScript's alone and naming none.
const publishedNames = [
  "## Published names",
  "",
  LAYERS.map(({ heading, layer }) => {
    const rows = registry.capabilities
      .filter(
        (capability) =>
          capability.layer === layer &&
          capability.published !== null &&
          typeof capability.published === "object" &&
          !Array.isArray(capability.published),
      )
      .map((capability) => {
        const cells = SDK_COLUMNS.map((column, index) =>
          namesCell(reports[index], column, capability),
        );

        return `| \`${capability.id}\` | ${cells.join(" | ")} |`;
      });

    return rows.length === 0
      ? null
      : [`### ${heading}`, "", ...header("Capability"), ...rows, ""].join("\n");
  })
    .filter((table) => table !== null)
    .join("\n"),
].join("\n");

const existing = readFileSync(PARITY, "utf8");

/**
 * The document either side of the tables is prose, and this script does not write prose.
 *
 * Splitting on the first section heading and on the one that follows the last table keeps the
 * argument for the table (what a 🚧 means, why the TypeScript column is a claim about the
 * contract rather than its definition) where a human wrote it. A heading that is missing stops
 * the script rather than splitting the document somewhere else.
 */
const start = existing.search(FIRST_TABLE);
const end = existing.search(PROSE_AFTER);
if (start === -1 || end === -1 || end < start) {
  console.error(
    "generate-parity: PARITY.md needs the heading lines `## Transport`, where its tables start, " +
      "and `## Reading a 🚧` after them, where its prose resumes.",
  );
  process.exit(1);
}
const opening = existing.slice(0, start);
const closing = existing.slice(end);
const next = `${opening}${tables}\n${publishedNames}\n${closing}`;

if (process.argv.includes("--check")) {
  if (next !== existing) {
    console.error(
      "generate-parity: PARITY.md does not match the conformance reports on disk. Run `npm run generate:parity`.",
    );
    process.exit(1);
  }

  const counted = reports.filter((report) => report !== null).length;

  console.log(
    `generate-parity: ${registry.capabilities.length} capabilities across ${SDK_COLUMNS.length} SDKs, ${counted} reporting.`,
  );
} else {
  writeFileSync(PARITY, next);
  console.log(`generate-parity: wrote ${registry.capabilities.length} rows to sdk/PARITY.md.`);
}

// A reports directory holding a file no column names is an SDK reporting into a table that
// never shows it, so it fails here rather than going unread.
const orphans = existsSync(REPORTS)
  ? readdirSync(REPORTS).filter((file) => !SDK_COLUMNS.some((column) => column.report === file))
  : [];

if (orphans.length > 0) {
  console.error(`generate-parity: report with no column in PARITY.md: ${orphans.join(", ")}`);
  process.exit(1);
}
