import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createBlockchainIqTools,
  blockchainIqBriefTool,
  blockchainIqEventRiskTool,
  blockchainIqTools,
  DEFAULT_BASE_URL,
} from "../src/index.js";

// All tests inject a fake fetch: no network, no real payment, no private key.

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

function settlementHeader(settlement: unknown): string {
  return Buffer.from(JSON.stringify(settlement), "utf8").toString("base64");
}

test("brief: success path unwraps data and parses settlement proof", async () => {
  const settlement = { payer: "0x0000000000000000000000000000000000000001", network: "eip155:8453", transaction: "0xabc" };
  const calls: string[] = [];
  const { blockchainIqBriefTool: brief } = createBlockchainIqTools({
    fetch: async (url) => {
      calls.push(url);
      return jsonResponse(
        { data: { btc: 100000 } },
        { headers: { "content-type": "application/json", "payment-response": settlementHeader(settlement) } },
      );
    },
  });

  const out = JSON.parse(await brief.invoke({}));
  assert.deepEqual(calls, [`${DEFAULT_BASE_URL}/brief`]);
  assert.deepEqual(out.data, { btc: 100000 });
  assert.deepEqual(out.settlement, settlement);
});

test("brief: body without a data field is returned as-is", async () => {
  const { blockchainIqBriefTool: brief } = createBlockchainIqTools({
    fetch: async () => jsonResponse({ hello: "world" }),
  });
  const out = JSON.parse(await brief.invoke({}));
  assert.deepEqual(out.data, { hello: "world" });
  assert.equal(out.settlement, null);
});

test("event-risk: parameters are assembled into the query string", async () => {
  const calls: string[] = [];
  const { blockchainIqEventRiskTool: risk } = createBlockchainIqTools({
    baseUrl: "https://example.invalid/api/", // trailing slash must be trimmed
    fetch: async (url) => {
      calls.push(url);
      return jsonResponse({ data: [] });
    },
  });

  await risk.invoke({ days: 14, minImportance: 2 });
  assert.deepEqual(calls, ["https://example.invalid/api/event-risk?days=14&minImportance=2"]);
});

test("event-risk: defaults are days=7 and minImportance=1", async () => {
  const calls: string[] = [];
  const { blockchainIqEventRiskTool: risk } = createBlockchainIqTools({
    fetch: async (url) => {
      calls.push(url);
      return jsonResponse({ data: [] });
    },
  });

  await risk.invoke({});
  assert.deepEqual(calls, [`${DEFAULT_BASE_URL}/event-risk?days=7&minImportance=1`]);
});

test("non-2xx response throws with status and body excerpt", async () => {
  const { blockchainIqBriefTool: brief } = createBlockchainIqTools({
    fetch: async () => new Response("insufficient funds", { status: 402 }),
  });

  await assert.rejects(() => brief.invoke({}), /HTTP 402 insufficient funds/);
});

test("missing settlement header yields settlement: null, not an error", async () => {
  const { blockchainIqBriefTool: brief } = createBlockchainIqTools({
    fetch: async () => jsonResponse({ data: { ok: true } }),
  });
  const out = JSON.parse(await brief.invoke({}));
  assert.equal(out.settlement, null);
});

test("corrupt settlement header yields settlement: null, not an error", async () => {
  const { blockchainIqBriefTool: brief } = createBlockchainIqTools({
    fetch: async () =>
      jsonResponse(
        { data: { ok: true } },
        { headers: { "content-type": "application/json", "x-payment-response": "!!!not-a-settlement!!!" } },
      ),
  });
  const out = JSON.parse(await brief.invoke({}));
  assert.deepEqual(out.data, { ok: true });
  assert.equal(out.settlement, null);
});

test("missing private key (and no injected fetch) gives a clear error", async () => {
  const saved = process.env.AGENT_PRIVATE_KEY;
  delete process.env.AGENT_PRIVATE_KEY;
  try {
    const { blockchainIqBriefTool: brief } = createBlockchainIqTools();
    await assert.rejects(() => brief.invoke({}), /Set AGENT_PRIVATE_KEY/);
  } finally {
    if (saved !== undefined) process.env.AGENT_PRIVATE_KEY = saved;
  }
});

test("invalid spend cap is rejected at setup time", () => {
  assert.throws(() => createBlockchainIqTools({ maxAmountPerPayment: 0 }), /maxAmountPerPayment/);
  assert.throws(() => createBlockchainIqTools({ maxAmountPerPayment: Number.NaN }), /maxAmountPerPayment/);
});

test("tool metadata: names, descriptions and parameter ranges are stable", async () => {
  assert.equal(blockchainIqBriefTool.name, "blockchain_iq_market_brief");
  assert.match(blockchainIqBriefTool.description, /\$0\.01/);
  assert.equal(blockchainIqEventRiskTool.name, "blockchain_iq_event_risk");
  assert.match(blockchainIqEventRiskTool.description, /\$0\.05/);
  assert.deepEqual(
    blockchainIqTools.map((t) => t.name),
    ["blockchain_iq_market_brief", "blockchain_iq_event_risk"],
  );

  const { blockchainIqEventRiskTool: risk } = createBlockchainIqTools({
    fetch: async () => jsonResponse({ data: [] }),
  });
  await assert.rejects(() => risk.invoke({ days: 0 }));
  await assert.rejects(() => risk.invoke({ days: 91 }));
  await assert.rejects(() => risk.invoke({ days: 1.5 }));
  await assert.rejects(() => risk.invoke({ minImportance: 4 }));
});
