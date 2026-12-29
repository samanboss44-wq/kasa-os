import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PLACEHOLDER_TOKENS = [
  "polar_cl_kasaos_",
  "polar_cl_xxxxx",
  "polar_cl_yyyyy",
  "polar_cl_zzzzz",
  "example.com",
] as const;

function resolveCheckoutUrl(
  runtimeVal?: string,
  buildPublicVal?: string
): string {
  const candidate = runtimeVal?.trim() || buildPublicVal?.trim() || "";
  if (!candidate) return "";
  const lower = candidate.toLowerCase();
  if (PLACEHOLDER_TOKENS.some((token) => lower.includes(token))) {
    return "";
  }
  return candidate;
}

export async function GET() {
  const automatedProvider: "oxapay" | "nowpayments" | null = process.env
    .OXAPAY_MERCHANT_API_KEY?.trim()
    ? "oxapay"
    : process.env.NOWPAYMENTS_API_KEY?.trim()
      ? "nowpayments"
      : null;

  const rawUsdtAddress =
    process.env.KASA_DIRECT_USDT_ADDRESS?.trim() ||
    process.env.NEXT_PUBLIC_DIRECT_USDT_ADDRESS?.trim() ||
    "";
  const rawEvmAddress =
    process.env.KASA_DIRECT_EVM_ADDRESS?.trim() ||
    process.env.NEXT_PUBLIC_DIRECT_EVM_ADDRESS?.trim() ||
    (rawUsdtAddress.startsWith("0x") ? rawUsdtAddress : "");

  return NextResponse.json({
    demoMode: process.env.KASA_DEMO_MODE === "true",
    cardUrls: {
      PRO: resolveCheckoutUrl(
        process.env.KASA_CHECKOUT_PRO_URL,
        process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL
      ),
      AGENCY: resolveCheckoutUrl(
        process.env.KASA_CHECKOUT_AGENCY_URL,
        process.env.NEXT_PUBLIC_CHECKOUT_AGENCY_URL
      ),
      CLOUD: resolveCheckoutUrl(
        process.env.KASA_CHECKOUT_CLOUD_URL,
        process.env.NEXT_PUBLIC_CHECKOUT_CLOUD_URL
      ),
    },
    crypto: {
      automatedProvider,
      hostedUrls: {
        PRO: resolveCheckoutUrl(
          process.env.KASA_CRYPTO_CHECKOUT_PRO_URL,
          process.env.NEXT_PUBLIC_CRYPTO_CHECKOUT_PRO_URL
        ),
        AGENCY: resolveCheckoutUrl(
          process.env.KASA_CRYPTO_CHECKOUT_AGENCY_URL,
          process.env.NEXT_PUBLIC_CRYPTO_CHECKOUT_AGENCY_URL
        ),
        CLOUD: resolveCheckoutUrl(
          process.env.KASA_CRYPTO_CHECKOUT_CLOUD_URL,
          process.env.NEXT_PUBLIC_CRYPTO_CHECKOUT_CLOUD_URL
        ),
      },
    },
    direct: {
      usdtAddress: rawUsdtAddress,
      evmAddress: rawEvmAddress,
      usdtNetwork:
        process.env.KASA_DIRECT_USDT_NETWORK?.trim() ||
        process.env.NEXT_PUBLIC_DIRECT_USDT_NETWORK?.trim() ||
        "TRC20 / Polygon",
      onChainVerifierEnabled: Boolean(rawUsdtAddress || rawEvmAddress),
      telegramUrl:
        process.env.KASA_SALES_TELEGRAM_URL?.trim() ||
        process.env.NEXT_PUBLIC_SALES_TELEGRAM_URL?.trim() ||
        "",
      salesEmail:
        process.env.KASA_SALES_EMAIL?.trim() ||
        process.env.NEXT_PUBLIC_SALES_EMAIL?.trim() ||
        "",
    },
  });
}
