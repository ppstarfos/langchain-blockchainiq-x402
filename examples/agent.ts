// Full usage example: build the tools with explicit options and call them.
//
// Run (makes two real paid calls, $0.01 + $0.05 in USDC on Base):
//   AGENT_PRIVATE_KEY=0x... npm run example:agent
//
// In a real agent you would not call the tools directly like this — you
// pass `blockchainIqTools` to your LangChain agent alongside its other
// tools, and the model decides when a brief or an event-risk scan is
// worth paying for, e.g.:
//
//   import { createBlockchainIqTools } from "../src/index.js";
//   const { blockchainIqTools } = createBlockchainIqTools();
//   const agent = createYourAgent({ tools: [...yourOtherTools, ...blockchainIqTools] });
//
// (Agent construction depends on the framework you use, so it is left as
// a sketch; everything below runs with only this package's dependencies.)

import { createBlockchainIqTools } from "../src/index.js";

const { blockchainIqBriefTool, blockchainIqEventRiskTool } = createBlockchainIqTools({
  // privateKey defaults to process.env.AGENT_PRIVATE_KEY.
  // Lower the per-payment cap if you want a tighter leash than $0.60:
  maxAmountPerPayment: 0.1,
});

console.log("== Market brief ($0.01) ==");
console.log(await blockchainIqBriefTool.invoke({}));

console.log("\n== Event risk, next 14 days, importance >= 2 ($0.05) ==");
console.log(await blockchainIqEventRiskTool.invoke({ days: 14, minImportance: 2 }));
