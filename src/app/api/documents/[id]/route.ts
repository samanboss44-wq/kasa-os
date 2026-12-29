import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ApiHttpError,
  getDefaultWorkspace,
  handleApiError,
} from "../../_helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const workspace = await getDefaultWorkspace();

    const document = await prisma.document.findFirst({
      where: {
        id,
        workspaceId: workspace.id,
      },
      include: {
        contact: true,
        lines: {
          include: {
            item: true,
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!document) {
      throw new ApiHttpError(404, "Document not found.");
    }

    return NextResponse.json({ document, workspace });
  } catch (error) {
    return handleApiError(error);
  }
}
