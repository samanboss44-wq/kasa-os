import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postVerifyTx } from "@/app/api/checkout/verify-tx/route";
import { verifyLicenseKey } from "@/lib/license";
import {
  ERC20_TRANSFER_TOPIC0,
  TRON_USDT_BASE58,
  TRON_USDT_HEX41,
  decodeTronBase58Address,
  encodeTronBase58Address,
  verifyOnChainStablecoinPayment,
} from "@/lib/onchain-verifier";
import { prisma } from "@/lib/prisma";

const ENV_KEYS = [
  "KASA_DIRECT_USDT_ADDRESS",
  "KASA_DIRECT_EVM_ADDRESS",
  "KASA_EVM_RPC_URL",
  "KASA_TRONGRID_API_URL",
  "RESEND_API_KEY",
  "KASA_LICENSE_SECRET",
] as const;

const MERCHANT_TRON_HEX41 = "4111223344556677889900aabbccddeeff00112233";
const MERCHANT_TRON_BASE58 = encodeTronBase58Address(MERCHANT_TRON_HEX41);
const MERCHANT_EVM_ADDRESS = "0x71c7656ec7ab88b098defb751b7401b5f6d8976f";
const OTHER_EVM_ADDRESS = "0x000000000000000000000000000000000000dead";

const TEST_REPLAY_TX_HEX =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

function padTopicAddress(addr0x: string): string {
  return `0x${addr0x.replace(/^0x/i, "").toLowerCase().padStart(64, "0")}`;
}

function encodeUint256Hex(val: bigint): string {
  return `0x${val.toString(16).padStart(64, "0")}`;
}

