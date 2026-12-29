import { createHash } from "node:crypto";

export type SupportedOnChainNetwork = "TRC20" | "POLYGON" | "ARBITRUM" | "BSC";

export interface VerifyOnChainPaymentParams {
  network: SupportedOnChainNetwork | string;
  txHash: string;
  expectedUsd: number;
  merchantTronAddress?: string;
  merchantEvmAddress?: string;
  nowMs?: number;
}

export interface OnChainVerificationResult {
  verified: boolean;
  network?: SupportedOnChainNetwork;
  txHash?: string;
  tokenSymbol?: "USDT" | "USDC";
  amountFormatted?: string;
  recipient?: string;
  blockTimestampMs?: number;
  error?: string;
}

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/**
 * Official TRON Mainnet Tether USDT (TRC20) contract:
 * Base58Check: `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`
 * 21-byte Hex: `41a614f803b6fd780986a42c78ec9c7f77e6ded13c`
 */
export const TRON_USDT_BASE58 = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
export const TRON_USDT_HEX41 = "41a614f803b6fd780986a42c78ec9c7f77e6ded13c";
export const TRON_USDT_DECIMALS = 6;

/**
 * Standard ERC-20 / TRC-20 `Transfer(address indexed from, address indexed to, uint256 value)` topic0
 */
export const ERC20_TRANSFER_TOPIC0 =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export const MAX_TX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_FUTURE_DRIFT_MS = 15 * 60 * 1000; // 15 minutes clock tolerance

interface EvmTokenSpec {
  symbol: "USDT" | "USDC";
  address: string;
  decimals: number;
}

export const EVM_CHAIN_CONFIG: Record<
  Exclude<SupportedOnChainNetwork, "TRC20">,
  {
    defaultRpcUrl: string;
    envRpcKey: string;
    tokens: readonly EvmTokenSpec[];
  }
> = {
  POLYGON: {
    defaultRpcUrl: "https://polygon-bor-rpc.publicnode.com",
    envRpcKey: "KASA_POLYGON_RPC_URL",
    tokens: [
      {
        symbol: "USDT",
        address: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f",
        decimals: 6,
      },
      {
        symbol: "USDC",
        address: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
        decimals: 6,
      },
    ],
  },
  ARBITRUM: {
    defaultRpcUrl: "https://arbitrum-one-rpc.publicnode.com",
    envRpcKey: "KASA_ARBITRUM_RPC_URL",
    tokens: [
      {
        symbol: "USDT",
        address: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9",
        decimals: 6,
      },
      {
        symbol: "USDC",
        address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
        decimals: 6,
      },
    ],
  },
  BSC: {
    defaultRpcUrl: "https://bsc-rpc.publicnode.com",
    envRpcKey: "KASA_BSC_RPC_URL",
    tokens: [
      {
        symbol: "USDT",
        address: "0x55d398326f99059ff775485246999027b3197955",
        decimals: 18,
      },
      {
        symbol: "USDC",
        address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
        decimals: 18,
      },
    ],
  },
};

function doubleSha256(buf: Buffer): Buffer {
  const first = createHash("sha256").update(buf).digest();
  return createHash("sha256").update(first).digest();
}

/**
 * Decodes a TRON Base58Check address (`T...`) into its canonical 21-byte `41...` lowercase hex string,
 * verifying the 4-byte double-SHA-256 checksum.
 */
export function decodeTronBase58Address(address: string): string {
  const trimmed = address.trim();
  if (!trimmed) {
    throw new Error("TRON address cannot be empty.");
  }

  let leadingZeros = 0;
  while (leadingZeros < trimmed.length && trimmed[leadingZeros] === "1") {
    leadingZeros++;
  }

  let num = 0n;
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    const digit = BASE58_ALPHABET.indexOf(char);
    if (digit === -1) {
      throw new Error(`Invalid Base58 character "${char}" in TRON address.`);
    }
    num = num * 58n + BigInt(digit);
  }

  let hex = num === 0n ? "" : num.toString(16);
  if (hex.length % 2 !== 0) {
    hex = `0${hex}`;
  }

  const decoded = Buffer.concat([
    Buffer.alloc(leadingZeros, 0),
    Buffer.from(hex, "hex"),
  ]);

  if (decoded.length !== 25) {
    throw new Error(
      `Invalid TRON Base58Check byte length (${decoded.length}, expected 25).`
    );
  }

  const payload21 = decoded.subarray(0, 21);
  const checksum = decoded.subarray(21, 25);
  const expectedChecksum = doubleSha256(payload21).subarray(0, 4);

  if (!checksum.equals(expectedChecksum)) {
    throw new Error("Invalid TRON Base58Check address checksum.");
  }

  if (payload21[0] !== 0x41) {
    throw new Error(
      `Invalid TRON mainnet address prefix (0x${payload21[0].toString(16)}).`
    );
  }

  return payload21.toString("hex").toLowerCase();
}

