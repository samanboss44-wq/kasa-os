import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeFinancialStatements } from "@/lib/ledger";
import { getDefaultWorkspace, handleApiError } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();
    const statements = await computeFinancialStatements(prisma, workspace.id);

    const accounts = statements.trialBalance.rows.map((row) => ({
      id: row.accountId,
      ...row,
    }));

    const [journals, shifts, audits, recentDocuments] = await Promise.all([
      prisma.journalEntry.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ date: "desc" }, { entryNumber: "desc" }],
        take: 40,
        include: {
          lines: {
            include: {
              account: true,
            },
          },
        },
      }),
      prisma.shiftSession.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { closedAt: "desc" },
        take: 15,
      }),
      prisma.auditEvent.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.document.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { issuedAt: "desc" },
        take: 8,
        include: {
          contact: true,
          lines: true,
          payments: true,
        },
      }),
    ]);

    return NextResponse.json({
      statements,
      accounts,
      journals,
      shifts,
      audits,
      recentDocuments,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
