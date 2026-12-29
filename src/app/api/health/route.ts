import { NextResponse } from "next/server";
import { checkAndAutoResetDemoIfExpired, isDemoMode } from "@/lib/demo-guard";
import { getLicenseCapabilities } from "@/lib/license";
import { getDefaultWorkspace, handleApiError } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await checkAndAutoResetDemoIfExpired().catch(() => null);
    const workspace = await getDefaultWorkspace();
    const { tier: licenseTier } = getLicenseCapabilities(workspace.licenseTier);

    return NextResponse.json({
      ok: true,
      version: "1.0.0",
      demoMode: isDemoMode(),
      licenseTier,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