/**
 * Encodes a 21-byte `41...` hex TRON address into a Base58Check `T...` address.
 */
export function encodeTronBase58Address(hex41: string): string {
  const clean = hex41.trim().toLowerCase().replace(/^0x/, "");
  if (!/^41[0-9a-f]{40}$/.test(clean)) {
    throw new Error(`Expected 42-char "41..." TRON hex address, got "${hex41}".`);
  }

  const payload21 = Buffer.from(clean, "hex");
  const checksum = doubleSha256(payload21).subarray(0, 4);
  const full25 = Buffer.concat([payload21, checksum]);

  let leadingZeros = 0;
  while (leadingZeros < full25.length && full25[leadingZeros] === 0) {
    leadingZeros++;
  }

  let num = BigInt(`0x${full25.toString("hex")}`);
  let encoded = "";
  while (num > 0n) {
    const rem = Number(num % 58n);
    encoded = BASE58_ALPHABET[rem] + encoded;
    num /= 58n;
  }

  return "1".repeat(leadingZeros) + encoded;
}

/**
 * Normalizes a TRON address from Base58Check (`T...`), 21-byte hex (`41...`),
 * or 20-byte ABI hex (`0x...` / 40-hex) into lowercase 21-byte `41<40-hex>`.
 */
export function normalizeTronAddressToHex41(
  address: string,
  strictMerchantInput = false
): string {
  const trimmed = address.trim();
  if (/^41[0-9a-fA-F]{40}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (!strictMerchantInput && /^(0x)?[0-9a-fA-F]{40}$/.test(trimmed)) {
    return `41${trimmed.replace(/^0x/i, "").toLowerCase()}`;
  }
  return decodeTronBase58Address(trimmed);
}

export function normalizeSupportedNetwork(
  raw: string
): SupportedOnChainNetwork | null {
  const upper = raw.trim().toUpperCase();
  if (upper === "TRC20" || upper === "TRON" || upper === "TRX") return "TRC20";
  if (upper === "POLYGON" || upper === "MATIC") return "POLYGON";
  if (upper === "ARBITRUM" || upper === "ARB") return "ARBITRUM";
  if (upper === "BSC" || upper === "BEP20" || upper === "BNB") return "BSC";
  return null;
}

export function normalizeTxHashHex64(txHash: string): string | null {
  const stripped = txHash.trim().replace(/^0x/i, "").toLowerCase();
  return /^[0-9a-f]{64}$/.test(stripped) ? stripped : null;
}

export function formatTokenUnits(rawUnits: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const whole = rawUnits / base;
  const frac = rawUnits % base;
  if (frac === 0n) return `${whole}.00`;
  const fracPadded = frac
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");
  const fracDisplay = fracPadded.length < 2 ? fracPadded.padEnd(2, "0") : fracPadded;
  return `${whole}.${fracDisplay.slice(0, 6)}`;
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function isTimestampWithinWindow(tsMs: number, nowMs: number): boolean {
  return tsMs >= nowMs - MAX_TX_AGE_MS && tsMs <= nowMs + MAX_FUTURE_DRIFT_MS;
}

function parseUint256BigInt(raw: unknown): bigint {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return BigInt(Math.trunc(raw));
  }
  if (typeof raw === "string") {
    const clean = raw.trim();
    if (!clean || clean === "0x" || clean === "0X") return 0n;
    if (/^0x[0-9a-fA-F]+$/.test(clean)) return BigInt(clean);
    if (/^[0-9]+$/.test(clean)) return BigInt(clean);
    if (/^[0-9a-fA-F]{64}$/.test(clean)) return BigInt(`0x${clean}`);
  }
  return 0n;
}

async function verifyTronTrc20Payment(params: {
  txHex64: string;
  expectedUsd: number;
  merchantTronAddress: string;
  nowMs: number;
}): Promise<OnChainVerificationResult> {
  let merchantHex41: string;
  try {
    merchantHex41 = normalizeTronAddressToHex41(
      params.merchantTronAddress,
      true
    );
  } catch (err) {
    return {
      verified: false,
      error:
        err instanceof Error
          ? `Configured merchant TRON address is invalid: ${err.message}`
          : "Configured merchant TRON address is invalid.",
    };
  }

  const minRequiredUnits =
    BigInt(Math.max(0, Math.floor(params.expectedUsd) - 1)) *
    10n ** BigInt(TRON_USDT_DECIMALS);

  const trongridBase = (
    process.env.KASA_TRONGRID_API_URL?.trim() || "https://api.trongrid.io"
  ).replace(/\/+$/, "");
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  const apiKey = process.env.TRONGRID_API_KEY?.trim();
  if (apiKey) {
    headers["TRON-PRO-API-KEY"] = apiKey;
  }

  // 1. Primary TronGrid v1 decoded contract events endpoint
  try {
    const eventsRes = await fetch(
      `${trongridBase}/v1/transactions/${params.txHex64}/events`,
      { method: "GET", headers }
    );

    if (eventsRes.ok) {
      const body = asObj(await eventsRes.json());
      const events = Array.isArray(body?.data) ? body.data : [];

      if (events.length > 0) {
        let matchedUnits = 0n;
        let blockTimestampMs: number | undefined;
        let sawTransferToOther = false;

        for (const rawEv of events) {
          const ev = asObj(rawEv);
          if (!ev) continue;

          if (ev._unconfirmed === true) {
            return {
              verified: false,
              error:
                "TRON transaction is still unconfirmed. Please wait ~30 seconds and retry.",
            };
          }

          if (typeof ev.block_timestamp === "number" && ev.block_timestamp > 0) {
            blockTimestampMs = ev.block_timestamp;
            if (!isTimestampWithinWindow(ev.block_timestamp, params.nowMs)) {
              return {
                verified: false,
                error:
                  "TRON transaction timestamp is older than 7 days and cannot be claimed.",
              };
            }
          }

          const eventName =
            typeof ev.event_name === "string" ? ev.event_name.trim() : "";
          if (eventName !== "Transfer") continue;

          const contractRaw =
            typeof ev.contract_address === "string" ? ev.contract_address : "";
          let contractHex41 = "";
          try {
            contractHex41 = normalizeTronAddressToHex41(contractRaw);
          } catch {
            continue;
          }
          if (contractHex41 !== TRON_USDT_HEX41) continue;

          const resultObj = asObj(ev.result);
          const toRaw =
            (typeof resultObj?.to === "string" && resultObj.to) ||
            (typeof resultObj?.["1"] === "string" && String(resultObj["1"])) ||
            "";
          if (!toRaw) continue;

          let toHex41 = "";
          try {
            toHex41 = normalizeTronAddressToHex41(toRaw);
          } catch {
            continue;
          }

          if (toHex41 !== merchantHex41) {
            sawTransferToOther = true;
            continue;
          }

          const valueRaw = resultObj?.value ?? resultObj?.["2"];
          matchedUnits += parseUint256BigInt(valueRaw);
        }

        if (matchedUnits > 0n) {
          if (matchedUnits < minRequiredUnits) {
            return {
              verified: false,
              error: `Insufficient USDT transferred on TRC20: received ${formatTokenUnits(
                matchedUnits,
                TRON_USDT_DECIMALS
              )} USDT, expected at least ${Math.max(
                0,
                params.expectedUsd - 1
              )}.00 USDT.`,
            };
          }

          return {
            verified: true,
            network: "TRC20",
            txHash: params.txHex64,
            tokenSymbol: "USDT",
            amountFormatted: formatTokenUnits(matchedUnits, TRON_USDT_DECIMALS),
            recipient: encodeTronBase58Address(merchantHex41),
            blockTimestampMs,
          };
        }

        if (sawTransferToOther) {
          return {
            verified: false,
            error:
              "TRC20 USDT Transfer recipient does not match the merchant wallet address.",
          };
        }
      }
    }
  } catch {
    // Fall through to full-node /wallet/gettransactioninfobyid RPC
  }

  // 2. Fallback: TronGrid FullNode `/wallet/gettransactioninfobyid`
  try {
    const infoRes = await fetch(
      `${trongridBase}/wallet/gettransactioninfobyid`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ value: params.txHex64 }),
      }
    );

    if (!infoRes.ok) {
      return {
        verified: false,
        error: `TronGrid RPC returned HTTP ${infoRes.status} while verifying transaction.`,
      };
    }

    const info = asObj(await infoRes.json());
    if (!info || (!info.id && !info.blockNumber)) {
      return {
        verified: false,
        error:
          "Transaction not found on TRON mainnet (or still awaiting block confirmation).",
      };
    }

    const receipt = asObj(info.receipt);
    const receiptResult =
      typeof receipt?.result === "string" ? receipt.result.toUpperCase() : "";
    const topResult =
      typeof info.result === "string" ? info.result.toUpperCase() : "";
    if (
      topResult === "FAILED" ||
      (receiptResult && receiptResult !== "SUCCESS")
    ) {
      return {
        verified: false,
        error: `TRON transaction failed or reverted on-chain (${
          receiptResult || topResult
        }).`,
      };
    }

    const blockTsMs =
      typeof info.blockTimeStamp === "number" ? info.blockTimeStamp : undefined;
    if (blockTsMs && !isTimestampWithinWindow(blockTsMs, params.nowMs)) {
      return {
        verified: false,
        error:
          "TRON transaction timestamp is older than 7 days and cannot be claimed.",
      };
    }

    const logs = Array.isArray(info.log) ? info.log : [];
    const expectedTopic0 = ERC20_TRANSFER_TOPIC0.slice(2);
    const merchantHex40 = merchantHex41.slice(2);
    let matchedUnits = 0n;
    let sawTransferToOther = false;

    for (const rawLog of logs) {
      const log = asObj(rawLog);
      if (!log) continue;

      const logAddrRaw = typeof log.address === "string" ? log.address : "";
      let logContractHex41 = "";
      try {
        logContractHex41 = normalizeTronAddressToHex41(logAddrRaw);
      } catch {
        continue;
      }
      if (logContractHex41 !== TRON_USDT_HEX41) continue;

      const topics = Array.isArray(log.topics) ? log.topics : [];
      const t0 =
        typeof topics[0] === "string"
          ? topics[0].replace(/^0x/i, "").toLowerCase()
          : "";
      const t2 =
        typeof topics[2] === "string"
          ? topics[2].replace(/^0x/i, "").toLowerCase()
          : "";
      if (t0 !== expectedTopic0 || t2.length < 40) continue;

      const toHex40 = t2.slice(-40);
      if (toHex40 !== merchantHex40) {
        sawTransferToOther = true;
        continue;
      }

      matchedUnits += parseUint256BigInt(log.data);
    }

    if (matchedUnits === 0n) {
      return {
        verified: false,
        error: sawTransferToOther
          ? "TRC20 USDT Transfer recipient does not match the merchant wallet address."
          : "No official TRC20 USDT transfer to the merchant wallet was found in this transaction.",
      };
    }

    if (matchedUnits < minRequiredUnits) {
      return {
        verified: false,
        error: `Insufficient USDT transferred on TRC20: received ${formatTokenUnits(
          matchedUnits,
          TRON_USDT_DECIMALS
        )} USDT, expected at least ${Math.max(0, params.expectedUsd - 1)}.00 USDT.`,
      };
    }

    return {
      verified: true,
      network: "TRC20",
      txHash: params.txHex64,
      tokenSymbol: "USDT",
      amountFormatted: formatTokenUnits(matchedUnits, TRON_USDT_DECIMALS),
      recipient: encodeTronBase58Address(merchantHex41),
      blockTimestampMs: blockTsMs,
    };
  } catch (err) {
    return {
      verified: false,
      error:
        err instanceof Error
          ? `Failed to verify TRON transaction: ${err.message}`
          : "Failed to verify TRON transaction.",
    };
  }
}

