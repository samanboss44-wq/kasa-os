import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo-guard";
import {
  DEMO_INSPECTION_PRO_KEY,
  getLicenseCapabilities,
  verifyLicenseKey,
} from "@/lib/license";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

function maskLicenseKey(key: string | null | undefined): string | null {
  if (!key || !key.trim()) return null;
  const trimmed = key.trim();
  if (trimmed.length <= 22) return "••••••••";
  return `${trimmed.slice(0, 14)}••••••••${trimmed.slice(-8)}`;
}

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();
    const capabilities = getLicenseCapabilities(workspace.licenseTier);

    return NextResponse.json({
      licenseTier: capabilities.tier,
      licensedTo: workspace.licensedTo ?? null,
      licenseKeyMasked: maskLicenseKey(workspace.licenseKey),
      capabilities,
      demoInspectionProKey: isDemoMode() ? DEMO_INSPECTION_PRO_KEY : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getActiveUser(request);
    const actor = user?.name ?? "Workspace Owner";
    const body = await parseJsonBody<Record<string, unknown>>(request, {});
    const action =
      typeof body.action === "string" ? body.action.trim().toUpperCase() : "";

    if (action === "DEACTIVATE") {
      const capabilities = getLicenseCapabilities("COMMUNITY");
      await prisma.$transaction(async (tx) => {
        const workspace = await getDefaultWorkspace(tx);
        await tx.workspace.update({
          where: { id: workspace.id },
          data: {
            licenseTier: "COMMUNITY",
            licenseKey: null,
            licensedTo: null,
          },
        });
        await tx.auditEvent.create({
          data: {
            workspaceId: workspace.id,
            actor,
            action: "LICENSE_DEACTIVATED",
            severity: "INFO",
            summary: "Reverted workspace license to COMMUNITY Open-Core tier.",
          },
        });
      });

      return NextResponse.json({
        ok: true,
        licenseTier: "COMMUNITY",
        licensedTo: null,
        licenseKeyMasked: null,
        capabilities,
      });
    }

    const rawKey = typeof body.licenseKey === "string" ? body.licenseKey : "";
    const verification = verifyLicenseKey(rawKey);
    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.error || "Invalid license key" },
        { status: 400 }
      );
    }

    const trimmedKey = rawKey.trim();
    await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      await tx.workspace.update({
        where: { id: workspace.id },
        data: {
          licenseTier: verification.tier,
          licenseKey: trimmedKey,
          licensedTo: verification.licensedTo,
        },
      });
      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor,
          action: "LICENSE_ACTIVATED",
          severity: "INFO",
          summary: `Activated KasaOS ${verification.tier} license for ${verification.licensedTo}.`,
          metaJson: JSON.stringify({
            tier: verification.tier,
            licensedTo: verification.licensedTo,
            email: verification.email,
            orgName: verification.orgName,
          }),
        },
      });
    });

    return NextResponse.json({
      ok: true,
      licenseTier: verification.tier,
      licensedTo: verification.licensedTo,
      licenseKeyMasked: maskLicenseKey(trimmedKey),
      capabilities: verification.capabilities,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
