import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { issueLicenseKey, type PaidLicenseTier } from "@/lib/license";
import { deliverLicenseEmail } from "@/lib/license-delivery";
import { ApiHttpError, handleApiError } from "../../_helpers";

export const dynamic = "force-dynamic";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function deepSortKeys(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(deepSortKeys);
  }
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = deepSortKeys(obj[key]);
    }
    return sorted;
  }
  return val;
}

function verifyPolarHmac(
  request: Request,
  rawBody: string,
  secret: string
): boolean {
  const sigHeader =
    request.headers.get("x-polar-signature") ??
    request.headers.get("webhook-signature") ??
    request.headers.get("x-webhook-signature");

  if (!sigHeader) return false;

  const trimmedHeader = sigHeader.trim();
  const strippedHexOrB64 = trimmedHeader.replace(/^sha256=/i, "");

  // 1. Direct HMAC-SHA256 over rawBody (hex or base64)
  const expectedHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const expectedB64 = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  if (
    safeCompare(strippedHexOrB64.toLowerCase(), expectedHex.toLowerCase()) ||
    safeCompare(strippedHexOrB64, expectedB64)
  ) {
    return true;
  }

  // 2. Standard Webhooks format (`webhook-id`, `webhook-timestamp`, `v1,<base64>`)
  const msgId = request.headers.get("webhook-id");
  const msgTs = request.headers.get("webhook-timestamp");
  if (msgId && msgTs) {
    const signedContent = `${msgId}.${msgTs}.${rawBody}`;
    const candidateKeys: Buffer[] = [Buffer.from(secret, "utf8")];
    if (secret.startsWith("whsec_")) {
      candidateKeys.push(Buffer.from(secret.slice(6), "base64"));
    } else {
      try {
        const decoded = Buffer.from(secret, "base64");
        if (decoded.length > 0) candidateKeys.push(decoded);
      } catch {
        // ignore non-base64 secret
      }
    }

    const signatures = trimmedHeader
      .split(/\s+/)
      .map((part) => (part.startsWith("v1,") ? part.slice(3) : part));

    for (const key of candidateKeys) {
      const stdExpectedB64 = createHmac("sha256", key)
        .update(signedContent, "utf8")
        .digest("base64");
      if (signatures.some((candidate) => safeCompare(candidate, stdExpectedB64))) {
        return true;
      }
    }
  }

  return false;
}

function verifyPaddleHmac(
  request: Request,
  rawBody: string,
  secret: string
): boolean {
  const sigHeader =
    request.headers.get("paddle-signature") ??
    request.headers.get("x-paddle-signature");

  if (!sigHeader) return false;

  const trimmed = sigHeader.trim();

  // 1. Paddle Billing v2 (`ts=1671552777;h1=<hex>`)
  const parts: Record<string, string[]> = {};
  for (const segment of trimmed.split(";")) {
    const eqIdx = segment.indexOf("=");
    if (eqIdx === -1) continue;
    const k = segment.slice(0, eqIdx).trim();
    const v = segment.slice(eqIdx + 1).trim();
    if (!parts[k]) parts[k] = [];
    parts[k].push(v);
  }

  const ts = parts.ts?.[0];
  const h1List = parts.h1 ?? [];
  if (ts && h1List.length > 0) {
    const expectedHex = createHmac("sha256", secret)
      .update(`${ts}:${rawBody}`, "utf8")
      .digest("hex")
      .toLowerCase();
    if (h1List.some((cand) => safeCompare(cand.toLowerCase(), expectedHex))) {
      return true;
    }
  }

  // 2. Direct HMAC-SHA256 hex over rawBody
  const stripped = trimmed.replace(/^sha256=/i, "").toLowerCase();
  const directHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex")
    .toLowerCase();

  return safeCompare(stripped, directHex);
}

function verifyCreemHmac(
  request: Request,
  rawBody: string,
  secret: string
): boolean {
  const sigHeader =
    request.headers.get("creem-signature") ??
    request.headers.get("x-creem-signature");

  if (!sigHeader) return false;

  const stripped = sigHeader.trim().replace(/^sha256=/i, "").toLowerCase();
  const expectedHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex")
    .toLowerCase();

  return safeCompare(stripped, expectedHex);
}

function verifyOxaPayHmac(
  request: Request,
  rawBody: string,
  secret: string
): boolean {
  const sigHeader =
    request.headers.get("hmac") ?? request.headers.get("x-oxapay-hmac");

  if (!sigHeader) return false;

  const stripped = sigHeader.trim().replace(/^sha512=/i, "").toLowerCase();
  const expectedHex = createHmac("sha512", secret)
    .update(rawBody, "utf8")
    .digest("hex")
    .toLowerCase();

  return safeCompare(stripped, expectedHex);
}