async function verifyEvmStablecoinPayment(params: {
  network: Exclude<SupportedOnChainNetwork, "TRC20">;
  txHex64: string;
  expectedUsd: number;
  merchantEvmAddress: string;
  nowMs: number;
}): Promise<OnChainVerificationResult> {
  const merchantClean = params.merchantEvmAddress.trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(merchantClean)) {
    return {
      verified: false,
      error:
        "Configured merchant EVM address is invalid (expected 0x-prefixed 40-hex address).",
    };
  }

  const chainCfg = EVM_CHAIN_CONFIG[params.network];
  const rpcUrl =
    process.env[chainCfg.envRpcKey]?.trim() ||
    process.env.KASA_EVM_RPC_URL?.trim() ||
    chainCfg.defaultRpcUrl;

  const txHash0x = `0x${params.txHex64}`;

  try {
    const receiptRes = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionReceipt",
        params: [txHash0x],
      }),
    });

    if (!receiptRes.ok) {
      return {
        verified: false,
        error: `${params.network} JSON-RPC returned HTTP ${receiptRes.status}.`,
      };
    }

    const receiptRpc = asObj(await receiptRes.json());
    if (receiptRpc?.error) {
      const errObj = asObj(receiptRpc.error);
      return {
        verified: false,
        error:
          (typeof errObj?.message === "string" && errObj.message) ||
          `${params.network} RPC error while querying receipt.`,
      };
    }

    const receipt = asObj(receiptRpc?.result);
    if (!receipt) {
      return {
        verified: false,
        error: `Transaction not found on ${params.network} (or still pending confirmation).`,
      };
    }

    const statusHex =
      typeof receipt.status === "string" ? receipt.status.toLowerCase() : "";
    if (statusHex !== "0x1") {
      return {
        verified: false,
        error: `Transaction failed or reverted on ${params.network}.`,
      };
    }

    // Optional block timestamp recency check (7-day window)
    let blockTimestampMs: number | undefined;
    if (typeof receipt.blockTimestamp === "string" && receipt.blockTimestamp) {
      const tsSec = Number(parseUint256BigInt(receipt.blockTimestamp));
      if (tsSec > 0) blockTimestampMs = tsSec * 1000;
    } else if (
      typeof receipt.blockNumber === "string" &&
      receipt.blockNumber.startsWith("0x")
    ) {
      try {
        const blockRes = await fetch(rpcUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 2,
            method: "eth_getBlockByNumber",
            params: [receipt.blockNumber, false],
          }),
        });
        if (blockRes.ok) {
          const blockRpc = asObj(await blockRes.json());
          const blockObj = asObj(blockRpc?.result);
          if (typeof blockObj?.timestamp === "string" && blockObj.timestamp) {
            const tsSec = Number(parseUint256BigInt(blockObj.timestamp));
            if (tsSec > 0) blockTimestampMs = tsSec * 1000;
          }
        }
      } catch {
        // Proceed if RPC node omitted block header metadata
      }
    }

    if (
      blockTimestampMs &&
      !isTimestampWithinWindow(blockTimestampMs, params.nowMs)
    ) {
      return {
        verified: false,
        error: `${params.network} transaction timestamp is older than 7 days and cannot be claimed.`,
      };
    }

    const expectedTopic2 = `0x${merchantClean.slice(2).padStart(64, "0")}`;
    const logs = Array.isArray(receipt.logs) ? receipt.logs : [];

    const totalsByToken = new Map<
      "USDT" | "USDC",
      { units: bigint; spec: EvmTokenSpec }
    >();
    let sawTransferToOther = false;

    for (const rawLog of logs) {
      const log = asObj(rawLog);
      if (!log) continue;

      const contractAddr =
        typeof log.address === "string" ? log.address.trim().toLowerCase() : "";
      const tokenSpec = chainCfg.tokens.find((t) => t.address === contractAddr);
      if (!tokenSpec) continue;

      const topics = Array.isArray(log.topics) ? log.topics : [];
      const t0 =
        typeof topics[0] === "string" ? topics[0].trim().toLowerCase() : "";
      const t2 =
        typeof topics[2] === "string" ? topics[2].trim().toLowerCase() : "";
      if (t0 !== ERC20_TRANSFER_TOPIC0) continue;

      if (t2 !== expectedTopic2) {
        sawTransferToOther = true;
        continue;
      }

      const amountUnits = parseUint256BigInt(log.data);
      const current = totalsByToken.get(tokenSpec.symbol);
      totalsByToken.set(tokenSpec.symbol, {
        units: (current?.units ?? 0n) + amountUnits,
        spec: tokenSpec,
      });
    }

    if (totalsByToken.size === 0) {
      return {
        verified: false,
        error: sawTransferToOther
          ? `${params.network} USDT/USDC Transfer recipient does not match the merchant wallet address.`
          : `No official ${params.network} USDT or USDC transfer to the merchant wallet was found in this transaction.`,
      };
    }

    const minUsdWhole = BigInt(Math.max(0, Math.floor(params.expectedUsd) - 1));
    for (const [, entry] of totalsByToken) {
      const minUnits = minUsdWhole * 10n ** BigInt(entry.spec.decimals);
      if (entry.units >= minUnits) {
        return {
          verified: true,
          network: params.network,
          txHash: txHash0x,
          tokenSymbol: entry.spec.symbol,
          amountFormatted: formatTokenUnits(entry.units, entry.spec.decimals),
          recipient: merchantClean,
          blockTimestampMs,
        };
      }
    }

    const firstAttempt = Array.from(totalsByToken.values())[0]!;
    return {
      verified: false,
      error: `Insufficient ${firstAttempt.spec.symbol} transferred on ${
        params.network
      }: received ${formatTokenUnits(
        firstAttempt.units,
        firstAttempt.spec.decimals
      )} ${firstAttempt.spec.symbol}, expected at least ${Math.max(
        0,
        params.expectedUsd - 1
      )}.00 USD.`,
    };
  } catch (err) {
    return {
      verified: false,
      error:
        err instanceof Error
          ? `Failed to verify ${params.network} transaction: ${err.message}`
          : `Failed to verify ${params.network} transaction.`,
    };
  }
}

