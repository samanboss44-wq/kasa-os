import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { postOperatingExpenseJournal } from "@/lib/ledger";
import {
  getDefaultWorkspace,
  handleApiError,
  parseJsonBody,
} from "../../_helpers";

export const dynamic = "force-dynamic";

const createExpenseSchema = z.object({
  memo: z.string().trim().min(1, "Expense description is required").max(240),
  amountMinor: z.number().int().positive("Expense amount must be positive."),
  paymentMethod: z.enum(["CASH", "CARD", "BANK"]),
  inputTaxMinor: z.number().int().min(0).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await parseJsonBody(req);
    const input = createExpenseSchema.parse(raw);

    await prisma.$transaction(async (tx) => {
      const workspace = await getDefaultWorkspace(tx);

      const entry = await postOperatingExpenseJournal(tx, {
        workspaceId: workspace.id,
        memo: input.memo,
        expenseNetMinor: input.amountMinor,
        inputTaxMinor: input.inputTaxMinor ?? 0,
        paymentMethod: input.paymentMethod,
      });

      await tx.auditEvent.create({
        data: {
          workspaceId: workspace.id,
          actor: "Finance Operator",
          action: "OPERATING_EXPENSE_POSTED",
          severity: "INFO",
          summary: `Posted operating expense JE #${entry.entryNumber}: "${input.memo}" (${input.paymentMethod}).`,
          metaJson: JSON.stringify({
            journalEntryId: entry.id,
            entryNumber: entry.entryNumber,
            amountMinor: input.amountMinor,
            paymentMethod: input.paymentMethod,
          }),
        },
      });
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
