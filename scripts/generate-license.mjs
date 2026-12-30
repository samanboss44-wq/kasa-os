#!/usr/bin/env node
import { createHmac } from "node:crypto";

const DEFAULT_LICENSE_SECRET = "kasa-os-v1-offline-hmac-license-secret";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx !== -1) {
      const k = token.slice(2, eqIdx);
      args[k] = token.slice(eqIdx + 1);
    } else {
      const k = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[k] = next;
        i++;
      } else {
        args[k] = "true";
      }
    }
  }
  return args;
}

function issueLicenseKey({ tier, email, orgName, issuedAt, secret }) {
  const normalizedTier = String(tier || "").trim().toUpperCase();
  if (normalizedTier !== "PRO" && normalizedTier !== "AGENCY") {
    throw new Error(`--tier must be PRO or AGENCY (received "${tier || ""}").`);
  }

  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanOrg = String(orgName || "").trim();
  if (!cleanEmail) {
    throw new Error("--email is required (e.g. --email buyer@example.com).");
  }
  if (!cleanOrg) {
    throw new Error('--org is required (e.g. --org "Studio").');
  }

  const payload = {
    v: 1,
    tier: normalizedTier,
    email: cleanEmail,
    org: cleanOrg,
    ...(issuedAt ? { iat: issuedAt } : {}),
  };

  const payloadB64Url = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signingSecret =
    secret || process.env.KASA_LICENSE_SECRET || DEFAULT_LICENSE_SECRET;
  const sigHex16 = createHmac("sha256", signingSecret)
    .update(`AUREX-${normalizedTier}-${payloadB64Url}`, "utf8")
    .digest("hex")
    .slice(0, 16)
    .toLowerCase();

  return {
    key: `AUREX-${normalizedTier}-${payloadB64Url}-${sigHex16}`,
    tier: normalizedTier,
    email: cleanEmail,
    orgName: cleanOrg,
    usingDefaultDevSecret: !secret && !process.env.KASA_LICENSE_SECRET,
  };
}

function printUsage() {
  console.log(
    [
      "Aurex (by Kasa) Offline Cryptographic License Generator (HMAC-SHA256)",
      "",
      "Usage:",
      '  node scripts/generate-license.mjs --tier PRO --email buyer@example.com --org "Studio"',
      '  node scripts/generate-license.mjs --tier AGENCY --email team@agency.io --org "North Agency" --json',
      "",
      "Environment:",
      "  Set KASA_LICENSE_SECRET in production to match your self-hosted or webhook issuer secret.",
    ].join("\n")
  );
}

try {
  const args = parseArgs(process.argv.slice(2));
  if (args.help === "true" || args.h === "true") {
    printUsage();
    process.exit(0);
  }

  const result = issueLicenseKey({
    tier: args.tier || "PRO",
    email: args.email,
    orgName: args.org || args.orgName,
    issuedAt: args.issuedAt,
    secret: args.secret,
  });

  if (args.json === "true") {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Tier      : ${result.tier}`);
    console.log(`Licensed  : ${result.orgName} (${result.email})`);
    console.log(
      `Secret    : ${
        result.usingDefaultDevSecret
          ? "DEFAULT DEV SECRET (set KASA_LICENSE_SECRET for prod)"
          : "Custom / KASA_LICENSE_SECRET"
      }`
    );
    console.log(`License   : ${result.key}`);
  }
} catch (err) {
  console.error(
    `Error: ${err instanceof Error ? err.message : String(err)}\n`
  );
  printUsage();
  process.exit(1);
}
