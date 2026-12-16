// LangChain tool wrapping the Blockchain IQ x402 pay-per-call crypto data API.
// Source of truth for the payment flow: https://www.blockchainiq.co/agents
// (official copy-paste example uses @x402/fetch + @x402/evm + viem, x402 v2,
// USDC on Base eip155:8453, no account / no API key).
// The cheapest qualifying call is the market brief: GET /api/x402/v1/brief ($0.01).

import { DynamicStructuredTool } from "@langchain/core/tools";
import { wrapFetchWithPayment, x402Client, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import { z } from "zod";

export const DEFAULT_BASE_URL = "https://www.blockchainiq.co/api/x402/v1";

/**
 * The dearest Blockchain IQ call is $2.00; cap a single payment at $0.60
 * so a typo can never spend more than the brief/event-risk calls need.
 */
export const DEFAULT_MAX_AMOUNT_PER_PAYMENT = 0.6;

/** Minimal fetch shape the tools need; injectable for tests. */
export type FetchLike = (input: string) => Promise<Response>;

export interface BlockchainIqOptions {
  /**
   * Private key of a dedicated wallet holding a little USDC on Base.
   * Defaults to the AGENT_PRIVATE_KEY environment variable.
   * Ignored when `fetch` is injected.
   */
  privateKey?: string;
  /** API base URL. Defaults to https://www.blockchainiq.co/api/x402/v1 */
  baseUrl?: string;
  /** Per-payment spend cap in USD. Defaults to 0.6. */
  maxAmountPerPayment?: number;
  /**
   * A fetch implementation that already handles x402 payment
   * (e.g. the result of createPaidFetch, or a fake in tests).
   * When provided, no private key is required.
   */
  fetch?: FetchLike;
}

function resolveMaxAmountPerPayment(options: BlockchainIqOptions): number {
  const max = options.maxAmountPerPayment ?? DEFAULT_MAX_AMOUNT_PER_PAYMENT;
  if (!Number.isFinite(max) || max <= 0) {
    throw new Error(`maxAmountPerPayment must be a positive number, got ${max}.`);
  }
  return max;
}

function resolveBaseUrl(options: BlockchainIqOptions): string {
  return (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/** Build a fetch wrapper that answers HTTP 402 with a signed USDC payment on Base. */
export function createPaidFetch(options: BlockchainIqOptions = {}): FetchLike {
  const key = options.privateKey ?? process.env.AGENT_PRIVATE_KEY;
  if (!key) throw new Error("Set AGENT_PRIVATE_KEY (a dedicated wallet holding a little USDC on Base).");
  const account = privateKeyToAccount(key as `0x${string}`);
  const client = x402Client.fromConfig({
    schemes: [{ network: "eip155:*", client: new ExactEvmScheme(account) }],
    spendControls: { maxAmountPerPayment: resolveMaxAmountPerPayment(options) },
  });
  return wrapFetchWithPayment(fetch, client) as FetchLike;
}

const briefSchema = z.object({});

const eventRiskSchema = z.object({
  days: z.number().int().min(1).max(90).default(7).describe("Lookahead window in days (1-90, default 7)."),
  minImportance: z.number().int().min(1).max(3).default(1).describe("Minimum event importance 1-3 (default 1 = everything)."),
});

async function paidGet(path: string, options: BlockchainIqOptions): Promise<string> {
  const payFetch = options.fetch ?? createPaidFetch(options);
  const res = await payFetch(`${resolveBaseUrl(options)}${path}`);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Blockchain IQ call failed: HTTP ${res.status} ${text.slice(0, 300)}`);
  }
  const body = await res.json();
  // Proof of settlement: payer, network and transaction hash. A missing or
  // undecodable header must not fail the call — the data is already paid for.
  const header = res.headers.get("payment-response") ?? res.headers.get("x-payment-response") ?? "";
  let settlement: unknown = null;
  if (header) {
    try {
      settlement = decodePaymentResponseHeader(header);
    } catch {
      try {
        settlement = JSON.parse(Buffer.from(header, "base64").toString("utf8"));
      } catch {
        settlement = null;
      }
    }
  }
  return JSON.stringify({ data: body.data ?? body, settlement });
}

export interface BlockchainIqTools {
  blockchainIqBriefTool: DynamicStructuredTool<typeof briefSchema>;
  blockchainIqEventRiskTool: DynamicStructuredTool<typeof eventRiskSchema>;
  blockchainIqTools: DynamicStructuredTool[];
}

/**
 * Create the Blockchain IQ tools with custom options (injected fetch,
 * private key, base URL, or spend cap). With no options the behavior is
 * identical to the default exported tools: the key comes from
 * AGENT_PRIVATE_KEY and each call pays via x402 with a $0.60 cap.
 */
export function createBlockchainIqTools(options: BlockchainIqOptions = {}): BlockchainIqTools {
  // Validate eagerly so a bad cap fails at setup time, not mid-agent-loop.
  resolveMaxAmountPerPayment(options);

  const blockchainIqBriefTool = new DynamicStructuredTool({
    name: "blockchain_iq_market_brief",
    description:
      "Crypto market brief in one parameter-free call ($0.01, paid in USDC on Base via x402): " +
      "BTC, ETH, SOL and XRP prices with 24h/7d/30d moves, scheduled macro and crypto events in the next 48 hours, and short risk flags. " +
      "Use as the opening call of a trading, portfolio or research agent loop.",
    schema: briefSchema,
    func: async () => paidGet("/brief", options),
  });

  const blockchainIqEventRiskTool = new DynamicStructuredTool({
    name: "blockchain_iq_event_risk",
    description:
      "Scheduled market-moving events for the next N days ($0.05, paid in USDC on Base via x402): " +
      "US data releases with times, FOMC/ECB/BoJ decisions, Treasury auctions and dated crypto milestones, each with importance 1-3 and source. " +
      "Use before any trade to know what is on the calendar.",
    schema: eventRiskSchema,
    func: async ({ days, minImportance }) =>
      paidGet(`/event-risk?days=${days}&minImportance=${minImportance}`, options),
  });

  return {
    blockchainIqBriefTool,
    blockchainIqEventRiskTool,
    blockchainIqTools: [blockchainIqBriefTool, blockchainIqEventRiskTool],
  };
}

const defaults = createBlockchainIqTools();

export const blockchainIqBriefTool = defaults.blockchainIqBriefTool;
export const blockchainIqEventRiskTool = defaults.blockchainIqEventRiskTool;
export const blockchainIqTools = defaults.blockchainIqTools;
