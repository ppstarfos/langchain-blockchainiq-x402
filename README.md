# LangChain tools for the Blockchain IQ x402 API

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)

Two LangChain `DynamicStructuredTool`s that call the Blockchain IQ pay-per-call
crypto data API through the [x402 protocol](https://www.x402.org/) — paid per
request in USDC on Base (eip155:8453), with **no account and no API key**.

Your agent's wallet is the credential: an unpaid request returns HTTP 402,
the tool signs a payment with `@x402/fetch` + `@x402/evm` (x402 v2), retries,
and returns the data together with the settlement proof (payer, network,
transaction hash).

## Tools

| Tool | Endpoint | Price | What it returns |
| --- | --- | --- | --- |
| `blockchain_iq_market_brief` | `GET /api/x402/v1/brief` | $0.01 | BTC / ETH / SOL / XRP prices with 24h / 7d / 30d changes, plus market events in the next 48 hours |
| `blockchain_iq_event_risk` | `GET /api/x402/v1/event-risk` | $0.05 | Upcoming market-moving events with risk/importance scoring |

### `blockchain_iq_event_risk` parameters

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `days` | number (1–90) | `7` | How many days ahead to scan for events |
| `minImportance` | number (1–3) | `1` | Minimum event importance to include |

## Safety

- A spend control caps any single payment at **$0.60**, so a typo can never
  spend more than these calls need.
- The private key is read from the `AGENT_PRIVATE_KEY` environment variable
  only. It is never logged or sent anywhere except as a payment signature.
- Use a dedicated wallet funded with a small amount of Base USDC.
  **Never use a main wallet, and never commit a private key.**

## Requirements

- Node.js 18 or newer
- A wallet holding a small amount of USDC on Base

## Quick start

```bash
git clone https://github.com/ppstarfos/langchain-blockchainiq-x402.git
cd langchain-blockchainiq-x402
npm install
cp .env.example .env   # set AGENT_PRIVATE_KEY to a dedicated wallet with a little Base USDC
npm run example        # runs the $0.01 brief call and prints data + settlement proof
```

To verify the types without making a paid call:

```bash
npm run typecheck
```

## Use in an agent

```ts
import { blockchainIqTools } from "./src/blockchainiq.js";

// Pass blockchainIqTools to your LangChain agent alongside its other tools.
// The agent decides when a market brief or an event-risk scan is worth
// $0.01–$0.05 and pays for it automatically via x402.
```

You can also invoke a tool directly:

```ts
import { blockchainIqBriefTool, blockchainIqEventRiskTool } from "./src/blockchainiq.js";

const brief = await blockchainIqBriefTool.invoke({});
console.log(brief);

const risk = await blockchainIqEventRiskTool.invoke({ days: 14, minImportance: 2 });
console.log(risk);
```

Each call returns a JSON string shaped as `{ "data": ..., "settlement": ... }`,
where `settlement` carries the on-chain payment proof (payer, network,
transaction hash) when the API provides it.

## How it works

1. The tool sends a plain `GET` request to the Blockchain IQ x402 endpoint.
2. The API replies `402 Payment Required` with payment terms.
3. `@x402/fetch` signs a USDC payment authorization on Base with the wallet
   from `AGENT_PRIVATE_KEY` (subject to the $0.60 per-payment cap) and retries.
4. The API settles the payment and returns the data; the tool surfaces both
   the data and the settlement proof to the agent.

## Contributing

Issues and pull requests are welcome. If you find a bug or want another
Blockchain IQ endpoint wrapped as a tool, please open an issue describing
the use case.

## License

[MIT](./LICENSE) © 2026 ppstarfos
