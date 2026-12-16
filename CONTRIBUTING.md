# Contributing

Issues and pull requests are welcome. If you find a bug or want another
Blockchain IQ endpoint wrapped as a tool, please open an issue describing
the use case first.

## Development

Requirements: Node.js 18 or newer.

```bash
git clone https://github.com/ppstarfos/langchain-blockchainiq-x402.git
cd langchain-blockchainiq-x402
npm install
npm run typecheck   # tsc --noEmit
npm test            # unit tests, fake fetch — no network, no real payments
```

The tests inject a fake `fetch` via `createBlockchainIqTools({ fetch })`,
so they never touch the network and never spend anything. Please keep it
that way: new behavior should come with a test that runs offline.

To try a real paid call you need a dedicated wallet with a little USDC
on Base:

```bash
cp .env.example .env   # set AGENT_PRIVATE_KEY
npm run example        # one $0.01 market-brief call
```

## Safety rules

- **Never commit a private key** or a filled-in `.env`. The key is read
  from the `AGENT_PRIVATE_KEY` environment variable only.
- Use a dedicated wallet with a small balance for any live testing —
  never a main wallet.
- Keep the per-payment spend cap in place. If you raise the default,
  explain why in the pull request.

## Pull requests

- Keep tool names, parameter schemas, and prices stable unless the API
  itself changes; agents in the wild depend on them.
- Run `npm run typecheck` and `npm test` before opening the PR — CI runs
  the same checks.
- Note user-visible changes in `CHANGELOG.md` under an "Unreleased"
  heading.
