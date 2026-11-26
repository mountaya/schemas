// The SDKs the contract is written for, as `sdk/registry.yaml`'s `published` columns and
// `sdk/reports/` name them, in the order every table prints them.
//
// Two scripts read this: `check-sdk-registry.mjs`, which holds each column to its SDK's form and
// each conformance report to its column, and `generate-parity.mjs`, which prints the reports and
// the columns side by side. The four keys, the titles and the forms are written once, here, so
// the gate and the table cannot come to disagree about which SDKs there are or how each one
// spells a name.
//
// A column records each name as that SDK's own API record prints it, and is compared with that
// record exactly, so its form is the record's:
//
//   - TypeScript, as an entry point exports it, the `Mountaya` prefix included: a type, a
//     top-level function or `Type.member`.
//   - Dart, as `tool/api/*.txt` prints it: the same three. Neither starts a name with an
//     underscore, which Dart reserves for what a library keeps to itself.
//   - Swift, as its API baseline's path prints it: a dotted path, argument labels included,
//     `MapEngine.features(at:)`, a member of a nested type written through the type's path.
//   - Kotlin, as the klib dump's path after the package prints it: a dotted path, a companion
//     object's members written without `Companion`.

/** The word a column holds in place of names where its SDK scopes the capability. */
export const SCOPED = "scoped";

/**
 * Each SDK: its key in a `published` mapping and in a report's `sdk`, the title a table heads its
 * column with, its report's file under `sdk/reports/`, the command that writes that report again,
 * and the form its names take.
 */
export const SDK_COLUMNS = [
  {
    sdk: "typescript",
    title: "TypeScript",
    report: "typescript.json",
    rewrite: "`npm run conformance` in sdk-typescript",
    form: "a type, a function or `Type.member` as an entry point exports it",
    pattern: /^[A-Za-z$][\w$]*(\.[A-Za-z$][\w$]*)?$/,
  },
  {
    sdk: "dart",
    title: "Dart",
    report: "dart.json",
    rewrite: "`mise run conformance:report` in sdk-dart",
    form: "a type, a function or `Type.member` as `tool/api/*.txt` prints it",
    pattern: /^[A-Za-z$][\w$]*(\.[A-Za-z$][\w$]*)?$/,
  },
  {
    sdk: "swift",
    title: "Swift",
    report: "swift.json",
    rewrite: "`mise run conformance:report` in sdk-swift",
    form:
      "a dotted path with its argument labels, `MapEngine.features(at:)`, as its baseline prints it",
    pattern: /^([A-Za-z_]\w*\.)*[A-Za-z_]\w*(\(([A-Za-z_]\w*:)*\))?$/,
  },
  {
    sdk: "kotlin",
    title: "Kotlin",
    report: "kotlin.json",
    rewrite: "`mise run conformance:report` in sdk-kotlin",
    form: "a dotted path after the package as the klib dump prints it, `Companion` left out",
    pattern: /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/,
    // The dump writes a companion object's members under it, and a column leaves it out: a
    // consumer calls `Type.member`, and a gate that matched the companion's path would hold
    // every SDK to a segment no other language has.
    refuses: (name) => name.split(".").includes("Companion"),
  },
];

/** The four keys, in order. */
export const SDKS = SDK_COLUMNS.map(({ sdk }) => sdk);

/** Whether `name` is written in the form `column`'s SDK records its names in. */
export const isSpelledFor = (column, name) =>
  typeof name === "string" && column.pattern.test(name) && !(column.refuses?.(name) ?? false);
