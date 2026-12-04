// Fails when a document that ships to the public names something internal.
//
// This repository is the reference an integrator reads, so a description that
// explains the contract in terms of the service implementing it (a Go symbol,
// a database column, a deployment variable, "the backend" as an actor) is a
// defect in the same way a wrong type is.
//
// The details below are load-bearing.
//
// Prose in YAML and SDL wraps, so a phrase is matched against whitespace-
// collapsed text rather than line by line. A grep for "NOT NULL" misses "the
// column is NOT\n  NULL", and a leak that happens to fall across a line break is
// still a leak.
//
// The bundles are checked as well as the sources, because the shared response
// components resolve over HTTP: their descriptions are rewritten by a decorator
// at bundle time, and this is what notices when an upstream edit moves the text
// out from under it.
//
// And the specific vocabulary is not listed here at all.
//
// A deny-list published in a public repository is a published inventory of what
// it denies, and encoding it does not help: a decoder sitting beside the list,
// or a plain-English reason for each entry, publishes the thing the encoding was
// meant to hide. There is no arrangement of a named list that is both present in
// a public file and not disclosed by it.
//
// So the named vocabulary lives outside this repository, in a private one whose
// checkout sits beside this one on a maintainer's machine, and is read from there
// at check time. Rules that describe a SHAPE rather than a name stay in the clear
// below, because they give nothing away and are the better check besides: a shape
// catches the next leak, where a name only ever catches the last one.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative, dirname, resolve } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Some rules are narrowed to the specs. Those render as the customer's
// reference, where the name of the library that shaped the envelope explains
// nothing. CONTRIBUTING and the README are read by someone about to run the
// build, and that build genuinely fetches from a public repository, so naming it
// there is the honest thing rather than a leak.
const SPECS_ONLY = /^(openapi|graphql)\//;

// One rule is narrowed the other way, to everything EXCEPT one file.
//
// A Map Studio plugin id is `Namespace.Name` by design: the vendor namespace is what keeps two
// vendors from shipping the same plugin name, and the closed set of them is a published fact an
// SDK validates. That is the same shape as a Go selector and the rule cannot tell them apart,
// so the fixture proving the format is exempted by name, following the allowance the em dash
// rule already describes for a text we did not write. Exempted by name and not by widening the
// rule: a package selector in a description is still the leak this catches, and it is only in
// this one file that the shape is a wire fact.
const NOT_PLUGIN_IDS = /^(?!sdk\/fixtures\/studio\/plugin-ids\.json$)/;

// The same rule also skips three spans, and reads the rest of each file as it reads any other:
// the registry's `published:` blocks, the "Published names" section
// `scripts/generate/generate-parity.mjs` writes into PARITY.md from them, and the `published` object of
// each SDK's report under `sdk/reports/`, which lists the names of that SDK's column it verified.
// Each name there is an SDK's own public spelling of a declaration, recorded as that SDK's API
// record prints it, and a Swift member of a nested type is written through the type's path,
// which has the shape of a Go selector. `scripts/check/sdk/check-sdk-registry.mjs` already holds every one
// of those names to its SDK's form, and holds each report's names to its column, so nothing but
// a name can stand in a span. A span, not a file: a selector in a capability's `rule`, in any
// other field of the registry, in PARITY.md's prose, or in any other member of a report is still
// the leak this catches. A span is found by its file's own layout (the registry's key indented
// four spaces and its names further, a report's member indented two spaces and closed at the
// same indent), so a layout that moves stops the skip and fails loudly rather than skipping
// more. `scripts/check/check-no-internal-references.test.mjs` proves both halves.
const PUBLISHED_SPELLINGS = [
  { file: "sdk/registry.yaml", span: /^ {4}published:[^\n]*\n(?: {6,}\S[^\n]*\n)*/gm },
  { file: "sdk/PARITY.md", span: /^## Published names$[\s\S]*?(?=^## |(?![\s\S]))/gm },
  { file: /^sdk\/reports\/[a-z]+\.json$/, span: /^ {2}"published": \{(?:\}|[\s\S]*?^ {2}\})/gm },
];

// `handler` is also the STUDIO SDK's own word for a published thing: `sdk/SPEC.md`
// closes its verb set and `sdk/registry.yaml` claims capabilities against it. Denying
// it under `sdk/` would deny an SDK the right to name its own parts, so the rule below
// stops at that tree. Everywhere else the word can only mean a part of our server.
const NOT_SDK_VOCABULARY = /^(?!sdk\/)/;

