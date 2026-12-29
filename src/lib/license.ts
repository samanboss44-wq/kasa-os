import { createHmac, timingSafeEqual } from "node:crypto";

export type LicenseTier = "COMMUNITY" | "PRO" | "AGENCY";
export type PaidLicenseTier = "PRO" | "AGENCY";

export interface LicenseCapabilities {
  tier: LicenseTier;
  hidePoweredBy: boolean;
  maxWorkspaces: number;
  signedFiscalExport: boolean;
  customBranding: boolean;
}

export interface IssueLicenseKeyParams {
  tier: PaidLicenseTier;
  email: string;
  orgName: string;
  issuedAt?: string;
  secret?: string;
}

export interface LicensePayload {
  v: 1;
  tier: PaidLicenseTier;
  email: string;
  org: string;
  iat?: string;
}

export interface LicenseVerificationResult {
  valid: boolean;
  tier: LicenseTier;
  email: string | null;
  orgName: string | null;
  licensedTo: string | null;
  issuedAt: string | null;
  capabilities: LicenseCapabilities;
  error?: string;
}

export const DEFAULT_LICENSE_SECRET = "kasa-os-v1-offline-hmac-license-secret";

function resolveLicenseSecret(override?: string): string {
  return override || process.env.KASA_LICENSE_SECRET || DEFAULT_LICENSE_SECRET;
}

function computeSignatureHex16(
  tier: PaidLicenseTier,
  payloadB64Url: string,
  secret: string
): string {
  return createHmac("sha256", secret)
    .update(`KASA-${tier}-${payloadB64Url}`, "utf8")
    .digest("hex")
    .slice(0, 16)
    .toLowerCase();
}

export function getLicenseCapabilities(
  tier?: LicenseTier | string | null
): LicenseCapabilities {
  const normalized: LicenseTier =
    tier === "PRO" || tier === "AGENCY" ? tier : "COMMUNITY";

  if (normalized === "AGENCY") {
    return {
      tier: "AGENCY",
      hidePoweredBy: true,
      maxWorkspaces: 999,
      signedFiscalExport: true,
      customBranding: true,
    };
  }

  if (normalized === "PRO") {
    return {
      tier: "PRO",
      hidePoweredBy: true,
      maxWorkspaces: 3,
      signedFiscalExport: true,
      customBranding: true,
    };
  }

  return {
    tier: "COMMUNITY",
    hidePoweredBy: false,
    maxWorkspaces: 1,
    signedFiscalExport: false,
    customBranding: false,
  };
}

/**
 * Deterministic HMAC-SHA256 offline license key generator.
 * Produces `KASA-PRO-<payloadB64Url>-<sigHex16>` or `KASA-AGENCY-<payloadB64Url>-<sigHex16>`.
 *
 * Documented Demo Inspection Key (with default dev secret, tier=PRO, email=buyer@example.com, orgName="Studio"):
 * `KASA-PRO-eyJ2IjoxLCJ0aWVyIjoiUFJPIiwiZW1haWwiOiJidXllckBleGFtcGxlLmNvbSIsIm9yZyI6IlN0dWRpbyJ9-9f599bc9166177fa`
 */
export function issueLicenseKey(params: IssueLicenseKeyParams): string {
  if (params.tier !== "PRO" && params.tier !== "AGENCY") {
    throw new Error(`Invalid paid license tier "${String(params.tier)}".`);
  }

  const email = params.email?.trim().toLowerCase();
  const org = params.orgName?.trim();
  if (!email) {
    throw new Error("License email is required.");
  }
  if (!org) {
    throw new Error("License orgName is required.");
  }

  const payload: LicensePayload = {
    v: 1,
    tier: params.tier,
    email,
    org,
    ...(params.issuedAt ? { iat: params.issuedAt } : {}),
  };

  const payloadB64Url = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sigHex16 = computeSignatureHex16(
    params.tier,
    payloadB64Url,
    resolveLicenseSecret(params.secret)
  );

  return `KASA-${params.tier}-${payloadB64Url}-${sigHex16}`;
}

/**
 * Verify an offline cryptographic KasaOS license key without external network calls.
 */
export function verifyLicenseKey(
  key: string,
  secretOverride?: string
): LicenseVerificationResult {
  const communityFallback = (error: string): LicenseVerificationResult => ({
    valid: false,
    tier: "COMMUNITY",
    email: null,
    orgName: null,
    licensedTo: null,
    issuedAt: null,
    capabilities: getLicenseCapabilities("COMMUNITY"),
    error,
  });

  if (typeof key !== "string" || !key.trim()) {
    return communityFallback("License key is empty.");
  }

  const trimmed = key.trim();
  const match = /^KASA-(PRO|AGENCY)-([A-Za-z0-9_-]+)-([0-9a-fA-F]{16})$/.exec(
    trimmed
  );
  if (!match) {
    return communityFallback(
      "Malformed license key format (expected KASA-PRO-<payload>-<sig16> or KASA-AGENCY-<payload>-<sig16>)."
    );
  }

  const prefixTier = match[1] as PaidLicenseTier;
  const payloadB64Url = match[2];
  const providedSigHex16 = match[3].toLowerCase();

  const expectedSigHex16 = computeSignatureHex16(
    prefixTier,
    payloadB64Url,
    resolveLicenseSecret(secretOverride)
  );

  const providedBuf = Buffer.from(providedSigHex16, "utf8");
  const expectedBuf = Buffer.from(expectedSigHex16, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return communityFallback("Invalid cryptographic license signature.");
  }

  let parsed: unknown;
  try {
    const jsonStr = Buffer.from(payloadB64Url, "base64url").toString("utf8");
    parsed = JSON.parse(jsonStr);
  } catch {
    return communityFallback("Corrupted license payload encoding.");
  }

  if (!parsed || typeof parsed !== "object") {
    return communityFallback("Invalid license payload structure.");
  }

  const payload = parsed as Partial<LicensePayload>;
  if (
    payload.v !== 1 ||
    payload.tier !== prefixTier ||
    typeof payload.email !== "string" ||
    !payload.email.trim() ||
    typeof payload.org !== "string" ||
    !payload.org.trim()
  ) {
    return communityFallback("License payload claims failed validation.");
  }

  const email = payload.email.trim().toLowerCase();
  const orgName = payload.org.trim();

  return {
    valid: true,
    tier: prefixTier,
    email,
    orgName,
    licensedTo: `${orgName} (${email})`,
    issuedAt: typeof payload.iat === "string" ? payload.iat : null,
    capabilities: getLicenseCapabilities(prefixTier),
  };
}

/**
 * Deterministic demo inspection key (valid under default dev KASA_LICENSE_SECRET).
 */
export const DEMO_INSPECTION_PRO_KEY = issueLicenseKey({
  tier: "PRO",
  email: "buyer@example.com",
  orgName: "Studio",
  secret: DEFAULT_LICENSE_SECRET,
});

export const DEMO_INSPECTION_AGENCY_KEY = issueLicenseKey({
  tier: "AGENCY",
  email: "agency@example.com",
  orgName: "Studio Agency",
  secret: DEFAULT_LICENSE_SECRET,
});
