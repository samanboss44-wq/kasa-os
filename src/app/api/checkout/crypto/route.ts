import { NextResponse } from "next/server";
import { ApiHttpError, handleApiError, parseJsonBody } from "../../_helpers";

export const dynamic = "force-dynamic";

type CheckoutTier = "PRO" | "AGENCY" | "CLOUD";

const TIER_PRICES_USD: Record<CheckoutTier, number> = {
  PRO: 199,
  AGENCY: 599,
  CLOUD: 24,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<Record<string, unknown>>(request);

    const rawTier =
      typeof body?.tier === "string" ? body.tier.trim().toUpperCase() : "";
    if (rawTier !== "PRO" && rawTier !== "AGENCY" && rawTier !== "CLOUD") {
      throw new ApiHttpError(
        400,
        'Invalid checkout tier. Expected "PRO", "AGENCY", or "CLOUD".'
      );
    }
    const tier = rawTier as CheckoutTier;
    const amount = TIER_PRICES_USD[tier];

    const rawEmail =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      throw new ApiHttpError(
        400,
        "A valid customer email address is required for license delivery."
      );
    }

    const rawOrg =
      typeof body?.orgName === "string" && body.orgName.trim()
        ? body.orgName.trim()
        : "Studio";
    const safeOrg = rawOrg.replace(/\|/g, "-");

    const configuredBaseUrl = process.env.KASA_PUBLIC_APP_URL?.trim().replace(
      /\/+$/,
      ""
    );
    const baseUrl = configuredBaseUrl || new URL(request.url).origin;

    const orderId = ["kasa", tier, rawEmail, safeOrg, Date.now()].join("|");
    const description = `KasaOS ${tier} License`;
    const callbackUrl = `${baseUrl}/api/webhooks/license`;
    const returnUrl = `${baseUrl}/settings#license`;

    const oxapayApiKey = process.env.OXAPAY_MERCHANT_API_KEY?.trim();
    if (oxapayApiKey) {
      const response = await fetch("https://api.oxapay.com/v1/payment/invoice", {
        method: "POST",
        headers: {
          merchant_api_key: oxapayApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount,
          currency: "USD",
          to_currency: "USDT",
          lifetime: 60,
          email: rawEmail,
          order_id: orderId,
          description,
          callback_url: callbackUrl,
          return_url: returnUrl,
        }),
      });

      const rawText = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = asObj(JSON.parse(rawText));
      } catch {
        parsed = null;
      }

      const dataObj = asObj(parsed?.data);
      const paymentUrl =
        (typeof dataObj?.payment_url === "string" &&
          dataObj.payment_url.trim()) ||
        (typeof parsed?.payment_url === "string" &&
          parsed.payment_url.trim()) ||
        (typeof dataObj?.payLink === "string" && dataObj.payLink.trim()) ||
        (typeof parsed?.payLink === "string" && parsed.payLink.trim()) ||
        "";

      if (!response.ok || !paymentUrl) {
        const upstreamErr =
          (typeof parsed?.message === "string" && parsed.message.trim()) ||
          (typeof parsed?.error === "string" && parsed.error.trim()) ||
          `OxaPay invoice creation failed (HTTP ${response.status}).`;
        throw new ApiHttpError(502, upstreamErr);
      }

      return NextResponse.json({
        ok: true,
        provider: "oxapay",
        paymentUrl,
      });
    }

    const nowpaymentsApiKey = process.env.NOWPAYMENTS_API_KEY?.trim();
    if (nowpaymentsApiKey) {
      const response = await fetch("https://api.nowpayments.io/v1/invoice", {
        method: "POST",
        headers: {
          "x-api-key": nowpaymentsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          price_amount: amount,
          price_currency: "usd",
          order_id: orderId,
          order_description: description,
          ipn_callback_url: callbackUrl,
          success_url: returnUrl,
        }),
      });

      const rawText = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = asObj(JSON.parse(rawText));
      } catch {
        parsed = null;
      }

      const dataObj = asObj(parsed?.data);
      const paymentUrl =
        (typeof parsed?.invoice_url === "string" &&
          parsed.invoice_url.trim()) ||
        (typeof dataObj?.invoice_url === "string" &&
          dataObj.invoice_url.trim()) ||
        "";

      if (!response.ok || !paymentUrl) {
        const upstreamErr =
          (typeof parsed?.message === "string" && parsed.message.trim()) ||
          (typeof parsed?.error === "string" && parsed.error.trim()) ||
          `NOWPayments invoice creation failed (HTTP ${response.status}).`;
        throw new ApiHttpError(502, upstreamErr);
      }

      return NextResponse.json({
        ok: true,
        provider: "nowpayments",
        paymentUrl,
      });
    }

    return NextResponse.json(
      { error: "Automated crypto gateway is not configured." },
      { status: 503 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
