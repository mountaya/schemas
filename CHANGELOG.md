# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

What this file versions is the **contract**, not a package. `VERSION` carries the tag, the
bump rules are in the README, and the SDK generated from these documents,
[`@mountaya/client`](https://entire.com/et/mountaya/sdk-typescript), records the tag it was
generated from in a `SCHEMA_VERSION` constant. The SDKs built on top of that one carry no
such constant, because they hold no generated code. So an entry here is a change some
caller, in some language, can observe.

An entry names the operation, field or schema that moved. "Updated the bundles" is not an
entry: the bundles are rebuilt on every change whether or not anything moved in them.

## [v0.7.0] - 2026-11-02

Initial public release.