// The named patterns, read from outside this repository.
//
// The file is a JSON array of
//   [{ "pattern": "...", "flags": "i", "why": "...", "specsOnly": true }]
//
// MOUNTAYA_LEAK_PATTERNS names it when it is set. Unset, the maintainers' copy is
// read from the private checkout beside this one when that checkout is present,
// and the run says which file it read, so a pass always names the vocabulary it
// passed against. The copy is a file of its own there. The other vocabulary that
// checkout keeps guards a different public repository, which names on purpose
// words this contract must not, and the reverse, so neither list can stand in for
// the other.
//
// With neither, only the shape rules run. That is the right default for an
// outside contributor, because the shape rules are the ones that catch a leak
// they could plausibly introduce, and it is announced on stderr rather than
// passing silently, so nobody mistakes a partial run for a clean one. Set but
// unreadable is a hard failure: that is the gate having lost its configuration,
// and a check that quietly weakens when its input goes missing is worse than no
// check at all.
const MAINTAINER_PATTERNS = join(ROOT, "..", "platform", ".agents", "leak-patterns.schemas.json");

const namedPatternsSource = () => {
  const configured = process.env.MOUNTAYA_LEAK_PATTERNS;
  if (configured !== undefined && configured !== "") return configured;
  return existsSync(MAINTAINER_PATTERNS) ? MAINTAINER_PATTERNS : undefined;
};

const loadNamedPatterns = (source) => {
  if (source === undefined) {
    console.error(
      "Note: MOUNTAYA_LEAK_PATTERNS is not set and the maintainers' copy is not checked out " +
        "beside this repository. Shape rules only; named vocabulary not checked.\n",
    );
    return [];
  }
  if (source === MAINTAINER_PATTERNS) {
    console.error(`Note: MOUNTAYA_LEAK_PATTERNS is not set; the named vocabulary is ${relative(ROOT, source)}.\n`);
  }

  const named = source === MAINTAINER_PATTERNS
    ? `The maintainers' copy at "${relative(ROOT, source)}"`
    : `MOUNTAYA_LEAK_PATTERNS at "${source}"`;
  let entries;
  try {
    entries = JSON.parse(readFileSync(source, "utf8"));
  } catch (error) {
    console.error(`${named} could not be read: ${error.message}`);
    process.exit(1);
  }

  if (!Array.isArray(entries)) {
    console.error(`${named} is not a JSON array of patterns.`);
    process.exit(1);
  }

  return entries.map(({ pattern, flags = "i", why, specsOnly }) => [
    new RegExp(pattern, flags),
    why ?? "names something internal",
    specsOnly ? SPECS_ONLY : undefined,
  ]);
};

