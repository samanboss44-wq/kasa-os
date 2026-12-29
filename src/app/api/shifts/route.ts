import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, type PrismaTx } from "@/lib/prisma";
import { computeFinancialStatements } from "@/lib/ledger";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../_helpers";

export const dynamic = "force-dynamic";

const closeShiftSchema = z.object({
  operatorName: z.string().trim().min(1, "Operator name is required").max(120),
  countedCashMinor: z.number().int().min(0),
  countedCardMinor: z.number().int().min(0),
  notes: z.string().trim().max(500).optional(),
});

async function computeShiftExpectations(tx: PrismaTx, workspaceId: string) {
  const statements = await computeFinancialStatements(tx, workspaceId);
  const expectedCashMinor = Math.max(
    0,
    statements.operatorCashPulse.cashOnHandMinor
  );

  const lastShift = await tx.shiftSession.findFirst({
    where: { workspaceId },
    orderBy: { closedAt: "desc" },
    select: { closedAt: true },
  });

  const cardPayments = await tx.payment.aggregate({
    where: {
      workspaceId,
      method: "CARD",
      ...(lastShift ? { createdAt: { gt: lastShift.closedAt } } : {}),
    },
    _sum: {
      amountMinor: true,
    },
  });

  const expectedCardMinor = Math.max(0, cardPayments._sum.amountMinor ?? 0);

  return { expectedCashMinor, expectedCardMinor };
}

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();
    const [{ expectedCashMinor, expectedCardMinor }, shifts] =
      await Promise.all([
        computeShiftExpectations(prisma, workspace.id),
        prisma.shiftSession.findMany({
          where: { workspaceId: workspace.id },
          orderBy: { closedAt: "desc" },
          take: 25,
        }),
      ]);

    return NextResponse.json({
      expectedCashMinor,
      expectedCardMinor,
      shifts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = closeShiftSchema.parse(raw);

    const shift = await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);
      const { expectedCashMinor, expectedCardMinor } =
        await computeShiftExpectations(tx, workspace.id);

      const varianceMinor = input.countedCashMinor - expectedCashMinor;
      const cardVarianceMinor = input.countedCardMinor - expectedCardMinor;

      const created = await tx.shiftSession.create({
        data: {
          workspaceId: workspace.id,
          operatorName: input.operatorName,
          expectedCashMinor,
          countedCashMinor: input.countedCashMinor,
          varianceMinor,
          expectedCardMinor,
          countedCardMinor: input.countedCardMinor,
          cardVarianceMinor,
          notes: input.notes ?? null,
        },
      });

      const hasDiscrepancy = varianceMinor !== 0 || cardVarianceMinor !== 0;

      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor: input.operatorName,
          action: "SHIFT_CLOSED",
          severity: hasDiscrepancy ? "WARN" : "INFO",
          summary: hasDiscrepancy
            ? `Closed register shift with cash variance ${varianceMinor} minor & card variance ${cardVarianceMinor} minor.`
            : `Closed register shift (${input.operatorName}) with zero cash/card variance.`,
          metaJson: JSON.stringify({
            shiftId: created.id,
            expectedCashMinor,
            countedCashMinor: input.countedCashMinor,
            varianceMinor,
            expectedCardMinor,
            countedCardMinor: input.countedCardMinor,
            cardVarianceMinor,
          }),
        },
      });

      return created;
    });

    return NextResponse.json({ shift }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
