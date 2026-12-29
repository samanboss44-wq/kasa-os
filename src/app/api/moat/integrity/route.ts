import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDefaultWorkspace, handleApiError } from "@/app/api/_helpers";
import { verifyWorkspaceFiscalIntegrity } from "@/lib/crypto-seal";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace(prisma);
    const report = await verifyWorkspaceFiscalIntegrity(prisma, workspace.id);
    return NextResponse.json(report);
  } catch (error) {
    return handleApiError(error);
  }
}