// Shape rules. These name nothing, so they ship in the clear, and they catch
// the next leak rather than the last one. A package selector is a single shape
// however many symbols it could name, so the Go-selector rule needs no list of
// the ones to expect.
//
// Each rule is its pattern, why a match is a leak, the files it reads where it
// does not read every one, and the spans of a file it skips where it skips any.
//
// Illustrations here are deliberately invented rather than real. A comment that
// explains a rule by quoting the thing it caught republishes it, and this file
// exempts itself from its own scan, so nothing would notice.
//
// Code generators are deliberately not among them. A `\w+-codegen` shape reads
// `graphql-codegen` as a leak, and the README recommends that one to
// integrators: a public tool a caller may use is not an internal tool we use.
export const SHAPED = [
  // `[A-Z][a-z]` and not `[A-Z]+`: a Go exported identifier is CamelCase, so this
  // catches a `package.Symbol` selector while leaving `vMAJOR.MINOR.PATCH` alone.
  [/\b[A-Za-z][A-Za-z0-9]*\.[A-Z][a-z][A-Za-z0-9]*\b/, "a Go selector, not a wire fact", NOT_PLUGIN_IDS,
    PUBLISHED_SPELLINGS],
  [/\bmap\[string\]|\binterface\{\}|\buuid\.Nil\b/, "a Go identifier, not a wire fact"],
  [/\bNOT NULL\b|stored as a column/i, "describes storage, not the contract"],
  // `platform` sits in this list for a second reason as well as the first. As an actor it names
  // a component of ours the same way the others do, and it carries the additional problem of
  // being ambiguous to the audience: a document read by several language communities uses the word
  // for the ecosystem, the host application and the operating system, so a reader meets three
  // meanings and no way to tell which is meant. The replacement is whichever one is meant, said
  // plainly.
  [/\bthe (?:backend|frontend|worker|web app|gateway|platform)\b/i, "an internal component as an actor"],
  // The same defect one layer in. `handler`, `middleware`, `resolver` and `controller` name
  // parts of a server the caller cannot observe, address or choose between, so a sentence
  // built on one tells an integrator where OUR code sits instead of what the API does. They
  // are separated from the list above because the correction differs: a `backend` is usually
  // replaceable by the API itself, while a `handler` is usually a sentence that should have
  // been written in the passive or about the caller. `the resolver` is the one with an
  // innocent reading on the GraphQL surface, and it is denied anyway: a caller writes a
  // query, never a resolver, so the word can only be about our side of the wire.
  [/\bthe (?:handler|middleware|resolver|controller)\b/i, "an internal component as an actor", NOT_SDK_VOCABULARY],
  [/\bstaff[- ](?:only|managed)\b|\b(?:reachable|available|visible|usable) only (?:by|to)[\w ]*\bstaff\b/i, "describes a non-public trust boundary"],
  [/\bTODO\b|\bFIXME\b|\bHACK\b|\bXXX\b|\bWIP\b/i, "an unfinished note"],
  // A repository of ours named in a public document is a disclosure unless that
  // repository is itself public: it tells a reader an unpublished surface exists
  // and what it is called. The allowance is the repositories a reader can
  // actually fetch (the pinned shared components, the generated clients, and
  // this repository itself), and it is spelled as an allowance rather than a
  // deny-list so a new private repository is caught by default rather than when
  // someone remembers to add it. `@mountaya/` is the npm scope of the published packages, not a
  // repository, so a name the scope prefixes is left to the rules about packages. Nor is the
  // directory the release scripts keep their state in, inside git's own: a `mountaya` right after
  // `.git/`, or after the `)/` of `$(release_git_dir)/`, is a path in the clone, never a repository.
  [/(?<!@|\.git\/|\)\/)\bmountaya\/(?!helix\.(?:go|ts)\b|sdk-[a-z]+\b|schemas\b|ai\b)[\w.-]+/i,
    "names a repository that is not public"],
  // The same disclosure one level down, and the more durable half of it: a source
  // path into a service survives the repository being renamed, and it describes a
  // tree nobody outside can open. Nothing in a contract needs one.
  [/\bbackend\/[\w.*{}-]+\//i, "a path inside a service, not a wire fact"],
  // Contract prose uses a comma, a colon or a sentence break. Repo-wide rather
  // than narrowed to the specs, because the rule is: a description is rendered
  // into the customer's reference and into a doc comment in every generated
  // client, and the markdown beside it is the first thing an integrator reads on
  // the repository's front page. Both are public prose in the same voice.
  //
  // LICENSE and CODE_OF_CONDUCT.md are verbatim third-party texts and carry no em
  // dash. A verbatim text that does carry one is exempted by name rather than this
  // rule narrowed: a text we quote verbatim is not prose we wrote.
  [/\u2014/, "an em dash in public prose"],
  // A server-side translation key, presented as something a caller can branch
  // on. Its shape is a lowercase dotted identifier ending in a status word such
  // as `not_found`. A key is not part of the wire contract: an error `message` is
  // localized by `Accept-Language`, so a caller reads a sentence in their own
  // language, and a key appears in its place only when a translation is MISSING,
  // which is a server defect. An instruction to branch on one is therefore both
  // unfollowable and a disclosure of an internal vocabulary; `extensions.code` is
  // what a client branches on.
  //
  // Narrow on purpose. The rule matches that identifier in backticks, which is how
  // a key gets written down, and only when it ends in `not_found`, `invalid`,
  // `required`, `forbidden`, `conflict` or `unauthorized`. A dotted lowercase name
  // on its own is an ordinary thing in this contract (`extensions.metadata.pagination`
  // is one), so matching that shape alone would report the contract's own read
  // paths.
  [/`[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*\.(?:not_found|invalid|required|forbidden|conflict|unauthorized)`/,
    "a server-side locale key, which never reaches the wire"],
];

// The refs to the shared response components are deliberate and stay; it is
// only prose that must not name them.
const IGNORED_SPANS = [
  /https:\/\/raw\.githubusercontent\.com\/\S+/g,
  // Entire's hook commands in the shared agent settings name its own events, one of
  // which is `post-todo`. That is a command name, not a note left in the contract.
  /entire hooks [\w-]+ [\w-]+/g,
];
// The shared agent setup ships (AGENTS.md, .agents/, .claude/settings.json, the MCP
// configs), so it is scanned like everything else. What is skipped is the local half:
// a person's own settings, session worktrees, what Entire writes while a session
// runs, and the agent guide `entire brain setup` writes for this machine's Brain,
// which is Entire's prose, not this repository's. None of it can ship, because scripts/check/check-repository.sh asks the index about
// exactly these paths. Do not widen this skip without widening that script.
const SKIP_DIRS = new Set(["node_modules", ".git"]);
const SKIP_PATHS = new Set([
  ".claude/settings.local.json",
  ".claude/worktrees",
  ".entire/settings.local.json",
  ".entire/metadata",
  ".entire/logs",
  ".entire/tmp",
  ".entire/agent-guide.md",
]);
// The scanners, and nothing else. A scanner necessarily contains its own
// patterns, and several of the shape rules above embed the literal they look for,
// so each would report itself forever. The exemption hides nothing: each holds
// shape rules that name nothing, and the named vocabulary is in none of them to be
// exempted. check-commit-messages.mjs asks the unfinished-note question of the one
// surface this script cannot reach, a commit message, and it holds that vocabulary
// so the runner calling it does not have to spell it out. Every other file
// in the repository is scanned, decorators included.
const SKIP_FILES = new Set([
  "scripts/check/check-no-internal-references.mjs",
  "scripts/check/check-commit-messages.mjs",
]);
// Verbatim third-party texts, which this repository quotes and does not write, exempted by name
// as LICENSE would be. Google's TypeScript Style Guide is rendered into .agents/skills/ from
// mountaya/ai, which scans it there; its examples (`tableview.Item`, `DOM.Iterable`) have the
// shape of a Go selector. The skill's own SKILL.md, which Mountaya writes, is still scanned. The
// walk reads it a second time through Claude Code's link to the skill, under .claude/skills/.
const VERBATIM_FILES = new Set([
  ".agents/skills/mountaya-google-typescript/reference.md",
  ".claude/skills/mountaya-google-typescript/reference.md",
]);

