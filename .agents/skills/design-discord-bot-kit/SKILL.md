---
name: design-discord-bot-kit
description: Design, implement, and review reusable Discord bot infrastructure in the discord-bot-kit repository. Use for package additions, public API changes, configuration loading, HTTP or SSE contracts, Discord client lifecycle and registries, backend or frontend core changes, Elysia or Svelte adapters, JSR publishing changes, dependency-boundary reviews, and changes to AEL contracts, verifiers, or .ael/ael.lock.
---

# Design Discord Bot Kit

Keep the reusable Bun library independent from bot-specific domains. Treat the
repository documentation as the architecture source of truth.

## Before editing

1. Read the relevant design documents in `docs/`. Start with
   `architecture.md`, `package-boundaries.md`, and the applicable ADR.
   Consult `public-api.md` for exports, `configuration.md` for settings,
   `communication.md` for HTTP and SSE, `bot-foundation.md` for Discord,
   and `minimum-integration.md` for consumer examples.
2. From the repository root, use `ael map` to choose an owner for new files.
   Run `ael contract <path>` before editing each existing package source or
   script. Identify prohibited imports, decisions, locked signatures and
   regression tests. For example, `ael contract packages/transport/src/http.ts`
   identifies the fetch receiver and response validation tests.
3. If the contract and docs disagree, compare the actual imports with
   `ael reconcile`, the boundary tests and the relevant ADR. Consult
   `ael history component.transport` for the transport example. Explain the
   discrepancy before revising a rule. If the CLI is missing, see the README
   for the version used in CI and report any checks left unverified.

## Implementation and AEL maintenance

- Keep reusable behavior framework-neutral and place framework integrations
  in adapters. Leave bot-specific domains in consumers. Do not modify
  `nicobot-v6`, `gbot-v8Engine`, or `botbase` without a migration request.
- Preserve Standard Schema validation of network inputs and outputs, including
  normalized legacy responses. Cover success, invalid input, external failure,
  cancellation and cleanup as applicable.
- For implementation-only changes, preserve existing contracts and bindings.
  Resolve accidental dependency violations in the implementation.
- For a new package, add its Component, ownership glob and `_deps` entry in
  `.ael/system.k`. For a changed dependency direction, update the dependency
  table, `tests/package-boundaries.test.ts`, the ADR and `_deps` together.
  Check ownership and imports with `ael reconcile`. Review type-only imports
  and package manifests separately.
- For a critical behavior change, review the corresponding operation in
  `.ael/operations.k`. Use `ael scan --anchors --path <file>` on both the
  implementation and its focused regression tests. Bind the exact symbols
  with `code` and `verified_by`. Keep the statement specific to what the
  tests demonstrate.
- Before running `ael lock`, review why a signature, verifier or binding
  changed. Inspect every reported delta, including unrelated changes.
  Review `ael diff --base HEAD`, `git diff HEAD -- .ael` and any new files.
  Keep `.ael/ael.lock` with the spec and leave `.ael/.gen/` untracked.
  Never edit hashes by hand or refresh the lock just to clear a failure.

## Verification

Run the Bun suite separately. AEL checks the bindings without executing tests.

```sh
bun run biome:write
bun run check
bun run test
bun run check:ael
```

When an intentional spec change triggers `model/readonly-spec`, review the
diff before using `bun run check:ael --yes`. In PR review, call out removed
or weakened checks even when CI passes. For browser fetch changes, also run
`bun scripts/check-chromium.ts <path-to-chrome-headless-shell>`.

## Release checks

Run `bun run jsr:dry-run` when exported symbols, dependencies, manifests, or
release metadata change.

Release Please rewrites JSON `extra-files` with expanded arrays. Keep the
Biome override for `**/jsr.json` at `json.formatter.expand: "always"` so the
generated release commit passes `bun run check`. If release tooling or manifest
formatting changes, validate the generated release-style `jsr.json` files
instead of checking only the pre-release working tree.
Keep `include-component-in-tag: false` so Release Please emits `vX.Y.Z`; the
publish script and manual retry input use that component-free tag format.
Publish JSR packages in a deterministic topological order derived from their
`workspace:` dependencies. Reject unknown workspace dependencies and cycles;
do not fall back to directory or package-name order.