describe("Zero-Middleman On-Chain USDT/USDC Verifier & Replay Protection", () => {
  const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    for (const key of ENV_KEYS) {
      const val = savedEnv[key];
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    await prisma.auditEvent.deleteMany({
      where: { id: `tx:${TEST_REPLAY_TX_HEX}` },
    });
  });

  afterAll(async () => {
    await prisma.workspace.deleteMany({
      where: { slug: "__kasa_tx_registry__" },
    });
  });

  it("decodes & encodes TRON Base58Check addresses with double-SHA-256 checksum verification", () => {
    expect(decodeTronBase58Address(TRON_USDT_BASE58)).toBe(TRON_USDT_HEX41);
    expect(encodeTronBase58Address(TRON_USDT_HEX41)).toBe(TRON_USDT_BASE58);

    expect(decodeTronBase58Address(MERCHANT_TRON_BASE58)).toBe(
      MERCHANT_TRON_HEX41
    );

    // Tampered last character must fail Base58Check double-SHA-256 checksum
    const tampered = `${TRON_USDT_BASE58.slice(0, -1)}u`;
    expect(() => decodeTronBase58Address(tampered)).toThrow(/checksum/i);
  });

  it("verifies TRON TRC20 USDT transfers via TronGrid v1 events and rejects wrong recipient, insufficient amount, or >7d stale tx", async () => {
    const nowMs = 1_735_500_000_000;
    const validTx = "11".repeat(32);

    // 1. Valid $199 PRO payment (198.50 USDT -> passes 1 USDT exchange fee tolerance!)
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              block_number: 68123456,
              block_timestamp: nowMs - 60_000,
              contract_address: TRON_USDT_BASE58,
              event_name: "Transfer",
              _unconfirmed: false,
              result: {
                from: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
                to: `0x${MERCHANT_TRON_HEX41.slice(2)}`, // ABI 0x<40-hex> format returned by TronGrid
                value: "198500000", // 198.50 USDT (6 decimals)
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    ) as unknown as typeof fetch;

    const okResult = await verifyOnChainStablecoinPayment({
      network: "TRC20",
      txHash: validTx,
      expectedUsd: 199,
      merchantTronAddress: MERCHANT_TRON_BASE58,
      nowMs,
    });
    expect(okResult.verified).toBe(true);
    expect(okResult.network).toBe("TRC20");
    expect(okResult.tokenSymbol).toBe("USDT");
    expect(okResult.amountFormatted).toBe("198.50");
    expect(okResult.recipient).toBe(MERCHANT_TRON_BASE58);

    // 2. Insufficient amount (150 USDT for $199 tier) -> rejected
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              block_timestamp: nowMs - 60_000,
              contract_address: TRON_USDT_BASE58,
              event_name: "Transfer",
              _unconfirmed: false,
              result: {
                to: MERCHANT_TRON_BASE58,
                value: "150000000",
              },
            },
          ],
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const lowResult = await verifyOnChainStablecoinPayment({
      network: "TRC20",
      txHash: validTx,
      expectedUsd: 199,
      merchantTronAddress: MERCHANT_TRON_BASE58,
      nowMs,
    });
    expect(lowResult.verified).toBe(false);
    expect(lowResult.error).toMatch(/Insufficient USDT/i);

    // 3. Wrong recipient -> rejected
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              block_timestamp: nowMs - 60_000,
              contract_address: TRON_USDT_BASE58,
              event_name: "Transfer",
              _unconfirmed: false,
              result: {
                to: TRON_USDT_BASE58,
                value: "199000000",
              },
            },
          ],
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const wrongRecipient = await verifyOnChainStablecoinPayment({
      network: "TRC20",
      txHash: validTx,
      expectedUsd: 199,
      merchantTronAddress: MERCHANT_TRON_BASE58,
      nowMs,
    });
    expect(wrongRecipient.verified).toBe(false);
    expect(wrongRecipient.error).toMatch(/recipient does not match/i);

    // 4. Stale transaction (>7 days old) -> rejected
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              block_timestamp: nowMs - 9 * 24 * 60 * 60 * 1000,
              contract_address: TRON_USDT_BASE58,
              event_name: "Transfer",
              _unconfirmed: false,
              result: {
                to: MERCHANT_TRON_BASE58,
                value: "199000000",
              },
            },
          ],
        }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;

    const staleResult = await verifyOnChainStablecoinPayment({
      network: "TRC20",
      txHash: validTx,
      expectedUsd: 199,
      merchantTronAddress: MERCHANT_TRON_BASE58,
      nowMs,
    });
    expect(staleResult.verified).toBe(false);
    expect(staleResult.error).toMatch(/older than 7 days/i);

    // 5. Fallback to FullNode `/wallet/gettransactioninfobyid` when `/v1/transactions/.../events` returns empty
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/events")) {
        return new Response(JSON.stringify({ success: true, data: [] }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({
          id: validTx,
          blockNumber: 68123500,
          blockTimeStamp: nowMs - 10_000,
          receipt: { result: "SUCCESS" },
          log: [
            {
              address: TRON_USDT_HEX41.slice(2),
              topics: [
                ERC20_TRANSFER_TOPIC0.slice(2),
                "00".repeat(32),
                MERCHANT_TRON_HEX41.slice(2).padStart(64, "0"),
              ],
              data: (24_000_000n).toString(16).padStart(64, "0"),
            },
          ],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const fallbackOk = await verifyOnChainStablecoinPayment({
      network: "TRC20",
      txHash: validTx,
      expectedUsd: 24,
      merchantTronAddress: MERCHANT_TRON_BASE58,
      nowMs,
    });
    expect(fallbackOk.verified).toBe(true);
    expect(fallbackOk.amountFormatted).toBe("24.00");
  });

  it("verifies EVM ERC-20 Transfer logs across 6-decimal Polygon USDC and 18-decimal BSC USDT", async () => {
    const nowSec = 1_735_500_000;
    const nowMs = nowSec * 1000;
    const evmTx = `0x${"22".repeat(32)}`;

    const mockEvmRpc = (opts: {
      status?: string;
      contract: string;
      to: string;
      amountUnits: bigint;
    }) =>
      vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        const rpcReq = JSON.parse(String(init?.body)) as { method: string };
        if (rpcReq.method === "eth_getBlockByNumber") {
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: 2,
              result: { timestamp: `0x${(nowSec - 120).toString(16)}` },
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: {
              status: opts.status ?? "0x1",
              blockNumber: "0x100",
              logs: [
                {
                  address: opts.contract,
                  topics: [
                    ERC20_TRANSFER_TOPIC0,
                    padTopicAddress(OTHER_EVM_ADDRESS),
                    padTopicAddress(opts.to),
                  ],
                  data: encodeUint256Hex(opts.amountUnits),
                },
              ],
            },
          }),
          { status: 200 }
        );
      });

    // 1. Polygon 6-decimal native USDC (`0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`) for $599 AGENCY
    globalThis.fetch = mockEvmRpc({
      contract: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
      to: MERCHANT_EVM_ADDRESS,
      amountUnits: 599_000_000n,
    }) as unknown as typeof fetch;

    const polyOk = await verifyOnChainStablecoinPayment({
      network: "POLYGON",
      txHash: evmTx,
      expectedUsd: 599,
      merchantEvmAddress: MERCHANT_EVM_ADDRESS,
      nowMs,
    });
    expect(polyOk.verified).toBe(true);
    expect(polyOk.network).toBe("POLYGON");
    expect(polyOk.tokenSymbol).toBe("USDC");
    expect(polyOk.amountFormatted).toBe("599.00");

    // 2. BSC 18-decimal USDT (`0x55d398326f99059ff775485246999027b3197955`) for $199 PRO (overflows JS Number, exact with BigInt!)
    globalThis.fetch = mockEvmRpc({
      contract: "0x55d398326f99059ff775485246999027b3197955",
      to: MERCHANT_EVM_ADDRESS,
      amountUnits: 199n * 10n ** 18n,
    }) as unknown as typeof fetch;

    const bscOk = await verifyOnChainStablecoinPayment({
      network: "BSC",
      txHash: evmTx,
      expectedUsd: 199,
      merchantEvmAddress: MERCHANT_EVM_ADDRESS,
      nowMs,
    });
    expect(bscOk.verified).toBe(true);
    expect(bscOk.network).toBe("BSC");
    expect(bscOk.tokenSymbol).toBe("USDT");
    expect(bscOk.amountFormatted).toBe("199.00");

    // 3. Reverted EVM transaction (`status: "0x0"`) -> rejected
    globalThis.fetch = mockEvmRpc({
      status: "0x0",
      contract: "0x55d398326f99059ff775485246999027b3197955",
      to: MERCHANT_EVM_ADDRESS,
      amountUnits: 199n * 10n ** 18n,
    }) as unknown as typeof fetch;

    const reverted = await verifyOnChainStablecoinPayment({
      network: "BSC",
      txHash: evmTx,
      expectedUsd: 199,
      merchantEvmAddress: MERCHANT_EVM_ADDRESS,
      nowMs,
    });
    expect(reverted.verified).toBe(false);
    expect(reverted.error).toMatch(/reverted/i);

    // 4. Wrong recipient on Polygon -> rejected
    globalThis.fetch = mockEvmRpc({
      contract: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f",
      to: OTHER_EVM_ADDRESS,
      amountUnits: 199_000_000n,
    }) as unknown as typeof fetch;

    const wrongTo = await verifyOnChainStablecoinPayment({
      network: "POLYGON",
      txHash: evmTx,
      expectedUsd: 199,
      merchantEvmAddress: MERCHANT_EVM_ADDRESS,
      nowMs,
    });
    expect(wrongTo.verified).toBe(false);
    expect(wrongTo.error).toMatch(/recipient does not match/i);
  });

  it("mints license key on first POST /api/checkout/verify-tx claim and blocks replay attacks with HTTP 409 Conflict", async () => {
    process.env.KASA_DIRECT_USDT_ADDRESS = MERCHANT_TRON_BASE58;

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              block_timestamp: Date.now() - 30_000,
              contract_address: TRON_USDT_BASE58,
              event_name: "Transfer",
              _unconfirmed: false,
              result: {
                to: MERCHANT_TRON_BASE58,
                value: "199000000",
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    // 1. First claim succeeds (`200 OK`) and returns self-verifying `KASA-PRO-*` key
    const firstRes = await postVerifyTx(
      new Request("http://localhost:3100/api/checkout/verify-tx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tier: "PRO",
          network: "TRC20",
          txHash: TEST_REPLAY_TX_HEX,
          email: "selfcustody@studio.io",
          orgName: "Sovereign Studio",
        }),
      })
    );

    expect(firstRes.status).toBe(200);
    const firstJson = await firstRes.json();
    expect(firstJson.ok).toBe(true);
    expect(firstJson.tier).toBe("PRO");
    expect(firstJson.licenseKey).toMatch(/^AUREX-PRO-/);
    expect(verifyLicenseKey(firstJson.licenseKey).valid).toBe(true);
    expect(firstJson.onChain).toEqual({
      network: "TRC20",
      txHash: TEST_REPLAY_TX_HEX,
      token: "USDT",
      amount: "199.00",
      recipient: MERCHANT_TRON_BASE58,
    });

    // 2. Second claim with the SAME TXID (even uppercase / 0x-prefixed) is blocked with 409 Conflict BEFORE calling RPC!
    fetchMock.mockClear();
    const replayRes = await postVerifyTx(
      new Request("http://localhost:3100/api/checkout/verify-tx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tier: "AGENCY",
          network: "TRC20",
          txHash: `0x${TEST_REPLAY_TX_HEX.toUpperCase()}`,
          email: "attacker@replay.io",
          orgName: "Replay Attacker",
        }),
      })
    );

    expect(replayRes.status).toBe(409);
    const replayJson = await replayRes.json();
    expect(replayJson.error).toMatch(/already been used/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
