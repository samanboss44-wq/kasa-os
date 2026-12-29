import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma, type PrismaTx } from "@/lib/prisma";
import { ensureSystemAccounts, LedgerBalanceError } from "@/lib/ledger";
import {
  ensureDefaultWorkspaceUsers,
  resetStudioKasaWorkspace,
} from "@/lib/demo-guard";

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
  }
}

export async function parseJsonBody<T = unknown>(
  req: Request,
  fallback?: T
): Promise<T> {
  try {
    const raw = await req.text();
    if (!raw || !raw.trim()) {
      if (fallback !== undefined) return fallback;
      throw new ApiHttpError(400, "Request body is required.");
    }
    return JSON.parse(raw) as T;
  } catch (err) {
    if (err instanceof ApiHttpError) throw err;
    throw new ApiHttpError(400, "Invalid JSON payload.");
  }
}

export function handleApiError(error: unknown, fallbackStatus = 500) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message ?? "Validation failed",
        issues: error.issues,
      },
      { status: 400 }
    );
  }
  if (error instanceof ApiHttpError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }
  if (error instanceof LedgerBalanceError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  console.error("[KasaOS API Error]", error);
  return NextResponse.json(
    {
      error:
        error instanceof Error ? error.message : "Unexpected server error.",
    },
    { status: fallbackStatus }
  );
}

/**
 * Resolve active KasaOS workspace (`slug: "studio-kasa"` or first available).
 * Auto-initializes default workspace + 14 system accounts if DB is completely empty.
 */
export async function getDefaultWorkspace(tx: PrismaTx = prisma) {
  const bySlug = await tx.workspace.findUnique({
    where: { slug: "studio-kasa" },
  });
  if (bySlug) return bySlug;

  const first = await tx.workspace.findFirst({
    orderBy: { createdAt: "asc" },
  });
  if (first) return first;

  const created = await tx.workspace.create({
    data: {
      name: "Studio Kasa — Global Concept Store",
      slug: "studio-kasa",
      defaultCurrency: "USD",
      defaultLocale: "en",
      taxLabel: "VAT",
      taxId: "GB-948-2201-77",
      address: "42 Mercer Street, SoHo, New York, NY 10013",
      phone: "+1 (212) 555-0194",
      email: "hello@studiokasa.io",
      accentColor: "#10b981",
      invoiceTheme: "EDITORIAL",
      loyaltyRate: 5,
      nextDocNumber: 1001,
      licenseTier: "COMMUNITY",
      lastDemoResetAt: new Date(),
    },
  });

  await ensureSystemAccounts(tx, created.id);
  await ensureDefaultWorkspaceUsers(tx, created.id);
  return created;
}

/**
 * Clear all transactional & optional catalog records for a workspace,
 * then either leave clean EMPTY workspace or re-seed balanced DEMO data.
 */
export async function resetWorkspaceData(
  tx: PrismaTx,
  workspaceId: string,
  mode: "DEMO" | "EMPTY"
) {
  return resetStudioKasaWorkspace(tx, workspaceId, mode);
}