## Package Placement

Use the package table in `docs/package-boundaries.md` and the ownership
map in `.ael/system.k`. The rationale for separating core and adapter packages
is in `docs/decisions/0001-initial-architecture.md`.

Create a new package only when the responsibility would otherwise force an
unrelated dependency or framework into an existing package.

## Registry and Voice Patterns

- Put reusable module discovery in `registry`, not `bot`. Generate sorted
  static imports and readonly arrays; keep lookup maps, duplicate policy, and
  entry lifecycle in the consumer.
- Allow registry sources to select default or named exports and validate them
  at generation time. Exclude tests, declarations, and the output file. Commit
  generated source and provide a stale check.
- Directory scanning and dynamic imports are generation-time behavior only.
  Runtime bot code must use the generated static imports.
- Keep `voice` separate from `bot` so `@discordjs/voice` is optional for
  non-voice consumers. Limit it to one-guild connection lifecycle, Ready
  waiting, bounded recovery, cancellation, hooks, and cleanup.
- Keep audio players, speakers/listeners, queues, persistence, status syncing,
  and guild-level connection managers in consumers.
- Prefer responsibility files with a barrel-only `index.ts`. Split types,
  errors, adapters, async utilities, discovery, generation, and lifecycle
  logic once an entrypoint starts owning multiple concerns.

## Runtime contracts

- Redact direct and file-based secrets, reject simultaneous values, and keep
  configuration checks free of file writes.
- Bind default HTTP fetch to the global receiver and call injected fetch
  standalone. Validate normalized JSON against the contract.
- Keep authentication local to each Elysia request. Test SSE queue overflow
  and revocation with other subscribers still connected.
- Require an explicit scope for command replacement. Check button ownership
  before changing state and accept each confirmation only once.

## JSR Documentation

- Add JSDoc to every exported class, function, interface, type, option object,
  error, and non-obvious constant. JSR renders this documentation as the public
  API reference.
- Document behavior and contracts rather than restating the TypeScript name:
  ownership, defaults, validation, cancellation, failure modes, idempotency,
  cleanup, and whether an operation runs at generation time or runtime.
- Add `@param`, `@returns`, and `@throws` where they clarify behavior. Include a
  short `@example` for generators, lifecycle controllers, or APIs whose correct
  call sequence is not obvious.
- Keep internal helpers unexported. Do not expose implementation details merely
  to make them documentable.
- Treat missing or stale public JSDoc as a release issue alongside slow types.
  Inspect the JSR dry-run file list and warnings before considering publication
  validation complete.

## Consumer Skill Maintenance

`use-discord-bot-kit` is the consumer-facing skill for applications that use
the published libraries. Whenever a public API, runtime contract, required
option, response shape, lifecycle rule, or recommended integration workflow
changes, review and update `.agents/skills/use-discord-bot-kit/SKILL.md` and its
applicable references in the same change. Keep that skill aligned with the
latest supported library behavior, while preserving its rule to inspect the
consumer's installed package version as the primary source of truth.

## Design Guardrails

- Support Bun as the only guaranteed runtime.
- Prefer Web standard APIs inside framework-neutral packages.
- Keep JSR public symbols explicitly typed and documented.
- Do not bypass JSR slow-type checks.
- Keep commands and events statically registered; do not add runtime directory
  scanning.
- Keep Bun-time registry validation imports fully dynamic with `import(fileUrl)`.
  JSR rewrites statically prefixed `file://` templates into package-relative
  paths, which breaks absolute consumer-module loading after publication. The
  resulting unanalyzable-dynamic-import diagnostic is the one accepted JSR
  dry-run exception for `registry`.
- Keep realtime v0.1 behavior on SSE. Add WebSocket only after an explicit
  architecture decision.
- Never expose configured secrets in errors or logs.
- Avoid compatibility layers unless a consumer requirement explicitly needs
  one.