const EXTENSIONS = [".yaml", ".yml", ".graphqls", ".md", ".json", ".cjs", ".mjs", ".sh", ".ts", ".js", ".txt", ".toml"];

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    if (SKIP_PATHS.has(relative(ROOT, path))) continue;
    let stats;
    try { stats = statSync(path); } catch { continue; } // a broken symlink is not a leak
    if (stats.isDirectory()) walk(path, out);
    else if (EXTENSIONS.some((extension) => entry.endsWith(extension))) out.push(path);
  }
  return out;
};

// A file as a rule reads it: the spans that rule skips in this file blanked, each character but
// a line break turned into a space so every line keeps its number, then its whitespace
// collapsed so a phrase matches across a wrap, and the ignored spans taken out.
const readAs = (name, raw, spansItSkips = []) => {
  let kept = raw;
  for (const { file, span } of spansItSkips) {
    // A file is named exactly, or, for the reports, one SDK's at a time by a pattern.
    const isTheFile = typeof file === "string" ? file === name : file.test(name);
    if (isTheFile) kept = kept.replace(span, (skipped) => skipped.replace(/[^\n]/g, " "));
  }
  let text = kept.replace(/\s+/g, " ");
  for (const span of IGNORED_SPANS) text = text.replace(span, " ");

  return { lines: kept.split("\n"), text };
};

/**
 * The leaks one shipped file holds: each distinct match of each rule that reads the file, named
 * by `name`, its path from the repository's root, with the line it is on. `rules` are the shape
 * rules, and the named ones where the maintainers' list was read.
 */
export const leaksIn = (name, raw, rules) => {
  const found = [];
  const whole = readAs(name, raw);

  for (const [pattern, why, whereItApplies, spansItSkips] of rules) {
    if (whereItApplies !== undefined && !whereItApplies.test(name)) continue;
    const { lines, text } = spansItSkips === undefined ? whole : readAs(name, raw, spansItSkips);
    // Every match, not just the first, so ten instances of one leak clear in one
    // run rather than ten.
    const seen = new Set();
    for (const match of text.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"))) {
      if (seen.has(match[0])) continue;
      seen.add(match[0]);
      // Whitespace was collapsed to match across wraps, so the line is found
      // by searching the text the rule read for the same token.
      const line = lines.findIndex((l) => l.includes(match[0]));
      const at = text.indexOf(match[0]);
      const context = text.slice(Math.max(0, at - 60), at + match[0].length + 60).trim();
      found.push(`${name}${line >= 0 ? `:${line + 1}` : ""}: ${why}: "${match[0]}"\n    ...${context}...`);
    }
  }

  return found;
};

// The scan runs where this script is run, and not where a test imports `leaksIn`, which reads
// neither the maintainers' list nor the tree.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const namedSource = namedPatternsSource();
  const named = loadNamedPatterns(namedSource);

  // The named-pattern file is skipped for the same reason this file is: it is a
  // list of patterns, so it matches every one of them. The maintainers' copy is
  // outside this tree and never walked; this is for a file MOUNTAYA_LEAK_PATTERNS
  // points at inside it, which must stay out of version control all the same.
  if (namedSource !== undefined) {
    SKIP_FILES.add(relative(ROOT, resolve(namedSource)));
  }

  const problems = [];
  for (const path of walk(ROOT)) {
    const name = relative(ROOT, path);
    if (SKIP_FILES.has(name) || VERBATIM_FILES.has(name)) continue;

    problems.push(...leaksIn(name, readFileSync(path, "utf8"), [...named, ...SHAPED]));
  }

  if (problems.length > 0) {
    console.error("Internal references found in documents that ship:\n");
    for (const problem of problems) console.error(`  ${problem}\n`);
    process.exit(1);
  }
  console.log("No internal references in any document that ships.");
}