function verifyNowPaymentsHmac(
  request: Request,
  rawBody: string,
  secret: string
): boolean {
  const sigHeader = request.headers.get("x-nowpayments-sig");
  if (!sigHeader) return false;

  let parsedObj: Record<string, unknown> | null = null;
  try {
    parsedObj = asObj(JSON.parse(rawBody));
  } catch {
    return false;
  }
  if (!parsedObj) return false;

  const sortedJson = JSON.stringify(deepSortKeys(parsedObj));
  const stripped = sigHeader.trim().replace(/^sha512=/i, "").toLowerCase();
  const expectedHex = createHmac("sha512", secret)
    .update(sortedJson, "utf8")
    .digest("hex")
    .toLowerCase();

  return safeCompare(stripped, expectedHex);
}

function firstNonEmptyString(...candidates: unknown[]): string | null {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) {
      return c.trim();
    }
  }
  return null;
}

function parseDelimitedOrderId(orderId: string | null): {
  tier?: string;
  email?: string;
  orgName?: string;
} {
  if (!orderId) return {};
  const parts = orderId.split("|");
  if (parts.length >= 4 && parts[0].trim().toLowerCase() === "kasa") {
    return {
      tier: parts[1]?.trim() || undefined,
      email: parts[2]?.trim() || undefined,
      orgName: parts[3]?.trim() || undefined,
    };
  }
  return {};
}