export function resolveMerchantDirectWallets(): {
  tronAddress: string;
  evmAddress: string;
} {
  const rawUsdt =
    process.env.KASA_DIRECT_USDT_ADDRESS?.trim() ||
    process.env.NEXT_PUBLIC_DIRECT_USDT_ADDRESS?.trim() ||
    "";
  const rawEvm =
    process.env.KASA_DIRECT_EVM_ADDRESS?.trim() ||
    process.env.NEXT_PUBLIC_DIRECT_EVM_ADDRESS?.trim() ||
    "";

  const tronAddress = rawUsdt && !rawUsdt.startsWith("0x") ? rawUsdt : "";
  const evmAddress =
    rawEvm || (rawUsdt.startsWith("0x") ? rawUsdt : "");

  return { tronAddress, evmAddress };
}

/**
 * Zero-middleman on-chain stablecoin transfer verifier supporting:
 * - TRON Mainnet TRC20 USDT (`TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`, 6 decimals)
 * - Polygon, Arbitrum, and BSC official native USDT & USDC ERC-20 contracts
 */
export async function verifyOnChainStablecoinPayment(
  params: VerifyOnChainPaymentParams
): Promise<OnChainVerificationResult> {
  const network = normalizeSupportedNetwork(String(params.network || ""));
  if (!network) {
    return {
      verified: false,
      error:
        'Unsupported blockchain network. Expected "TRC20", "POLYGON", "ARBITRUM", or "BSC".',
    };
  }

  const txHex64 = normalizeTxHashHex64(String(params.txHash || ""));
  if (!txHex64) {
    return {
      verified: false,
      error:
        "Invalid transaction hash format (expected 64-character hexadecimal TXID).",
    };
  }

  const envWallets = resolveMerchantDirectWallets();
  const nowMs = params.nowMs ?? Date.now();

  if (network === "TRC20") {
    const merchantTron =
      params.merchantTronAddress?.trim() || envWallets.tronAddress;
    if (!merchantTron) {
      return {
        verified: false,
        error:
          "Direct TRC20 USDT receiving wallet (KASA_DIRECT_USDT_ADDRESS) is not configured on this server.",
      };
    }

    return verifyTronTrc20Payment({
      txHex64,
      expectedUsd: params.expectedUsd,
      merchantTronAddress: merchantTron,
      nowMs,
    });
  }

  const merchantEvm =
    params.merchantEvmAddress?.trim() || envWallets.evmAddress;
  if (!merchantEvm) {
    return {
      verified: false,
      error: `Direct EVM receiving wallet (KASA_DIRECT_EVM_ADDRESS) is not configured for ${network}.`,
    };
  }

  return verifyEvmStablecoinPayment({
    network,
    txHex64,
    expectedUsd: params.expectedUsd,
    merchantEvmAddress: merchantEvm,
    nowMs,
  });
}
