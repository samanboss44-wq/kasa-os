import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { issueLicenseKey, type PaidLicenseTier } from "@/lib/license";
import { deliverLicenseEmail } from "@/lib/license-delivery";
import {
  normalizeSupportedNetwork,
  normalizeTxHashHex64,
  resolveMerchantDirectWallets,
  verifyOnChainStablecoinPayment,
} from "@/lib/onchain-verifier";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../_helpers";

export const dynamic = "force-dynamic";

type RequestedTier = "PRO" | "AGENCY" | "CLOUD";

const TIER_EXPECTED_USD: Record<RequestedTier, number> = {
  PRO: 199,
  AGENCY: 599,
  CLOUD: 24,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TX_REGISTRY_WORKSPACE_SLUG = "__kasa_tx_registry__";

function isUniqueConstraintError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: unknown }).code === "P2002"
  );
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<Record<string, unknown>>(request);

    const rawTier =
      typeof body?.tier === "string" ? body.tier.trim().toUpperCase() : "";
    if (rawTier !== "PRO" && rawTier !== "AGENCY" && rawTier !== "CLOUD") {
      throw new ApiHttpError(
        400,
        'Invalid license tier. Expected "PRO", "AGENCY", or "CLOUD".'
      );
    }
    const requestedTier = rawTier as RequestedTier;
    const issuedTier: PaidLicenseTier =
      requestedTier === "CLOUD" ? "PRO" : requestedTier;
    const expectedUsd = TIER_EXPECTED_USD[requestedTier];

    const network = normalizeSupportedNetwork(
      typeof body?.network === "string" ? body.network : ""
    );
    if (!network) {
      throw new ApiHttpError(
        400,
        'Invalid blockchain network. Expected "TRC20", "POLYGON", "ARBITRUM", or "BSC".'
      );
    }

    const txHex64 = normalizeTxHashHex64(
      typeof body?.txHash === "string" ? body.txHash : ""
    );
    if (!txHex64) {
      throw new ApiHttpError(
        400,
        "Invalid transaction hash format (expected 64-character hexadecimal TXID)."
      );
    }

    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new ApiHttpError(
        400,
        "A valid customer email address is required to issue a license."
      );
    }

    const fallbackOrg = email.split("@")[0] || "Studio";
    const orgName =
      typeof body?.orgName === "string" && body.orgName.trim()
        ? body.orgName.trim()
        : fallbackOrg;

    const wallets = resolveMerchantDirectWallets();
    if (network === "TRC20" && !wallets.tronAddress) {
      throw new ApiHttpError(
        503,
        "Direct TRC20 USDT wallet (KASA_DIRECT_USDT_ADDRESS) is not configured on this server."
      );
    }
    if (network !== "TRC20" && !wallets.evmAddress) {
      throw new ApiHttpError(
        503,
        `Direct EVM wallet (KASA_DIRECT_EVM_ADDRESS) is not configured for ${network}.`
      );
    }

    const replayMarker = `tx:${txHex64}`;
    const replayAction = `ONCHAIN_TX_CLAIMED:${replayMarker}`;

    // Fast pre-check before querying external blockchain RPC
    const existingClaim = await prisma.auditEvent.findFirst({
      where: {
        OR: [{ id: replayMarker }, { action: replayAction }],
      },
      select: { id: true },
    });

    if (existingClaim) {
      throw new ApiHttpError(
        409,
        "This transaction hash has already been used to claim a license."
      );
    }

    const verification = await verifyOnChainStablecoinPayment({
      network,
      txHash: txHex64,
      expectedUsd,
    });

    if (!verification.verified) {
      throw new ApiHttpError(
        400,
        verification.error || "On-chain payment verification failed."
      );
    }

    const licenseKey = issueLicenseKey({
      tier: issuedTier,
      email,
      orgName,
    });

    try {
      await prisma.$transaction(async (tx) => {
        // Ensure primary studio-kasa default workspace is initialized first
        await getDefaultWorkspace(tx);

        const registryWs = await tx.workspace.upsert({
          where: { slug: TX_REGISTRY_WORKSPACE_SLUG },
          update: {},
          create: {
            name: "KasaOS On-Chain License Registry",
            slug: TX_REGISTRY_WORKSPACE_SLUG,
            defaultCurrency: "USD",
            licenseTier: "COMMUNITY",
          },
          select: { id: true },
        });

        const duplicateInsideTx = await tx.auditEvent.findFirst({
          where: {
            OR: [{ id: replayMarker }, { action: replayAction }],
          },
          select: { id: true },
        });

        if (duplicateInsideTx) {
          throw new ApiHttpError(
            409,
            "This transaction hash has already been used to claim a license."
          );
        }

        await tx.auditEvent.create({
          data: {
            id: replayMarker,
            workspaceId: registryWs.id,
            actor: email,
            action: replayAction,
            severity: "INFO",
            summary: `Issued KasaOS ${issuedTier} license via ${verification.network} ${verification.tokenSymbol} (${verification.amountFormatted} ${verification.tokenSymbol})`,
            metaJson: JSON.stringify({
              marker: replayMarker,
              network: verification.network,
              txHash: verification.txHash,
              tokenSymbol: verification.tokenSymbol,
              amountFormatted: verification.amountFormatted,
              recipient: verification.recipient,
              requestedTier,
              issuedTier,
              email,
              orgName,
            }),
          },
        });
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ApiHttpError(
          409,
          "This transaction hash has already been used to claim a license."
        );
      }
      throw err;
    }

    const delivery = await deliverLicenseEmail({
      email,
      orgName,
      tier: issuedTier,
      licenseKey,
    });

    return NextResponse.json({
      ok: true,
      tier: issuedTier,
      requestedTier,
      licenseKey,
      email,
      orgName,
      onChain: {
        network: verification.network,
        txHash: verification.txHash,
        token: verification.tokenSymbol,
        amount: verification.amountFormatted,
        recipient: verification.recipient,
      },
      delivery,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