function extractFulfillmentClaims(payload: Record<string, unknown>): {
  tier: PaidLicenseTier;
  email: string;
  orgName: string;
} {
  const data =
    asObj(payload.data) ??
    asObj(payload.object) ??
    asObj(asObj(payload.data)?.object);
  const payloadMeta = asObj(payload.metadata);
  const dataMeta = asObj(data?.metadata);
  const metadata = payloadMeta ?? dataMeta;
  const payloadCustom = asObj(payload.custom_data);
  const dataCustom = asObj(data?.custom_data);
  const customData = payloadCustom ?? dataCustom;
  const customer = asObj(payload.customer) ?? asObj(data?.customer);
  const user = asObj(payload.user) ?? asObj(data?.user);
  const billingDetails =
    asObj(payload.billing_details) ?? asObj(data?.billing_details);
  const product = asObj(payload.product) ?? asObj(data?.product);
  const productMeta = asObj(product?.metadata);

  const items = Array.isArray(data?.items)
    ? data.items
    : Array.isArray(payload.items)
      ? payload.items
      : [];
  const firstItem = asObj(items[0]);
  const firstItemPrice = asObj(firstItem?.price);
  const firstItemProduct = asObj(firstItem?.product);
  const firstItemProductMeta = asObj(firstItemProduct?.metadata);
  const firstItemPriceCustom = asObj(firstItemPrice?.custom_data);
  const firstItemPriceMeta =
    firstItemPriceCustom ?? asObj(firstItemPrice?.metadata);

  const orderIdRaw = firstNonEmptyString(
    payload.order_id,
    payload.orderId,
    data?.order_id,
    data?.orderId,
    metadata?.order_id,
    dataMeta?.order_id,
    customData?.order_id,
    dataCustom?.order_id
  );
  const orderClaims = parseDelimitedOrderId(orderIdRaw);

  const email = firstNonEmptyString(
    payload.email,
    data?.email,
    data?.customer_email,
    customer?.email,
    user?.email,
    billingDetails?.email,
    metadata?.email,
    dataMeta?.email,
    customData?.email,
    dataCustom?.email,
    orderClaims.email
  );

  if (!email) {
    throw new ApiHttpError(400, "Customer email is required to issue a license.");
  }

  const explicitTierRaw = firstNonEmptyString(
    payload.tier,
    payload.kasa_tier,
    data?.tier,
    data?.kasa_tier,
    metadata?.tier,
    metadata?.kasa_tier,
    dataMeta?.tier,
    dataMeta?.kasa_tier,
    customData?.tier,
    customData?.kasa_tier,
    dataCustom?.tier,
    dataCustom?.kasa_tier,
    productMeta?.tier,
    productMeta?.kasa_tier,
    firstItemProductMeta?.tier,
    firstItemProductMeta?.kasa_tier,
    firstItemPriceMeta?.tier,
    firstItemPriceMeta?.kasa_tier,
    asObj(firstItemPrice?.metadata)?.tier,
    asObj(firstItemPrice?.metadata)?.kasa_tier,
    orderClaims.tier
  );

  let tier: PaidLicenseTier | null = null;
  if (explicitTierRaw) {
    const normalized = explicitTierRaw.toUpperCase();
    if (normalized === "PRO" || normalized === "AGENCY") {
      tier = normalized;
    } else if (normalized === "CLOUD") {
      tier = "PRO";
    } else {
      throw new ApiHttpError(
        400,
        `Invalid license tier "${explicitTierRaw}". Expected "PRO", "AGENCY", or "CLOUD".`
      );
    }
  } else {
    const productNameHint = firstNonEmptyString(
      product?.name,
      firstItemProduct?.name,
      firstItemPrice?.name,
      firstItemPrice?.description,
      data?.product_name,
      payload.description,
      payload.order_description,
      data?.description,
      data?.order_description
    );
    if (productNameHint) {
      const upper = productNameHint.toUpperCase();
      if (upper.includes("AGENCY")) tier = "AGENCY";
      else if (upper.includes("PRO") || upper.includes("CLOUD")) tier = "PRO";
    }
  }

  if (!tier) {
    throw new ApiHttpError(
      400,
      'License tier ("PRO" or "AGENCY") is required.'
    );
  }

  const emailFallbackOrg = email.includes("@")
    ? email.split("@")[0]
    : "Studio";

  const orgName =
    firstNonEmptyString(
      payload.orgName,
      payload.org,
      payload.company,
      data?.orgName,
      data?.org,
      metadata?.orgName,
      metadata?.org,
      dataMeta?.orgName,
      dataMeta?.org,
      customData?.orgName,
      customData?.org,
      dataCustom?.orgName,
      dataCustom?.org,
      customer?.organization_name,
      customer?.company,
      customer?.name,
      data?.billing_name,
      user?.name,
      orderClaims.orgName
    ) ?? emailFallbackOrg;

  return {
    tier,
    email: email.toLowerCase(),
    orgName,
  };
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();

    const polarSecret = process.env.POLAR_WEBHOOK_SECRET?.trim();
    const paddleSecret = process.env.PADDLE_WEBHOOK_SECRET?.trim();
    const creemSecret = process.env.CREEM_WEBHOOK_SECRET?.trim();
    const oxapaySecret = process.env.OXAPAY_MERCHANT_API_KEY?.trim();
    const nowpaymentsSecret = process.env.NOWPAYMENTS_IPN_SECRET?.trim();

    const oxapayValid = oxapaySecret
      ? verifyOxaPayHmac(request, rawBody, oxapaySecret)
      : false;

    if (
      polarSecret ||
      paddleSecret ||
      creemSecret ||
      oxapaySecret ||
      nowpaymentsSecret
    ) {
      const polarValid = polarSecret
        ? verifyPolarHmac(request, rawBody, polarSecret)
        : false;
      const paddleValid = paddleSecret
        ? verifyPaddleHmac(request, rawBody, paddleSecret)
        : false;
      const creemValid = creemSecret
        ? verifyCreemHmac(request, rawBody, creemSecret)
        : false;
      const nowpaymentsValid = nowpaymentsSecret
        ? verifyNowPaymentsHmac(request, rawBody, nowpaymentsSecret)
        : false;

      if (
        !polarValid &&
        !paddleValid &&
        !creemValid &&
        !oxapayValid &&
        !nowpaymentsValid
      ) {
        return NextResponse.json(
          { error: "Invalid webhook HMAC signature." },
          { status: 401 }
        );
      }
    }

    if (!rawBody || !rawBody.trim()) {
      throw new ApiHttpError(400, "Webhook JSON payload is required.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new ApiHttpError(400, "Malformed webhook JSON payload.");
    }

    const payloadObj = asObj(parsed);
    if (!payloadObj) {
      throw new ApiHttpError(400, "Webhook payload must be a JSON object.");
    }

    // 1. NOWPayments IPN intermediate state check (`waiting`, `confirming`, `sending`, etc.)
    if (typeof payloadObj.payment_status === "string") {
      if (payloadObj.payment_status.trim().toLowerCase() !== "finished") {
        return NextResponse.json(
          {
            ok: true,
            ignored: true,
            status: payloadObj.payment_status,
          },
          { status: 200 }
        );
      }
    }

    // 2. OxaPay intermediate state check (`Waiting`, `Paying`, `Confirming`, `Expired`, etc.)
    const isOxaPayPayload =
      oxapayValid ||
      Boolean(request.headers.get("hmac")) ||
      payloadObj.track_id !== undefined ||
      payloadObj.payCurrency !== undefined;

    if (isOxaPayPayload && typeof payloadObj.status === "string") {
      if (payloadObj.status.trim().toLowerCase() !== "paid") {
        return new Response("ok", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      }
    }

    const { tier, email, orgName } = extractFulfillmentClaims(payloadObj);
    const licenseKey = issueLicenseKey({ tier, email, orgName });
    const delivery = await deliverLicenseEmail({
      email,
      orgName,
      tier,
      licenseKey,
    });

    if (oxapayValid) {
      return new Response("ok", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    return NextResponse.json({
      ok: true,
      tier,
      email,
      orgName,
      licenseKey,
      delivery,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
