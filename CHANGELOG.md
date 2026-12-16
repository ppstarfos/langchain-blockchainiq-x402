# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-16

### Added

- `createBlockchainIqTools(options?)` factory with dependency injection:
  inject a `fetch` implementation, a `privateKey`, a custom `baseUrl`,
  or a per-payment spend cap (`maxAmountPerPayment`). Defaults are
  unchanged: key from `AGENT_PRIVATE_KEY`, $0.60 cap.
- `src/index.ts` as the single public entry point, re-exporting the tools,
  the factory, `createPaidFetch`, defaults, and the option types.
- Unit tests (`node:test`, injected fake fetch — no network, no real
  payments) covering the brief success path, settlement-proof parsing,
  event-risk parameter assembly and defaults, non-2xx errors,
  missing/corrupt settlement headers, and the missing-private-key error.
- CI workflow (`.github/workflows/ci.yml`): typecheck + tests on Node 20
  for every push and pull request.
- `examples/agent.ts`: full usage example with explicit options.
- This changelog and a contributing guide.

### Changed

- `createPaidFetch` now accepts the same options object.
- `package.json`: version 0.2.0, `main`/`types`/`exports`/`files` fields,
  `test` and `example:agent` scripts. Still `private: true`, no new
  runtime dependencies.

Tool names, parameters, prices, and default behavior are unchanged from 0.1.0.

## [0.1.0] - 2026-11-09

### Added

- Initial release: `blockchain_iq_market_brief` ($0.01) and
  `blockchain_iq_event_risk` ($0.05) LangChain tools for the Blockchain IQ
  x402 pay-per-call crypto data API, paid in USDC on Base via x402 v2
  (`@x402/fetch` + `@x402/evm`), with a $0.60 per-payment spend cap and
  settlement proof returned with every call.
