import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLicenseCapabilities } from "@/lib/license";
import { ApiHttpError, handleApiError } from "../../_helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const record = await prisma.document.findUnique({
      where: { publicToken: token },
      include: {
        workspace: true,
        contact: true,
        lines: true,
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!record) {
      throw new ApiHttpError(404, "Public document link not found.");
    }

    const { workspace: rawWorkspace, ...document } = record;
    const capabilities = getLicenseCapabilities(rawWorkspace.licenseTier);
    const { licenseKey: _redactedKey, ...safeWorkspace } = rawWorkspace;
    const workspace = {
      ...safeWorkspace,
      licenseTier: capabilities.tier,
      hidePoweredBy: capabilities.hidePoweredBy,
    };

    return NextResponse.json({ document, workspace });
  } catch (error) {
    return handleApiError(error);
  }
}
